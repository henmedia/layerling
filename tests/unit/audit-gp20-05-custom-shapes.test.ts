// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { getLanguage, setLanguage, t } from "@/lib/i18n";
import { exportLylProject } from "@/lib/lylProject";
import { createMyShapeFolder, listMyShapeFolders, listMyShapes } from "@/lib/myShapes";
import { useCustomShapes, type CustomShapesOptions } from "@/lib/useCustomShapes";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import { horizontalPlacementWorkplane } from "@/lib/placementWorkplane";
import type { ProjectAsset, WorkplaneNote, WorkplaneShape } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function installFakeIndexedDb() {
  const stores = new Map<string, Map<string, unknown>>();
  const ensureStore = (name: string) => {
    let map = stores.get(name);
    if (!map) {
      map = new Map();
      stores.set(name, map);
    }
    return map;
  };
  const makeRequest = <T>(getValue: () => T) => {
    const req = { result: undefined as T, error: null as unknown, onsuccess: null as (() => void) | null, onerror: null as (() => void) | null };
    queueMicrotask(() => {
      try {
        req.result = getValue();
        req.onsuccess?.();
      } catch (err) {
        req.error = err;
        req.onerror?.();
      }
    });
    return req;
  };
  const fakeDb = {
    objectStoreNames: { contains: (name: string) => stores.has(name) },
    createObjectStore: (name: string) => { ensureStore(name); return {}; },
    transaction: (_names: string[], _mode: string) => {
      const tx = {
        error: null as unknown,
        oncomplete: null as (() => void) | null,
        onerror: null as (() => void) | null,
        onabort: null as (() => void) | null,
        objectStore: (name: string) => {
          const map = ensureStore(name);
          return {
            getAll: () => makeRequest(() => [...map.values()]),
            get: (key: string) => makeRequest(() => map.get(key)),
            put: (value: { id: string }) => makeRequest(() => { map.set(value.id, value); return value.id; }),
            delete: (key: string) => makeRequest(() => { map.delete(key); return undefined; }),
          };
        },
      };
      queueMicrotask(() => queueMicrotask(() => tx.oncomplete?.()));
      return tx;
    },
    close: () => {},
  };
  vi.stubGlobal("indexedDB", {
    open: () => {
      const req = {
        result: fakeDb,
        error: null as unknown,
        onupgradeneeded: null as (() => void) | null,
        onsuccess: null as (() => void) | null,
        onerror: null as (() => void) | null,
        onblocked: null as (() => void) | null,
      };
      queueMicrotask(() => {
        req.onupgradeneeded?.();
        req.onsuccess?.();
      });
      return req;
    },
  });
  return stores;
}

const cleanups: Array<() => void> = [];
let originalLanguage = getLanguage();

afterEach(() => {
  while (cleanups.length) cleanups.pop()!();
  setLanguage(originalLanguage);
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function mountHook(overrides: Partial<CustomShapesOptions> = {}) {
  let api!: ReturnType<typeof useCustomShapes>;
  const shapesRef = overrides.shapesRef ?? { current: [] as WorkplaneShape[] };
  const selectedIdsRef = overrides.selectedIdsRef ?? { current: [] as string[] };
  const notesRef = overrides.notesRef ?? { current: [] as WorkplaneNote[] };
  const historyViewStateRef = overrides.historyViewStateRef ?? { current: null as unknown };
  const projectAssetsRef = overrides.projectAssetsRef ?? { current: [] as ProjectAsset[] };
  const workspaceSettingsRef = overrides.workspaceSettingsRef ?? { current: DEFAULT_WORKPLANE_WORKSPACE };
  const snapGridRef = overrides.snapGridRef ?? { current: DEFAULT_SNAP_GRID };
  const projectInfoRef = overrides.projectInfoRef ?? { current: { projectId: "proj-1" as string | null } };
  const placementWorkplaneRef = overrides.placementWorkplaneRef ?? { current: horizontalPlacementWorkplane(0) };

  const options: CustomShapesOptions = {
    sharedProjectsEnabled: false,
    setNotice: vi.fn(),
    commitShapes: vi.fn(),
    setProjectAssets: vi.fn(),
    downloadBlob: vi.fn(async () => undefined),
    shapesRef,
    selectedIdsRef,
    notesRef,
    historyViewStateRef,
    projectAssetsRef,
    workspaceSettingsRef,
    snapGridRef,
    projectInfoRef,
    placementWorkplaneRef,
    ...overrides,
  };

  function Harness() {
    api = useCustomShapes(options);
    return null;
  }

  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  cleanups.push(() => {
    act(() => root.unmount());
    host.remove();
  });
  act(() => root.render(createElement(Harness)));
  return { getApi: () => api, options };
}

describe("audit gp20-05: custom shapes and folder store", () => {
  it("localizes the folder depth limit error instead of throwing hardcoded English", async () => {
    originalLanguage = getLanguage();
    setLanguage("de");
    const { getApi } = mountHook();
    let caught: Error | null = null;
    try {
      await getApi().createShapeFolder("TooDeep", "server", "server-folder:A/B/C");
    } catch (error) {
      caught = error as Error;
    }
    expect(caught).not.toBeNull();
    expect(caught!.message).not.toContain("Folders go 3 levels deep");
    expect(caught!.message).toBe(t("myShapes.folderDepthLimit", { depth: 3 }));
    setLanguage("en");
    expect(t("myShapes.folderDepthLimit", { depth: 3 })).toBe("Folders go 3 levels deep; this one cannot hold another folder");
  });

  it("refuses stale server shape ids in delete, rename, and move instead of falling through to IndexedDB", async () => {
    installFakeIndexedDb();
    const { getApi, options } = mountHook();
    await act(async () => {
      await getApi().refreshMyShapes();
    });
    const staleId = "server:Brackets/Gone.lyl";
    await expect(getApi().deleteMyShapeEntry(staleId)).rejects.toThrow(t("status.myShapeGone"));
    await expect(getApi().renameMyShapeEntry(staleId, "NewName")).rejects.toThrow(t("status.myShapeGone"));
    await expect(getApi().moveMyShapeToFolder(staleId, null)).rejects.toThrow(t("status.myShapeGone"));
    expect(options.setNotice).not.toHaveBeenCalledWith(expect.stringContaining(staleId));
  });

  it("validates all MCP folder path segments before creating any parent folder", async () => {
    installFakeIndexedDb();
    const box: WorkplaneShape = { id: "box-1", name: "Clip", kind: "box", color: "#d41721", x: 0, z: 0, elevation: 0, size: 20, width: 20, depth: 10, height: 6, rotation: 0, locked: false, hidden: false };
    const { getApi } = mountHook({ shapesRef: { current: [box] }, selectedIdsRef: { current: ["box-1"] } });
    await act(async () => {
      await getApi().refreshMyShapes();
    });
    await expect(getApi().runCustomShapeMcp("save_custom_shape", { ids: ["box-1"], name: "Clip", location: "browser", folder: "OrphanParent/.hidden" }))
      .rejects.toThrow(/cannot be a folder name/);
    expect(await listMyShapeFolders()).toEqual([]);
  });

  it("refreshes browser folders before MCP save_custom_shape so an existing folder is reused instead of duplicated", async () => {
    installFakeIndexedDb();
    const box: WorkplaneShape = { id: "box-1", name: "Clip", kind: "box", color: "#d41721", x: 0, z: 0, elevation: 0, size: 20, width: 20, depth: 10, height: 6, rotation: 0, locked: false, hidden: false };
    const { getApi } = mountHook({ shapesRef: { current: [box] }, selectedIdsRef: { current: ["box-1"] } });
    await act(async () => {
      await getApi().refreshMyShapes();
    });
    // Simulate another tab creating "Brackets" directly in IndexedDB after initial mount.
    await createMyShapeFolder("Brackets", null);
    await act(async () => {
      await getApi().runCustomShapeMcp("save_custom_shape", { ids: ["box-1"], name: "Clip", location: "browser", folder: "Brackets" });
    });
    const folders = await listMyShapeFolders();
    expect(folders.filter((f) => f.name === "Brackets")).toHaveLength(1);
  });

  it("rejects non-finite x/z coordinates in MCP insert_custom_shape while keeping valid plate 2+ coordinates", async () => {
    installFakeIndexedDb();
    const box: WorkplaneShape = { id: "box-1", name: "Clip", kind: "box", color: "#d41721", x: 0, z: 0, elevation: 0, size: 20, width: 20, depth: 10, height: 6, rotation: 0, locked: false, hidden: false };
    const { getApi } = mountHook({
      shapesRef: { current: [box] },
      selectedIdsRef: { current: ["box-1"] },
      newShapeOrigin: () => ({ x: 260, y: 0, z: 40 }),
    });
    await act(async () => {
      await getApi().runCustomShapeMcp("save_custom_shape", { ids: ["box-1"], name: "Clip", location: "browser" });
    });
    await expect(getApi().runCustomShapeMcp("insert_custom_shape", { name: "Clip", x: "not-a-number" }))
      .rejects.toThrow("x must be a finite number");
    await expect(getApi().runCustomShapeMcp("insert_custom_shape", { name: "Clip", z: Number.NaN }))
      .rejects.toThrow("z must be a finite number");
    const placed = await getApi().runCustomShapeMcp("insert_custom_shape", { name: "Clip", x: 280 }) as { objects: Array<{ position: { x: number; z: number } }> };
    expect(placed.objects[0].position).toMatchObject({ x: 280, z: 40 });
  });

  it("loads a loose .lyl at top level even when a matching shape exists in a subfolder, and deduplicates shapes with stripped external links", async () => {
    installFakeIndexedDb();
    const box: WorkplaneShape = { id: "box-1", name: "Washer", kind: "box", color: "#d41721", x: 0, z: 0, elevation: 0, size: 20, width: 20, depth: 10, height: 6, rotation: 0, locked: false, hidden: false };
    const ribWithExternalLink: WorkplaneShape = { ...box, id: "rib-1", name: "Rib", supportRibFor: "missing-box" };
    const { getApi } = mountHook({ shapesRef: { current: [box] }, selectedIdsRef: { current: ["box-1"] } });

    // (a) Save "Washer" inside folder "M3", then load loose "Washer.lyl" at top level.
    const folderId = await act(async () => getApi().createShapeFolder("M3", "browser", null));
    await act(async () => {
      await getApi().saveSelectionAsMyShape("Washer", ["box-1"], "browser", folderId);
    });
    const washerBytes = await exportLylProject({
      projectName: "Washer",
      createdAt: 1,
      modifiedAt: 1,
      shapes: [box],
      notes: [],
      history: [],
      historyIndex: 0,
      assets: [],
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      snapGrid: DEFAULT_SNAP_GRID,
      placementElevation: 0,
    });
    const washerFile = { name: "Washer.lyl", arrayBuffer: async () => washerBytes.slice().buffer } as unknown as File;
    await act(async () => {
      await getApi().loadMyShapeFiles([washerFile]);
    });
    const allWashers = (await listMyShapes()).filter((shape) => shape.name === "Washer");
    expect(allWashers).toHaveLength(2);
    expect(allWashers.some((shape) => shape.folderId === folderId)).toBe(true);
    expect(allWashers.some((shape) => !shape.folderId)).toBe(true);

    // (b) Load a .lyl whose shape has an external link twice: second load must be skipped as duplicate.
    const ribBytes = await exportLylProject({
      projectName: "Rib",
      createdAt: 1,
      modifiedAt: 1,
      shapes: [ribWithExternalLink],
      notes: [],
      history: [],
      historyIndex: 0,
      assets: [],
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      snapGrid: DEFAULT_SNAP_GRID,
      placementElevation: 0,
    });
    const ribFile = { name: "Rib.lyl", arrayBuffer: async () => ribBytes.slice().buffer } as unknown as File;
    await act(async () => {
      await getApi().loadMyShapeFiles([ribFile]);
      await getApi().loadMyShapeFiles([ribFile]);
    });
    expect((await listMyShapes()).filter((shape) => shape.name === "Rib")).toHaveLength(1);
  });
});
