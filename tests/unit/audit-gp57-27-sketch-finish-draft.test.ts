// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Audit gp57-27: sketch draft must not be deleted on Finish before the committed body is actually stored in IndexedDB,
 * and a deferred deletion must never wipe a newer sketch started right after Finish.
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
  drafts: new Map<string, unknown>(),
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
import * as draftStore from "@/lib/sketchDraftStore";
import type { SketchDraft } from "@/lib/sketchDraftStore";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";

vi.setConfig({ testTimeout: 60_000 });
const OLD = 1_700_000_100_000;
const box = (width: number): WorkplaneShape => ({ ...makeShapeFromAsset(toolbarShapeAssets.find((asset) => asset.kind === "box")!, { x: 0, z: 0 }, {}), id: "box-1", width });
const draft = (id: string, height: number, savedAt = height) =>
  ({
    id,
    operation: "extrude",
    profile: { points: [{ id: "a", x: 0, z: 0 }], segments: [] },
    workplane: horizontalPlacementWorkplane(),
    editingId: null,
    extrudeHeight: height,
    turn: null,
    anchor: null,
    savedAt,
  }) as unknown as SketchDraft;

function installDraftDb() {
  const database = () => ({
    close() {},
    transaction() {
      const transaction: { oncomplete?: () => void; objectStore: () => unknown } = {
        objectStore: () => ({
          put: (value: SketchDraft) => { seen.drafts.set(value.id, value); },
          delete: (id: string) => { seen.drafts.delete(id); },
          get: (id: string) => {
            const request: { result?: unknown; onsuccess?: () => void } = { result: seen.drafts.get(id) };
            queueMicrotask(() => request.onsuccess?.());
            return request;
          },
        }),
      };
      setTimeout(() => transaction.oncomplete?.(), 0);
      return transaction;
    },
  });
  Object.defineProperty(window, "indexedDB", {
    configurable: true,
    value: {
      open: () => {
        const request: { result?: unknown; onsuccess?: () => void } = { result: database() };
        setTimeout(() => request.onsuccess?.(), 0);
        return request;
      },
      databases: async () => [],
    },
  });
}

let root: Root | null = null;
let host: HTMLElement | null = null;
const saved = { matchMedia: window.matchMedia, fetch: globalThis.fetch };

beforeEach(() => {
  window.localStorage.clear();
  window.localStorage.setItem("layerling.lostDesignsLookedFor", "1");
  seen.stored.clear();
  seen.drafts.clear();
  seen.editor = null;
  seen.refuses = false;
  forgetProjectPackingCaches();
  installDraftDb();
  window.matchMedia = vi.fn().mockImplementation((media: string) => ({ matches: false, media, addEventListener: vi.fn(), removeEventListener: vi.fn() })) as unknown as typeof window.matchMedia;
  globalThis.fetch = vi.fn().mockRejectedValue(new Error("offline")) as unknown as typeof fetch;
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});

afterEach(async () => {
  await act(async () => root?.unmount());
  host?.remove();
  root = null;
  host = null;
  await draftStore.deleteSketchDraft("p1").catch(() => undefined);
  await draftStore.deleteSketchDraft("p-seq").catch(() => undefined);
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

describe("Audit gp57-27: deferred sketch draft deletion on Finish", () => {
  it("deleteSketchDraft with ifNotNewerThan keeps a newer sketch started after Finish", async () => {
    const currentWrite = (draftStore as unknown as { currentSketchDraftWrite?: (id: string) => number }).currentSketchDraftWrite;
    expect(typeof currentWrite).toBe("function");

    await draftStore.saveSketchDraft(draft("p-seq", 10, 1000));
    const finishedAt = currentWrite!("p-seq");

    // User immediately opens a new sketch and draws before the previous body finishes saving.
    await draftStore.saveSketchDraft(draft("p-seq", 30, 2000));

    // Deferred deletion for the earlier finished sketch must NOT delete the newer draft.
    await (draftStore.deleteSketchDraft as (id: string, options?: { ifNotNewerThan?: number }) => Promise<void>)("p-seq", { ifNotNewerThan: finishedAt });
    expect((await draftStore.loadSketchDraft("p-seq"))?.extrudeHeight).toBe(30);

    // Deleting up to the newest write sequence DOES delete it.
    await (draftStore.deleteSketchDraft as (id: string, options?: { ifNotNewerThan?: number }) => Promise<void>)("p-seq", { ifNotNewerThan: currentWrite!("p-seq") });
    expect(await draftStore.loadSketchDraft("p-seq")).toBeNull();
  });

  it("keeps the sketch draft while the finished body save is refused and deletes it once the body is stored", async () => {
    const currentWrite = (draftStore as unknown as { currentSketchDraftWrite?: (id: string) => number }).currentSketchDraftWrite;
    expect(typeof currentWrite).toBe("function");

    window.localStorage.setItem("layerling.projects", JSON.stringify([{
      id: "p1", name: "Part", createdAt: 1_700_000_000_000, updatedAt: OLD, revision: OLD, shapes: 1, accent: "cyan", thumbnailUrl: null,
      workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0, folderId: null,
    }]));
    seen.stored.set("p1", {
      id: "p1",
      revision: OLD,
      updatedAt: OLD,
      lylPackage: await exportLylProject({
        projectId: "p1", projectName: "Part", createdAt: 1_700_000_000_000, modifiedAt: OLD, shapes: [box(20)], history: [editorHistoryEntry([box(20)], [])], historyIndex: 0,
        assets: [], workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0, compressionLevel: 1,
      }),
    });
    await draftStore.saveSketchDraft(draft("p1", 12, 1000));
    const finishedAt = currentWrite!("p1");

    window.history.replaceState(null, "", "/?editor=1&project=p1");
    host = document.body.appendChild(document.createElement("div"));
    root = createRoot(host);
    await act(async () => root!.render(createElement(Home)));
    await until(() => editor()?.projectId === "p1", "the editor");

    // Storage is full when Finish commits the new body -> draft stays in IndexedDB!
    seen.refuses = true;
    await act(async () => editor().onProjectShapesChange({
      projectId: "p1",
      shapes: [box(99)],
      history: [editorHistoryEntry([box(20)], []), editorHistoryEntry([box(99)], [])],
      historyIndex: 1,
      assets: [],
      attachments: [],
      projectName: "Part",
      projectCreatedAt: 1_700_000_000_000,
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      snapGrid: DEFAULT_SNAP_GRID,
      placementElevation: 0,
      immediate: true,
      clearSketchDraftUpTo: finishedAt,
    }));
    await until(() => editor().projectUnsaved, "refused body save");
    expect(seen.drafts.has("p1")).toBe(true);

    // Once room is freed and storeUnsavedAgain writes the body, the old sketch draft is finally deleted.
    seen.refuses = false;
    await act(async () => void document.dispatchEvent(new Event("visibilitychange")));
    await until(() => !editor().projectUnsaved, "body stored");
    await until(() => !seen.drafts.has("p1"), "sketch draft deleted after body stored");
    expect(seen.drafts.has("p1")).toBe(false);
  });
});
