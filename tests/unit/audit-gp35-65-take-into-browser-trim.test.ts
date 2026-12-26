// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/*
 * Finding 2 (gp35-65): "Take into this browser" must not DELETE the server file when storing the copy in the
 * browser had to trim history steps; instead it must keep the server file and tell the user with
 * notice.takenIntoBrowserKept plus the trimmed-history reason.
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

function packStates(states: WorkplaneShape[][], projectName = "ServerBig") {
  return exportLylProject({
    projectId: "srv-1", projectName, createdAt: 1_700_000_000_000, modifiedAt: 1_700_000_100_000,
    shapes: states[states.length - 1], history: states.map((shapes) => editorHistoryEntry(shapes, [])), historyIndex: states.length - 1,
    assets: [], workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0, compressionLevel: 1,
  });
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

function setupServerFetch(fileBytes: Uint8Array, deleted: string[]) {
  const entry = { fileName: "ServerBig.lyl", path: "", name: "ServerBig", revision: "rev-1", updatedAt: 1_700_000_100_000, size: fileBytes.byteLength };
  let present = true;
  globalThis.fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const method = (init?.method ?? "GET").toUpperCase();
    if (url.startsWith("/api/shared-projects")) {
      const query = new URL(url, "http://localhost").searchParams;
      const file = query.get("fileName");
      if (method === "DELETE" && file) {
        deleted.push(file);
        present = false;
        return new Response(JSON.stringify({ ok: true }), { status: 200, headers: { "Content-Type": "application/json" } });
      }
      if (method === "GET" && file) {
        return {
          ok: true,
          status: 200,
          headers: new Headers({ etag: `"${entry.revision}"` }),
          arrayBuffer: async () => fileBytes.slice().buffer,
          json: async () => ({}),
        } as unknown as Response;
      }
      const list = present ? [entry] : [];
      return {
        ok: true,
        status: 200,
        headers: new Headers(),
        json: async () => ({ enabled: true, path: "", total: list.length, folders: [], allFolders: [], projects: list }),
      } as unknown as Response;
    }
    return { ok: false, status: 404, headers: new Headers(), json: async () => ({}) } as unknown as Response;
  }) as unknown as typeof fetch;
}

async function mountAndTakeIntoBrowser() {
  host = document.body.appendChild(document.createElement("div"));
  root = createRoot(host);
  await act(async () => {
    root!.render(createElement(Home));
    await new Promise((done) => setTimeout(done, 80));
  });
  await vi.waitFor(async () => {
    await act(async () => new Promise((done) => setTimeout(done, 25)));
    expect(host!.querySelector(".project-card .project-menu-trigger")).toBeTruthy();
  }, 10_000);
  const menuBtn = host!.querySelector<HTMLButtonElement>(".project-card .project-menu-trigger")!;
  await act(async () => void menuBtn.click());
  const takeItem = Array.from(document.querySelectorAll<HTMLButtonElement>("[role='menuitem']")).find((button) => button.textContent?.trim() === "Put in this browser")!;
  expect(takeItem).toBeTruthy();
  await act(async () => void takeItem.click());
  await vi.waitFor(async () => {
    await act(async () => new Promise((done) => setTimeout(done, 20)));
    expect(document.getElementById("take-shared-project-title")).toBeTruthy();
  }, 5_000);
  const confirmBtn = Array.from(document.querySelectorAll<HTMLButtonElement>("button")).find(
    (button) => button.textContent?.trim() === "Put in this browser" && !button.getAttribute("role"),
  )!;
  expect(confirmBtn).toBeTruthy();
  await act(async () => void confirmBtn.click());
}

describe("Finding 2 (gp35-65): Take into this browser keeps server file when history is trimmed", () => {
  it("does not DELETE the server file and tells the user with takenIntoBrowserKept when history was cut", async () => {
    const states = Array.from({ length: 8 }, (_, step) => [body(step)]);
    const fullBytes = await packStates(states);
    const halfBytes = await packStates(states.slice(4));
    const cap = Math.floor((halfBytes.byteLength + fullBytes.byteLength) / 2);
    const deleted: string[] = [];
    setupServerFetch(fullBytes, deleted);
    database.maxPutBytes = cap;

    await mountAndTakeIntoBrowser();

    await vi.waitFor(async () => {
      await act(async () => new Promise((done) => setTimeout(done, 30)));
      expect(host!.querySelector("[role='status']")?.textContent).toMatch(/4 of 8 history steps/);
    }, 15_000);

    expect(deleted).toEqual([]);
    expect(database.stored.size).toBe(1);
    const status = host!.querySelector("[role='status']")?.textContent ?? "";
    expect(status).toContain("ServerBig is now in this browser, but is still on the server too.");
    expect(status).toMatch(/4 of 8 history steps/);
  }, 30_000);

  it("still DELETEs the server file when the whole history fits in the browser", async () => {
    const states = Array.from({ length: 8 }, (_, step) => [body(step)]);
    const fullBytes = await packStates(states);
    const deleted: string[] = [];
    setupServerFetch(fullBytes, deleted);
    database.maxPutBytes = Infinity;

    await mountAndTakeIntoBrowser();

    await vi.waitFor(async () => {
      await act(async () => new Promise((done) => setTimeout(done, 30)));
      expect(host!.querySelector("[role='status']")?.textContent).toContain("is now in this browser and no longer on the server");
    }, 15_000);

    expect(deleted).toEqual(["ServerBig.lyl"]);
    expect(database.stored.size).toBe(1);
  }, 30_000);
});
