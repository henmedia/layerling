import { describe, expect, it } from "vitest";
import { folderBackupName, folderBackupsToRemove, fullBackupFolderName, fullBackupsToRemove } from "@/lib/fileBackupRules";

/*
 * Finding 4 (gp35-65): Backup file mtimes only count when every copy's mtime lies within 15 hours of the
 * timestamp in its filename read as UTC. Otherwise (e.g. a backup folder copied or unpacked without preserving
 * mtimes), ordering falls back to the filename timestamps so newer backups are never pruned.
 */

const date = (month: number, day: number, hour: number, minute = 0) => new Date(2026, month - 1, day, hour, minute, 0);

describe("Finding 4 (gp35-65): backup mtime 15-hour plausibility guard", () => {
  it("falls back to filename order for full backups copied to a new disk in reverse order", () => {
    const dec1 = fullBackupFolderName(date(12, 1, 10, 0));
    const dec2 = fullBackupFolderName(date(12, 2, 10, 0));
    const dec3 = fullBackupFolderName(date(12, 3, 10, 0));
    const dec26 = fullBackupFolderName(date(12, 26, 10, 0));
    // Folder copied on Dec 26 without preserving mtimes: Dec 3 copied first (oldest mtime), Dec 1 copied last (newest mtime).
    const copyBase = Date.UTC(2026, 11, 26, 9, 0, 0);
    const modifiedAt = new Map<string, number>([
      [dec3, copyBase],
      [dec2, copyBase + 1_000],
      [dec1, copyBase + 2_000],
      [dec26, Date.UTC(2026, 11, 26, 10, 0, 0)],
    ]);

    expect(fullBackupsToRemove([dec1, dec2, dec3, dec26], 3, new Set(), dec26, modifiedAt)).toEqual([dec1]);
  });

  it("falls back to filename order for per-design backups copied without preserving mtimes", () => {
    const dec1 = folderBackupName("Bracket", date(12, 1, 10, 0), "overwrite");
    const dec2 = folderBackupName("Bracket", date(12, 2, 10, 0), "overwrite");
    const dec26 = folderBackupName("Bracket", date(12, 26, 10, 0), "overwrite");
    const copyBase = Date.UTC(2026, 11, 26, 9, 0, 0);
    const modifiedAt = new Map<string, number>([
      [dec2, copyBase],
      [dec1, copyBase + 5_000],
      [dec26, Date.UTC(2026, 11, 26, 10, 0, 0)],
    ]);

    expect(folderBackupsToRemove([dec1, dec2, dec26], "Bracket", "overwrite", 2, new Set(), dec26, modifiedAt)).toEqual([dec1]);
  });

  it("keeps UTC mtime ordering for UTC+14 timezone and DST fallback (within 15 h)", () => {
    const f0030 = fullBackupFolderName(date(10, 25, 0, 30));
    const f0130 = fullBackupFolderName(date(10, 25, 1, 30));
    const f0230 = fullBackupFolderName(date(10, 25, 2, 30));
    const f0205 = fullBackupFolderName(date(10, 25, 2, 5));
    // UTC+14: 00:30 local is 10:30 UTC the day before (14 h diff <= 15 h).
    const baseUtc = Date.UTC(2026, 9, 24, 10, 30, 0);
    const modifiedAt = new Map<string, number>([
      [f0030, baseUtc],
      [f0130, baseUtc + 60 * 60_000],
      [f0230, baseUtc + 120 * 60_000],
      [f0205, baseUtc + 155 * 60_000],
    ]);

    expect(fullBackupsToRemove([f0030, f0130, f0230, f0205], 3, new Set(), f0205, modifiedAt)).toEqual([f0030]);
  });

  it("ignores mtime as soon as any single copy drifts beyond 15 hours from its filename timestamp", () => {
    const f1 = fullBackupFolderName(date(12, 10, 10, 0));
    const f2 = fullBackupFolderName(date(12, 10, 11, 0));
    const f3 = fullBackupFolderName(date(12, 10, 12, 0));
    const f4 = fullBackupFolderName(date(12, 12, 10, 0));
    const driftOver15h = 15 * 60 * 60 * 1000 + 1;
    // Without the 15 h guard, f1's mtime (Dec 11 01:00:00.001 UTC) looks newer than f2 and f3 (Dec 10) while still before f4 (Dec 12), so f2 would be dropped instead of f1.
    const modifiedAt = new Map<string, number>([
      [f1, Date.UTC(2026, 11, 10, 10, 0, 0) + driftOver15h],
      [f2, Date.UTC(2026, 11, 10, 11, 0, 0)],
      [f3, Date.UTC(2026, 11, 10, 12, 0, 0)],
      [f4, Date.UTC(2026, 11, 12, 10, 0, 0)],
    ]);
    expect(fullBackupsToRemove([f1, f2, f3, f4], 3, new Set(), f4, modifiedAt)).toEqual([f1]);
  });

  it("goes by the names in a folder copied on the same day, in another order", () => {
    const at = (hour: number) => fullBackupFolderName(new Date(2026, 11, 26, hour, 0, 0));
    const utc = (hour: number, minute = 0) => Date.UTC(2026, 11, 26, hour, minute);
    const [f9, f10, f11, f14] = [at(9), at(10), at(11), at(14)];
    const modifiedAt = new Map<string, number>([[f11, utc(12)], [f10, utc(12, 1)], [f9, utc(12, 2)], [f14, utc(14)]]);
    expect(fullBackupsToRemove([f9, f10, f11, f14], 3, new Set(), f14, modifiedAt)).toEqual([f9]);
  });
});
