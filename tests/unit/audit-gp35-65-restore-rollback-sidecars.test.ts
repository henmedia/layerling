// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { zipSync } from "fflate";

/*
 * Finding 7 (gp35-65 durability): When restoring a backup replaces an existing design (or refills an empty card)
 * and saving the new bodies fails (e.g. full IndexedDB), all seven existing sidecars in localStorage must be
 * rolled back instead of being wiped/overwritten by the failed restore.
 */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const database = vi.hoisted(() => ({
  stored: new Map<string, { id: string; revision: number; updatedAt: number; lylPackage: Uint8Array }>(),
  failPut: false,
}));

vi.mock("@/components/LayerlingEditor", () => ({ LayerlingEditor: () => null }));
vi.mock("@/lib/textFonts", async (original) => ({ ...(await original<object>()), loadTextFonts: async () => undefined }));
vi.mock("@/lib/customFontStore", async (original) => ({ ...(await original<object>()), loadStoredCustomFonts: async () => undefined }));
vi.mock("@/lib/editorMeshCore", async (original) => ({ ...(await original<object>()), getManifoldRuntime: async () => undefined }));
vi.mock("@/lib/fileBackups", async (original) => ({
  ...(await original<typeof import("@/lib/fileBackups")>()),
  addFileBackup: vi.fn(async () => ({ backup: { id: "snap-1" }, folder: "none" as const })),
}));

vi.mock("@/lib/projectShapesDb", async (original) => ({
  ...(await original<object>()),
  openProjectShapesDatabase: async () => ({
    close() {},
    transaction() {
      let open = 0;
      let aborted = false;
      const transaction: { error?: unknown; oncomplete?: () => void; onerror?: () => void; onabort?: () => void; abort: () => void; objectStore: (name: string) => unknown } = {
        abort() { aborted = true; },
        objectStore: () => null,
      };
      const run = (value: () => unknown) => {
        open += 1;
        const request: { result?: unknown; error?: unknown; onsuccess?: () => void; onerror?: () => void } = {};
        void Promise.resolve().then(() => {
          try {
            request.result = value();
            request.onsuccess?.();
          } catch (error) {
            aborted = true;
            request.error = error;
            transaction.error = error;
            request.onerror?.();
            transaction.onerror?.();
            return;
          }
          void Promise.resolve().then(() => {
            open -= 1;
            if (open === 0 && !aborted) transaction.oncomplete?.();
          });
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
          if (name === "projectShapes") {
            if (database.failPut) throw new DOMException("full", "QuotaExceededError");
            database.stored.set(record.id, record);
          }
        }),
        delete: (id: string) => run(() => {
          if (name === "projectShapes") database.stored.delete(id);
        }),
      });
      return transaction;
    },
  }),
}));

import Home from "@/app/page";
import { readCornerRulers, writeCornerRulers } from "@/lib/cornerRulerStore";
import { readDesignDescription, writeDesignDescription } from "@/lib/designDescription";
import { readDesignView, readSavedViews, writeDesignView, writeSavedViews } from "@/lib/designView";
import { readDesignDrawingInfo, writeDesignDrawingInfo } from "@/lib/drawingInfo";
import { exportLylProject, forgetProjectPackingCaches } from "@/lib/lylProject";
import { normalizePlacementWorkplane } from "@/lib/placementWorkplane";
import { readSelectionSets, writeSelectionSets } from "@/lib/selectionSets";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { readTape, writeTape } from "@/lib/tapeStore";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";

const view = (at: number) => ({ orthographic: false, position: [at, 80, 90], target: [0, 0, 0], up: [0, 1, 0], zoom: 1 }) as NonNullable<ReturnType<typeof readDesignView>>;
const box = (x: number) => ({ ...makeShapeFromAsset(toolbarShapeAssets.find((asset) => asset.kind === "box")!, { x, z: 0 }, {}), id: `box-${x}` });

function makeFile(bytes: Uint8Array, name: string): File {
  const file = new File([bytes], name);
  Object.defineProperty(file, "arrayBuffer", { value: async () => bytes.slice().buffer, configurable: true });
  return file;
}

let root: Root | null = null;
let host: HTMLElement | null = null;
const saved = { matchMedia: window.matchMedia, fetch: globalThis.fetch };

beforeEach(() => {
  window.localStorage.clear();
  window.localStorage.setItem("layerling.lostDesignsLookedFor", "1");
  window.history.replaceState(null, "", "/");
  database.stored.clear();
  database.failPut = false;
  forgetProjectPackingCaches();
  Object.defineProperty(window, "indexedDB", { configurable: true, value: { open: () => { throw new Error("none"); }, databases: async () => [] } });
  window.matchMedia = vi.fn().mockImplementation((media: string) => ({ matches: false, media, addEventListener: vi.fn(), removeEventListener: vi.fn() })) as unknown as typeof window.matchMedia;
  globalThis.fetch = vi.fn().mockRejectedValue(new Error("offline")) as unknown as typeof fetch;
});

afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
  database.failPut = false;
  forgetProjectPackingCaches();
  window.localStorage.clear();
  window.history.replaceState(null, "", "/");
  window.matchMedia = saved.matchMedia;
  globalThis.fetch = saved.fetch;
  delete (window as { indexedDB?: unknown }).indexedDB;
});

describe("Finding 7 (gp35-65 durability): restoreBackup rolls back sidecars if saving fails", () => {
  it("restores all seven existing sidecars when replacing a differing design fails with QuotaExceededError", async () => {
    const createdAt = 1_700_000_000_000;
    const oldBytes = await exportLylProject({
      projectId: "d1", projectName: "Bracket", createdAt, modifiedAt: createdAt + 10_000,
      shapes: [box(0)], history: [], historyIndex: 0, assets: [],
      workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0,
    });
    const newerBackupBytes = await exportLylProject({
      projectId: "d1-backup", projectName: "Bracket", createdAt, modifiedAt: createdAt + 90_000,
      shapes: [box(0), box(30)], history: [], historyIndex: 0, assets: [],
      workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0,
      description: "Backup description",
    });

    const card = {
      id: "d1", name: "Bracket", createdAt, updatedAt: createdAt + 10_000, revision: createdAt + 10_000,
      shapes: 1, accent: "#123456", thumbnailUrl: null,
      workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0, folderId: null,
    };
    window.localStorage.setItem("layerling.projects", JSON.stringify([card]));
    database.stored.set("d1", { id: "d1", revision: createdAt + 10_000, updatedAt: createdAt + 10_000, lylPackage: oldBytes });

    // Populate all 7 existing sidecars on the local design.
    writeDesignDescription("d1", "Current local notes");
    writeDesignView("d1", view(42));
    writeSavedViews("d1", [view(11), null, null, null]);
    writeSelectionSets("d1", [{ name: "Holes", ids: ["box-0"] }]);
    writeDesignDrawingInfo("d1", { number: "DRW-9", revision: "B" });
    writeTape("d1", { points: [{ id: "a", x: 0, y: 0, z: 0 }, { id: "b", x: 10, y: 0, z: 0 }], segments: [{ id: "s", startId: "a", endId: "b" }] });
    writeCornerRulers("d1", [{ corner: { x: 2, y: 0, z: 3 }, workplane: normalizePlacementWorkplane(undefined), frame: { xAxis: { x: 1, y: 0, z: 0 }, zAxis: { x: 0, y: 0, z: 1 }, normal: { x: 0, y: 1, z: 0 } }, armLengthX: 40, armLengthZ: 40 }]);

    host = document.body.appendChild(document.createElement("div"));
    root = createRoot(host);
    await act(async () => {
      root!.render(createElement(Home));
      await new Promise((done) => setTimeout(done, 60));
    });

    // Storage is now full when restore tries to write the replacement.
    database.failPut = true;
    const backupZip = zipSync({ "Bracket.lyl": newerBackupBytes });
    const input = host!.querySelector<HTMLInputElement>("input.hidden-file-input[multiple]")!;
    Object.defineProperty(input, "files", { value: [makeFile(backupZip, "layerling backup 2026-12-26 02-00-00.zip")], configurable: true });
    await act(async () => void input.dispatchEvent(new Event("change", { bubbles: true })));

    await vi.waitFor(async () => {
      await act(async () => new Promise((done) => setTimeout(done, 30)));
      const replaceBtn = Array.from(document.querySelectorAll<HTMLButtonElement>("button")).find((button) => button.textContent?.trim() === "Replace");
      expect(replaceBtn).toBeTruthy();
    }, 10_000);

    const replaceBtn = Array.from(document.querySelectorAll<HTMLButtonElement>("button")).find((button) => button.textContent?.trim() === "Replace")!;
    await act(async () => void replaceBtn.click());

    await vi.waitFor(async () => {
      await act(async () => new Promise((done) => setTimeout(done, 30)));
      expect(host!.querySelector("[role='status']")?.textContent).toMatch(/could not be restored|failed|0 designs/i);
    }, 10_000);

    // Every single one of the existing design's 7 sidecars must remain intact.
    expect(readDesignDescription("d1")).toBe("Current local notes");
    expect(readDesignView("d1")).toEqual(view(42));
    expect(readSavedViews("d1")).toEqual([view(11), null, null, null]);
    expect(readSelectionSets("d1")).toEqual([{ name: "Holes", ids: ["box-0"] }]);
    expect(readDesignDrawingInfo("d1")).toEqual({ number: "DRW-9", revision: "B" });
    expect(readTape("d1")).not.toBeNull();
    expect(readCornerRulers("d1")).toHaveLength(1);
  }, 30_000);
});
