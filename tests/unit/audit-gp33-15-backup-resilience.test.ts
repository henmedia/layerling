import { afterEach, describe, expect, it, vi } from "vitest";
import { customShapesBackupEntries, saveMyShape, type MyShapeMeta } from "@/lib/myShapes";
import { packBackup, unpackCustomShapes } from "@/lib/projectBackup";

function installMyShapesDb() {
  const stores = new Map<string, Map<string, unknown>>([
    ["meta", new Map()],
    ["packages", new Map()],
    ["folders", new Map()],
  ]);
  const makeDb = () => ({
    objectStoreNames: { contains: (name: string) => stores.has(name) },
    createObjectStore: (name: string) => {
      if (!stores.has(name)) stores.set(name, new Map());
      return {};
    },
    close: () => undefined,
    transaction: () => {
      let pending = 0;
      const tx: {
        error: unknown;
        oncomplete?: () => void;
        onerror?: () => void;
        onabort?: () => void;
        abort: () => void;
        objectStore: (name: string) => unknown;
      } = {
        error: null,
        abort: () => queueMicrotask(() => tx.onabort?.()),
        objectStore: (name: string) => {
          const map = stores.get(name)!;
          const run = <T>(fn: () => T) => {
            pending += 1;
            const req: { result?: T; onsuccess?: () => void } = {};
            queueMicrotask(() => {
              req.result = fn();
              req.onsuccess?.();
              pending -= 1;
              if (pending === 0) tx.oncomplete?.();
            });
            return req;
          };
          return {
            getAll: () => run(() => [...map.values()]),
            get: (key: string) => run(() => map.get(key)),
            put: (value: { id: string }) => run(() => { map.set(value.id, value); return value.id; }),
            delete: (key: string) => run(() => { map.delete(key); return undefined; }),
          };
        },
      };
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
  return stores;
}

afterEach(() => vi.unstubAllGlobals());

describe("Audit gp33-15: customShapesBackupEntries resilience", () => {
  it("skips a shape whose package record is missing or corrupt instead of dropping all custom shapes", async () => {
    const stores = installMyShapesDb();
    const meta = (id: string, name: string, createdAt: number): MyShapeMeta => ({
      id,
      name,
      createdAt,
      thumbnail: "",
      bodyCount: 1,
      byteLength: 3,
    });
    await saveMyShape(meta("s1", "Healthy One", 1000), new Uint8Array([1, 2, 3]));
    await saveMyShape(meta("s2", "Missing Pkg", 2000), new Uint8Array([4, 5, 6]));
    await saveMyShape(meta("s3", "Corrupt Pkg", 2500), new Uint8Array([7, 8, 9]));
    await saveMyShape(meta("s4", "Healthy Two", 3000), new Uint8Array([10, 11, 12]));

    // Simulate one missing package record and one corrupt non-Uint8Array record.
    stores.get("packages")!.delete("s2");
    stores.get("packages")!.set("s3", { id: "s3", bytes: "not-a-uint8array" });

    const unreadable: string[] = [];
    const entries = await customShapesBackupEntries(unreadable);
    // The ones left out are named, so the notice can say what the backup does not hold.
    expect(unreadable.sort()).toEqual(["Corrupt Pkg", "Missing Pkg"]);
    const unpacked = unpackCustomShapes(packBackup(entries));
    expect(unpacked.entries.map((entry) => entry.name)).toEqual(["Healthy One.lyl", "Healthy Two.lyl"]);
    const manifest = unpacked.manifest as { shapes: Array<{ name: string }> };
    expect(manifest.shapes.map((shape) => shape.name)).toEqual(["Healthy One", "Healthy Two"]);

    // When all shapes are unreadable, returns [] cleanly without throwing.
    stores.get("packages")!.clear();
    expect(await customShapesBackupEntries()).toEqual([]);
  });
});
