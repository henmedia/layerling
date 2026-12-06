import { afterEach, describe, expect, it, vi } from "vitest";
import { addFileBackup, type DirectoryHandle } from "@/lib/fileBackups";
import type { LylFileHandle } from "@/lib/lylFileAccess";

/*
 * Antigravity round 20: when the browser will not keep a backup - its storage full - the backup folder still gets its
 * copy. Older backups in the browser are not cleared to make room (Issue #2411).
 */

function memoryFolder(files: Record<string, number>): DirectoryHandle {
  return {
    name: "backups",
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
            write: async (data: Blob | ArrayBuffer | Uint8Array) => { written = data instanceof Blob ? data.size : data.byteLength; },
            close: async () => { files[name] = written; },
            abort: async () => undefined,
          };
        },
      } as LylFileHandle;
    },
    async removeEntry(name: string) { delete files[name]; },
    async *keys() { for (const name of Object.keys(files)) yield name; },
  };
}

/** Just enough of IndexedDB: no backups yet, `folder` as the chosen folder, and every write refused as full. */
function fullIndexedDb(folder: DirectoryHandle | undefined, deletes: string[]) {
  return {
    open() {
      const request: { result?: unknown; onsuccess?: () => void; onupgradeneeded?: () => void; onerror?: () => void; onblocked?: () => void } = {};
      setTimeout(() => {
        request.result = {
          objectStoreNames: { contains: () => true },
          close: () => undefined,
          transaction(_stores: string[], mode: string) {
            const transaction: { error?: unknown; oncomplete?: () => void; onerror?: () => void; onabort?: () => void; objectStore: () => unknown } = {
              objectStore: () => ({
                getAll() {
                  const read: { result?: unknown; onsuccess?: () => void } = {};
                  setTimeout(() => { read.result = []; read.onsuccess?.(); transaction.oncomplete?.(); });
                  return read;
                },
                get() {
                  const read: { result?: unknown; onsuccess?: () => void } = {};
                  setTimeout(() => { read.result = folder; read.onsuccess?.(); transaction.oncomplete?.(); });
                  return read;
                },
                put() { return {}; },
                delete(id: string) { deletes.push(id); return {}; },
              }),
            };
            if (mode === "readwrite") {
              setTimeout(() => {
                transaction.error = new DOMException("full", "QuotaExceededError");
                transaction.onabort?.();
              });
            }
            return transaction;
          },
        };
        request.onsuccess?.();
      });
      return request;
    },
  };
}

function stubWindow() {
  const storage = new Map<string, string>();
  vi.stubGlobal("window", {
    localStorage: { getItem: (key: string) => storage.get(key) ?? null, setItem: (key: string, value: string) => storage.set(key, value) },
    dispatchEvent: () => true,
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("a backup when the browser's storage is full", () => {
  it("still goes into the backup folder", async () => {
    stubWindow();
    const files: Record<string, number> = {};
    const deletes: string[] = [];
    vi.stubGlobal("indexedDB", fullIndexedDb(memoryFolder(files), deletes));
    const result = await addFileBackup({ kind: "snapshot", bytes: new TextEncoder().encode("design"), projectId: "p1", projectName: "Bracket" });
    expect(result).toEqual({ backup: null, folder: "written" });
    expect(Object.keys(files)).toHaveLength(1);
    expect(Object.values(files)[0]).toBe(6);
    expect(deletes).toEqual([]);
  });

  it("fails as before without a backup folder", async () => {
    stubWindow();
    vi.stubGlobal("indexedDB", fullIndexedDb(undefined, []));
    await expect(addFileBackup({ kind: "snapshot", bytes: new TextEncoder().encode("design"), projectId: "p1", projectName: "Bracket" })).rejects.toThrow("full");
  });
});
