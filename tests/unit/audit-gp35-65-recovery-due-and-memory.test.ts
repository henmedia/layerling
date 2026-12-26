// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/*
 * Finding 1 (gp35-65): If localStorage was wiped and orphan recovery is interrupted after a new design writes
 * layerling.projects (reload/close or a second tab finishing first), the recovered designs must still get all
 * seven sidecars back from their stored packages.
 */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const database = vi.hoisted(() => ({
  stored: new Map<string, { id: string; revision: number; updatedAt: number; lylPackage: Uint8Array }>(),
  failOpen: false,
}));
const importGate = vi.hoisted(() => ({
  calls: [] as Array<{ projectId: string; release: () => void }>,
  hold: false,
}));

vi.mock("@/lib/lylProject", async (original) => {
  const actual = await original<typeof import("@/lib/lylProject")>();
  return {
    ...actual,
    importLylProject: async (...args: Parameters<typeof actual.importLylProject>) => {
      const restored = await actual.importLylProject(...args);
      if (importGate.hold) {
        await new Promise<void>((resolve) => {
          importGate.calls.push({ projectId: restored.sourceProjectId ?? "", release: resolve });
        });
      }
      return restored;
    },
  };
});

vi.mock("@/lib/projectShapesDb", async (original) => ({
  ...(await original<object>()),
  openProjectShapesDatabase: async () => {
    if (database.failOpen) throw new Error("blocked");
    return {
    close() {},
    transaction() {
      let open = 0;
      const transaction: { oncomplete?: () => void; abort: () => void; objectStore: (name: string) => unknown } = { abort() {}, objectStore: () => null };
      const run = (value: () => unknown) => {
        open += 1;
        const request: { result?: unknown; onsuccess?: () => void } = {};
        void Promise.resolve().then(() => {
          request.result = value();
          request.onsuccess?.();
          void Promise.resolve().then(() => { open -= 1; if (open === 0) transaction.oncomplete?.(); });
        });
        return request;
      };
      transaction.objectStore = (name) => ({
        indexNames: { contains: () => false },
        get: (id: string) => run(() => (name === "projectShapes" ? database.stored.get(id) : undefined)),
        getAllKeys: () => run(() => (name === "projectShapes" ? [...database.stored.keys()] : [])),
        getAll: () => run(() => []),
        openCursor: () => run(() => null),
        put: (record: { id: string; revision: number; updatedAt: number; lylPackage: Uint8Array }) => run(() => {
          if (name === "projectShapes") database.stored.set(record.id, record);
        }),
        delete: (id: string) => run(() => {
          if (name === "projectShapes") database.stored.delete(id);
        }),
      });
      return transaction;
    },
  };
  },
}));

vi.mock("@/components/LayerlingEditor", () => ({ LayerlingEditor: () => null }));
vi.mock("@/lib/textFonts", async (original) => ({ ...(await original<object>()), loadTextFonts: async () => undefined }));
vi.mock("@/lib/customFontStore", async (original) => ({ ...(await original<object>()), loadStoredCustomFonts: async () => undefined }));
vi.mock("@/lib/editorMeshCore", async (original) => ({ ...(await original<object>()), getManifoldRuntime: async () => undefined }));

import Home from "@/app/page";
import { readCornerRulers } from "@/lib/cornerRulerStore";
import { readDesignDescription } from "@/lib/designDescription";
import { LOST_DESIGNS_RECOVERED_KEY, LOST_DESIGNS_SIDECARS_DUE_KEY } from "@/lib/designListStorage";
import { readDesignView, readSavedViews } from "@/lib/designView";
import { readDesignDrawingInfo } from "@/lib/drawingInfo";
import { exportLylProject } from "@/lib/lylProject";
import { normalizePlacementWorkplane } from "@/lib/placementWorkplane";
import { readSelectionSets } from "@/lib/selectionSets";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { readTape } from "@/lib/tapeStore";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";

const view = (at: number) => ({ orthographic: false, position: [at, 80, 90], target: [0, 0, 0], up: [0, 1, 0], zoom: 1 }) as NonNullable<ReturnType<typeof readDesignView>>;
const box = { ...makeShapeFromAsset(toolbarShapeAssets.find((asset) => asset.kind === "box")!, { x: 0, z: 0 }, {}), id: "box" };
const design = (projectId: string, projectName: string, more: Partial<Parameters<typeof exportLylProject>[0]> = {}) => exportLylProject({
  projectId, projectName, createdAt: 1_700_000_000_000, modifiedAt: 1_700_000_100_000, shapes: [box], history: [], historyIndex: 0, assets: [],
  workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0, ...more,
});
const beside = {
  description: "Holder for the left wall",
  view: view(70),
  savedViews: [view(10), null, view(30), null],
  selectionSets: [{ name: "Screws", ids: ["box"] }],
  drawingInfo: { number: "D-17", revision: "C" },
  tapeMeasurements: { points: [{ id: "a", x: 0, y: 0, z: 0 }, { id: "b", x: 5, y: 0, z: 0 }], segments: [{ id: "s", startId: "a", endId: "b" }] },
  cornerRulers: [{ corner: { x: 1, y: 0, z: 2 }, workplane: normalizePlacementWorkplane(undefined), frame: { xAxis: { x: 1, y: 0, z: 0 }, zAxis: { x: 0, y: 0, z: 1 }, normal: { x: 0, y: 1, z: 0 } }, armLengthX: 50, armLengthZ: 50 }],
} as unknown as Partial<Parameters<typeof exportLylProject>[0]>;

const mounted: Array<{ root: Root; host: HTMLElement }> = [];

beforeEach(() => {
  window.localStorage.clear();
  window.history.replaceState(null, "", "/");
  database.stored.clear();
  database.failOpen = false;
  importGate.calls.length = 0;
  importGate.hold = false;
  Object.defineProperty(window, "indexedDB", { configurable: true, value: { open: () => { throw new Error("none"); }, databases: async () => [] } });
  window.matchMedia = vi.fn().mockImplementation((media: string) => ({ matches: false, media, addEventListener: vi.fn(), removeEventListener: vi.fn() })) as unknown as typeof window.matchMedia;
  vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
});

afterEach(() => {
  importGate.hold = false;
  while (importGate.calls.length) importGate.calls.pop()!.release();
  while (mounted.length) {
    const item = mounted.pop()!;
    act(() => item.root.unmount());
    item.host.remove();
  }
  vi.unstubAllGlobals();
  delete (window as { indexedDB?: unknown }).indexedDB;
  window.localStorage.clear();
  window.history.replaceState(null, "", "/");
});

async function mountHome() {
  window.history.replaceState(null, "", "/");
  const host = document.body.appendChild(document.createElement("div"));
  const root = createRoot(host);
  const entry = { root, host };
  mounted.push(entry);
  await act(async () => {
    root.render(createElement(Home));
    await new Promise((done) => setTimeout(done, 50));
  });
  return entry;
}

function expectAllSevenSidecars(projectId: string) {
  expect(readDesignDescription(projectId)).toBe("Holder for the left wall");
  expect(readDesignView(projectId)).toEqual(view(70));
  expect(readSavedViews(projectId)).toEqual([view(10), null, view(30), null]);
  expect(readSelectionSets(projectId)).toEqual([{ name: "Screws", ids: ["box"] }]);
  expect(readDesignDrawingInfo(projectId)).toEqual({ number: "D-17", revision: "C" });
  expect(readTape(projectId)).not.toBeNull();
  expect(readCornerRulers(projectId)).toHaveLength(1);
}

describe("Finding 1 (gp35-65): interrupted lost-design recovery keeps sidecars", () => {
  it("restores all seven sidecars on reload after creating a design interrupted the first look", async () => {
    database.stored.set("lost", { id: "lost", revision: 3, updatedAt: 1, lylPackage: await design("lost", "Holder", beside) });
    importGate.hold = true;

    const first = await mountHome();
    await vi.waitFor(async () => {
      await act(async () => new Promise((done) => setTimeout(done, 20)));
      expect(importGate.calls.length).toBe(1);
    }, 10_000);

    // User clicks "Create new 3D design" while recovery is still in flight, which writes layerling.projects.
    const createBtn = Array.from(first.host.querySelectorAll<HTMLButtonElement>("button")).find((button) => /Create new 3D design/i.test(button.textContent ?? ""))!;
    expect(createBtn).toBeTruthy();
    await act(async () => {
      createBtn.click();
      await new Promise((done) => setTimeout(done, 60));
    });
    expect(window.localStorage.getItem("layerling.projects")).not.toBeNull();
    expect(window.localStorage.getItem(LOST_DESIGNS_RECOVERED_KEY)).toBeNull();
    expect(window.localStorage.getItem(LOST_DESIGNS_SIDECARS_DUE_KEY)).not.toBeNull();

    // User closes or reloads before recovery completes.
    act(() => first.root.unmount());
    first.host.remove();
    mounted.pop();
    importGate.hold = false;
    while (importGate.calls.length) importGate.calls.pop()!.release();

    // Second start: layerling.projects already exists, but recovery was still due.
    const second = await mountHome();
    await vi.waitFor(async () => {
      await act(async () => new Promise((done) => setTimeout(done, 20)));
      expect(window.localStorage.getItem(LOST_DESIGNS_RECOVERED_KEY)).not.toBeNull();
      expect(second.host.querySelectorAll(".project-card").length).toBe(2);
    }, 10_000);

    expectAllSevenSidecars("lost");
    expect(window.localStorage.getItem(LOST_DESIGNS_SIDECARS_DUE_KEY)).toBeNull();
  }, 30_000);

  it("restores all seven sidecars when a second tab starts after layerling.projects was written and finishes first", async () => {
    database.stored.set("lost", { id: "lost", revision: 3, updatedAt: 1, lylPackage: await design("lost", "Holder", beside) });
    importGate.hold = true;

    // Tab 1 starts with empty localStorage and starts recovery.
    const tab1 = await mountHome();
    await vi.waitFor(async () => {
      await act(async () => new Promise((done) => setTimeout(done, 20)));
      expect(importGate.calls.length).toBe(1);
    }, 10_000);
    const tab1Release = importGate.calls.shift()!.release;

    // User creates a design in Tab 1 -> writes layerling.projects.
    const createBtn = Array.from(tab1.host.querySelectorAll<HTMLButtonElement>("button")).find((button) => /Create new 3D design/i.test(button.textContent ?? ""))!;
    await act(async () => {
      createBtn.click();
      await new Promise((done) => setTimeout(done, 60));
    });
    expect(window.localStorage.getItem("layerling.projects")).not.toBeNull();

    // Tab 2 starts after layerling.projects exists and finishes recovery BEFORE Tab 1.
    importGate.hold = false;
    const tab2 = await mountHome();
    await vi.waitFor(async () => {
      await act(async () => new Promise((done) => setTimeout(done, 20)));
      expect(window.localStorage.getItem(LOST_DESIGNS_RECOVERED_KEY)).not.toBeNull();
      expect(tab2.host.querySelectorAll(".project-card").length).toBe(2);
    }, 10_000);

    // Tab 1 finishes afterwards.
    await act(async () => {
      tab1Release();
      await new Promise((done) => setTimeout(done, 50));
    });

    expectAllSevenSidecars("lost");
    expect(window.localStorage.getItem(LOST_DESIGNS_SIDECARS_DUE_KEY)).toBeNull();
  }, 30_000);

  it("does not mark recovery done when IndexedDB fails or localStorage refuses layerling.projects, and recovers on retry", async () => {
    database.stored.set("lost", { id: "lost", revision: 3, updatedAt: 1, lylPackage: await design("lost", "Holder", beside) });

    // 1. IndexedDB momentarily blocked/unavailable: must not set LOST_DESIGNS_RECOVERED_KEY.
    database.failOpen = true;
    const blocked = await mountHome();
    await act(async () => new Promise((done) => setTimeout(done, 80)));
    expect(window.localStorage.getItem(LOST_DESIGNS_RECOVERED_KEY)).toBeNull();
    expect(window.localStorage.getItem(LOST_DESIGNS_SIDECARS_DUE_KEY)).not.toBeNull();
    act(() => blocked.root.unmount());
    blocked.host.remove();
    mounted.pop();

    // 2. IndexedDB opens, but localStorage is full when writing layerling.projects: must not set LOST_DESIGNS_RECOVERED_KEY.
    database.failOpen = false;
    const origSetItem = Storage.prototype.setItem;
    const spy = vi.spyOn(Storage.prototype, "setItem").mockImplementation(function (this: Storage, key: string, value: string) {
      if (key === "layerling.projects") throw new DOMException("full", "QuotaExceededError");
      return origSetItem.call(this, key, value);
    });
    const full = await mountHome();
    await act(async () => new Promise((done) => setTimeout(done, 150)));
    expect(window.localStorage.getItem(LOST_DESIGNS_RECOVERED_KEY)).toBeNull();
    expect(window.localStorage.getItem(LOST_DESIGNS_SIDECARS_DUE_KEY)).not.toBeNull();
    act(() => full.root.unmount());
    full.host.remove();
    mounted.pop();
    spy.mockRestore();

    // 3. Space is freed: next start persists the card, keeps all seven sidecars, and marks recovery done.
    const ok = await mountHome();
    await vi.waitFor(async () => {
      await act(async () => new Promise((done) => setTimeout(done, 20)));
      expect(window.localStorage.getItem(LOST_DESIGNS_RECOVERED_KEY)).not.toBeNull();
      expect(ok.host.querySelectorAll(".project-card").length).toBe(1);
    }, 10_000);
    expectAllSevenSidecars("lost");
    expect(window.localStorage.getItem(LOST_DESIGNS_SIDECARS_DUE_KEY)).toBeNull();
    expect(JSON.parse(window.localStorage.getItem("layerling.projects") ?? "[]")).toHaveLength(1);
  }, 30_000);
});
