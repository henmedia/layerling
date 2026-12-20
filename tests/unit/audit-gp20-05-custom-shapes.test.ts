// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { getLanguage, setLanguage, t } from "@/lib/i18n";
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
});
