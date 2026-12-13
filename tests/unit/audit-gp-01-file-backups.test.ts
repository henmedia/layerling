import { afterEach, describe, expect, it, vi } from "vitest";
import { addFileBackup, deleteFileBackups } from "@/lib/fileBackups";
import type { LylFileHandle } from "@/lib/lylFileAccess";

function inMemoryIndexedDb() {
  const stores: Record<string, Map<string, unknown>> = {
    meta: new Map(),
    bytes: new Map(),
    handles: new Map([["folder", { name: "chosen-backup-folder" }]]),
  };

  const indexedDB = {
    open() {
      const request: { result?: unknown; onsuccess?: () => void } = {};
      queueMicrotask(() => {
        request.result = {
          objectStoreNames: { contains: () => true },
          close: () => undefined,
          transaction(_names: string | string[]) {
            const tx: { oncomplete?: () => void; objectStore: (name: string) => unknown } = {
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
            // Let nested microtasks (getAll -> openCursor -> delete) finish before completing.
            setTimeout(() => tx.oncomplete?.(), 10);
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

function fakeFileHandle(name: string): LylFileHandle {
  const handle: LylFileHandle = {
    name,
    getFile: async () => new File([], name),
    createWritable: async () => ({ write: async () => undefined, close: async () => undefined, abort: async () => undefined }),
    isSameEntry: async (other) => other === handle,
  };
  return handle;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("audit gp-01: fileBackups orphaned file handle pruning", () => {
  it("prunes orphaned file:* handles on deleteFileBackups while keeping active handles and the backup folder", async () => {
    const { indexedDB, stores } = inMemoryIndexedDb();
    vi.stubGlobal("indexedDB", indexedDB);
    vi.stubGlobal("window", { dispatchEvent: () => true });

    const handleA = fakeFileHandle("a.lyl");
    const handleB = fakeFileHandle("b.lyl");

    const first = await addFileBackup({
      kind: "overwrite",
      bytes: new Uint8Array([1, 2, 3, 4]),
      projectId: "p1",
      projectName: "Design A",
      fileName: "a.lyl",
      fileHandle: handleA,
    });
    const second = await addFileBackup({
      kind: "overwrite",
      bytes: new Uint8Array([5, 6, 7, 8]),
      projectId: "p2",
      projectName: "Design B",
      fileName: "b.lyl",
      fileHandle: handleB,
    });

    expect(first.backup).not.toBeNull();
    expect(second.backup).not.toBeNull();
    expect(stores.handles.has(first.backup!.groupKey)).toBe(true);
    expect(stores.handles.has(second.backup!.groupKey)).toBe(true);
    expect(stores.handles.has("folder")).toBe(true);

    await deleteFileBackups([first.backup!.id]);

    expect(stores.handles.has(first.backup!.groupKey)).toBe(false);
    expect(stores.handles.has(second.backup!.groupKey)).toBe(true);
    expect(stores.handles.has("folder")).toBe(true);
  });
});
