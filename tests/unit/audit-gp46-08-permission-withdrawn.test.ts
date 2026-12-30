import { readFileSync } from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { addFileBackup, writeFullBackupIntoFolder, type DirectoryHandle } from "@/lib/fileBackups";
import { ensureLylFileWritable, type LylFileHandle } from "@/lib/lylFileAccess";

function createInMemoryIndexedDb(folder: DirectoryHandle) {
  const stores: Record<string, Map<string, unknown>> = {
    meta: new Map(),
    bytes: new Map(),
    handles: new Map([["folder", folder]]),
  };
  return {
    open() {
      const request: { result?: unknown; onsuccess?: () => void } = {};
      queueMicrotask(() => {
        request.result = {
          objectStoreNames: { contains: () => true },
          close: () => undefined,
          transaction(storeNames: string | string[], mode: string) {
            const names = Array.isArray(storeNames) ? storeNames : [storeNames];
            const tx: {
              error?: unknown;
              oncomplete?: () => void;
              onabort?: () => void;
              objectStore: (name: string) => unknown;
            } = {
              objectStore(name: string) {
                const map = stores[name];
                return {
                  get: (key: string) => {
                    const req: { result?: unknown; onsuccess?: () => void } = {};
                    queueMicrotask(() => {
                      req.result = map.get(key);
                      req.onsuccess?.();
                    });
                    return req;
                  },
                  getAll: () => {
                    const req: { result?: unknown; onsuccess?: () => void } = {};
                    queueMicrotask(() => {
                      req.result = [...map.values()];
                      req.onsuccess?.();
                    });
                    return req;
                  },
                  openCursor: () => {
                    const req: { result?: unknown; onsuccess?: () => void } = {};
                    queueMicrotask(() => {
                      req.result = null;
                      req.onsuccess?.();
                    });
                    return req;
                  },
                  put: () => ({}),
                  delete: () => ({}),
                };
              },
            };
            void names;
            void mode;
            setTimeout(() => tx.oncomplete?.(), 2);
            return tx;
          },
        };
        request.onsuccess?.();
      });
      return request;
    },
  };
}

describe("Audit gp46-08: withdrawn file or backup folder permission is reported as noPermission, not fallback/failed", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("ensureLylFileWritable returns false instead of throwing when queryPermission or requestPermission rejects", async () => {
    const staleHandle = {
      name: "part.lyl",
      getFile: async () => new File([], "part.lyl"),
      createWritable: async () => { throw new Error("unused"); },
      queryPermission: async () => {
        throw new DOMException("stale handle", "InvalidStateError");
      },
    } as LylFileHandle;
    await expect(ensureLylFileWritable(staleHandle)).resolves.toBe(false);

    const revokedHandle = {
      name: "part.lyl",
      getFile: async () => new File([], "part.lyl"),
      createWritable: async () => { throw new Error("unused"); },
      queryPermission: async () => "prompt",
      requestPermission: async () => {
        throw new DOMException("permission denied", "NotAllowedError");
      },
    } as LylFileHandle;
    await expect(ensureLylFileWritable(revokedHandle)).resolves.toBe(false);
  });

  it("writeIntoBackupFolder and writeFullBackupIntoFolder return noPermission when permission is revoked mid-write", async () => {
    vi.stubGlobal("window", {
      localStorage: { getItem: () => null, setItem: () => undefined },
      dispatchEvent: () => true,
    });
    const folder: DirectoryHandle = {
      name: "backups",
      queryPermission: async () => "granted",
      getFileHandle: async () => {
        throw new DOMException("permission withdrawn", "NotAllowedError");
      },
      removeEntry: async () => undefined,
    };
    vi.stubGlobal("indexedDB", createInMemoryIndexedDb(folder));

    const single = await addFileBackup({
      kind: "snapshot",
      bytes: new TextEncoder().encode("design"),
      projectId: "p1",
      projectName: "Part",
      at: new Date(2026, 11, 20, 12, 0, 0),
    });
    expect(single.folder).toBe("noPermission");

    const full = await writeFullBackupIntoFolder(new Blob(["zip"]), new Date(2026, 11, 20, 12, 5, 0));
    expect(full).toBe("noPermission");
  });

  it("backupAllIntoFolder refreshes backupFolderState and clears retry throttle on noPermission", () => {
    const page = readFileSync(path.resolve(__dirname, "../../apps/web/src/app/page.tsx"), "utf8");
    const start = page.indexOf("const outcome = await writeFullBackupIntoFolder(");
    expect(start).toBeGreaterThan(-1);
    const block = page.slice(start, page.indexOf("} catch {", start));
    expect(block).toContain('outcome === "noPermission"');
    expect(block).toContain("backupFolderState()");
    expect(block).toContain("autoBackupTriedRef.current = 0");
    expect(block).toContain('setFolderBackupFailed(outcome === "failed")');
  });
});
