// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { backupMissingNames, backupNoteState, noteDesignsSeen, readDesignBackups, readLastFullBackup, rememberDesignBackups, rememberFullBackup, rememberZipBackup } from "@/lib/backupState";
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
});
