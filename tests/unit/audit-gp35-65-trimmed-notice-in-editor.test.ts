// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

/*
 * Finding 3 (gp35-65): When opening a .lyl file or choosing "Open a copy" trims history on save, the real
 * LayerlingEditor must actually show the trimmed-history notice (and its "Show steps" button) after mount,
 * instead of having it wiped immediately by the editorLanguage effect.
 */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
(globalThis as { ResizeObserver?: unknown }).ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };

const database = vi.hoisted(() => ({
  stored: new Map<string, { id: string; revision: number; updatedAt: number; lylPackage: Uint8Array }>(),
  maxPutBytes: Infinity,
}));

vi.mock("@/components/WorkplaneViewport", async (original) => ({
  ...(await original<object>()),
  WorkplaneViewport: () => null,
}));
vi.mock("@/lib/textFonts", async (original) => ({ ...(await original<object>()), loadTextFonts: async () => undefined }));
vi.mock("@/lib/customFontStore", async (original) => ({ ...(await original<object>()), loadStoredCustomFonts: async () => undefined }));
vi.mock("@/lib/editorMeshCore", async (original) => ({ ...(await original<object>()), getManifoldRuntime: async () => undefined }));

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
            if (record.lylPackage.byteLength > database.maxPutBytes) {
              throw new DOMException("quota exceeded", "QuotaExceededError");
            }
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
import { editorHistoryEntry } from "@/lib/editorHistory";
import { exportLylProject, forgetProjectPackingCaches } from "@/lib/lylProject";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

function structuredMeshPositions(step: number, count = 4_500): number[] {
  const out = new Array<number>(count);
  for (let i = 0; i < count; i += 1) {
    const row = Math.floor(i / 9);
    const col = i % 9;
    out[i] = Math.round((Math.sin(row * 0.13 + step * 0.37) * 5 + Math.cos((row % 37) * 0.29 + col + step) * 2) * 100) / 100;
  }
  return out;
}

const body = (step: number): WorkplaneShape => ({
  id: "body", name: "Body", kind: "mesh", color: "#123456", x: 0, z: 0, size: 20, width: 20, depth: 20, height: 10, rotation: 0,
  importedMesh: { positions: structuredMeshPositions(step), baseWidth: 20, baseDepth: 20, baseHeight: 10, triangleCount: 500, sourceFormat: "json" },
}) as WorkplaneShape;

function packStates(states: WorkplaneShape[][], projectName = "BigDesign") {
  return exportLylProject({
    projectId: "design-1", projectName, createdAt: 1_700_000_000_000, modifiedAt: 1_700_000_100_000,
    shapes: states[states.length - 1], history: states.map((shapes) => editorHistoryEntry(shapes, [])), historyIndex: states.length - 1,
    assets: [], workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0, compressionLevel: 1,
  });
}

function makeFile(bytes: Uint8Array, name: string): File {
  const file = new File([bytes], name);
  Object.defineProperty(file, "arrayBuffer", { value: async () => bytes.slice().buffer, configurable: true });
  return file;
}

let root: Root | null = null;
let host: HTMLElement | null = null;
const saved = { matchMedia: window.matchMedia, fetch: globalThis.fetch };

vi.setConfig({ testTimeout: 60_000 });

beforeAll(async () => {
  await import("@/components/LayerlingEditor");
}, 240_000);

beforeEach(() => {
  window.localStorage.clear();
  window.localStorage.setItem("layerling.lostDesignsLookedFor", "1");
  window.history.replaceState(null, "", "/");
  database.stored.clear();
  database.maxPutBytes = Infinity;
  forgetProjectPackingCaches();
  Element.prototype.scrollTo ??= () => {};
  HTMLCanvasElement.prototype.getContext = (() => null) as never;
  URL.createObjectURL ??= () => "blob:test";
  URL.revokeObjectURL ??= () => {};
  Object.defineProperty(window, "indexedDB", { configurable: true, value: { open: () => { throw new Error("none"); }, databases: async () => [] } });
  window.matchMedia = vi.fn().mockImplementation((media: string) => ({ matches: false, media, addEventListener: vi.fn(), removeEventListener: vi.fn(), addListener: vi.fn(), removeListener: vi.fn() })) as unknown as typeof window.matchMedia;
  globalThis.fetch = vi.fn().mockRejectedValue(new Error("offline")) as unknown as typeof fetch;
});

afterEach(async () => {
  await act(async () => root?.unmount());
  host?.remove();
  root = null;
  host = null;
  database.maxPutBytes = Infinity;
  forgetProjectPackingCaches();
  window.localStorage.clear();
  window.history.replaceState(null, "", "/");
  window.matchMedia = saved.matchMedia;
  globalThis.fetch = saved.fetch;
  delete (window as { indexedDB?: unknown }).indexedDB;
});

async function mountHome() {
  host = document.body.appendChild(document.createElement("div"));
  root = createRoot(host);
  await act(async () => {
    root!.render(createElement(Home));
    await new Promise((done) => setTimeout(done, 80));
  });
}

async function packageAndCap() {
  const states = Array.from({ length: 8 }, (_, step) => [body(step)]);
  const fullBytes = await packStates(states);
  const halfBytes = await packStates(states.slice(4));
  const cap = Math.floor((halfBytes.byteLength + fullBytes.byteLength) / 2);
  return { fullBytes, cap };
}

describe("Finding 3 (gp35-65): trimmed-history notice survives mounting the real LayerlingEditor", () => {
  it("shows the trimmed-history notice and Show steps button in the real editor after opening a .lyl file", async () => {
    const { fullBytes, cap } = await packageAndCap();
    await mountHome();
    database.maxPutBytes = cap;

    const input = host!.querySelector<HTMLInputElement>("input.hidden-file-input[multiple]")!;
    Object.defineProperty(input, "files", { value: [makeFile(fullBytes, "BigDesign.lyl")], configurable: true });
    await act(async () => void input.dispatchEvent(new Event("change", { bubbles: true })));

    await vi.waitFor(async () => {
      await act(async () => new Promise((done) => setTimeout(done, 100)));
      expect(host!.querySelector(".editor-stage.active")).toBeTruthy();
      expect(host!.querySelector(".editor-status-text")?.textContent).toMatch(/4 of 8 history steps/);
    }, 6_000);

    expect(host!.querySelector(".editor-status-action")?.textContent?.trim()).toBe("Show steps");
  });

  it("shows the trimmed-history notice and Show steps button in the real editor after Open a copy", async () => {
    const { fullBytes, cap } = await packageAndCap();
    const existing = {
      id: "design-1", name: "BigDesign", createdAt: 1_700_000_000_000, updatedAt: 1_700_000_100_000,
      revision: 1_700_000_100_000, shapes: 1, accent: "#123456", thumbnailUrl: null,
      workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0, folderId: null,
    };
    window.localStorage.setItem("layerling.projects", JSON.stringify([existing]));
    database.stored.set("design-1", { id: "design-1", revision: 1_700_000_100_000, updatedAt: 1_700_000_100_000, lylPackage: fullBytes });
    await mountHome();
    database.maxPutBytes = cap;

    await vi.waitFor(async () => {
      await act(async () => new Promise((done) => setTimeout(done, 30)));
      expect(host!.querySelector(".project-card .project-menu-trigger")).toBeTruthy();
    }, 5_000);
    const menuBtn = host!.querySelector<HTMLButtonElement>(".project-card .project-menu-trigger")!;
    await act(async () => void menuBtn.click());
    const openCopyItem = Array.from(document.querySelectorAll<HTMLButtonElement>("[role='menuitem']")).find((button) => button.textContent?.trim() === "Open a copy")!;
    expect(openCopyItem).toBeTruthy();
    await act(async () => void openCopyItem.click());

    await vi.waitFor(async () => {
      await act(async () => new Promise((done) => setTimeout(done, 100)));
      expect(host!.querySelector(".editor-stage.active")).toBeTruthy();
      expect(host!.querySelector(".editor-status-text")?.textContent).toMatch(/4 of 8 history steps/);
    }, 6_000);

    expect(host!.querySelector(".editor-status-action")?.textContent?.trim()).toBe("Show steps");
  });
});
