// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { zipSync } from "fflate";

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
import { exportLylProject, forgetProjectPackingCaches } from "@/lib/lylProject";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";

const box = { ...makeShapeFromAsset(toolbarShapeAssets.find((asset) => asset.kind === "box")!, { x: 0, z: 0 }, {}), id: "box" };

const SIDECAR_PREFIXES = [
  "layerling.designView.",
  "layerling.savedViews.",
  "layerling.selectionSets.",
  "layerling.cornerRulers.",
  "layerling.tapeMeasurements.",
  "layerling.drawingInfo.",
  "layerling.designDescription.",
];

function sidecarKeysInStorage(): string[] {
  const keys: string[] = [];
  for (let i = 0; i < window.localStorage.length; i += 1) {
    const key = window.localStorage.key(i);
    if (key && SIDECAR_PREFIXES.some((prefix) => key.startsWith(prefix))) keys.push(key);
  }
  return keys;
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
  database.failPut = false;
  forgetProjectPackingCaches();
  Object.defineProperty(window, "indexedDB", { configurable: true, value: { open: () => { throw new Error("none"); }, databases: async () => [] } });
  window.matchMedia = vi.fn().mockImplementation((media: string) => ({ matches: false, media, addEventListener: vi.fn(), removeEventListener: vi.fn() })) as unknown as typeof window.matchMedia;
  globalThis.fetch = vi.fn().mockRejectedValue(new Error("offline")) as unknown as typeof fetch;
});

afterEach(() => {
  vi.restoreAllMocks();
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

describe("Audit gp35-88: failed new-design saves clean up localStorage sidecars", () => {
  it("removes newly written sidecars when restoring a new design from a backup fails in IndexedDB", async () => {
    const bytes = await exportLylProject({
      projectId: "new-b1",
      projectName: "BackupPart",
      createdAt: 1_700_000_000_000,
      modifiedAt: 1_700_000_010_000,
      shapes: [box],
      history: [],
      historyIndex: 0,
      assets: [],
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      snapGrid: DEFAULT_SNAP_GRID,
      placementElevation: 0,
      description: "Backup description that must not leak",
      drawingInfo: { number: "DRW-88", revision: "A" },
    });

    host = document.body.appendChild(document.createElement("div"));
    root = createRoot(host);
    await act(async () => {
      root!.render(createElement(Home));
      await new Promise((done) => setTimeout(done, 60));
    });

    database.failPut = true;
    const backupZip = zipSync({ "BackupPart.lyl": bytes });
    const input = host!.querySelector<HTMLInputElement>("input.hidden-file-input[multiple]")!;
    Object.defineProperty(input, "files", { value: [makeFile(backupZip, "layerling backup 2026-12-26 05-00-00.zip")], configurable: true });
    await act(async () => void input.dispatchEvent(new Event("change", { bubbles: true })));

    await vi.waitFor(async () => {
      await act(async () => new Promise((done) => setTimeout(done, 30)));
      expect(host!.querySelector("[role='status']")?.textContent).toMatch(/could not be restored|failed|0 designs/i);
    }, 10_000);

    expect(sidecarKeysInStorage()).toEqual([]);
  }, 30_000);

  it("removes newly written sidecars when Put in this browser fails in IndexedDB", async () => {
    const fileBytes = await exportLylProject({
      projectId: "srv-new",
      projectName: "ServerSidecars",
      createdAt: 1_700_000_000_000,
      modifiedAt: 1_700_000_100_000,
      shapes: [box],
      history: [],
      historyIndex: 0,
      assets: [],
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      snapGrid: DEFAULT_SNAP_GRID,
      placementElevation: 0,
      description: "Server description that must not leak",
      drawingInfo: { number: "SRV-88", revision: "C" },
    });
    const entry = { fileName: "ServerSidecars.lyl", path: "", name: "ServerSidecars", revision: "rev-1", updatedAt: 1_700_000_100_000, size: fileBytes.byteLength };
    globalThis.fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
      const method = (init?.method ?? "GET").toUpperCase();
      if (url.startsWith("/api/shared-projects")) {
        const query = new URL(url, "http://localhost").searchParams;
        if (method === "GET" && query.get("fileName")) {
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

    database.failPut = true;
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
      await act(async () => new Promise((done) => setTimeout(done, 40)));
      expect(host!.querySelector("[role='status']")?.textContent).toMatch(/storage|full|space|quota|no room|could not|failed/i);
    }, { timeout: 10_000, interval: 80 });

    expect(sidecarKeysInStorage()).toEqual([]);
  }, 30_000);
});
