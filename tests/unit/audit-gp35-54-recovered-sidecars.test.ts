// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/*
 * Finding 2 (gp35-54): Orphan recovery must only restore sidecars when the browser genuinely lost them,
 * never resurrect sidecars the user cleared while other sidecars or the design list remain, and never write
 * orphaned sidecar keys for a design deleted in another tab while importLylProject is in flight.
 */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const database = vi.hoisted(() => ({ stored: new Map<string, { id: string; revision: number; updatedAt: number; lylPackage: Uint8Array }>() }));
const importHook = vi.hoisted(() => ({ onImport: null as ((projectId: string) => void) | null }));

vi.mock("@/lib/lylProject", async (original) => {
  const actual = await original<typeof import("@/lib/lylProject")>();
  return {
    ...actual,
    importLylProject: async (...args: Parameters<typeof actual.importLylProject>) => {
      const restored = await actual.importLylProject(...args);
      if (restored.sourceProjectId) importHook.onImport?.(restored.sourceProjectId);
      return restored;
    },
  };
});

vi.mock("@/lib/projectShapesDb", async (original) => ({
  ...(await original<object>()),
  openProjectShapesDatabase: async () => ({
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
        put: () => run(() => undefined),
        delete: () => run(() => undefined),
      });
      return transaction;
    },
  }),
}));

import Home from "@/app/page";
import { readCornerRulers } from "@/lib/cornerRulerStore";
import { readDesignDescription } from "@/lib/designDescription";
import { LOST_DESIGNS_RECOVERED_KEY, markDesignsDeleted } from "@/lib/designListStorage";
import { PER_DESIGN_STORAGE_PREFIXES, removeDesignStorage } from "@/lib/designStorageCleanup";
import { readDesignView, readSavedViews, writeDesignView } from "@/lib/designView";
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
  description: "Old draft description", view: view(70), savedViews: [view(10), null, view(30), null], selectionSets: [{ name: "Screws", ids: ["box"] }],
  drawingInfo: { number: "D-17", revision: "C" },
  tapeMeasurements: { points: [{ id: "a", x: 0, y: 0, z: 0 }, { id: "b", x: 5, y: 0, z: 0 }], segments: [{ id: "s", startId: "a", endId: "b" }] },
  cornerRulers: [{ corner: { x: 1, y: 0, z: 2 }, workplane: normalizePlacementWorkplane(undefined), frame: { xAxis: { x: 1, y: 0, z: 0 }, zAxis: { x: 0, y: 0, z: 1 }, normal: { x: 0, y: 1, z: 0 } }, armLengthX: 50, armLengthZ: 50 }],
} as unknown as Partial<Parameters<typeof exportLylProject>[0]>;

let root: Root | null = null;
let host: HTMLElement | null = null;

beforeEach(() => {
  window.localStorage.clear();
  database.stored.clear();
  importHook.onImport = null;
  Object.defineProperty(window, "indexedDB", { configurable: true, value: { open: () => { throw new Error("none"); }, databases: async () => [] } });
  window.matchMedia = vi.fn().mockImplementation((media: string) => ({ matches: false, media, addEventListener: vi.fn(), removeEventListener: vi.fn() })) as unknown as typeof window.matchMedia;
  vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
});

afterEach(() => {
  importHook.onImport = null;
  act(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
  vi.unstubAllGlobals();
  delete (window as { indexedDB?: unknown }).indexedDB;
  window.localStorage.clear();
});

async function mountAndWaitForRecovery() {
  host = document.body.appendChild(document.createElement("div"));
  root = createRoot(host);
  await act(async () => {
    root!.render(createElement(Home));
    await new Promise((done) => setTimeout(done, 50));
  });
  await vi.waitFor(async () => {
    await act(async () => new Promise((done) => setTimeout(done, 20)));
    expect(window.localStorage.getItem(LOST_DESIGNS_RECOVERED_KEY)).not.toBeNull();
  }, 10_000);
  await act(async () => new Promise((done) => setTimeout(done, 30)));
}

describe("Finding 2: orphan recovery sidecars", () => {
  it("does not resurrect cleared sidecars when another sidecar of the design is still present", async () => {
    database.stored.set("cleared", { id: "cleared", revision: 3, updatedAt: 1, lylPackage: await design("cleared", "Holder", beside) });
    // User still has a newer camera view in localStorage and intentionally cleared the other 6 sidecars.
    writeDesignView("cleared", view(99));

    await mountAndWaitForRecovery();

    expect(host!.querySelectorAll(".project-card")).toHaveLength(1);
    expect(readDesignView("cleared")).toEqual(view(99));
    expect(readDesignDescription("cleared")).toBe("");
    expect(readSelectionSets("cleared")).toEqual([]);
    expect(readTape("cleared")).toBeNull();
    expect(readCornerRulers("cleared")).toEqual([]);
    expect(readSavedViews("cleared").every((entry) => entry === null)).toBe(true);
    expect(readDesignDrawingInfo("cleared")).toEqual({ number: "", revision: "" });
  }, 30_000);

  it("does not resurrect a cleared sole sidecar when localStorage still has the project list (#3049)", async () => {
    const otherCard = {
      id: "other", name: "Other", createdAt: 1_700_000_000_500, updatedAt: 1_700_000_100_500, revision: 1, shapes: 1,
      accent: "#123456", thumbnailUrl: null, workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0, folderId: null,
    };
    window.localStorage.setItem("layerling.projects", JSON.stringify([otherCard]));
    database.stored.set("sole", { id: "sole", revision: 3, updatedAt: 1, lylPackage: await design("sole", "Sole", { description: "Cleared note" }) });

    await mountAndWaitForRecovery();

    expect(host!.querySelectorAll(".project-card")).toHaveLength(2);
    expect(readDesignDescription("sole")).toBe("");
  }, 30_000);

  it("writes no orphaned sidecars when another tab deletes the design while importLylProject is running", async () => {
    database.stored.set("race", { id: "race", revision: 3, updatedAt: 1, lylPackage: await design("race", "Race", beside) });
    importHook.onImport = (projectId) => {
      if (projectId === "race") {
        markDesignsDeleted(["race"]);
        removeDesignStorage(["race"]);
      }
    };

    await mountAndWaitForRecovery();

    expect(host!.querySelectorAll(".project-card")).toHaveLength(0);
    for (const prefix of PER_DESIGN_STORAGE_PREFIXES) {
      expect(window.localStorage.getItem(prefix + "race"), prefix).toBeNull();
    }
  }, 30_000);

  it("still restores all 7 sidecars when localStorage was genuinely wiped", async () => {
    database.stored.set("wiped", { id: "wiped", revision: 3, updatedAt: 1, lylPackage: await design("wiped", "Wiped", beside) });

    await mountAndWaitForRecovery();

    expect(host!.querySelectorAll(".project-card")).toHaveLength(1);
    expect(readDesignDescription("wiped")).toBe("Old draft description");
    expect(readDesignView("wiped")).toEqual(view(70));
    expect(readSelectionSets("wiped")).toEqual([{ name: "Screws", ids: ["box"] }]);
    expect(readDesignDrawingInfo("wiped")).toEqual({ number: "D-17", revision: "C" });
    expect(readTape("wiped")).not.toBeNull();
    expect(readCornerRulers("wiped")).toHaveLength(1);
    expect(readSavedViews("wiped").some(Boolean)).toBe(true);
  }, 30_000);
});
