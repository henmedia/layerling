import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { folderBackupName, folderBackupsToRemove, fullBackupFolderName, fullBackupsToRemove } from "@/lib/fileBackupRules";
import { addFileBackup, writeFullBackupIntoFolder } from "@/lib/fileBackups";

/*
 * The copies in the backup folder are told apart by the local time in their names. In the hour the clock is set back in
 * autumn, or after a flight west, a new copy has an earlier time than the ones there: it was written, called written,
 * and removed again at once as the oldest (check 35, package 06).
 */

const files = new Map<string, number>();
const folder = {
  name: "backups",
  async getFileHandle(name: string, options?: { create?: boolean }) {
    if (!files.has(name)) {
      if (!options?.create) throw new DOMException("missing", "NotFoundError");
      files.set(name, 0);
    }
    return {
      name,
      getFile: async () => ({ size: files.get(name) ?? 0 }) as File,
      createWritable: async () => {
        let size = 0;
        return {
          write: async (data: Blob | Uint8Array) => { size = data instanceof Blob ? data.size : data.byteLength; },
          close: async () => void files.set(name, size),
          abort: async () => undefined,
        };
      },
    };
  },
  removeEntry: async (name: string) => void files.delete(name),
  async *keys() { yield* [...files.keys()]; },
};

/** The browser's store: the folder, no backup yet, and no room for one. */
const database = {
  close: () => undefined,
  objectStoreNames: { contains: () => true },
  transaction(_stores: string[], mode: string) {
    const transaction: { error?: unknown; oncomplete?: () => void; onabort?: () => void; objectStore: () => unknown } = {
      objectStore: () => {
        const read = (result: unknown) => {
          const request: { result?: unknown; onsuccess?: () => void } = {};
          queueMicrotask(() => { request.result = result; request.onsuccess?.(); if (mode === "readonly") transaction.oncomplete?.(); });
          return request;
        };
        return { get: () => read(folder), getAll: () => read([]), openCursor: () => read(null), put: () => ({}), delete: () => ({}) };
      },
    };
    if (mode === "readwrite") setTimeout(() => { transaction.error = new DOMException("full", "QuotaExceededError"); transaction.onabort?.(); });
    return transaction;
  },
};

beforeEach(() => {
  files.clear();
  vi.stubGlobal("indexedDB", {
    open: () => {
      const request: { result?: unknown; onsuccess?: () => void } = {};
      queueMicrotask(() => { request.result = database; request.onsuccess?.(); });
      return request;
    },
  });
});
afterEach(() => vi.unstubAllGlobals());

const at = (hour: number, minute = 0, second = 0) => new Date(2026, 9, 25, hour, minute, second);

describe("a copy in the backup folder whose time is earlier than that of the copies there", () => {
  it.each(["snapshot", "overwrite"] as const)("stays, and the older one goes (%s)", async (kind) => {
    const save = (date: Date, text: string) => addFileBackup({ kind, bytes: new TextEncoder().encode(text), projectId: "d", projectName: "Bracket", fileName: "Bracket.lyl", at: date });
    expect((await save(at(2, 50), "before")).folder).toBe("written");
    expect((await save(at(2, 0), "after the clock went back")).folder).toBe("written");
    expect([...files.keys()]).toEqual([folderBackupName("Bracket", at(2, 0), kind)]);
    expect((await save(at(2, 10), "and on")).folder).toBe("written");
    expect([...files.keys()]).toEqual([folderBackupName("Bracket", at(2, 10), kind)]);
  });

  it("stays among the full backups of a flight six hours west, and they are replaced from the oldest on", async () => {
    const zip = new Blob(["designs"]);
    for (const hour of [15, 16, 17]) expect(await writeFullBackupIntoFolder(zip, at(hour))).toBe("written");
    const left: number[][] = [];
    for (const hour of [12, 13, 14, 15]) {
      expect(await writeFullBackupIntoFolder(zip, at(hour, 30))).toBe("written");
      left.push([...files.keys()].map((name) => Number(name.slice(28, 30))));
    }
    expect(left).toEqual([[16, 17, 12], [17, 12, 13], [12, 13, 14], [13, 14, 15]]);
  });
});

describe("which copies go", () => {
  it("the copy another tab wrote a moment later stays, as does the one just written", () => {
    const [mine, other, old] = [at(9, 0, 3), at(9, 0, 8), at(8)].map((date) => folderBackupName("Bracket", date, "snapshot"));
    expect(folderBackupsToRemove([mine, other, old], "Bracket", "snapshot", 1, new Set(), mine)).toEqual([old]);
  });

  it("the last complete full backup is the one last made, whatever its name says", () => {
    const later = [20, 21, 22, 23].map((hour) => fullBackupFolderName(at(hour), false));
    const [complete, before] = [fullBackupFolderName(at(10)), fullBackupFolderName(at(19))];
    expect(fullBackupsToRemove([before, ...later, complete], undefined, new Set(), complete).sort()).toEqual([before, later[0], later[1]]);
  });
});
