import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { folderBackupName, folderBackupsToRemove, fullBackupFolderName, fullBackupsToRemove } from "@/lib/fileBackupRules";
import { writeFullBackupIntoFolder } from "@/lib/fileBackups";

/*
 * Finding 5 (gp35-54): On a 1 h autumn DST fallback (03:00 -> 02:00), UTC File.lastModified distinguishes
 * pre-fallback 02:30 from post-fallback 02:05 so the oldest backup (00:30) is removed instead of the newest
 * pre-fallback backup (02:30).
 */

const at = (hour: number, minute = 0, second = 0) => new Date(2026, 9, 25, hour, minute, second);

describe("Finding 5: DST fallback ordering uses UTC File.lastModified when available", () => {
  it("fullBackupsToRemove drops oldest 00:30 instead of pre-fallback 02:30 when UTC mtimes are given", () => {
    const f0030 = fullBackupFolderName(at(0, 30));
    const f0130 = fullBackupFolderName(at(1, 30));
    const f0230 = fullBackupFolderName(at(2, 30));
    const f0205 = fullBackupFolderName(at(2, 5));
    // Monotonic UTC timestamps across a 03:00 CEST -> 02:00 CET autumn fallback:
    const baseUtc = Date.UTC(2026, 9, 24, 22, 30, 0);
    const modifiedAt = new Map<string, number>([
      [f0030, baseUtc],
      [f0130, baseUtc + 60 * 60_000],
      [f0230, baseUtc + 120 * 60_000],
      [f0205, baseUtc + 155 * 60_000],
    ]);

    expect(fullBackupsToRemove([f0030, f0130, f0230, f0205], 3, new Set(), f0205, modifiedAt)).toEqual([f0030]);
  });

  it("folderBackupsToRemove drops oldest 01:30 instead of pre-fallback 02:30 when keep=2 and UTC mtimes are given", () => {
    const f0130 = folderBackupName("Bracket", at(1, 30), "overwrite");
    const f0230 = folderBackupName("Bracket", at(2, 30), "overwrite");
    const f0205 = folderBackupName("Bracket", at(2, 5), "overwrite");
    const baseUtc = Date.UTC(2026, 9, 24, 23, 30, 0);
    const modifiedAt = new Map<string, number>([
      [f0130, baseUtc],
      [f0230, baseUtc + 60 * 60_000],
      [f0205, baseUtc + 95 * 60_000],
    ]);

    expect(folderBackupsToRemove([f0130, f0230, f0205], "Bracket", "overwrite", 2, new Set(), f0205, modifiedAt)).toEqual([f0130]);
  });

  it("still keeps written and removes older files when OS UTC clock itself jumped backward", () => {
    const f15 = fullBackupFolderName(at(15, 0));
    const f16 = fullBackupFolderName(at(16, 0));
    const f17 = fullBackupFolderName(at(17, 0));
    const f1505 = fullBackupFolderName(at(15, 5));
    const modifiedAt = new Map<string, number>([
      [f15, Date.UTC(2026, 9, 25, 15, 0, 0)],
      [f16, Date.UTC(2026, 9, 25, 16, 0, 0)],
      [f17, Date.UTC(2026, 9, 25, 17, 0, 0)],
      [f1505, Date.UTC(2026, 9, 25, 15, 5, 0)],
    ]);
    const removed = fullBackupsToRemove([f15, f16, f17, f1505], 3, new Set(), f1505, modifiedAt);
    expect(removed).not.toContain(f1505);
    expect(removed).toHaveLength(1);
  });
});

describe("Finding 5: writeFullBackupIntoFolder passes File.lastModified to pruning", () => {
  const files = new Map<string, { size: number; lastModified: number }>();
  let clockUtc = Date.UTC(2026, 9, 24, 22, 30, 0);

  const folder = {
    name: "backups",
    async getFileHandle(name: string, options?: { create?: boolean }) {
      if (!files.has(name)) {
        if (!options?.create) throw new DOMException("missing", "NotFoundError");
        files.set(name, { size: 0, lastModified: clockUtc });
      }
      return {
        name,
        getFile: async () => ({ size: files.get(name)?.size ?? 0, lastModified: files.get(name)?.lastModified ?? 0 }) as File,
        createWritable: async () => {
          let size = 0;
          return {
            write: async (data: Blob | Uint8Array) => { size = data instanceof Blob ? data.size : data.byteLength; },
            close: async () => void files.set(name, { size, lastModified: clockUtc }),
            abort: async () => undefined,
          };
        },
      };
    },
    removeEntry: async (name: string) => void files.delete(name),
    async *keys() { yield* [...files.keys()]; },
  };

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
    clockUtc = Date.UTC(2026, 9, 24, 22, 30, 0);
    vi.stubGlobal("indexedDB", {
      open: () => {
        const request: { result?: unknown; onsuccess?: () => void } = {};
        queueMicrotask(() => { request.result = database; request.onsuccess?.(); });
        return request;
      },
    });
  });

  afterEach(() => vi.unstubAllGlobals());

  it("keeps 01:30, 02:30 and 02:05 across a 1 h DST fallback and removes oldest 00:30", async () => {
    const zip = new Blob(["designs"]);
    clockUtc = Date.UTC(2026, 9, 24, 22, 30, 0);
    expect(await writeFullBackupIntoFolder(zip, at(0, 30))).toBe("written");
    clockUtc = Date.UTC(2026, 9, 24, 23, 30, 0);
    expect(await writeFullBackupIntoFolder(zip, at(1, 30))).toBe("written");
    clockUtc = Date.UTC(2026, 9, 25, 0, 30, 0);
    expect(await writeFullBackupIntoFolder(zip, at(2, 30))).toBe("written");
    // Autumn DST fallback 03:00 CEST -> 02:00 CET: local time is 02:05, UTC moved forward 35 min.
    clockUtc = Date.UTC(2026, 9, 25, 1, 5, 0);
    expect(await writeFullBackupIntoFolder(zip, at(2, 5))).toBe("written");

    expect([...files.keys()].sort()).toEqual([
      fullBackupFolderName(at(1, 30)),
      fullBackupFolderName(at(2, 5)),
      fullBackupFolderName(at(2, 30)),
    ].sort());
  });
});
