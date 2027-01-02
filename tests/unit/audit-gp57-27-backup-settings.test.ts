// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { unzipSync } from "fflate";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Audit gp57-27: refutation of gp57-26 projectPackageBytes / withLylProjectName(beside).
 *
 * 1. Passing workspace: undefined in `beside` must not overwrite the package's workspace with DEFAULT_WORKPLANE_WORKSPACE.
 * 2. When IndexedDB holds a newer package saved by another tab (e.g. with changed units, plate size, and snapGrid),
 *    "Back up all" from a tab holding a stale card must not overwrite the newer package's settings with the stale card's.
 * 3. When this tab's card is at least as new as the stored package (e.g. workspace-only edit updated updatedAt),
 *    the backup still picks up the updated workspace settings.
 */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const seen = vi.hoisted(() => ({
  stored: new Map<string, { id: string; revision: number; updatedAt: number; lylPackage: Uint8Array }>(),
}));

vi.mock("@/components/LayerlingEditor", () => ({
  LayerlingEditor: () => null,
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
      const transaction: { error?: unknown; oncomplete?: () => void; onabort?: () => void; abort: () => void; objectStore: (name: string) => unknown } = {
        abort: () => transaction.onabort?.(),
        objectStore: () => null,
      };
      const run = (value: () => unknown) => {
        open += 1;
        const request: { result?: unknown; onsuccess?: () => void } = {};
        void Promise.resolve().then(() => {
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
        get: (id: string) => run(() => (name === "projectShapes" ? seen.stored.get(id) : undefined)),
        getAllKeys: () => run(() => (name === "projectShapes" ? [...seen.stored.keys()] : [])),
        getAll: () => run(() => []),
        openCursor: () => run(() => null),
        put: (record: { id: string; revision: number; updatedAt: number; lylPackage: Uint8Array }) =>
          run(() => { if (name === "projectShapes") seen.stored.set(record.id, record); }),
        delete: (id: string) => run(() => { if (name === "projectShapes") seen.stored.delete(id); }),
      });
      return transaction;
    },
  }),
}));

import Home from "@/app/page";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { exportLylProject, forgetProjectPackingCaches, importLylProject, withLylProjectName } from "@/lib/lylProject";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";

vi.setConfig({ testTimeout: 60_000 });
const OLD = 1_700_000_100_000;
const box = (width: number): WorkplaneShape => ({ ...makeShapeFromAsset(toolbarShapeAssets.find((asset) => asset.kind === "box")!, { x: 0, z: 0 }, {}), id: "box-1", width });

let root: Root | null = null;
let host: HTMLElement | null = null;
let downloads: Blob[] = [];
const saved = { matchMedia: window.matchMedia, fetch: globalThis.fetch, create: URL.createObjectURL, revoke: URL.revokeObjectURL };

beforeEach(() => {
  window.localStorage.clear();
  window.localStorage.setItem("layerling.lostDesignsLookedFor", "1");
  seen.stored.clear();
  forgetProjectPackingCaches();
  downloads = [];
  URL.createObjectURL = (blob) => { downloads.push(blob as Blob); return "blob:test"; };
  URL.revokeObjectURL = () => undefined;
  HTMLAnchorElement.prototype.click = () => undefined;
  Object.defineProperty(window, "indexedDB", { configurable: true, value: { open: () => { throw new Error("none"); }, databases: async () => [] } });
  window.matchMedia = vi.fn().mockImplementation((media: string) => ({ matches: false, media, addEventListener: vi.fn(), removeEventListener: vi.fn() })) as unknown as typeof window.matchMedia;
  globalThis.fetch = vi.fn().mockRejectedValue(new Error("offline")) as unknown as typeof fetch;
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});

afterEach(async () => {
  await act(async () => root?.unmount());
  host?.remove();
  root = null;
  host = null;
  window.localStorage.clear();
  window.history.replaceState(null, "", "/");
  window.matchMedia = saved.matchMedia;
  delete (HTMLAnchorElement.prototype as { click?: unknown }).click;
  URL.createObjectURL = saved.create;
  URL.revokeObjectURL = saved.revoke;
  globalThis.fetch = saved.fetch;
  delete (window as { indexedDB?: unknown }).indexedDB;
  vi.restoreAllMocks();
});

const pause = (ms = 20) => act(async () => new Promise((done) => setTimeout(done, ms)));
async function until<T>(ready: () => T, what: string): Promise<NonNullable<T>> {
  for (let turn = 0; turn < 500; turn += 1) {
    const value = ready();
    if (value) return value as NonNullable<T>;
    await pause();
  }
  throw new Error(`${what} never came: ${host?.textContent?.slice(0, 600)}`);
}
const button = (text: string, where: ParentNode = document) => [...where.querySelectorAll("button")].find((entry) => entry.textContent?.trim() === text);
const bytesOf = (blob: Blob) => new Promise<Uint8Array>((resolve) => {
  const reader = new FileReader();
  reader.onload = () => resolve(new Uint8Array(reader.result as ArrayBuffer));
  reader.readAsArrayBuffer(blob);
});

describe("Audit gp57-27: backup and withLylProjectName settings freshness", () => {
  it("preserves package workspace when beside.workspace is undefined", async () => {
    const customWorkspace = { ...DEFAULT_WORKPLANE_WORKSPACE, width: 350, depth: 360, units: "Imperial" as const };
    const stored = await exportLylProject({
      projectId: "p1",
      projectName: "Part",
      createdAt: 1_700_000_000_000,
      modifiedAt: OLD,
      shapes: [box(20)],
      history: [editorHistoryEntry([box(20)], [])],
      historyIndex: 0,
      assets: [],
      workspace: customWorkspace,
      snapGrid: "0.5 mm",
      placementElevation: 0,
      compressionLevel: 1,
    });
    const out = await withLylProjectName(stored, "Part", undefined, { projectId: "p1", workspace: undefined, snapGrid: undefined });
    const parsed = await importLylProject(out.slice());
    expect(parsed.workspace).toMatchObject({ width: 350, depth: 360, units: "Imperial" });
    expect(parsed.snapGrid).toBe("0.5 mm");
  });

  it("does not overwrite a newer stored package's settings with a stale card during Back up all", async () => {
    const newerRev = OLD + 60_000;
    const newerWorkspace = { ...DEFAULT_WORKPLANE_WORKSPACE, width: 350, depth: 360, units: "Imperial" as const };
    const newerPackage = await exportLylProject({
      projectId: "p1",
      projectName: "Part",
      createdAt: 1_700_000_000_000,
      modifiedAt: newerRev,
      shapes: [box(45)],
      history: [editorHistoryEntry([box(45)], [])],
      historyIndex: 0,
      assets: [],
      workspace: newerWorkspace,
      snapGrid: "0.5 mm",
      placementElevation: 0,
      compressionLevel: 1,
    });

    // Tab A still has the stale card (OLD revision, metric 220x220, snapGrid 1) while IDB holds Tab B's newer package.
    window.localStorage.setItem("layerling.projects", JSON.stringify([{
      id: "p1", name: "Part", createdAt: 1_700_000_000_000, updatedAt: OLD, revision: OLD, shapes: 1, accent: "cyan", thumbnailUrl: null,
      workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0, folderId: null,
    }]));
    seen.stored.set("p1", { id: "p1", revision: newerRev, updatedAt: newerRev, lylPackage: newerPackage });

    host = document.body.appendChild(document.createElement("div"));
    root = createRoot(host);
    await act(async () => root!.render(createElement(Home)));
    await act(async () => (await until(() => button("Back up all", host!), "the start page")).click());
    const zip = await until(() => downloads[0], "the backup");
    await pause();
    const backedUp = unzipSync(await bytesOf(zip))["Part.lyl"]!;
    const parsed = await importLylProject(backedUp.slice());
    expect(parsed.workspace).toMatchObject({ width: 350, depth: 360, units: "Imperial" });
    expect(parsed.snapGrid).toBe("0.5 mm");
  });

  it("still applies newer workspace-only edits from this tab's card", async () => {
    const storedPackage = await exportLylProject({
      projectId: "p1",
      projectName: "Part",
      createdAt: 1_700_000_000_000,
      modifiedAt: OLD,
      shapes: [box(20)],
      history: [editorHistoryEntry([box(20)], [])],
      historyIndex: 0,
      assets: [],
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      snapGrid: DEFAULT_SNAP_GRID,
      placementElevation: 0,
      compressionLevel: 1,
    });
    window.localStorage.setItem("layerling.projects", JSON.stringify([{
      id: "p1", name: "Part", createdAt: 1_700_000_000_000, updatedAt: OLD + 60_000, revision: OLD, shapes: 1, accent: "cyan", thumbnailUrl: null,
      workspace: { ...DEFAULT_WORKPLANE_WORKSPACE, width: 300, depth: 310, units: "Imperial" }, snapGrid: "0.5 mm", placementElevation: 0, folderId: null,
    }]));
    seen.stored.set("p1", { id: "p1", revision: OLD, updatedAt: OLD, lylPackage: storedPackage });

    host = document.body.appendChild(document.createElement("div"));
    root = createRoot(host);
    await act(async () => root!.render(createElement(Home)));
    await act(async () => (await until(() => button("Back up all", host!), "the start page")).click());
    const zip = await until(() => downloads[0], "the backup");
    await pause();
    const backedUp = unzipSync(await bytesOf(zip))["Part.lyl"]!;
    const parsed = await importLylProject(backedUp.slice());
    expect(parsed.workspace).toMatchObject({ width: 300, depth: 310, units: "Imperial" });
    expect(parsed.snapGrid).toBe("0.5 mm");
  });
});
