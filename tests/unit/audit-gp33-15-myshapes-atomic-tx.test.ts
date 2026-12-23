import { afterEach, describe, expect, it, vi } from "vitest";
import {
  createMyShapeFolder,
  deleteMyShape,
  deleteMyShapeFolder,
  listMyShapeFolders,
  listMyShapes,
  moveMyShape,
  renameMyShape,
  renameMyShapeFolder,
  saveMyShape,
  type MyShapeMeta,
} from "@/lib/myShapes";

/**
 * Spec-accurate serialized IndexedDB mock: each readwrite transaction runs exclusively
 * until all requests issued inside its callbacks finish, while separate transactions
 * can interleave between open()/close() calls — reproducing real browser IDB concurrency.
 */
function installSerializedMyShapesDb() {
  const stores = new Map<string, Map<string, unknown>>([
    ["meta", new Map()],
    ["packages", new Map()],
    ["folders", new Map()],
  ]);
  let txCount = 0;
  let activeWrite = false;
  const queue: Array<() => void> = [];

  const runSerialized = (mode: string, start: () => void) => {
    const enter = () => {
      if (mode === "readwrite") activeWrite = true;
      start();
    };
    if (activeWrite) queue.push(enter);
    else enter();
  };

  const releaseWrite = (mode: string) => {
    if (mode !== "readwrite") return;
    activeWrite = false;
    while (!activeWrite && queue.length > 0) {
      queue.shift()!();
    }
  };

  const makeDb = () => ({
    objectStoreNames: { contains: (name: string) => stores.has(name) },
    createObjectStore: (name: string) => {
      if (!stores.has(name)) stores.set(name, new Map());
      return {};
    },
    close: () => undefined,
    transaction: (_names: string[], mode: string) => {
      txCount += 1;
      let pending = 0;
      let aborted = false;
      let settled = false;
      const queuedOps: Array<() => void> = [];
      let started = false;
      const finishTx = () => {
        if (settled) return;
        settled = true;
        releaseWrite(mode);
        if (aborted) tx.onabort?.();
        else tx.oncomplete?.();
      };
      const tx: {
        error: unknown;
        oncomplete?: () => void;
        onerror?: () => void;
        onabort?: () => void;
        abort: () => void;
        objectStore: (name: string) => unknown;
      } = {
        error: null,
        abort: () => {
          aborted = true;
          if (pending === 0) queueMicrotask(finishTx);
        },
        objectStore: (name: string) => {
          const map = stores.get(name)!;
          const schedule = <T>(fn: () => T) => {
            pending += 1;
            const req: { result?: T; onsuccess?: () => void } = {};
            const exec = () => {
              queueMicrotask(() => {
                if (!aborted) {
                  req.result = fn();
                  req.onsuccess?.();
                }
                pending -= 1;
                if (pending === 0) queueMicrotask(finishTx);
              });
            };
            if (started) exec();
            else queuedOps.push(exec);
            return req;
          };
          return {
            getAll: () => schedule(() => [...map.values()]),
            get: (key: string) => schedule(() => map.get(key)),
            put: (value: { id: string }) => schedule(() => { map.set(value.id, value); return value.id; }),
            delete: (key: string) => schedule(() => { map.delete(key); return undefined; }),
          };
        },
      };
      queueMicrotask(() => {
        runSerialized(mode, () => {
          started = true;
          const ops = queuedOps.splice(0);
          if (ops.length === 0) queueMicrotask(finishTx);
          else ops.forEach((op) => op());
        });
      });
      return tx;
    },
  });

  vi.stubGlobal("indexedDB", {
    open: () => {
      const req: { result?: unknown; error: null; onsuccess?: () => void; onupgradeneeded?: () => void } = { error: null };
      queueMicrotask(() => {
        req.result = makeDb();
        req.onsuccess?.();
      });
      return req;
    },
  });

  return { stores, getTxCount: () => txCount, resetTxCount: () => { txCount = 0; } };
}

afterEach(() => vi.unstubAllGlobals());

describe("Audit gp33-15: atomic single-transaction mutations in myShapes", () => {
  it("renameMyShape, moveMyShape, renameMyShapeFolder, and deleteMyShapeFolder each use a single transaction and never resurrect deleted shapes or lose concurrent edits", async () => {
    const db = installSerializedMyShapesDb();
    const folder = await createMyShapeFolder("Brackets", null);
    const meta: MyShapeMeta = {
      id: "shape-1",
      name: "Original",
      createdAt: 1_700_000_000_000,
      thumbnail: "",
      bodyCount: 1,
      byteLength: 3,
    };
    await saveMyShape(meta, new Uint8Array([1, 2, 3]));

    // 1. Concurrent rename + move must preserve BOTH edits (neither overwrites the other with a stale snapshot).
    db.resetTxCount();
    await Promise.all([
      renameMyShape("shape-1", "Renamed"),
      moveMyShape("shape-1", folder.id),
    ]);
    expect(db.getTxCount()).toBe(2);
    const afterBoth = (await listMyShapes())[0];
    expect(afterBoth.name).toBe("Renamed");
    expect(afterBoth.folderId).toBe(folder.id);

    // 2. Concurrent delete + rename must NEVER leave an orphaned meta record behind.
    const results = await Promise.allSettled([
      deleteMyShape("shape-1"),
      renameMyShape("shape-1", "Ghost"),
    ]);
    expect(results[0].status).toBe("fulfilled");
    // Either rename ran before delete (and then delete removed both), or delete ran first and rename rejected cleanly.
    expect(await listMyShapes()).toEqual([]);
    expect(db.stores.get("packages")!.size).toBe(0);

    // 3. renameMyShapeFolder runs in a single transaction and rejects on missing folder.
    db.resetTxCount();
    await renameMyShapeFolder(folder.id, "Fasteners");
    expect(db.getTxCount()).toBe(1);
    expect((await listMyShapeFolders())[0].name).toBe("Fasteners");
    await expect(renameMyShapeFolder("missing", "X")).rejects.toThrow("This folder is no longer in the library");
    await expect(renameMyShape("missing", "X")).rejects.toThrow("This shape is no longer in the library");
    await expect(moveMyShape("missing", null)).rejects.toThrow("This shape is no longer in the library");

    // 4. deleteMyShapeFolder runs in a single transaction so a shape saved concurrently into it is never orphaned.
    await saveMyShape({ ...meta, id: "shape-in-folder", folderId: folder.id }, new Uint8Array([9]));
    db.resetTxCount();
    const deletedCount = await deleteMyShapeFolder(folder.id);
    expect(db.getTxCount()).toBe(1);
    expect(deletedCount).toBe(1);
    expect(await listMyShapeFolders()).toEqual([]);
    expect(await listMyShapes()).toEqual([]);
  });
});
