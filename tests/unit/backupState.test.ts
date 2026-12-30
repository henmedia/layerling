// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { DESIGN_BACKUPS_KEY, backupMissingNames, backupNoteState, noteDesignsSeen, readDesignBackups, readLastFolderBackup, readLastFullBackup, rememberDesignBackups, rememberFullBackup, rememberRestoredDesignBackup, rememberZipBackup, restoredBackupRevision, syncUnkeptDesignBackups } from "@/lib/backupState";
import { folderBackupStale, fullBackupDue } from "@/lib/fileBackupRules";
import { takeEditorBackupReminder } from "@/components/workplane/fileBackupEditor";

const DAY = 24 * 60 * 60 * 1000;
const now = new Date(2026, 11, 28, 12).getTime();
const design = (id: string, changed: number, more: { createdAt?: number; updatedAt?: number } = {}) => ({ id, name: id.toUpperCase(), createdAt: 1, updatedAt: changed, revision: changed, ...more });

describe("where the browser's designs stand against their backups", () => {
  afterEach(() => window.localStorage.clear());

  it("says not backed up yet, changed since, or all backed up", () => {
    const designs = [design("a", 1_000), design("b", 5_000), design("c", 9_000)];
    expect(backupNoteState(designs, null)).toEqual({ kind: "never" });
    // Changed or added after the backup: not in it.
    expect(backupNoteState(designs, 4_000)).toEqual({ kind: "changed", at: 4_000, since: 4_000, missing: [{ name: "B", since: 4_000 }, { name: "C", since: 4_000 }] });
    expect(backupNoteState(designs, 9_000)).toEqual({ kind: "current", at: 9_000 });
    // A design deleted since the backup leaves nothing to back up.
    expect(backupNoteState([], 9_000)).toEqual({ kind: "current", at: 9_000 });
  });

  it("counts chosen designs, folders and .lyl files as backups (#3148)", () => {
    const designs = [design("a", now - 2 * DAY), design("b", now - 3 * DAY)];
    const full = now - 28 * DAY;
    rememberFullBackup(full);
    expect(backupNoteState(designs, full, readDesignBackups())).toMatchObject({ kind: "changed", since: full });
    rememberDesignBackups(["a"], now - DAY);
    expect(backupNoteState(designs, full, readDesignBackups())).toEqual({ kind: "changed", at: now - DAY, since: full, missing: [{ name: "B", since: full }] });
    rememberDesignBackups(["b"], now - DAY + 5);
    expect(backupNoteState(designs, full, readDesignBackups())).toEqual({ kind: "current", at: now - DAY + 5 });
    expect(takeEditorBackupReminder(backupNoteState(designs, full, readDesignBackups()), now)).toBeNull();
    // Changed after its copy: it waits from that copy on, not from the last backup of them all.
    expect(backupNoteState([design("a", now), designs[1]], full, readDesignBackups())).toMatchObject({ kind: "changed", since: now - DAY });
  });

  it("does not take opening or leaving a design for a change", () => {
    expect(backupNoteState([design("a", 1_000, { updatedAt: 9_000 })], 5_000)).toEqual({ kind: "current", at: 5_000 });
  });

  it("lets a new or an imported design wait from the day it came, however old it is", () => {
    const full = now - 28 * DAY;
    const imported = design("old", now, { createdAt: now - 400 * DAY });
    noteDesignsSeen(["first"], now - 30 * DAY);
    noteDesignsSeen(["first", "old"], now);
    noteDesignsSeen(["first", "old"], now + DAY);
    expect(backupNoteState([imported], full, readDesignBackups())).toMatchObject({ kind: "changed", since: now });
    expect(backupNoteState([design("new", now, { createdAt: now - DAY })], full)).toMatchObject({ kind: "changed", since: now - DAY });
  });

  it("keeps the waiting time of designs that were here before this was noted, and after every later backup", () => {
    const full = now - 28 * DAY;
    rememberFullBackup(full);
    noteDesignsSeen(["a"], now);
    expect(backupNoteState([design("a", now)], full, readDesignBackups())).toMatchObject({ since: full });
    rememberDesignBackups(["a"], now - 20 * DAY);
    rememberFullBackup(now - 10 * DAY);
    noteDesignsSeen(["a"], now);
    expect(backupNoteState([design("a", now)], now - 10 * DAY, readDesignBackups())).toMatchObject({ since: now - 10 * DAY });
  });

  it("takes a revision ahead of the clock as backed up, for that design only", () => {
    const ahead = design("a", now + 5);
    for (const full of [true, false]) {
      window.localStorage.clear();
      rememberZipBackup([ahead, design("b", now - 5)], now, full);
      const state = (b: number) => backupNoteState([ahead, design("b", b)], readLastFullBackup(), readDesignBackups());
      expect(state(now - 5).kind).toBe("current");
      expect(state(now + 3)).toMatchObject({ kind: "changed", missing: [{ name: "B" }] });
    }
  });

  it("counts for this visit what a full storage does not keep", () => {
    const refuse = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new DOMException("full", "QuotaExceededError"); });
    rememberDesignBackups(["a"], 7);
    expect(readDesignBackups().copies).toEqual({ a: 7 });
    refuse.mockRestore();
    rememberDesignBackups(["b"], 8);
    expect(JSON.parse(window.localStorage.getItem("layerling.designBackups")!).copies).toEqual({ a: 7, b: 8 });
  });

  it("drops what a later backup of all designs covers, and keeps what is newer", () => {
    rememberDesignBackups(["a"], 1_000);
    rememberDesignBackups(["b"], 9_000);
    rememberFullBackup(5_000);
    expect(readDesignBackups()).toEqual({ copies: { b: 9_000 }, seen: {} });
    window.localStorage.setItem("layerling.designBackups", '{"copies":{"a":"x","b":7},"seen":[]}');
    expect(readDesignBackups()).toEqual({ copies: { b: 7 }, seen: {} });
    window.localStorage.setItem("layerling.designBackups", "rubbish");
    expect(readDesignBackups()).toEqual({ copies: {}, seen: {} });
  });

  it("names three designs and counts the others, only those that waited as long where asked", () => {
    const missing = ["A", "B", "C", "D", "E"].map((name, index) => ({ name, since: index }));
    expect(backupMissingNames(missing)).toBe("A; B; C; +2");
    expect(backupMissingNames(missing, (since) => since < 2)).toBe("A; B");
  });

  it("remembers the time in this browser", () => {
    expect(readLastFullBackup()).toBeNull();
    rememberFullBackup(1_731_240_000_000);
    expect(readLastFullBackup()).toBe(1_731_240_000_000);
    window.localStorage.setItem("layerling.lastFullBackupAt", "rubbish");
    expect(readLastFullBackup()).toBeNull();
  });

  it("counts designs restored whole or found identical as backed up until they change (#3188)", () => {
    const a = { ...design("a", now - 2_000), shapes: 2 };
    const b = { ...design("b", now - 1_000), shapes: 1 };
    expect(rememberRestoredDesignBackup(a, "restored")).toBe(true);
    expect(rememberRestoredDesignBackup(b, "restored")).toBe(true);

    // Fresh browser + restore = current, without touching full or folder backup timestamps.
    expect(readLastFullBackup()).toBeNull();
    expect(readLastFolderBackup()).toBeNull();
    expect(backupNoteState([a, b], readLastFullBackup(), readDesignBackups())).toEqual({ kind: "current", at: now - 1_000 });
    expect(takeEditorBackupReminder(backupNoteState([a, b], readLastFullBackup(), readDesignBackups()), now + 30 * DAY)).toBeNull();
    // Automatic folder backup still sees no copy in the folder.
    expect(fullBackupDue({ lastFullBackup: readLastFolderBackup(), designs: [a, b], now })).toBe(true);
    expect(folderBackupStale({ lastFolderBackup: now - 2 * DAY, failed: true, designs: [a, b], now })).toBe(true);

    // Changing one design afterwards marks only that design as changed.
    const aChanged = { ...a, revision: now, updatedAt: now };
    expect(backupNoteState([aChanged, b], readLastFullBackup(), readDesignBackups())).toEqual({
      kind: "changed",
      at: now - 1_000,
      since: now - 2_000,
      missing: [{ name: "A", since: now - 2_000 }],
    });
    expect(takeEditorBackupReminder(backupNoteState([aChanged, b], readLastFullBackup(), readDesignBackups()), now + 10 * DAY)).toEqual({ days: 10, never: false });
  });

  it("does not count empty, unreadable, differing, skipped or server designs as backed up on restore (#3188)", () => {
    const whole = { ...design("whole", now - 5_000), shapes: 3 };
    const same = { ...design("same", now - 4_000), shapes: 1 };
    const empty = { ...design("empty", now - 3_000), shapes: 0 };
    const unreadable = { ...design("unreadable", now - 2_000), shapes: 2 };
    const newerHere = { ...design("newer", now - 1_500), shapes: 2 };
    const skipped = { ...design("skipped", now - 1_000), shapes: 2 };
    const server = { ...design("server", now - 500), shapes: 2, sharedProject: { fileName: "server.lyl", revision: "r1" } };

    expect(restoredBackupRevision(whole, "restored")).toBe(now - 5_000);
    expect(restoredBackupRevision(same, "same")).toBe(now - 4_000);
    expect(restoredBackupRevision(empty, "restored")).toBeNull();
    expect(restoredBackupRevision(empty, "same")).toBeNull();
    expect(restoredBackupRevision(unreadable, "unreadable")).toBeNull();
    expect(restoredBackupRevision(newerHere, "newerHere")).toBeNull();
    expect(restoredBackupRevision(skipped, "skipped")).toBeNull();
    expect(restoredBackupRevision(server, "restored")).toBeNull();
    expect(restoredBackupRevision(server, "same")).toBeNull();

    expect(rememberRestoredDesignBackup(whole, "restored")).toBe(true);
    expect(rememberRestoredDesignBackup(same, "same")).toBe(true);
    expect(rememberRestoredDesignBackup(empty, "restored")).toBe(false);
    expect(rememberRestoredDesignBackup(unreadable, "unreadable")).toBe(false);
    expect(rememberRestoredDesignBackup(newerHere, "newerHere")).toBe(false);
    expect(rememberRestoredDesignBackup(skipped, "skipped")).toBe(false);
    expect(rememberRestoredDesignBackup(server, "restored")).toBe(false);

    const state = backupNoteState([whole, same, empty, unreadable, newerHere, skipped], null, readDesignBackups());
    expect(state.kind).toBe("changed");
    if (state.kind === "changed") {
      expect(state.missing.map((item) => item.name)).toEqual(["EMPTY", "UNREADABLE", "NEWER", "SKIPPED"]);
    }
  });

  it("merges unkept in-memory backup times when another tab writes or clears localStorage", () => {
    const setItem = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("QuotaExceededError", "QuotaExceededError");
    });
    noteDesignsSeen(["a", "b"], now - 2 * DAY);
    rememberDesignBackups(["a"], now - DAY);
    setItem.mockRestore();

    // Another tab succeeds in writing its own newer copy for "b" and a later seen time for "a".
    window.localStorage.setItem(DESIGN_BACKUPS_KEY, JSON.stringify({
      copies: { a: now - 2 * DAY, b: now - 1_000 },
      seen: { a: now - DAY, c: now - 3 * DAY },
    }));

    const merged = syncUnkeptDesignBackups();
    expect(merged.copies).toEqual({ a: now - DAY, b: now - 1_000 });
    expect(merged.seen).toEqual({ a: now - 2 * DAY, b: now - 2 * DAY, c: now - 3 * DAY });
    // Now persisted to localStorage as well, so subsequent reads reflect the merged state.
    expect(readDesignBackups()).toEqual(merged);

    // If storage is full again and another tab clears localStorage, syncing preserves unkept copies and seen times.
    const setItemAgain = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("QuotaExceededError", "QuotaExceededError");
    });
    rememberDesignBackups(["c"], now);
    setItemAgain.mockRestore();
    window.localStorage.clear();

    const afterClear = syncUnkeptDesignBackups();
    expect(afterClear.copies).toEqual({ a: now - DAY, b: now - 1_000, c: now });
    expect(afterClear.seen).toEqual({ a: now - 2 * DAY, b: now - 2 * DAY, c: now - 3 * DAY });
    expect(readDesignBackups()).toEqual(afterClear);
  });
});
