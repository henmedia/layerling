// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const database = vi.hoisted(() => ({
  stored: new Map<string, { id: string; revision: number; updatedAt: number; lylPackage: Uint8Array }>(),
  failIds: new Set<string>(),
}));

const editor = vi.hoisted(() => ({
  projectId: null as string | null,
  shapesByProject: new Map<string, unknown[]>(),
  saveFailures: [] as Array<{ projectId: string | null; failure: { message: string; at: number } | null }>,
  openedMessages: [] as Array<{ projectId: string | null; msg: { projectId: string; text: string } | null }>,
  triggerShapesChange: null as null | ((shapes: unknown[]) => void),
  triggerNewDesign: null as null | (() => void),
  triggerHome: null as null | (() => void),
}));

vi.mock("@/components/LayerlingEditor", () => ({
  LayerlingEditor: ({
    projectId,
    projectName,
    projectCreatedAt,
    initialShapes,
    projectSaveFailure,
    openedMessage,
    onProjectShapesChange,
    onNewDesign,
    onHome,
  }: {
    projectId: string | null;
    projectName?: string;
    projectCreatedAt?: number;
    initialShapes?: unknown[];
    projectSaveFailure?: { message: string; at: number } | null;
    openedMessage?: { projectId: string; text: string } | null;
    onProjectShapesChange?: (snapshot: Record<string, unknown>) => void;
    onNewDesign?: () => void;
    onHome?: (leaving?: { itemCount: number }) => void;
  }) => {
    editor.projectId = projectId;
    if (projectId) editor.shapesByProject.set(projectId, initialShapes ?? []);
    editor.saveFailures.push({ projectId, failure: projectSaveFailure ?? null });
    editor.openedMessages.push({ projectId, msg: openedMessage ?? null });
    editor.triggerShapesChange = onProjectShapesChange
      ? (shapes: unknown[]) => onProjectShapesChange({
          projectId,
          projectName: projectName ?? "Design",
          projectCreatedAt: projectCreatedAt ?? 1_700_000_000_000,
          shapes,
          history: [],
          historyIndex: 0,
          assets: [],
          workspace: { width: 200, depth: 200, height: 200, units: "mm" },
          snapGrid: 1,
          placementElevation: 0,
        })
      : null;
    editor.triggerNewDesign = onNewDesign ?? null;
    editor.triggerHome = onHome ? () => onHome({ itemCount: 1 }) : null;
    return null;
  },
}));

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
            if (database.failIds.has(record.id)) throw new DOMException("Quota refused", "QuotaExceededError");
            database.stored.set(record.id, record);
          }
        }),
        delete: (id: string) => run(() => { if (name === "projectShapes") database.stored.delete(id); }),
      });
      return transaction;
    },
  }),
}));

import Home from "@/app/page";
import { exportLylProject, forgetProjectPackingCaches } from "@/lib/lylProject";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";

const box = (x: number) => ({ ...makeShapeFromAsset(toolbarShapeAssets.find((asset) => asset.kind === "box")!, { x, z: 0 }, {}), id: `box-${x}` });

let root: Root | null = null;
let host: HTMLElement | null = null;
const saved = { matchMedia: window.matchMedia, fetch: globalThis.fetch };

const server = {
  enabled: false,
  setting: null as null | "on" | "always",
  putGate: null as null | Promise<void>,
  failPut: false,
  deletedUrls: [] as string[],
};

beforeEach(() => {
  window.localStorage.clear();
  window.localStorage.setItem("layerling.lostDesignsLookedFor", "1");
  window.history.replaceState(null, "", "/");
  database.stored.clear();
  database.failIds.clear();
  editor.projectId = null;
  editor.shapesByProject.clear();
  editor.saveFailures = [];
  editor.openedMessages = [];
  editor.triggerShapesChange = null;
  editor.triggerNewDesign = null;
  editor.triggerHome = null;
  server.enabled = false;
  server.setting = null;
  server.putGate = null;
  server.failPut = false;
  server.deletedUrls = [];
  forgetProjectPackingCaches();
  Object.defineProperty(window, "indexedDB", { configurable: true, value: { open: () => { throw new Error("none"); }, databases: async () => [] } });
  window.matchMedia = vi.fn().mockImplementation((media: string) => ({ matches: false, media, addEventListener: vi.fn(), removeEventListener: vi.fn() })) as unknown as typeof window.matchMedia;
  globalThis.fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const json = (body: object, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
    if (url.startsWith("/api/server-defaults")) return json({ theme: null, newDesignsOnServer: server.setting, simpleMode: null });
    if (!url.startsWith("/api/shared-projects")) return json({}, 404);
    if (!server.enabled) return json({ enabled: false });
    const method = (init?.method ?? "GET").toUpperCase();
    if (method === "DELETE") {
      server.deletedUrls.push(url);
      return json({ ok: true }, 200);
    }
    if (method === "POST") {
      if (server.putGate) await server.putGate;
      if (server.failPut) return json({ error: "Server read only" }, 500);
      return json({ project: { path: "", fileName: "New.lyl", name: "New", updatedAt: 1, size: 1, revision: "r1" } }, 201);
    }
    return json({ enabled: true, path: "", total: 0, folders: [], allFolders: [], emptyFolders: [], projects: [] });
  }) as unknown as typeof fetch;
});

afterEach(() => {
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

const settle = (ms = 25) => act(async () => { await new Promise((done) => setTimeout(done, ms)); });
async function until(check: () => void, timeoutMs = 15_000) {
  const deadline = Date.now() + timeoutMs;
  let lastError: unknown;
  while (Date.now() < deadline) {
    await settle(20);
    try {
      check();
      return;
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError ?? new Error("Condition not met within timeout");
}

const storedCards = () => JSON.parse(window.localStorage.getItem("layerling.projects") ?? "[]") as Array<{ id: string; name: string }>;

describe("audit gp43-03: new design isolation on save refusal and cancelled server creation", () => {
  it("does not leak the old design's projectSaveFailure into a newly created design", async () => {
    const existingBytes = await exportLylProject({
      projectId: "old-1",
      projectName: "OldDesign",
      createdAt: 1_700_000_000_000,
      modifiedAt: 1_700_000_000_000,
      shapes: [box(0)],
      history: [],
      historyIndex: 0,
      assets: [],
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      snapGrid: DEFAULT_SNAP_GRID,
      placementElevation: 0,
      compressionLevel: 1,
    });
    database.stored.set("old-1", { id: "old-1", revision: 1_700_000_000_000, updatedAt: 1_700_000_000_000, lylPackage: existingBytes });
    window.localStorage.setItem("layerling.projects", JSON.stringify([{
      id: "old-1", name: "OldDesign", createdAt: 1_700_000_000_000, updatedAt: 1_700_000_000_000, revision: 1_700_000_000_000,
      shapes: 1, accent: "cyan", thumbnailUrl: null, workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0, folderId: null,
    }]));

    host = document.body.appendChild(document.createElement("div"));
    root = createRoot(host);
    await act(async () => { root!.render(createElement(Home)); });
    await until(() => expect(host!.querySelector(".project-card-open")).toBeTruthy());

    // Open OldDesign in the editor.
    await act(async () => { host!.querySelector<HTMLButtonElement>(".project-card-open")!.click(); });
    await until(() => expect(editor.projectId).toBe("old-1"));

    // Refuse IndexedDB writes for old-1 and trigger an autosave.
    database.failIds.add("old-1");
    await act(async () => { editor.triggerShapesChange!([box(0), box(20)]); });
    await until(() => expect(editor.saveFailures.some((e) => e.projectId === "old-1" && e.failure !== null)).toBe(true));

    // Now create a new design directly from the editor.
    editor.saveFailures = [];
    await act(async () => { editor.triggerNewDesign!(); });
    await until(() => expect(editor.projectId && editor.projectId !== "old-1").toBe(true));
    await settle(60);

    const newId = editor.projectId!;
    const newFailures = editor.saveFailures.filter((e) => e.projectId === newId);
    expect(newFailures.length).toBeGreaterThan(0);
    expect(newFailures.every((e) => e.failure === null)).toBe(true);
    // The refused state is tried once more as the design is left: that ends here, not in the database of the next test.
    await settle(800);
  }, 30_000);

  it("cleans up the prepared local design when server upload fails after the user already left", async () => {
    server.enabled = true;
    server.setting = "always";
    server.failPut = true;
    let releasePut!: () => void;
    server.putGate = new Promise<void>((resolve) => { releasePut = resolve; });

    const existingBytes = await exportLylProject({
      projectId: "old-s",
      projectName: "OldServer",
      createdAt: 1_700_000_000_000,
      modifiedAt: 1_700_000_000_000,
      shapes: [box(0)],
      history: [],
      historyIndex: 0,
      assets: [],
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      snapGrid: DEFAULT_SNAP_GRID,
      placementElevation: 0,
      compressionLevel: 1,
    });
    database.stored.set("old-s", { id: "old-s", revision: 1_700_000_000_000, updatedAt: 1_700_000_000_000, lylPackage: existingBytes });
    window.localStorage.setItem("layerling.projects", JSON.stringify([{
      id: "old-s", name: "OldServer", createdAt: 1_700_000_000_000, updatedAt: 1_700_000_000_000, revision: 1_700_000_000_000,
      shapes: 1, accent: "cyan", thumbnailUrl: null, workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0, folderId: null,
    }]));

    host = document.body.appendChild(document.createElement("div"));
    root = createRoot(host);
    await act(async () => { root!.render(createElement(Home)); });
    await until(() => expect(host!.querySelector(".project-card-open")).toBeTruthy());

    await act(async () => { host!.querySelector<HTMLButtonElement>(".project-card-open")!.click(); });
    await until(() => expect(editor.projectId).toBe("old-s"));

    // Start creating a new design from the editor; wait until its local IDB record is written and POST is in flight.
    await act(async () => { editor.triggerNewDesign!(); });
    await until(() => expect(database.stored.size).toBe(2));

    // User clicks Home before the server responds, cancelling the creation.
    await act(async () => { editor.triggerHome!(); });
    releasePut();
    await settle(100);

    // Server upload failed and user had already left: no orphan empty design in projects or IDB.
    expect(storedCards().map((c) => c.id)).toEqual(["old-s"]);
    expect([...database.stored.keys()]).toEqual(["old-s"]);
  }, 30_000);

  it("keeps the empty design on the server when its slow upload succeeds after the user pressed Home, as someone may have it open", async () => {
    server.enabled = true;
    server.setting = "always";
    server.failPut = false;
    let releasePut!: () => void;
    server.putGate = new Promise<void>((resolve) => { releasePut = resolve; });

    const existingBytes = await exportLylProject({
      projectId: "old-s2",
      projectName: "OldServer2",
      createdAt: 1_700_000_000_000,
      modifiedAt: 1_700_000_000_000,
      shapes: [box(0)],
      history: [],
      historyIndex: 0,
      assets: [],
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      snapGrid: DEFAULT_SNAP_GRID,
      placementElevation: 0,
      compressionLevel: 1,
    });
    database.stored.set("old-s2", { id: "old-s2", revision: 1_700_000_000_000, updatedAt: 1_700_000_000_000, lylPackage: existingBytes });
    window.localStorage.setItem("layerling.projects", JSON.stringify([{
      id: "old-s2", name: "OldServer2", createdAt: 1_700_000_000_000, updatedAt: 1_700_000_000_000, revision: 1_700_000_000_000,
      shapes: 1, accent: "cyan", thumbnailUrl: null, workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0, folderId: null,
    }]));

    host = document.body.appendChild(document.createElement("div"));
    root = createRoot(host);
    await act(async () => { root!.render(createElement(Home)); });
    await until(() => expect(host!.querySelector(".project-card-open")).toBeTruthy());

    await act(async () => { host!.querySelector<HTMLButtonElement>(".project-card-open")!.click(); });
    await until(() => expect(editor.projectId).toBe("old-s2"));

    // Trigger New design from editor; wait until local IDB prep finished and slow POST is in flight.
    await act(async () => { editor.triggerNewDesign!(); });
    await until(() => expect(database.stored.size).toBe(2));

    // User presses Home mid-flight before putProjectOnServer resolves.
    await act(async () => { editor.triggerHome!(); });
    releasePut();
    await settle(120);

    // The file may be open somewhere by now: deleting it would hide what is drawn there.
    expect(server.deletedUrls).toEqual([]);
    expect(storedCards()).toHaveLength(2);
  }, 30_000);

  it("preserves unsaved shapes in memory when creating a new design while old design save hits quota", async () => {
    const existingBytes = await exportLylProject({
      projectId: "old-q",
      projectName: "QuotaDesign",
      createdAt: 1_700_000_000_000,
      modifiedAt: 1_700_000_000_000,
      shapes: [box(0)],
      history: [],
      historyIndex: 0,
      assets: [],
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      snapGrid: DEFAULT_SNAP_GRID,
      placementElevation: 0,
      compressionLevel: 1,
    });
    database.stored.set("old-q", { id: "old-q", revision: 1_700_000_000_000, updatedAt: 1_700_000_000_000, lylPackage: existingBytes });
    window.localStorage.setItem("layerling.projects", JSON.stringify([{
      id: "old-q", name: "QuotaDesign", createdAt: 1_700_000_000_000, updatedAt: 1_700_000_000_000, revision: 1_700_000_000_000,
      shapes: 1, accent: "cyan", thumbnailUrl: null, workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0, folderId: null,
    }]));

    host = document.body.appendChild(document.createElement("div"));
    root = createRoot(host);
    await act(async () => { root!.render(createElement(Home)); });
    await until(() => expect(host!.querySelector(".project-card-open")).toBeTruthy());

    await act(async () => { host!.querySelector<HTMLButtonElement>(".project-card-open")!.click(); });
    await until(() => expect(editor.projectId).toBe("old-q"));

    // Refuse IndexedDB writes for old-q, edit shapes, and immediately trigger New design from editor.
    database.failIds.add("old-q");
    await act(async () => {
      editor.triggerShapesChange!([box(0), box(25)]);
      editor.triggerNewDesign!();
    });
    await until(() => expect(editor.projectId && editor.projectId !== "old-q").toBe(true));
    await settle(80);
    // Its save failed only once the new design was open: said there, with the name of the design it is about.
    await until(() => expect(editor.saveFailures.some((entry) => entry.projectId !== "old-q" && (entry.failure as { message: string } | null)?.message.startsWith("QuotaDesign: "))).toBe(true));

    // Go back to dashboard and reopen old-q: edited shapes must still be intact in memory (no data loss).
    await act(async () => { editor.triggerHome!(); });
    await until(() => expect(host!.querySelectorAll(".project-card-open").length).toBeGreaterThanOrEqual(2));
    const cards = [...host!.querySelectorAll<HTMLElement>(".project-card")];
    const oldCard = cards.find((el) => el.textContent?.includes("QuotaDesign"));
    expect(oldCard).toBeDefined();
    await act(async () => { oldCard!.querySelector<HTMLButtonElement>(".project-card-open")!.click(); });
    await until(() => expect(editor.projectId).toBe("old-q"));
    expect(editor.shapesByProject.get("old-q")).toHaveLength(2);
  }, 30_000);
});
