// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

/*
 * E2E test for Discussion #3185 ("Create new 3D design" button in the editor):
 * Exercises the real start page (Home) together with the real LayerlingEditor:
 * place a shape -> click '+' -> new empty design opens -> Browser Back returns to the start page
 * with the previous design saved and showing its shape, and server-side creation/errors surface in the editor.
 */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
(globalThis as { ResizeObserver?: unknown }).ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };

const database = vi.hoisted(() => ({
  stored: new Map<string, { id: string; lylPackage?: Uint8Array; revision: number; updatedAt: number }>(),
  failPut: false,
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
      const transaction: { oncomplete?: () => void; onerror?: () => void; error?: Error; abort: () => void; objectStore: (name: string) => unknown } = {
        abort() {},
        objectStore: () => null,
      };
      const run = (value: () => unknown, fail = false) => {
        open += 1;
        const request: { result?: unknown; error?: Error; onsuccess?: () => void; onerror?: () => void } = {};
        void Promise.resolve().then(() => {
          if (fail) {
            const err = new Error("Simulated storage failure");
            request.error = err;
            transaction.error = err;
            request.onerror?.();
            transaction.onerror?.();
            return;
          }
          request.result = value();
          request.onsuccess?.();
          void Promise.resolve().then(() => {
            open -= 1;
            if (open === 0) transaction.oncomplete?.();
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
        put: (record: { id: string; lylPackage?: Uint8Array; revision: number; updatedAt: number }) =>
          run(() => { if (name === "projectShapes") database.stored.set(record.id, record); }, database.failPut && name === "projectShapes"),
        delete: (id: string) => run(() => { if (name === "projectShapes") database.stored.delete(id); }),
      });
      return transaction;
    },
  }),
}));

import Home from "@/app/page";
import { t } from "@/lib/i18n";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE, saveWorkspaceDefault } from "@/lib/workplaneSettings";

vi.setConfig({ testTimeout: 30000 });

let root: Root | null = null;
let container: HTMLDivElement | null = null;

beforeAll(async () => {
  await import("@/components/LayerlingEditor");
}, 240000);

beforeEach(() => {
  database.stored.clear();
  database.failPut = false;
  window.localStorage.clear();
  window.sessionStorage.clear();
  // Provide a truthy window.indexedDB so openProjectShapesConnection delegates to our mocked openProjectShapesDatabase.
  Object.defineProperty(window, "indexedDB", { configurable: true, writable: true, value: {} });
  // Place shapes on click without needing a WebGL canvas click on the mocked WorkplaneViewport.
  saveWorkspaceDefault({ ...DEFAULT_WORKPLANE_WORKSPACE, clickToPlaceShapes: false }, DEFAULT_SNAP_GRID);
  window.history.replaceState({}, "", "/");
  Element.prototype.scrollTo ??= () => {};
  window.matchMedia ??= ((media: string) => ({ matches: false, media, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} })) as never;
  HTMLCanvasElement.prototype.getContext = (() => null) as never;
  // Stub fetch: server defaults & shared-projects answer immediately, MCP/unknown endpoints return 404 so poll loops stop.
  vi.stubGlobal("fetch", async (url: string | URL) => {
    const href = String(url);
    if (href.startsWith("/api/server-defaults")) {
      return new Response(JSON.stringify({ theme: null, newDesignsOnServer: null, simpleMode: null }), { status: 200, headers: { "Content-Type": "application/json" } });
    }
    if (href.startsWith("/api/shared-projects")) {
      return new Response(JSON.stringify({ enabled: false, projects: [], folders: [] }), { status: 200, headers: { "Content-Type": "application/json" } });
    }
    if (href.startsWith("/api/project-thumbnail")) {
      return new Response(JSON.stringify({ version: Date.now() }), { status: 200, headers: { "Content-Type": "application/json" } });
    }
    return new Response(JSON.stringify({}), { status: 404, headers: { "Content-Type": "application/json" } });
  });
});

afterEach(async () => {
  delete window.layerlingCaptureCanvasAsync;
  delete window.layerlingCaptureCanvas;
  await act(async () => root?.unmount());
  container?.remove();
  root = null;
  container = null;
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

async function flushTicks(count = 8) {
  for (let i = 0; i < count; i += 1) {
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 15));
    });
  }
}

async function waitFor<T>(fn: () => T | null | undefined, timeoutMs = 15000): Promise<T> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const value = fn();
    if (value) return value;
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 25));
    });
  }
  throw new Error("Timed out waiting for condition");
}

describe("E2E: Create new 3D design straight from the editor (#3185)", () => {
  it("places a shape, creates a new empty design via the '+' button, saves the old one, and Browser Back goes to the start page", async () => {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    await act(async () => {
      root!.render(createElement(Home));
    });

    // 1. Start on the start page and click "Create new 3D design".
    const startCreateBtn = await waitFor(() =>
      [...document.querySelectorAll<HTMLButtonElement>("button")].find((btn) => btn.textContent?.includes(t("dashboard.createDesign"))),
    );
    await act(async () => {
      startCreateBtn.click();
    });

    // Wait for the real LayerlingEditor to mount with the first design.
    const firstNewBtn = await waitFor(() => document.querySelector<HTMLButtonElement>(".toolbar-title-new"));
    const firstParams = new URLSearchParams(window.location.search);
    const firstId = firstParams.get("project");
    expect(firstId).toBeTruthy();

    // 2. Place a Box via the Shapes panel.
    const shapesTrigger = document.querySelector<HTMLButtonElement>(".shape-menu-trigger")!;
    await act(async () => {
      shapesTrigger.click();
    });
    const boxBtn = await waitFor(() =>
      [...document.querySelectorAll<HTMLButtonElement>(".shape-menu-item")].find((btn) => btn.textContent?.trim() === t("shape.box")),
    );
    await act(async () => {
      boxBtn.click();
    });
    await flushTicks(6);

    // 3. Click '+' in the editor title row to create a new design directly.
    const historyLengthBefore = window.history.length;
    await act(async () => {
      firstNewBtn.click();
    });

    // Wait for the second design to open (different project id in URL).
    const secondId = await waitFor(() => {
      const id = new URLSearchParams(window.location.search).get("project");
      return id && id !== firstId ? id : null;
    });
    expect(secondId).not.toBe(firstId);
    // Browser history entry was replaced (not pushed), so there are still at most two entries.
    expect(window.history.length).toBe(historyLengthBefore);

    // 4. Verify the new design is empty: clicking '+' again does not create a third design and shows the empty notice.
    const secondNewBtn = await waitFor(() => document.querySelector<HTMLButtonElement>(".toolbar-title-new"));
    await act(async () => {
      secondNewBtn.click();
    });
    await flushTicks(4);
    expect(new URLSearchParams(window.location.search).get("project")).toBe(secondId);
    expect(document.querySelector(".editor-status")?.textContent).toContain(t("status.designStillEmpty"));

    // 5. Simulate Browser Back: must return to the start page (not to design 1!).
    await act(async () => {
      window.history.replaceState({}, "", "/");
      window.dispatchEvent(new PopStateEvent("popstate", { state: {} }));
    });
    await flushTicks(8);

    // Start page is visible again (editor stage is no longer active).
    await waitFor(() => document.querySelector(".dashboard-shell"));
    expect(window.location.search).toBe("");

    // Confirm the first design is saved in localStorage with its 1 shape.
    const storedList = JSON.parse(window.localStorage.getItem("layerling.projects") ?? "[]") as Array<{ id: string; shapes: number }>;
    const savedFirst = storedList.find((p) => p.id === firstId);
    expect(savedFirst).toBeDefined();
    expect(savedFirst!.shapes).toBe(1);
    expect(database.stored.has(firstId!)).toBe(true);
  });

  it("shows prepare/save failures inside the newly opened editor instead of only on the start page", async () => {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    await act(async () => {
      root!.render(createElement(Home));
    });

    const startCreateBtn = await waitFor(() =>
      [...document.querySelectorAll<HTMLButtonElement>("button")].find((btn) => btn.textContent?.includes(t("dashboard.createDesign"))),
    );
    await act(async () => {
      startCreateBtn.click();
    });

    const newBtn = await waitFor(() => document.querySelector<HTMLButtonElement>(".toolbar-title-new"));
    const firstId = new URLSearchParams(window.location.search).get("project");

    // Place a Box so the design is non-empty.
    const shapesTrigger = document.querySelector<HTMLButtonElement>(".shape-menu-trigger")!;
    await act(async () => { shapesTrigger.click(); });
    const boxBtn = await waitFor(() =>
      [...document.querySelectorAll<HTMLButtonElement>(".shape-menu-item")].find((btn) => btn.textContent?.trim() === t("shape.box")),
    );
    await act(async () => { boxBtn.click(); });
    await flushTicks(6);

    // Make IndexedDB fail for the newly created design, then click '+'.
    database.failPut = true;
    await act(async () => {
      newBtn.click();
    });
    await waitFor(() => {
      const id = new URLSearchParams(window.location.search).get("project");
      return id && id !== firstId ? id : null;
    });

    // The openedMessage appears in the editor's status bar after the settle delay (~900ms).
    const statusText = await waitFor(() => {
      const text = document.querySelector(".editor-status")?.textContent ?? "";
      return text.includes(t("notice.projectShapesPrepareFailed")) ? text : null;
    }, 5000);
    expect(statusText).toContain(t("notice.projectShapesPrepareFailed"));
  });

  it("creates the new design in the server folder when leaving a server design, and shows server errors in the editor", async () => {
    const serverUploads: string[] = [];
    let failServerCreate = false;
    vi.stubGlobal("fetch", async (input: string | URL, init?: RequestInit) => {
      const href = String(input);
      const method = (init?.method ?? "GET").toUpperCase();
      if (href.startsWith("/api/server-defaults")) {
        return new Response(JSON.stringify({ theme: null, newDesignsOnServer: null, simpleMode: null }), { status: 200, headers: { "Content-Type": "application/json" } });
      }
      if (href.startsWith("/api/shared-projects")) {
        const query = new URLSearchParams(href.split("?")[1] ?? "");
        if (method === "GET") {
          if (query.has("settings") || query.has("thumbnail")) return new Response("{}", { status: 404 });
          return new Response(JSON.stringify({ enabled: true, path: "", total: 0, folders: [], allFolders: [], emptyFolders: [], projects: [] }), { status: 200, headers: { "Content-Type": "application/json" } });
        }
        if (method === "POST") {
          const fileName = query.get("fileName") ?? "design.lyl";
          serverUploads.push(fileName);
          if (failServerCreate) {
            return new Response(JSON.stringify({ error: "Server disk full" }), { status: 500, headers: { "Content-Type": "application/json" } });
          }
          return new Response(JSON.stringify({
            project: { fileName, path: query.get("path") ?? "", name: fileName.replace(/\.lyl$/i, ""), updatedAt: Date.now(), size: 100, revision: "rev-1" },
          }), { status: 200, headers: { "Content-Type": "application/json" } });
        }
      }
      if (href.startsWith("/api/project-thumbnail")) {
        return new Response(JSON.stringify({ version: Date.now() }), { status: 200, headers: { "Content-Type": "application/json" } });
      }
      return new Response("{}", { status: 404 });
    });

    // Seed a design bound to the server, open it directly via ?editor=1&project=...
    const now = Date.now();
    const serverId = "srv-1";
    window.localStorage.setItem("layerling.projects", JSON.stringify([{
      id: serverId,
      name: "Server Part",
      createdAt: now,
      updatedAt: now,
      shapes: 0,
      accent: "cyan",
      revision: now,
      workspace: { ...DEFAULT_WORKPLANE_WORKSPACE, clickToPlaceShapes: false },
      sharedProject: { fileName: "Server Part.lyl", revision: "r0", path: "" },
    }]));
    window.history.replaceState({}, "", `/?editor=1&project=${serverId}`);

    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    await act(async () => {
      root!.render(createElement(Home));
    });

    const newBtn = await waitFor(() => document.querySelector<HTMLButtonElement>(".toolbar-title-new"));
    // Place a Box so the server design is non-empty.
    const shapesTrigger = document.querySelector<HTMLButtonElement>(".shape-menu-trigger")!;
    await act(async () => { shapesTrigger.click(); });
    const boxBtn = await waitFor(() =>
      [...document.querySelectorAll<HTMLButtonElement>(".shape-menu-item")].find((btn) => btn.textContent?.trim() === t("shape.box")),
    );
    await act(async () => { boxBtn.click(); });
    await flushTicks(6);

    // Fail server creation for the next design so we verify both server-tab routing AND in-editor error display.
    failServerCreate = true;
    await act(async () => {
      newBtn.click();
    });
    const nextId = await waitFor(() => {
      const id = new URLSearchParams(window.location.search).get("project");
      return id && id !== serverId ? id : null;
    });
    expect(nextId).not.toBe(serverId);
    // createNewDesign routed to the server folder because we left a server design!
    expect(serverUploads.length).toBeGreaterThanOrEqual(1);

    const statusText = await waitFor(() => {
      const text = document.querySelector(".editor-status")?.textContent ?? "";
      return text.includes("Server disk full") ? text : null;
    }, 5000);
    expect(statusText).toContain("Server disk full");
  });
});
