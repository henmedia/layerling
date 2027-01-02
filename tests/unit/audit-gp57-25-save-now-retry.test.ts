// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { WorkplaneShape } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

type EditorProps = {
  projectId: string | null;
  initialShapes: WorkplaneShape[];
  projectUnsaved: { kind: string } | null;
  onHome: (leaving?: { itemCount: number }) => void;
  onProjectShapesChange: (snapshot: Record<string, unknown>) => void;
};

const seen = vi.hoisted(() => ({
  editor: null as unknown,
  stored: new Map<string, { id: string; revision: number; updatedAt: number; lylPackage: Uint8Array }>(),
  refuses: false,
  unpackable: 0,
  putCalls: 0,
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
vi.mock("@/lib/lylProject", async (original) => {
  const real = await original<typeof import("@/lib/lylProject")>();
  return {
    ...real,
    exportLylProject: async (input: Parameters<typeof real.exportLylProject>[0]) => {
      if (seen.unpackable && input.shapes.some((shape) => shape.width === seen.unpackable)) throw new RangeError("Array buffer allocation failed");
      return real.exportLylProject(input);
    },
  };
});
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
          if (name === "projectShapes") seen.putCalls += 1;
          if (!seen.refuses) return run(() => { if (name === "projectShapes") seen.stored.set(record.id, record); });
          open += 1;
          transaction.error = new DOMException("", "QuotaExceededError");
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
import { designsSettled, designSaveState } from "@/lib/leaveGuard";
import { exportLylProject, forgetProjectPackingCaches, importLylProject } from "@/lib/lylProject";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { SAVE_NOW_EVENT } from "@/lib/useNewVersionNotice";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";

vi.setConfig({ testTimeout: 60_000 });
const OLD = 1_700_000_100_000;
const box = (width: number): WorkplaneShape => ({ ...makeShapeFromAsset(toolbarShapeAssets.find((asset) => asset.kind === "box")!, { x: 0, z: 0 }, {}), id: "box-1", width });
const widths = async (bytes: Uint8Array) => (await importLylProject(bytes.slice())).shapes.map((shape) => shape.width);

let root: Root | null = null;
let host: HTMLElement | null = null;
const saved = { matchMedia: window.matchMedia, fetch: globalThis.fetch };

beforeEach(() => {
  window.localStorage.clear();
  window.localStorage.setItem("layerling.lostDesignsLookedFor", "1");
  seen.stored.clear();
  seen.editor = null;
  seen.refuses = false;
  seen.unpackable = 0;
  seen.putCalls = 0;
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
  throw new Error(`${what} never came`);
}

async function openAndFailSave({ unpackable = false } = {}) {
  window.localStorage.setItem("layerling.projects", JSON.stringify([{
    id: "p1", name: "Part", createdAt: 1_700_000_000_000, updatedAt: OLD, revision: OLD, shapes: 1, accent: "cyan", thumbnailUrl: null,
    workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0, folderId: null,
  }]));
  seen.stored.set("p1", {
    id: "p1", revision: OLD, updatedAt: OLD,
    lylPackage: await exportLylProject({
      projectId: "p1", projectName: "Part", createdAt: 1_700_000_000_000, modifiedAt: OLD, shapes: [box(20)], history: [editorHistoryEntry([box(20)], [])], historyIndex: 0,
      assets: [], workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0, compressionLevel: 1,
    }),
  });
  window.history.replaceState(null, "", "/?editor=1&project=p1");
  host = document.body.appendChild(document.createElement("div"));
  root = createRoot(host);
  await act(async () => root!.render(createElement(Home)));
  await until(() => editor()?.projectId === "p1", "the editor");
  if (unpackable) seen.unpackable = 77;
  else seen.refuses = true;
  await act(async () => editor().onProjectShapesChange({
    projectId: "p1", shapes: [box(77)], history: [editorHistoryEntry([box(20)], []), editorHistoryEntry([box(77)], [])], historyIndex: 1, assets: [], attachments: [],
    projectName: "Part", projectCreatedAt: 1_700_000_000_000, workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0, immediate: true,
  }));
  await until(() => editor().projectUnsaved, "the refused save");
}

describe("Audit gp57-25: SAVE_NOW_EVENT retries unsaved storage-full designs once storage is freed", () => {
  it("stays unsaved while storage is still full, then saves and settles on SAVE_NOW_EVENT after storage is freed", async () => {
    await openAndFailSave();
    expect(designSaveState().unsaved).toBe(true);

    // Storage is still full: Save-and-reload must NOT report settled.
    await act(async () => { window.dispatchEvent(new Event(SAVE_NOW_EVENT)); });
    const settledWhileFull = await designsSettled(designSaveState, (ms) => new Promise((r) => setTimeout(r, ms)), 100, 3000);
    expect(settledWhileFull).toBe(false);
    expect(seen.stored.get("p1")?.revision).toBe(OLD);

    // Storage is freed: SAVE_NOW_EVENT retries the unsaved design, writes the newest state, and designsSettled resolves true.
    seen.refuses = false;
    await act(async () => { window.dispatchEvent(new Event(SAVE_NOW_EVENT)); });
    const settledAfterFree = await designsSettled(designSaveState, (ms) => new Promise((r) => setTimeout(r, ms)), 100, 5000);
    expect(settledAfterFree).toBe(true);
    expect(editor().projectUnsaved).toBeNull();
    expect((seen.stored.get("p1")?.revision ?? 0)).toBeGreaterThan(OLD);
    expect(await widths(seen.stored.get("p1")!.lylPackage)).toEqual([77]);
  });

  it("does not retry deterministic out-of-memory pack failures on SAVE_NOW_EVENT", async () => {
    await openAndFailSave({ unpackable: true });
    expect(editor().projectUnsaved?.kind).toBe("outOfMemory");
    const callsBefore = seen.putCalls;
    await act(async () => { window.dispatchEvent(new Event(SAVE_NOW_EVENT)); });
    const settled = await designsSettled(designSaveState, (ms) => new Promise((r) => setTimeout(r, ms)), 80, 1000);
    expect(settled).toBe(false);
    expect(seen.putCalls).toBe(callsBefore);
  });
});
