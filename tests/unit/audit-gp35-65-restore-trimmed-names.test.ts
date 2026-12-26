// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { zipSync } from "fflate";

/*
 * Finding 5 (gp35-65): When restoring a backup trims history on one or more designs, the notice must name
 * each affected design in front of the trimmed-history message.
 */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const database = vi.hoisted(() => ({
  stored: new Map<string, { id: string; revision: number; updatedAt: number; lylPackage: Uint8Array }>(),
  maxPutBytes: Infinity,
}));

vi.mock("@/components/LayerlingEditor", () => ({ LayerlingEditor: () => null }));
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

function structuredMeshPositions(step: number, salt: number, count = 4_500): number[] {
  const out = new Array<number>(count);
  for (let i = 0; i < count; i += 1) {
    const row = Math.floor(i / 9);
    const col = i % 9;
    out[i] = Math.round((Math.sin(row * 0.13 + step * 0.37 + salt) * 5 + Math.cos((row % 37) * 0.29 + col + step + salt) * 2) * 100) / 100;
  }
  return out;
}

const body = (step: number, salt: number): WorkplaneShape => ({
  id: "body", name: "Body", kind: "mesh", color: "#123456", x: 0, z: 0, size: 20, width: 20, depth: 20, height: 10, rotation: 0,
  importedMesh: { positions: structuredMeshPositions(step, salt), baseWidth: 20, baseDepth: 20, baseHeight: 10, triangleCount: 500, sourceFormat: "json" },
}) as WorkplaneShape;

function packStates(projectId: string, projectName: string, createdAt: number, states: WorkplaneShape[][]) {
  return exportLylProject({
    projectId, projectName, createdAt, modifiedAt: createdAt + 100_000,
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

beforeEach(() => {
  window.localStorage.clear();
  window.localStorage.setItem("layerling.lostDesignsLookedFor", "1");
  window.history.replaceState(null, "", "/");
  database.stored.clear();
  database.maxPutBytes = Infinity;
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
  database.maxPutBytes = Infinity;
  forgetProjectPackingCaches();
  window.localStorage.clear();
  window.history.replaceState(null, "", "/");
  window.matchMedia = saved.matchMedia;
  globalThis.fetch = saved.fetch;
  delete (window as { indexedDB?: unknown }).indexedDB;
});

describe("Finding 5 (gp35-65): restore notice names each design whose history was trimmed", () => {
  it("puts each trimmed design's name in front of the trimmed-history message when restoring multiple designs", async () => {
    const statesA = Array.from({ length: 8 }, (_, step) => [body(step, 0.1)]);
    const statesB = Array.from({ length: 8 }, (_, step) => [body(step, 1.7)]);
    const fullA = await packStates("a", "Bracket", 1_700_000_001_000, statesA);
    const halfA = await packStates("a", "Bracket", 1_700_000_001_000, statesA.slice(4));
    const fullB = await packStates("b", "Housing", 1_700_000_002_000, statesB);
    const halfB = await packStates("b", "Housing", 1_700_000_002_000, statesB.slice(4));
    const cap = Math.floor((Math.max(halfA.byteLength, halfB.byteLength) + Math.min(fullA.byteLength, fullB.byteLength)) / 2);

    host = document.body.appendChild(document.createElement("div"));
    root = createRoot(host);
    await act(async () => {
      root!.render(createElement(Home));
      await new Promise((done) => setTimeout(done, 60));
    });
    database.maxPutBytes = cap;

    const backupZip = zipSync({ "Bracket.lyl": fullA, "Housing.lyl": fullB });
    const input = host!.querySelector<HTMLInputElement>("input.hidden-file-input[multiple]")!;
    Object.defineProperty(input, "files", { value: [makeFile(backupZip, "layerling backup 2026-12-26 02-00-00.zip")], configurable: true });
    await act(async () => void input.dispatchEvent(new Event("change", { bubbles: true })));

    await vi.waitFor(async () => {
      await act(async () => new Promise((done) => setTimeout(done, 30)));
      expect(host!.querySelectorAll(".project-card").length).toBe(2);
      expect(host!.querySelector("[role='status']")?.textContent).toMatch(/4 of 8 history steps/);
    }, 15_000);

    const status = host!.querySelector("[role='status']")?.textContent ?? "";
    expect(status).toMatch(/Bracket:\s+This design is large:.*4 of 8 history steps/);
    expect(status).toMatch(/Housing:\s+This design is large:.*4 of 8 history steps/);
  }, 30_000);
});
