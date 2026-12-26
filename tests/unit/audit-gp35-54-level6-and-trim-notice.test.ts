// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { zipSync } from "fflate";

/*
 * Finding 1 (gp35-54): A design that fits LYL_LIMITS.archiveBytes at default level 6 must not drop history or fail
 * to open when packed at level 1, and when history IS trimmed on open/duplicate/restore, the user must be told
 * with the existing trimmed-history notice.
 */

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const database = vi.hoisted(() => ({
  stored: new Map<string, { id: string; revision: number; updatedAt: number; lylPackage: Uint8Array }>(),
  maxPutBytes: Infinity,
}));
const editorProps = vi.hoisted(() => [] as Array<{ projectId: string | null; openedMessage?: { projectId: string; text: string; wrong: boolean; historyTrimmed?: boolean } | null }>);

vi.mock("@/components/LayerlingEditor", () => ({
  LayerlingEditor: (props: { projectId: string | null; openedMessage?: { projectId: string; text: string; wrong: boolean; historyTrimmed?: boolean } | null }) => {
    editorProps.push(props);
    return null;
  },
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

vi.mock("@/lib/textFonts", async (original) => ({ ...(await original<object>()), loadTextFonts: async () => undefined }));
vi.mock("@/lib/customFontStore", async (original) => ({ ...(await original<object>()), loadStoredCustomFonts: async () => undefined }));
vi.mock("@/lib/editorMeshCore", async (original) => ({ ...(await original<object>()), getManifoldRuntime: async () => undefined }));

import Home from "@/app/page";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { saveWithLessHistoryIfNeeded } from "@/lib/historyTrim";
import { exportLylProject, forgetProjectPackingCaches, importLylProject, LYL_LIMITS } from "@/lib/lylProject";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

/** Structured coordinates that compress materially better at level 6 than level 1 (like real CAD meshes). */
function structuredMeshPositions(step: number, count = 18_000): number[] {
  const out = new Array<number>(count);
  for (let i = 0; i < count; i += 1) {
    const row = Math.floor(i / 9);
    const col = i % 9;
    out[i] = Math.round((Math.sin(row * 0.13 + step * 0.37) * 5 + Math.cos((row % 37) * 0.29 + col + step) * 2) * 100) / 100;
  }
  return out;
}

const body = (step: number, count = 18_000): WorkplaneShape => ({
  id: "body", name: "Body", kind: "mesh", color: "#123456", x: 0, z: 0, size: 20, width: 20, depth: 20, height: 10, rotation: 0,
  importedMesh: { positions: structuredMeshPositions(step, count), baseWidth: 20, baseDepth: 20, baseHeight: 10, triangleCount: count / 9, sourceFormat: "json" },
}) as WorkplaneShape;

function packStates(states: WorkplaneShape[][], compressionLevel?: 1 | 6, projectName = "Compressible") {
  return exportLylProject({
    projectId: "design-1", projectName, createdAt: 1_700_000_000_000, modifiedAt: 1_700_000_100_000,
    shapes: states[states.length - 1], history: states.map((shapes) => editorHistoryEntry(shapes, [])), historyIndex: states.length - 1,
    assets: [], workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0,
    ...(compressionLevel !== undefined ? { compressionLevel } : {}),
  });
}

function makeFile(bytes: Uint8Array, name: string): File {
  const file = new File([bytes], name);
  Object.defineProperty(file, "arrayBuffer", { value: async () => bytes.slice().buffer, configurable: true });
  return file;
}

const limits = LYL_LIMITS as { expandedBytes: number; archiveBytes: number };
const originalLimits = { expandedBytes: limits.expandedBytes, archiveBytes: limits.archiveBytes };

describe("Finding 1: level-6 retry before archiveBytes failure", () => {
  afterEach(() => {
    Object.assign(limits, originalLimits);
    forgetProjectPackingCaches();
  });

  it("retries at level 6 instead of trimming history when level 1 exceeds archiveBytes", async () => {
    const states = Array.from({ length: 8 }, (_, step) => [body(step)]);
    forgetProjectPackingCaches();
    const at6 = await packStates(states, 6);
    const at1 = await packStates(states, 1);
    expect(at1.byteLength).toBeGreaterThan(at6.byteLength + 10_000);

    limits.archiveBytes = Math.floor((at6.byteLength + at1.byteLength) / 2);
    let stored: Uint8Array | null = null;
    const result = await saveWithLessHistoryIfNeeded(
      states,
      states.length - 1,
      (history) => packStates(history, 1),
      async (packed) => { stored = packed; },
    );

    expect(result.historyTrimmed).toBeUndefined();
    expect(stored!.byteLength).toBeLessThanOrEqual(limits.archiveBytes);
    const opened = await importLylProject(stored!);
    expect(opened.history).toHaveLength(8);
  });

  it("re-packs a valid single-state level-6 file at level 1 without refusing it", async () => {
    const single = [[body(0, 36_000)]];
    forgetProjectPackingCaches();
    const at6 = await packStates(single, 6);
    const at1 = await packStates(single, 1);
    expect(at1.byteLength).toBeGreaterThan(at6.byteLength + 2_000);

    limits.archiveBytes = Math.floor((at6.byteLength + at1.byteLength) / 2);
    const repacked = await packStates(single, 1);
    expect(repacked.byteLength).toBeLessThanOrEqual(limits.archiveBytes);
    const opened = await importLylProject(repacked);
    expect(opened.shapes).toHaveLength(1);
    expect(opened.shapes[0].importedMesh!.positions).toEqual(single[0][0].importedMesh!.positions);
  });

  it("re-encodes project.json cleanly on level-6 retry even when project.json is over 160 KB", async () => {
    // 160 boxes with distinct names/positions across 4 states produce a >160 KB project.json that compresses well at level 6.
    const boxes = (step: number) => Array.from({ length: 160 }, (_, idx) => ({
      id: `box-${idx}`, name: `Bracket part number ${idx} revision ${step} with mounting tabs`, kind: "box",
      color: "#123456", x: idx * 5 + step, z: (idx % 10) * 5, size: 10, width: 10, depth: 10, height: 10, rotation: 0,
    })) as WorkplaneShape[];
    const states = Array.from({ length: 4 }, (_, step) => boxes(step));
    forgetProjectPackingCaches();
    const at6 = await packStates(states, 6);
    const at1 = await packStates(states, 1);
    expect(at1.byteLength).toBeGreaterThan(at6.byteLength + 500);

    limits.archiveBytes = Math.floor((at6.byteLength + at1.byteLength) / 2);
    const repacked = await packStates(states, 1);
    expect(repacked.byteLength).toBeLessThanOrEqual(limits.archiveBytes);
    const opened = await importLylProject(repacked);
    expect(opened.history).toHaveLength(4);
    expect(opened.shapes).toHaveLength(160);
  });
});

describe("Finding 1: trimmed history is announced on open, duplicate and restore", () => {
  let root: Root | null = null;
  let host: HTMLElement | null = null;
  const saved = { matchMedia: window.matchMedia, fetch: globalThis.fetch };

  beforeEach(() => {
    window.localStorage.clear();
    database.stored.clear();
    database.maxPutBytes = Infinity;
    editorProps.length = 0;
    Object.assign(limits, originalLimits);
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
    Object.assign(limits, originalLimits);
    forgetProjectPackingCaches();
    window.localStorage.clear();
    window.matchMedia = saved.matchMedia;
    globalThis.fetch = saved.fetch;
    delete (window as { indexedDB?: unknown }).indexedDB;
  });

  async function mountHome() {
    host = document.body.appendChild(document.createElement("div"));
    root = createRoot(host);
    await act(async () => {
      root!.render(createElement(Home));
      await new Promise((done) => setTimeout(done, 60));
    });
  }

  async function packageAndCap() {
    const states = Array.from({ length: 8 }, (_, step) => [body(step, 4_500)]);
    const fullBytes = await packStates(states, 1, "BigDesign");
    const halfBytes = await packStates(states.slice(4), 1, "BigDesign");
    const cap = Math.floor((halfBytes.byteLength + fullBytes.byteLength) / 2);
    expect(cap).toBeGreaterThan(halfBytes.byteLength);
    expect(cap).toBeLessThan(fullBytes.byteLength);
    return { fullBytes, cap };
  }

  it("tells the user when opening a .lyl file trims history on save", async () => {
    const { fullBytes, cap } = await packageAndCap();
    await mountHome();
    database.maxPutBytes = cap;

    const input = host!.querySelector<HTMLInputElement>("input.hidden-file-input[multiple]")!;
    Object.defineProperty(input, "files", { value: [makeFile(fullBytes, "BigDesign.lyl")], configurable: true });
    await act(async () => void input.dispatchEvent(new Event("change", { bubbles: true })));

    await vi.waitFor(async () => {
      await act(async () => new Promise((done) => setTimeout(done, 30)));
      expect(editorProps.length).toBeGreaterThan(0);
    }, 15_000);

    const lastEditor = editorProps[editorProps.length - 1];
    expect(lastEditor.openedMessage?.projectId).toBe(lastEditor.projectId);
    expect(lastEditor.openedMessage?.wrong).toBe(true);
    expect(lastEditor.openedMessage?.historyTrimmed).toBe(true);
    expect(lastEditor.openedMessage?.text).toMatch(/4 of 8 history steps/);
  }, 30_000);

  it("tells the user when duplicating a design trims history on save", async () => {
    const { fullBytes, cap } = await packageAndCap();
    const existing = {
      id: "design-1", name: "BigDesign", createdAt: 1_700_000_000_000, updatedAt: 1_700_000_100_000,
      revision: 1_700_000_100_000, shapes: 1, accent: "#123456", thumbnailUrl: null,
      workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0, folderId: null,
    };
    window.localStorage.setItem("layerling.projects", JSON.stringify([existing]));
    window.localStorage.setItem("layerling.lostDesignsLookedFor", "1");
    database.stored.set("design-1", { id: "design-1", revision: 1_700_000_100_000, updatedAt: 1_700_000_100_000, lylPackage: fullBytes });
    await mountHome();
    database.maxPutBytes = cap;

    await vi.waitFor(async () => {
      await act(async () => new Promise((done) => setTimeout(done, 20)));
      expect(host!.querySelector(".project-card .project-menu-trigger")).toBeTruthy();
    }, 5_000);
    const menuButton = host!.querySelector<HTMLButtonElement>(".project-card .project-menu-trigger")!;
    await act(async () => void menuButton.click());
    const duplicateItem = Array.from(document.querySelectorAll<HTMLButtonElement>("[role='menuitem']")).find((button) => button.textContent?.trim() === "Duplicate")!;
    expect(duplicateItem).toBeTruthy();
    await act(async () => void duplicateItem.click());

    await vi.waitFor(async () => {
      await act(async () => new Promise((done) => setTimeout(done, 30)));
      expect(host!.querySelectorAll(".project-card").length).toBe(2);
    }, 10_000);
    expect(host!.querySelector("[role='status']")?.textContent).toMatch(/4 of 8 history steps/);
  }, 30_000);

  it("tells the user when restoring a backup trims history on save", async () => {
    const { fullBytes, cap } = await packageAndCap();
    window.localStorage.setItem("layerling.lostDesignsLookedFor", "1");
    await mountHome();
    database.maxPutBytes = cap;

    const backupZip = zipSync({ "BigDesign.lyl": fullBytes });
    const input = host!.querySelector<HTMLInputElement>("input.hidden-file-input[multiple]")!;
    Object.defineProperty(input, "files", { value: [makeFile(backupZip, "layerling backup 2026-12-26 02-00-00.zip")], configurable: true });
    await act(async () => void input.dispatchEvent(new Event("change", { bubbles: true })));

    await vi.waitFor(async () => {
      await act(async () => new Promise((done) => setTimeout(done, 30)));
      expect(host!.querySelector("[role='status']")?.textContent).toMatch(/4 of 8 history steps/);
    }, 15_000);
  }, 30_000);
});
