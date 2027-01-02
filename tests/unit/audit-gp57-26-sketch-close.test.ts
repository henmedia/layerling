// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * The open sketch of a design that the browser would not store is in this page alone: the browser asks before the page is
 * closed, and no longer once the design was deleted in another tab, with nothing left that could be lost.
 */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

type EditorProps = {
  projectId: string | null;
  initialShapes: WorkplaneShape[];
  projectUnsaved: unknown;
  onHome: (leaving?: { itemCount: number }) => void;
  onProjectShapesChange: (snapshot: Record<string, unknown>) => void;
};
const seen = vi.hoisted(() => ({
  editor: null as unknown,
  stored: new Map<string, { id: string; revision: number; updatedAt: number; lylPackage: Uint8Array }>(),
  refuses: false,
}));
const editor = () => seen.editor as EditorProps;

vi.mock("@/components/LayerlingEditor", () => ({
  LayerlingEditor: (props: unknown) => {
    seen.editor = props;
    return null;
  },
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
        put: (record: { id: string; revision: number; updatedAt: number; lylPackage: Uint8Array }) => {
          if (!seen.refuses) return run(() => { if (name === "projectShapes") seen.stored.set(record.id, record); });
          open += 1;
          transaction.error = new DOMException("full", "QuotaExceededError");
          void Promise.resolve().then(() => transaction.onabort?.());
          return {};
        },
        delete: (id: string) => run(() => { if (name === "projectShapes") seen.stored.delete(id); }),
      });
      return transaction;
    },
  }),
}));

import Home from "@/app/page";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { exportLylProject, forgetProjectPackingCaches } from "@/lib/lylProject";
import { horizontalPlacementWorkplane } from "@/lib/placementWorkplane";
import { deleteSketchDraft, saveSketchDraft, type SketchDraft } from "@/lib/sketchDraftStore";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";

vi.setConfig({ testTimeout: 60_000 });
const OLD = 1_700_000_100_000;
const box = (width: number): WorkplaneShape => ({ ...makeShapeFromAsset(toolbarShapeAssets.find((asset) => asset.kind === "box")!, { x: 0, z: 0 }, {}), id: "box-1", width });

let root: Root | null = null;
let host: HTMLElement | null = null;
const saved = { matchMedia: window.matchMedia, fetch: globalThis.fetch };

beforeEach(() => {
  window.localStorage.clear();
  window.localStorage.setItem("layerling.lostDesignsLookedFor", "1");
  seen.stored.clear();
  seen.editor = null;
  seen.refuses = false;
  forgetProjectPackingCaches();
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
const notices = () => [...document.querySelectorAll("[role=status], [role=alert]")].map((entry) => entry.textContent).join(" | ");

const card = (id: string, name: string) => ({
  id, name, createdAt: 1_700_000_000_000, updatedAt: OLD, revision: OLD, shapes: 1, accent: "cyan", thumbnailUrl: null,
  workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0, folderId: null,
});
const record = async (id: string, revision: number, width: number) => ({
  id, revision, updatedAt: revision,
  lylPackage: await exportLylProject({
    projectId: id, projectName: "Part", createdAt: 1_700_000_000_000, modifiedAt: revision, shapes: [box(width)], history: [editorHistoryEntry([box(width)], [])], historyIndex: 0,
    assets: [], workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0, compressionLevel: 1,
  }),
});
const leaves = () => {
  const event = new Event("beforeunload", { cancelable: true });
  window.dispatchEvent(event);
  return !event.defaultPrevented;
};

/** Two designs, the first one open. */
async function open() {
  window.localStorage.setItem("layerling.projects", JSON.stringify([card("p1", "Part"), card("p2", "Other")]));
  seen.stored.set("p1", await record("p1", OLD, 20));
  seen.stored.set("p2", await record("p2", OLD, 5));
  window.history.replaceState(null, "", "/?editor=1&project=p1");
  host = document.body.appendChild(document.createElement("div"));
  root = createRoot(host);
  await act(async () => root!.render(createElement(Home)));
  await until(() => editor()?.projectId === "p1", "the editor");
}

describe("an open sketch the browser did not store", () => {
  it("has the browser ask before the page closes, until its design is deleted in another tab", async () => {
    await open();
    expect(leaves()).toBe(true);
    // The draft's own database cannot be opened here.
    await act(async () => saveSketchDraft({
      id: "p1", operation: "extrude", profile: { points: [{ id: "a", x: 0, z: 0 }], segments: [] }, workplane: horizontalPlacementWorkplane(),
      editingId: null, turn: null, anchor: null, savedAt: 1,
    } as unknown as SketchDraft));
    expect(leaves()).toBe(false);
    const left = JSON.stringify([card("p2", "Other")]);
    window.localStorage.setItem("layerling.deletedDesign.p1", String(Date.now()));
    window.localStorage.setItem("layerling.projects", left);
    await act(async () => void window.dispatchEvent(new StorageEvent("storage", { key: "layerling.projects", newValue: left })));
    await pause(200);
    const asked = !leaves();
    await deleteSketchDraft("p1");
    expect(asked).toBe(false);
  });
});
