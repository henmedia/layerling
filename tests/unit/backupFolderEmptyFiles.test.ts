import { describe, expect, it } from "vitest";
import { folderNames, writeBackupFile, type DirectoryHandle } from "@/lib/fileBackups";
import { folderBackupsToRemove, fullBackupsToRemove, isFolderBackupOf, isFullBackupFolderName } from "@/lib/fileBackupRules";
import type { LylFileHandle } from "@/lib/lylFileAccess";

/*
 * Review of #2396: a write into the backup folder that fails or never ends leaves the file it created behind, empty.
 * Such a file must not take one of the places kept, or the next good write pushes a good backup out.
 */

/** A folder in memory; `failWrites` makes every write throw after the file was created, as a full drive does. */
function memoryFolder(files: Record<string, number>, failWrites = false): DirectoryHandle & { files: Record<string, number> } {
  const folder = {
    name: "backups",
    files,
    async getFileHandle(name: string, options?: { create?: boolean }): Promise<LylFileHandle> {
      if (!(name in files)) {
        if (!options?.create) throw new DOMException("missing", "NotFoundError");
        files[name] = 0;
      }
      return {
        name,
        getFile: async () => ({ size: files[name] }) as File,
        createWritable: async () => {
          let written = 0;
          return {
            write: async (data: Blob | ArrayBuffer | Uint8Array) => {
              if (failWrites) throw new DOMException("full", "QuotaExceededError");
              written = data instanceof Blob ? data.size : data.byteLength;
            },
            close: async () => {
              files[name] = written;
            },
            abort: async () => undefined,
          };
        },
      };
    },
    async removeEntry(name: string) {
      delete files[name];
    },
    async *keys() {
      for (const name of Object.keys(files)) yield name;
    },
  };
  return folder;
}

const full = (stamp: string) => `layerling backup ${stamp}.zip`;

describe("empty files in the backup folder", () => {
  it("takes the file out again when its write fails", async () => {
    const folder = memoryFolder({}, true);
    await expect(writeBackupFile(folder, full("2026-12-04 10-00-00"), new Blob(["zip"]))).rejects.toThrow();
    expect(folder.files).toEqual({});
  });

  it("keeps a good file of the same name when a write over it fails", async () => {
    const folder = memoryFolder({ [full("2026-12-04 10-00-00")]: 10 }, true);
    await expect(writeBackupFile(folder, full("2026-12-04 10-00-00"), new Blob(["zip"]))).rejects.toThrow();
    expect(folder.files).toEqual({ [full("2026-12-04 10-00-00")]: 10 });
  });

  it("never writes an empty backup", async () => {
    const folder = memoryFolder({});
    await expect(writeBackupFile(folder, full("2026-12-04 10-00-00"), new Blob([]))).rejects.toThrow();
    await expect(writeBackupFile(folder, "Bracket 2026-12-04 10-00-00.lyl", new Uint8Array())).rejects.toThrow();
    expect(folder.files).toEqual({});
    await writeBackupFile(folder, full("2026-12-04 11-00-00"), new Blob(["zip"]));
    expect(folder.files).toEqual({ [full("2026-12-04 11-00-00")]: 3 });
  });

  it("does not count empty full backups among the three kept", async () => {
    const folder = memoryFolder({
      [full("2026-12-04 08-00-00")]: 10,
      [full("2026-12-04 09-00-00")]: 10,
      [full("2026-12-04 10-00-00")]: 0,
      [full("2026-12-04 11-00-00")]: 0,
      [full("2026-12-04 12-00-00")]: 10,
      "notes.txt": 0,
    });
    const { names, empty } = await folderNames(folder, isFullBackupFolderName);
    expect([...empty].sort()).toEqual([full("2026-12-04 10-00-00"), full("2026-12-04 11-00-00")]);
    // Three good ones: nothing goes, and before this the two empty ones would have pushed out the two oldest good ones.
    expect(fullBackupsToRemove(names, 3, empty)).toEqual([]);
    expect(fullBackupsToRemove(names, 3).sort()).toEqual([full("2026-12-04 08-00-00"), full("2026-12-04 09-00-00")]);
  });

  it("does not count empty copies of a design among the ones kept", async () => {
    const folder = memoryFolder({
      "Bracket 2026-12-04 08-00-00 auto.lyl": 5,
      "Bracket 2026-12-04 09-00-00 auto.lyl": 0,
      "Bracket 2026-12-04 10-00-00 auto.lyl": 5,
      "Other 2026-12-04 10-00-00 auto.lyl": 0,
    });
    const { names, empty } = await folderNames(folder, (name) => isFolderBackupOf(name, "Bracket", "snapshot"));
    expect([...empty]).toEqual(["Bracket 2026-12-04 09-00-00 auto.lyl"]);
    expect(folderBackupsToRemove(names, "Bracket", "snapshot", 1, empty)).toEqual(["Bracket 2026-12-04 08-00-00 auto.lyl"]);
    expect(folderBackupsToRemove(names, "Bracket", "snapshot", 2, empty)).toEqual([]);
  });
});

describe("a backup by hand beside the hourly one", () => {
  it("does not start while the hourly backup into the folder packs or writes (#887)", async () => {
    const { readFileSync } = await import("node:fs");
    const { join } = await import("node:path");
    const page = readFileSync(join(process.cwd(), "apps/web/src/app/page.tsx"), "utf8");
    const guard = page.slice(page.indexOf("const oneBackupAtATime"), page.indexOf("const handOverBackup"));
    expect(guard).toContain("autoBackupRunningRef.current");
    expect(guard).toContain('t("notice.autoBackupRunning")');
    // And the hourly one does not start beside a backup by hand.
    const hourly = page.slice(page.indexOf("const backupAllIntoFolder"), page.indexOf("const chooseBackupFolderNow"));
    expect(hourly).toContain("if (autoBackupRunningRef.current || backupBusyRef.current) return;");
  });
});
