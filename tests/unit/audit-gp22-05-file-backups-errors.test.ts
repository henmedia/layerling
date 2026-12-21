import { afterEach, describe, expect, it, vi } from "vitest";
import {
  addFileBackup,
  allowBackupFolder,
  backupFolderState,
  chooseBackupFolder,
  deleteAllFileBackups,
  listFileBackups,
  pickBackupFromFolder,
  readFileBackupSettings,
  thumbnailOfPackage,
  writeFileBackupSettings,
  writeFullBackupIntoFolder,
  type DirectoryHandle,
} from "@/lib/fileBackups";
import type { LylFileHandle } from "@/lib/lylFileAccess";

function createInMemoryIndexedDb(options: {
  folder?: DirectoryHandle;
  failReadonlyHandlesOnce?: boolean;
  failReadwrite?: boolean;
} = {}) {
  const stores: Record<string, Map<string, unknown>> = {
    meta: new Map(),
    bytes: new Map(),
    handles: new Map(),
  };
  if (options.folder) stores.handles.set("folder", options.folder);
  let readonlyHandlesFailsLeft = options.failReadonlyHandlesOnce ? 1 : 0;

  const indexedDB = {
    open() {
      const request: { result?: unknown; onsuccess?: () => void; onerror?: () => void } = {};
      queueMicrotask(() => {
        request.result = {
          objectStoreNames: { contains: () => true },
          close: () => undefined,
          transaction(storeNames: string | string[], mode: string) {
            const names = Array.isArray(storeNames) ? storeNames : [storeNames];
            const tx: {
              error?: unknown;
              oncomplete?: () => void;
              onerror?: () => void;
              onabort?: () => void;
              objectStore: (name: string) => unknown;
            } = {
              objectStore(name: string) {
                const map = stores[name];
                return {
                  getAll() {
                    const req: { result?: unknown; onsuccess?: () => void } = {};
                    queueMicrotask(() => {
                      req.result = [...map.values()];
                      req.onsuccess?.();
                    });
                    return req;
                  },
                  get(key: string) {
                    const req: { result?: unknown; onsuccess?: () => void } = {};
                    queueMicrotask(() => {
                      req.result = map.get(key);
                      req.onsuccess?.();
                    });
                    return req;
                  },
                  put(value: unknown, key?: string) {
                    const resolvedKey = key ?? (value as { id: string }).id;
                    map.set(resolvedKey, value);
                    return {};
                  },
                  delete(key: string) {
                    map.delete(key);
                    return {};
                  },
                  clear() {
                    map.clear();
                    return {};
                  },
                  openCursor() {
                    const req: { result?: unknown; onsuccess?: () => void } = {};
                    const entries = [...map.entries()];
                    let index = 0;
                    const step = () => {
                      queueMicrotask(() => {
                        if (index >= entries.length) {
                          req.result = null;
                          req.onsuccess?.();
                          return;
                        }
                        const [key, value] = entries[index++];
                        req.result = {
                          key,
                          value,
                          delete: () => { map.delete(key); },
                          continue: step,
                        };
                        req.onsuccess?.();
                      });
                    };
                    step();
                    return req;
                  },
                };
              },
            };
            if (mode === "readonly" && names.includes("handles") && readonlyHandlesFailsLeft > 0) {
              readonlyHandlesFailsLeft -= 1;
              setTimeout(() => {
                tx.error = new Error("transient handles read error");
                tx.onerror?.();
              }, 1);
            } else if (mode === "readwrite" && options.failReadwrite) {
              setTimeout(() => {
                tx.error = new DOMException("full", "QuotaExceededError");
                tx.onabort?.();
              }, 1);
            } else {
              setTimeout(() => tx.oncomplete?.(), 5);
            }
            return tx;
          },
        };
        request.onsuccess?.();
      });
      return request;
    },
  };

  return { indexedDB, stores };
}

function memoryFolder(files: Record<string, number>, overrides: Partial<DirectoryHandle> = {}): DirectoryHandle {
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
            write: async (data: Blob | ArrayBuffer | Uint8Array) => {
              written = data instanceof Blob ? data.size : data.byteLength;
            },
            close: async () => {
              files[name] = written;
            },
            abort: async () => undefined,
          };
        },
      } as LylFileHandle;
    },
    async removeEntry(name: string) {
      delete files[name];
    },
    async *keys() {
      for (const name of Object.keys(files)) yield name;
    },
    ...overrides,
  };
}

function stubWindow(extra: Record<string, unknown> = {}) {
  const storage = new Map<string, string>();
  vi.stubGlobal("window", {
    localStorage: {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => storage.set(key, value),
    },
    dispatchEvent: () => true,
    ...extra,
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("audit gp22-05: fileBackups error paths", () => {
  it("allowBackupFolder returns false instead of rejecting when queryPermission or requestPermission throws", async () => {
    stubWindow();
    const folder = memoryFolder({}, {
      queryPermission: async () => {
        throw new DOMException("stale handle", "InvalidStateError");
      },
    });
    const { indexedDB } = createInMemoryIndexedDb({ folder });
    vi.stubGlobal("indexedDB", indexedDB);
    await expect(allowBackupFolder()).resolves.toBe(false);

    const folder2 = memoryFolder({}, {
      queryPermission: async () => "prompt",
      requestPermission: async () => {
        throw new DOMException("user activation required", "NotAllowedError");
      },
    });
    const db2 = createInMemoryIndexedDb({ folder: folder2 });
    vi.stubGlobal("indexedDB", db2.indexedDB);
    await expect(allowBackupFolder()).resolves.toBe(false);
  });

  it("writeIntoBackupFolder and writeFullBackupIntoFolder still return written when pruning throws after writing", async () => {
    stubWindow();
    const files: Record<string, number> = {};
    const folder = memoryFolder(files, {
      async *keys(): AsyncIterable<string> {
        throw new Error("directory enumeration failed");
      },
    });
    const { indexedDB } = createInMemoryIndexedDb({ folder, failReadwrite: true });
    vi.stubGlobal("indexedDB", indexedDB);

    const single = await addFileBackup({
      kind: "snapshot",
      bytes: new TextEncoder().encode("design-data"),
      projectId: "p1",
      projectName: "Part",
      at: new Date(2026, 11, 20, 12, 0, 0),
    });
    expect(single).toEqual({ backup: null, folder: "written" });
    expect(Object.keys(files)).toHaveLength(1);

    const full = await writeFullBackupIntoFolder(new Blob(["zip-bytes"]), new Date(2026, 11, 20, 12, 5, 0));
    expect(full).toBe("written");
    expect(Object.keys(files)).toHaveLength(2);
  });

  it("deleteAllFileBackups keeps the chosen backup folder atomically even if a prior readonly read would fail", async () => {
    stubWindow();
    const folder = memoryFolder({});
    const { indexedDB, stores } = createInMemoryIndexedDb({ folder, failReadonlyHandlesOnce: true });
    stores.meta.set("b1", { id: "b1", createdAt: 1, size: 4 });
    stores.bytes.set("b1", new Uint8Array([1, 2, 3, 4]));
    stores.handles.set("file:group-1", { name: "a.lyl" });
    vi.stubGlobal("indexedDB", indexedDB);

    await deleteAllFileBackups();

    expect(stores.meta.size).toBe(0);
    expect(stores.bytes.size).toBe(0);
    expect(stores.handles.has("file:group-1")).toBe(false);
    expect(stores.handles.get("folder")).toBe(folder);
  });

  it("pins safe fallbacks on missing/corrupt storage, invalid ZIP thumbnail, and picker errors", async () => {
    vi.stubGlobal("window", {
      localStorage: {
        getItem: () => "{not-json",
        setItem: () => { throw new Error("quota"); },
      },
      dispatchEvent: () => true,
    });
    const settings = readFileBackupSettings();
    expect(settings.snapshotMinutes).toBeGreaterThan(0);
    expect(() => writeFileBackupSettings(settings)).not.toThrow();

    vi.stubGlobal("indexedDB", undefined);
    expect(await listFileBackups()).toEqual([]);
    expect(await backupFolderState()).toBeNull();
    expect(await thumbnailOfPackage(new Uint8Array([1, 2, 3]))).toBeNull();

    vi.stubGlobal("window", {
      showDirectoryPicker: async () => { throw new DOMException("cancelled", "AbortError"); },
      showOpenFilePicker: async () => { throw new DOMException("cancelled", "AbortError"); },
      dispatchEvent: () => true,
    });
    expect(await chooseBackupFolder()).toBeNull();
    expect(await pickBackupFromFolder()).toBe("unavailable");
  });
});
