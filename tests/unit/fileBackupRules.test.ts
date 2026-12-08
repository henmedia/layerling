import { strToU8, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import {
  BACKUP_STORE_LIMIT_BYTES,
  backupNameStem,
  backupStamp,
  backupsKeptFor,
  backupsToDrop,
  backupUrgency,
  DAY_MS,
  DEFAULT_FILE_BACKUP_SETTINGS,
  editorBackupReminderDue,
  folderBackupName,
  folderBackupsToRemove,
  FULL_BACKUP_INTERVAL_MS,
  FULL_BACKUP_KEEP,
  fullBackupDue,
  fullBackupFolderName,
  fullBackupsToRemove,
  localDay,
  newestInGroup,
  normalizeFileBackupSettings,
  OVERWRITE_COUNT,
  SNAPSHOT_COUNT,
  SNAPSHOT_MINUTE_OPTIONS,
  type FileBackupMeta,
} from "@/lib/fileBackupRules";
import { designContentOf } from "@/lib/designContent";

let next = 0;
const backup = (patch: Partial<FileBackupMeta>): FileBackupMeta => ({
  id: `b${(next += 1)}`,
  kind: "overwrite",
  createdAt: next * 1000,
  projectId: "p1",
  projectName: "Bracket",
  fileName: "Bracket.lyl",
  groupKey: "file:a",
  size: 1000,
  hash: `h${next}`,
  thumbnail: null,
  ...patch,
});

describe("normalizeFileBackupSettings", () => {
  it("starts with an automatic backup every 10 minutes and a reminder after 7 days", () => {
    expect(normalizeFileBackupSettings(null)).toEqual({ snapshotMinutes: 10, reminderDays: 7 });
  });

  it("keeps the choices the settings offer and drops anything else", () => {
    expect(normalizeFileBackupSettings({ snapshotMinutes: 30, reminderDays: 0 })).toEqual({ snapshotMinutes: 30, reminderDays: 0 });
    expect(normalizeFileBackupSettings({ snapshotMinutes: "10", reminderDays: -1 })).toEqual(DEFAULT_FILE_BACKUP_SETTINGS);
  });

  it("cannot be switched off: the 'never' of an older setting becomes the default, and the old count is ignored", () => {
    expect(normalizeFileBackupSettings({ snapshotMinutes: 0 }).snapshotMinutes).toBe(10);
    expect(normalizeFileBackupSettings({ overwriteCount: 0 })).toEqual(DEFAULT_FILE_BACKUP_SETTINGS);
  });
});

describe("the automatic backup while working", () => {
  it("is one copy per design, made every few minutes the settings offer", () => {
    expect(SNAPSHOT_COUNT).toBe(1);
    expect([...SNAPSHOT_MINUTE_OPTIONS]).toEqual([2, 5, 10, 15, 30]);
    expect(normalizeFileBackupSettings({ snapshotMinutes: 2 }).snapshotMinutes).toBe(2);
    expect(backupsKeptFor("snapshot")).toBe(1);
  });

  it("keeps the previous version of a file written over, without a setting", () => {
    expect(OVERWRITE_COUNT).toBe(1);
    expect(backupsKeptFor("overwrite")).toBe(1);
  });
});

describe("the full backup into the backup folder", () => {
  const at = new Date(2026, 10, 11, 20, 31, 5);
  const hour = FULL_BACKUP_INTERVAL_MS;

  it("is named after the time, so the names sort like the times", () => {
    expect(fullBackupFolderName(at)).toBe("layerling backup 2026-11-11 20-31-05.zip");
  });

  it("lets the oldest go beyond the last three and never touches other files", () => {
    const names = [
      "layerling backup 2026-11-11 09-00-00.zip",
      "layerling backup 2026-11-11 10-00-00.zip",
      "layerling backup 2026-11-11 11-00-00.zip",
      "layerling backup 2026-11-11 12-00-00.zip",
      "layerling backup 2026-11-10 23-00-00.zip",
      "Bracket 2026-11-11 10-00-00.lyl",
      "my own layerling backup.zip",
    ];
    expect(FULL_BACKUP_KEEP).toBe(3);
    expect(fullBackupsToRemove(names).sort()).toEqual(["layerling backup 2026-11-10 23-00-00.zip", "layerling backup 2026-11-11 09-00-00.zip"]);
    expect(fullBackupsToRemove(names.slice(0, 3))).toEqual([]);
  });

  it("is due at once for designs without any copy in the folder, and then once an hour, when one changed", () => {
    const now = 100 * hour;
    expect(fullBackupDue({ lastFullBackup: null, designs: [], now })).toBe(false);
    expect(fullBackupDue({ lastFullBackup: null, designs: [{ updatedAt: 1 }], now })).toBe(true);
    // Changed since, but not an hour yet.
    expect(fullBackupDue({ lastFullBackup: now - hour / 2, designs: [{ updatedAt: now - 1000 }], now })).toBe(false);
    // An hour, and changed since.
    expect(fullBackupDue({ lastFullBackup: now - hour, designs: [{ updatedAt: now - hour + 1 }], now })).toBe(true);
    // An hour, but nothing changed: no new copy pushes out the good ones.
    expect(fullBackupDue({ lastFullBackup: now - 3 * hour, designs: [{ updatedAt: now - 5 * hour }], now })).toBe(false);
  });
});

describe("backupsToDrop", () => {
  it("lets every earlier copy of a file go but the newest one", () => {
    const old = [1, 2, 3, 4, 5].map((n) => backup({ id: `o${n}`, createdAt: n }));
    const added = backup({ id: "new", createdAt: 10 });
    expect(backupsToDrop([...old, added], added).sort()).toEqual(["o1", "o2", "o3", "o4", "o5"]);
    expect(backupsToDrop([added], added)).toEqual([]);
  });

  it("counts each file and each design on its own, and states apart from files", () => {
    const other = [1, 2, 3].map((n) => backup({ id: `x${n}`, groupKey: "file:b", createdAt: n }));
    const snapshots = Array.from({ length: SNAPSHOT_COUNT }, (_, n) => backup({ id: `s${n}`, kind: "snapshot", groupKey: "project:p1", createdAt: n }));
    const added = backup({ id: "new", groupKey: "file:a", createdAt: 100 });
    expect(backupsToDrop([...other, ...snapshots, added], added)).toEqual([]);
    const addedSnapshot = backup({ id: "snap", kind: "snapshot", groupKey: "project:p1", createdAt: 100 });
    expect(backupsToDrop([...snapshots, addedSnapshot], addedSnapshot)).toEqual(["s0"]);
  });

  it("keeps all of them under the size limit, the oldest states going first and the new one never", () => {
    const big = BACKUP_STORE_LIMIT_BYTES / 4;
    const file = backup({ id: "file", createdAt: 1, size: big, groupKey: "file:x" });
    const stateOld = backup({ id: "stateOld", kind: "snapshot", groupKey: "project:a", createdAt: 2, size: big });
    const stateNew = backup({ id: "stateNew", kind: "snapshot", groupKey: "project:b", createdAt: 3, size: big });
    const added = backup({ id: "added", createdAt: 4, size: big * 2.5, groupKey: "file:y" });
    expect(backupsToDrop([file, stateOld, stateNew, added], added)).toEqual(["stateOld", "stateNew"]);
  });
});

describe("newestInGroup", () => {
  it("finds the newest backup of one file to leave out a copy that is the same", () => {
    const a = backup({ id: "a", createdAt: 5 });
    const b = backup({ id: "b", createdAt: 9 });
    const elsewhere = backup({ id: "c", createdAt: 20, groupKey: "file:z" });
    expect(newestInGroup([a, b, elsewhere], "file:a", "overwrite")?.id).toBe("b");
    expect(newestInGroup([a, b], "file:a", "snapshot")).toBeNull();
  });
});

describe("names in the backup folder", () => {
  const at = new Date(2026, 10, 11, 20, 31, 5);

  it("names a copy after the design and the time, a state with auto", () => {
    expect(backupStamp(at)).toBe("2026-11-11 20-31-05");
    expect(folderBackupName("Bracket.lyl", at, "overwrite")).toBe("Bracket 2026-11-11 20-31-05.lyl");
    expect(folderBackupName("Bracket", at, "snapshot")).toBe("Bracket 2026-11-11 20-31-05 auto.lyl");
  });

  it("leaves out what a file name may not hold", () => {
    expect(backupNameStem('a/b:c*?"<>|d. ')).toBe("a_b_c_d");
    expect(backupNameStem("   ")).toBe("layerling");
  });

  it("removes only its own older copies of that design and kind", () => {
    const names = [
      "Bracket 2026-11-01 10-00-00.lyl",
      "Bracket 2026-11-03 10-00-00.lyl",
      "Bracket 2026-11-02 10-00-00.lyl",
      "Bracket 2026-11-02 11-00-00 auto.lyl",
      "Bracket 2.lyl",
      "Bracket (copy) 2026-11-01 10-00-00.lyl",
      "Other 2026-10-01 10-00-00.lyl",
      "notes.txt",
    ];
    expect(folderBackupsToRemove(names, "Bracket", "overwrite", 2)).toEqual(["Bracket 2026-11-01 10-00-00.lyl"]);
    expect(folderBackupsToRemove(names, "Bracket", "snapshot", 0)).toEqual(["Bracket 2026-11-02 11-00-00 auto.lyl"]);
    expect(folderBackupsToRemove(names, "Bracket", "overwrite", 5)).toEqual([]);
  });
});

describe("backupUrgency", () => {
  const now = Date.UTC(2026, 10, 11);
  const designs = (count: number, updatedAt: number) => Array.from({ length: count }, () => ({ updatedAt }));

  it("stays calm when everything is in the last backup, and as it always was soon after one", () => {
    expect(backupUrgency({ lastFullBackup: now - 40 * DAY_MS, designs: designs(5, now - 50 * DAY_MS), now, reminderDays: 7 })).toBe("current");
    expect(backupUrgency({ lastFullBackup: now - 2 * DAY_MS, designs: designs(5, now), now, reminderDays: 7 })).toBe("changed");
  });

  it("grows louder after the reminder's days, and urgent after a month", () => {
    expect(backupUrgency({ lastFullBackup: now - 7 * DAY_MS, designs: designs(1, now), now, reminderDays: 7 })).toBe("overdue");
    expect(backupUrgency({ lastFullBackup: now - 30 * DAY_MS, designs: designs(1, now), now, reminderDays: 7 })).toBe("urgent");
  });

  it("is urgent with more than three designs and no backup at all, not with a few", () => {
    expect(backupUrgency({ lastFullBackup: null, designs: designs(4, now), now, reminderDays: 7 })).toBe("urgent");
    expect(backupUrgency({ lastFullBackup: null, designs: designs(3, now), now, reminderDays: 7 })).toBe("changed");
  });

  it("never grows louder with reminders switched off", () => {
    expect(backupUrgency({ lastFullBackup: now - 90 * DAY_MS, designs: designs(9, now), now, reminderDays: 0 })).toBe("changed");
    expect(backupUrgency({ lastFullBackup: null, designs: designs(9, now), now, reminderDays: 0 })).toBe("changed");
  });
});

describe("editorBackupReminderDue", () => {
  const now = new Date(2026, 10, 11, 15).getTime();
  const base = { lastFullBackup: now - 8 * DAY_MS, firstUse: now - 100 * DAY_MS, designModifiedAt: now, now, reminderDays: 7, lastShownDay: null };

  it("reminds when the last full backup is older than the days set and the design changed since", () => {
    expect(editorBackupReminderDue(base)).toBe(true);
    expect(editorBackupReminderDue({ ...base, lastFullBackup: now - 3 * DAY_MS })).toBe(false);
    expect(editorBackupReminderDue({ ...base, designModifiedAt: base.lastFullBackup - 1 })).toBe(false);
  });

  it("comes once a day at most, and not at all when switched off", () => {
    expect(editorBackupReminderDue({ ...base, lastShownDay: localDay(now) })).toBe(false);
    expect(editorBackupReminderDue({ ...base, lastShownDay: localDay(now - DAY_MS) })).toBe(true);
    expect(editorBackupReminderDue({ ...base, reminderDays: 0 })).toBe(false);
  });

  it("without any backup, counts from the first day layerling was used here", () => {
    expect(editorBackupReminderDue({ ...base, lastFullBackup: null, firstUse: now - 2 * DAY_MS })).toBe(false);
    expect(editorBackupReminderDue({ ...base, lastFullBackup: null, firstUse: now - 7 * DAY_MS })).toBe(true);
  });
});

describe("designContentOf", () => {
  const pack = (modifiedAt: string, picture: number[], shapes = "[1]") => zipSync({
    "project.json": strToU8(JSON.stringify({ metadata: { projectName: "Bracket", modifiedAt }, shapes })),
    "thumbnail.png": new Uint8Array(picture),
  });
  const same = (a: Uint8Array, b: Uint8Array) => Buffer.from(designContentOf(a)).equals(Buffer.from(designContentOf(b)));

  it("takes two saves of the same design as the same, whatever their picture and time", () => {
    expect(same(pack("2026-11-11T10:00:00Z", [1, 2, 3]), pack("2026-11-11T11:00:00Z", [9, 9]))).toBe(true);
  });

  it("tells a changed design apart", () => {
    expect(same(pack("2026-11-11T10:00:00Z", [1]), pack("2026-11-11T10:00:00Z", [1], "[1,2]"))).toBe(false);
  });

  it("takes a package that is no ZIP as it is", () => {
    const json = strToU8("{\"shapes\":[]}");
    expect(designContentOf(json)).toBe(json);
  });
});
