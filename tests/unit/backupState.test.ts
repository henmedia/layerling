// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { backupMissingNames, backupNoteState, noteDesignsSeen, readDesignBackups, readLastFullBackup, rememberDesignBackups, rememberFullBackup } from "@/lib/backupState";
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
    noteDesignsSeen(["old"], now);
    noteDesignsSeen(["old"], now + DAY);
    expect(backupNoteState([imported], full, readDesignBackups())).toMatchObject({ kind: "changed", since: now });
    expect(backupNoteState([design("new", now, { createdAt: now - DAY })], full)).toMatchObject({ kind: "changed", since: now - DAY });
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
