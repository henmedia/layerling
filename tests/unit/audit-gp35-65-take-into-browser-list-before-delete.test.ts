// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/*
 * Finding 6 (gp35-65 durability): "Take into this browser" must persist layerling.projects to localStorage
 * BEFORE sending DELETE to the server. If localStorage is full (refuses layerling.projects), DELETE must not
 * be sent or the server file would be unlinked while no local card is persisted on disk.
 */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const database = vi.hoisted(() => ({
  stored: new Map<string, { id: string; revision: number; updatedAt: number; lylPackage: Uint8Array }>(),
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
  }),
}));

import Home from "@/app/page";
import { exportLylProject, forgetProjectPackingCaches } from "@/lib/lylProject";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";

const box = { ...makeShapeFromAsset(toolbarShapeAssets.find((asset) => asset.kind === "box")!, { x: 0, z: 0 }, {}), id: "box" };

let root: Root | null = null;
let host: HTMLElement | null = null;
const saved = { matchMedia: window.matchMedia, fetch: globalThis.fetch };

beforeEach(() => {
  window.localStorage.clear();
  window.localStorage.setItem("layerling.lostDesignsLookedFor", "1");
  window.history.replaceState(null, "", "/");
  database.stored.clear();
  forgetProjectPackingCaches();
  Object.defineProperty(window, "indexedDB", { configurable: true, value: { open: () => { throw new Error("none"); }, databases: async () => [] } });
  window.matchMedia = vi.fn().mockImplementation((media: string) => ({ matches: false, media, addEventListener: vi.fn(), removeEventListener: vi.fn() })) as unknown as typeof window.matchMedia;
});

afterEach(() => {
  vi.restoreAllMocks();
  act(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
  forgetProjectPackingCaches();
  window.localStorage.clear();
  window.history.replaceState(null, "", "/");
  window.matchMedia = saved.matchMedia;
  globalThis.fetch = saved.fetch;
  delete (window as { indexedDB?: unknown }).indexedDB;
});

describe("Finding 6 (gp35-65 durability): Take into this browser persists list before DELETE", () => {
  it("keeps the server file when localStorage is full and refuses layerling.projects", async () => {
    const fileBytes = await exportLylProject({
      projectId: "srv-full", projectName: "ServerPart", createdAt: 1_700_000_000_000, modifiedAt: 1_700_000_100_000,
      shapes: [box], history: [], historyIndex: 0, assets: [],
      workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0,
    });
    const entry = { fileName: "ServerPart.lyl", path: "", name: "ServerPart", revision: "rev-1", updatedAt: 1_700_000_100_000, size: fileBytes.byteLength };
    const deleted: string[] = [];
    let listWrittenBeforeDelete = false;
    globalThis.fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
      const method = (init?.method ?? "GET").toUpperCase();
      if (url.startsWith("/api/shared-projects")) {
        const query = new URL(url, "http://localhost").searchParams;
        const file = query.get("fileName");
        if (method === "DELETE" && file) {
          listWrittenBeforeDelete = (window.localStorage.getItem("layerling.projects") ?? "").includes("ServerPart");
          deleted.push(file);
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
        return {
          ok: true,
          status: 200,
          headers: new Headers(),
          json: async () => ({ enabled: true, path: "", total: 1, folders: [], allFolders: [], projects: [entry] }),
        } as unknown as Response;
      }
      return { ok: false, status: 404, headers: new Headers(), json: async () => ({}) } as unknown as Response;
    }) as unknown as typeof fetch;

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

    // Simulate full localStorage refusing layerling.projects right when taking the design into this browser.
    const origSetItem = Storage.prototype.setItem;
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(function (this: Storage, key: string, value: string) {
      if (key === "layerling.projects") throw new DOMException("full", "QuotaExceededError");
      return origSetItem.call(this, key, value);
    });

    const menuBtn = host!.querySelector<HTMLButtonElement>(".project-card .project-menu-trigger")!;
    await act(async () => void menuBtn.click());
    const takeItem = Array.from(document.querySelectorAll<HTMLButtonElement>("[role='menuitem']")).find((button) => button.textContent?.trim() === "Put in this browser")!;
    await act(async () => void takeItem.click());
    await vi.waitFor(async () => {
      await act(async () => new Promise((done) => setTimeout(done, 20)));
      expect(document.getElementById("take-shared-project-title")).toBeTruthy();
    }, 5_000);
    const confirmBtn = Array.from(document.querySelectorAll<HTMLButtonElement>("button")).find(
      (button) => button.textContent?.trim() === "Put in this browser" && !button.getAttribute("role"),
    )!;
    await act(async () => void confirmBtn.click());

    await vi.waitFor(async () => {
      await act(async () => new Promise((done) => setTimeout(done, 30)));
      expect(host!.querySelector("[role='status']")?.textContent).toContain("Could not save design list");
    }, { timeout: 10_000, interval: 80 });

    expect(deleted).toEqual([]);
    expect(database.stored.size).toBe(0);
    expect(listWrittenBeforeDelete).toBe(false);
  }, 30_000);

  it("writes layerling.projects to localStorage synchronously before sending DELETE", async () => {
    const fileBytes = await exportLylProject({
      projectId: "srv-ok", projectName: "ServerSync", createdAt: 1_700_000_000_000, modifiedAt: 1_700_000_100_000,
      shapes: [box], history: [], historyIndex: 0, assets: [],
      workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0,
    });
    const entry = { fileName: "ServerSync.lyl", path: "", name: "ServerSync", revision: "rev-1", updatedAt: 1_700_000_100_000, size: fileBytes.byteLength };
    let listOnDiskAtDelete: string | null = null;
    globalThis.fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
      const method = (init?.method ?? "GET").toUpperCase();
      if (url.startsWith("/api/shared-projects")) {
        const query = new URL(url, "http://localhost").searchParams;
        const file = query.get("fileName");
        if (method === "DELETE" && file) {
          listOnDiskAtDelete = window.localStorage.getItem("layerling.projects");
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
        return {
          ok: true,
          status: 200,
          headers: new Headers(),
          json: async () => ({ enabled: true, path: "", total: 1, folders: [], allFolders: [], projects: [entry] }),
        } as unknown as Response;
      }
      return { ok: false, status: 404, headers: new Headers(), json: async () => ({}) } as unknown as Response;
    }) as unknown as typeof fetch;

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
    await act(async () => void takeItem.click());
    await vi.waitFor(async () => {
      await act(async () => new Promise((done) => setTimeout(done, 20)));
      expect(document.getElementById("take-shared-project-title")).toBeTruthy();
    }, 5_000);
    const confirmBtn = Array.from(document.querySelectorAll<HTMLButtonElement>("button")).find(
      (button) => button.textContent?.trim() === "Put in this browser" && !button.getAttribute("role"),
    )!;
    await act(async () => void confirmBtn.click());

    await vi.waitFor(async () => {
      await act(async () => new Promise((done) => setTimeout(done, 30)));
      expect(host!.querySelector("[role='status']")?.textContent).toContain("ServerSync is now in this browser and no longer on the server");
    }, { timeout: 10_000, interval: 80 });

    expect(listOnDiskAtDelete).toContain("ServerSync");
  }, 30_000);
});
