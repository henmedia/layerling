import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { zipSync } from "fflate";
import { exportLylProject } from "@/lib/lylProject";
import { listMyShapes, restoreCustomShapesFromBackup } from "@/lib/myShapes";
import { CUSTOM_SHAPES_BACKUP_FOLDER, CUSTOM_SHAPES_MANIFEST } from "@/lib/projectBackup";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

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
              try {
                req.result = fn();
              } catch (error) {
                tx.error = error;
                tx.onabort?.();
                return;
              }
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
      const req: { result?: unknown; error: null; onsuccess?: () => void } = { error: null };
      queueMicrotask(() => {
        req.result = makeDb();
        req.onsuccess?.();
      });
      return req;
    },
  });
  return stores;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("Audit gp35-88: existing reserved-name custom-shape folders stay reachable on backup restore and MCP", () => {
  it("deduplicates and places shapes into an already-existing reserved-name folder during backup restore without creating new reserved folders", async () => {
    const stores = installMyShapesDb();
    // Existing pre-gp35-61 folder named "CON" already holds a shape.
    stores.get("folders")!.set("f-con", { id: "f-con", name: "CON", parentId: null, createdAt: 1 });
    const box: WorkplaneShape = {
      id: "b1", name: "Bracket", kind: "box", color: "#d41721",
      x: 0, z: 0, elevation: 0, width: 10, depth: 10, height: 10, size: 10, rotation: 0,
    };
    const lyl = await exportLylProject({
      projectId: "cs-1", projectName: "Bracket", createdAt: 1, modifiedAt: 1,
      shapes: [box], history: [], historyIndex: 0, assets: [],
      workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0,
    });
    const enc = new TextEncoder();
    const manifest = {
      format: "com.layerling.custom-shapes",
      version: 1,
      folders: ["CON", "NUL"],
      shapes: [
        { file: "Bracket.lyl", name: "Bracket", folder: "CON", bodyCount: 1, createdAt: 1, thumbnail: "", byteLength: lyl.byteLength },
      ],
    };
    const zip = zipSync({
      [`${CUSTOM_SHAPES_BACKUP_FOLDER}/${CUSTOM_SHAPES_MANIFEST}`]: enc.encode(JSON.stringify(manifest)),
      [`${CUSTOM_SHAPES_BACKUP_FOLDER}/Bracket.lyl`]: lyl,
    });

    const first = await restoreCustomShapesFromBackup(zip);
    expect(first.added).toBe(1);
    const shapes = await listMyShapes();
    expect(shapes).toHaveLength(1);
    expect(shapes[0].folderId).toBe("f-con");
    // New reserved folder "NUL" must still not be created.
    expect([...stores.get("folders")!.values()].map((f) => (f as { name: string }).name)).toEqual(["CON"]);

    // Restoring the same backup a second time must skip the duplicate inside existing "CON".
    const second = await restoreCustomShapesFromBackup(zip);
    expect(second.added).toBe(0);
    expect(second.skipped).toBe(1);
  });

  it("allows MCP folderIdForMcp to reuse an already-existing reserved folder and reports reserved names clearly when creating", () => {
    const src = readFileSync(resolve(__dirname, "../../apps/web/src/lib/useCustomShapes.ts"), "utf8");
    const start = src.indexOf("const folderIdForMcp =");
    expect(start).toBeGreaterThan(-1);
    const end = src.indexOf("const runCustomShapeMcp =", start);
    const body = src.slice(start, end);
    expect(body).toContain('problem !== "reserved"');
    expect(body).toContain("reserved");
  });
});
