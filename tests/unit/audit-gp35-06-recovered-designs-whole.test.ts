// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/*
 * When the browser loses its small store (localStorage) but not its database, the start page brings every design back from
 * its stored package. What the browser keeps beside a design - its description, saved views, named selections, drawing
 * number, measurements - was in the lost store and in the package, but was not taken from there: the next save packed the
 * design without it, and it was gone for good (check 35, package 06).
 */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const database = vi.hoisted(() => ({ stored: new Map<string, { id: string; revision: number; updatedAt: number; lylPackage: Uint8Array }>() }));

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
import { readDesignDescription, writeDesignDescription } from "@/lib/designDescription";
import { readDesignView, readSavedViews } from "@/lib/designView";
import { readDesignDrawingInfo } from "@/lib/drawingInfo";
import { readPresentationText } from "@/lib/presentationText";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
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
  description: "Holder for the left wall", view: view(70), savedViews: [view(10), null, view(30), null], selectionSets: [{ name: "Screws", ids: ["box"] }],
  drawingInfo: { number: "D-17", revision: "C" },
  presentationText: { on: true, text: "For: Client", color: "#333333", box: "", corner: "topLeft" as const },
  tapeMeasurements: { points: [{ id: "a", x: 0, y: 0, z: 0 }, { id: "b", x: 5, y: 0, z: 0 }], segments: [{ id: "s", startId: "a", endId: "b" }] },
  cornerRulers: [{ corner: { x: 1, y: 0, z: 2 }, workplane: normalizePlacementWorkplane(undefined), frame: { xAxis: { x: 1, y: 0, z: 0 }, zAxis: { x: 0, y: 0, z: 1 }, normal: { x: 0, y: 1, z: 0 } }, armLengthX: 50, armLengthZ: 50 }],
} as unknown as Partial<Parameters<typeof exportLylProject>[0]>;

let root: Root | null = null;
let host: HTMLElement | null = null;

beforeEach(() => {
  window.localStorage.clear();
  database.stored.clear();
  Object.defineProperty(window, "indexedDB", { configurable: true, value: { open: () => { throw new Error("none here"); }, databases: async () => [] } });
  window.matchMedia = vi.fn().mockImplementation((media: string) => ({ matches: false, media, addEventListener: vi.fn(), removeEventListener: vi.fn() })) as unknown as typeof window.matchMedia;
  vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
});
afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
  root = null;
  vi.unstubAllGlobals();
  delete (window as { indexedDB?: unknown }).indexedDB;
  window.localStorage.clear();
});

async function openStartPage() {
  host = document.body.appendChild(document.createElement("div"));
  root = createRoot(host);
  await act(async () => {
    root!.render(createElement(Home));
    await new Promise((done) => setTimeout(done, 60));
  });
  await vi.waitFor(async () => {
    await act(async () => new Promise((done) => setTimeout(done, 20)));
    expect(host!.querySelectorAll(".project-card").length).toBeGreaterThanOrEqual(database.stored.size);
  }, 20_000);
}

describe("designs brought back after the browser lost its small store", () => {
  it("come with what was kept beside them, so the next save still has it", async () => {
    const bytes = await design("lost", "Holder", beside);
    const kept = await importLylProject(bytes);
    database.stored.set("lost", { id: "lost", revision: 3, updatedAt: 1, lylPackage: bytes });
    await openStartPage();

    expect(readDesignDescription("lost")).toBe("Holder for the left wall");
    expect([readDesignView("lost"), readSavedViews("lost"), readSelectionSets("lost"), readDesignDrawingInfo("lost"), readPresentationText("lost")]).toEqual([kept.view, kept.savedViews, kept.selectionSets, kept.drawingInfo, kept.presentationText]);
    expect([readTape("lost"), readCornerRulers("lost")]).toEqual([kept.tapeMeasurements, kept.cornerRulers]);
    // What the editor packs at its first save: it names none of them, they are read from the browser.
    const again = await importLylProject(await design("lost", "Holder"));
    for (const field of ["description", "view", "savedViews", "selectionSets", "drawingInfo", "presentationText", "tapeMeasurements", "cornerRulers"] as const) {
      expect(kept[field], field).toBeTruthy();
      expect(again[field], field).toEqual(kept[field]);
    }
  }, 60_000);

  it("keep what still stands beside them here: it is newer than the package", async () => {
    database.stored.set("lost", { id: "lost", revision: 3, updatedAt: 1, lylPackage: await design("lost", "Holder", beside) });
    writeDesignDescription("lost", "Holder, now for the right wall");
    await openStartPage();
    expect(readDesignDescription("lost")).toBe("Holder, now for the right wall");
    // A remaining sidecar proves localStorage was not wiped: absent sidecars were cleared and stay cleared.
    expect(readSelectionSets("lost")).toEqual([]);
  }, 60_000);
});
