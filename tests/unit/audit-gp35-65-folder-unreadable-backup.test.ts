import { describe, expect, it } from "vitest";
import { folderNames, type DirectoryHandle } from "@/lib/fileBackups";
import { fullBackupFolderName, fullBackupsToRemove, isFullBackupFolderName } from "@/lib/fileBackupRules";
import type { LylFileHandle } from "@/lib/lylFileAccess";

/*
 * Finding 8 (gp35-65 durability): In a backup folder shared across tabs or touched by a slow disk/AV scanner,
 * a file whose handle.getFile() fails (locked or deleted between keys() and getFileHandle()) must not stay
 * counted as a valid backup slot and displace a verified good backup (or the last complete backup).
 */

const full = (day: number, hour: number, incomplete = false) => fullBackupFolderName(new Date(2026, 11, day, hour, 0, 0), !incomplete);

describe("Finding 8 (gp35-65 durability): unreadable backup entries do not displace verified backups", () => {
  it("excludes an unreadable/vanished newest file from kept slots so verified backups and last complete backup stay", async () => {
    const completeOld = full(1, 10, false);
    const inc2 = full(2, 10, true);
    const inc3 = full(3, 10, true);
    const inc4 = full(4, 10, true);
    const lockedNewest = full(5, 10, false); // locked by another tab / AV or deleted mid-scan

    const mtime = (day: number, hour: number) => Date.UTC(2026, 11, day, hour, 0, 0);
    const readable = new Map<string, { size: number; lastModified: number }>([
      [completeOld, { size: 1000, lastModified: mtime(1, 10) }],
      [inc2, { size: 1000, lastModified: mtime(2, 10) }],
      [inc3, { size: 1000, lastModified: mtime(3, 10) }],
      [inc4, { size: 1000, lastModified: mtime(4, 10) }],
    ]);

    const folder: DirectoryHandle = {
      name: "backups",
      async getFileHandle(name: string): Promise<LylFileHandle> {
        if (name === lockedNewest) throw new DOMException("locked", "NotReadableError");
        const entry = readable.get(name)!;
        return {
          name,
          getFile: async () => new File(["x".repeat(entry.size)], name, { lastModified: entry.lastModified }),
          createWritable: async () => { throw new Error("unused"); },
        };
      },
      async removeEntry() {},
      async *keys() {
        yield completeOld;
        yield inc2;
        yield inc3;
        yield inc4;
        yield lockedNewest;
      },
    };

    const { names, empty, modifiedAt } = await folderNames(folder, isFullBackupFolderName);
    const toRemove = fullBackupsToRemove(names, 3, empty, inc4, modifiedAt);

    // lockedNewest must neither be removed nor count as the newest complete backup (which would cause completeOld to be deleted!).
    expect(toRemove).not.toContain(lockedNewest);
    expect(toRemove).not.toContain(completeOld);
    expect(toRemove).toEqual([]);
  });

  it("does not let a locked/vanished copy within 10 minutes of written steal a kept slot and delete the last complete backup", async () => {
    const completeOld = full(1, 10, false);
    const inc2 = full(2, 10, true);
    const inc3 = full(3, 10, true);
    const inc4 = full(4, 10, true);
    // 2 minutes after inc4 (not a clock-rollback), locked by another tab writing or an AV scanner.
    const lockedConcurrent = fullBackupFolderName(new Date(2026, 11, 4, 10, 2, 0), true);

    const mtime = (day: number, hour: number) => Date.UTC(2026, 11, day, hour, 0, 0);
    const readable = new Map<string, { size: number; lastModified: number }>([
      [completeOld, { size: 1000, lastModified: mtime(1, 10) }],
      [inc2, { size: 1000, lastModified: mtime(2, 10) }],
      [inc3, { size: 1000, lastModified: mtime(3, 10) }],
      [inc4, { size: 1000, lastModified: mtime(4, 10) }],
    ]);

    const folder: DirectoryHandle = {
      name: "backups",
      async getFileHandle(name: string): Promise<LylFileHandle> {
        if (name === lockedConcurrent) throw new DOMException("locked", "NotReadableError");
        const entry = readable.get(name)!;
        return {
          name,
          getFile: async () => new File(["x".repeat(entry.size)], name, { lastModified: entry.lastModified }),
          createWritable: async () => { throw new Error("unused"); },
        };
      },
      async removeEntry() {},
      async *keys() {
        yield completeOld;
        yield inc2;
        yield inc3;
        yield inc4;
        yield lockedConcurrent;
      },
    };

    const { names, empty, modifiedAt } = await folderNames(folder, isFullBackupFolderName);
    const toRemove = fullBackupsToRemove(names, 3, empty, inc4, modifiedAt);
    expect(toRemove).not.toContain(completeOld);
    expect(toRemove).not.toContain(lockedConcurrent);
    expect(toRemove).toEqual([]);
  });
});
