// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { EditorRescueHold } from "@/lib/unsavedRescue";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Audit gp57-49 (Items 1 & 2):
 * 1. A state emitted during an active drag / inspector field focus (e.g. on tab switch) that finishes on that exact
 *    already-synced state must NOT be discarded or rolled back to an older unsaved revision on cross-tab rescue.
 * 2. When takeover is deferred (open sketch, open group, active drag, or CAD computation) and storage frees up before
 *    Tab A finishes, Tab A's finished save must NOT overwrite Tab B's newer saved state on the original design:
 *    Tab A's finished state becomes the local rescue copy and the original design takes Tab B's state — also when
 *    Tab B's save lands in IndexedDB while Tab A's save is already in flight.
 */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

type EditorProps = {
  projectId: string | null;
  projectName?: string;
  initialShapes: WorkplaneShape[];
  projectUnsaved: unknown;
  openedMessage?: { projectId: string; text: string; wrong: boolean } | null;
  unsavedSyncGuardRef?: { current: (() => EditorRescueHold) | null };
  onUnsavedSyncReady?: () => void;
  onHome: (leaving?: { itemCount: number }) => void;
  onProjectShapesChange: (snapshot: Record<string, unknown>) => number | void;
};

const seen = vi.hoisted(() => ({
  editor: null as unknown,
  stored: new Map<string, { id: string; revision: number; updatedAt: number; lylPackage: Uint8Array }>(),
  refuses: false,
  hold: null as EditorRescueHold | null,
  beforePut: null as ((record: { id: string; revision: number }) => Promise<void> | void) | null,
}));
const editor = () => seen.editor as EditorProps;

vi.mock("@/components/LayerlingEditor", () => ({
  LayerlingEditor: (props: unknown) => {
    const typed = props as EditorProps;
    seen.editor = typed;
    if (typed.unsavedSyncGuardRef) {
      typed.unsavedSyncGuardRef.current = () =>
        seen.hold ?? { dragging: false, cadBusy: false, openGroup: false, sketchOpen: false, pendingSync: false, editorVisible: true };
    }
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
        void Promise.resolve().then(async () => {
          request.result = await value();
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
        get: (id: string) => run(async () => {
          if (name === "projectShapes" && seen.beforePut) {
            const hook = seen.beforePut;
            seen.beforePut = null;
            await hook({ id, revision: 0 });
          }
          return name === "projectShapes" ? seen.stored.get(id) : undefined;
        }),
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
import { exportLylProject, forgetProjectPackingCaches, importLylProject } from "@/lib/lylProject";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";

vi.setConfig({ testTimeout: 60_000 });
const OLD = 1_700_000_100_000;
const box = (width: number): WorkplaneShape => ({
  ...makeShapeFromAsset(toolbarShapeAssets.find((asset) => asset.kind === "box")!, { x: 0, z: 0 }, {}),
  id: "box-1",
  width,
});
const widths = async (bytes: Uint8Array) => (await importLylProject(bytes.slice())).shapes.map((shape) => shape.width);

let root: Root | null = null;
let host: HTMLElement | null = null;
const saved = { matchMedia: window.matchMedia, fetch: globalThis.fetch };

beforeEach(() => {
  window.localStorage.clear();
  window.sessionStorage.clear();
  window.localStorage.setItem("layerling.lostDesignsLookedFor", "1");
  seen.stored.clear();
  seen.editor = null;
  seen.refuses = false;
  seen.hold = null;
  seen.beforePut = null;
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
  window.sessionStorage.clear();
  window.history.replaceState(null, "", "/");
  window.matchMedia = saved.matchMedia;
  globalThis.fetch = saved.fetch;
  delete (window as { indexedDB?: unknown }).indexedDB;
  vi.restoreAllMocks();
});

const pause = (ms = 20) => act(async () => new Promise((done) => setTimeout(done, ms)));
async function until<T>(ready: () => T | Promise<T>, what: string): Promise<NonNullable<T>> {
  for (let turn = 0; turn < 400; turn += 1) {
    const value = await ready();
    if (value) return value as NonNullable<T>;
    await pause();
  }
  throw new Error(`${what} never came`);
}

const makeCard = (id: string, name: string, extra: Record<string, unknown> = {}) => ({
  id,
  name,
  createdAt: 1_700_000_000_000,
  updatedAt: OLD,
  revision: OLD,
  shapes: 1,
  accent: "cyan" as const,
  thumbnailUrl: null,
  workspace: DEFAULT_WORKPLANE_WORKSPACE,
  snapGrid: DEFAULT_SNAP_GRID,
  placementElevation: 0,
  folderId: null,
  ...extra,
});

const makeRecord = async (id: string, revision: number, width: number, name = "Part") => ({
  id,
  revision,
  updatedAt: revision,
  lylPackage: await exportLylProject({
    projectId: id,
    projectName: name,
    createdAt: 1_700_000_000_000,
    modifiedAt: revision,
    shapes: [box(width)],
    notes: [],
    history: [editorHistoryEntry([box(width)], [])],
    historyIndex: 0,
    assets: [],
    attachments: [],
    workspace: DEFAULT_WORKPLANE_WORKSPACE,
    snapGrid: DEFAULT_SNAP_GRID,
    placementElevation: 0,
    compressionLevel: 1,
  }),
});

const storedList = () => JSON.parse(window.localStorage.getItem("layerling.projects") ?? "[]") as Array<{ id: string; name: string; revision?: number }>;

async function dispatchOtherTabSave(id: string, width: number, rev: number) {
  seen.stored.set(id, await makeRecord(id, rev, width));
  const next = storedList().map((project) => (project.id === id ? { ...project, revision: rev, updatedAt: rev, shapes: 1 } : project));
  const raw = JSON.stringify(next);
  window.localStorage.setItem("layerling.projects", raw);
  await act(async () => {
    window.dispatchEvent(new StorageEvent("storage", { key: "layerling.projects", newValue: raw }));
  });
}

async function mountEditorOnP1() {
  window.localStorage.setItem("layerling.projects", JSON.stringify([makeCard("p1", "Part")]));
  seen.stored.set("p1", await makeRecord("p1", OLD, 20));
  window.history.replaceState(null, "", "/?editor=1&project=p1");
  host = document.body.appendChild(document.createElement("div"));
  root = createRoot(host);
  await act(async () => root!.render(createElement(Home)));
  await until(() => editor()?.projectId === "p1", "editor p1");
}

function sendEdit(width: number, extra: Record<string, unknown> = {}) {
  return editor().onProjectShapesChange({
    projectId: "p1",
    shapes: [box(width)],
    history: [editorHistoryEntry([box(width)], [])],
    historyIndex: 0,
    assets: [],
    attachments: [],
    projectName: "Part",
    projectCreatedAt: 1_700_000_000_000,
    workspace: DEFAULT_WORKPLANE_WORKSPACE,
    snapGrid: DEFAULT_SNAP_GRID,
    placementElevation: 0,
    immediate: true,
    ...extra,
  });
}

describe("Audit gp57-49: mid-drag finish rescue and deferred takeover overwrite protection", () => {
  it("rescues a finished drag/inspector edit emitted during interaction even when no second commit follows", async () => {
    await mountEditorOnP1();

    // No prior committed unsaved edit: user adjusts inspector slider/field -> visibilitychange flushes width 81 while dragging.
    seen.refuses = true;
    seen.hold = { dragging: true, cadBusy: false, openGroup: false, sketchOpen: false, pendingSync: false, editorVisible: true };
    await act(async () => {
      sendEdit(81, { duringDrag: true });
    });
    await until(() => editor().projectUnsaved, "p1 unsaved after mid-drag flush");

    // Tab B saves width 30 while Tab A is still holding interaction -> takeover waits.
    await dispatchOtherTabSave("p1", 30, Date.now() + 60_000);
    await pause(100);
    expect(storedList()).toHaveLength(1);
    expect(editor().initialShapes[0]?.width).not.toBe(30);

    // Interaction ends on that exact same width 81 (so editor skips re-emitting because lastProjectShapesSyncRef matches).
    seen.hold = { dragging: false, cadBusy: false, openGroup: false, sketchOpen: false, pendingSync: false, editorVisible: true };
    seen.refuses = false;
    await act(async () => editor().onUnsavedSyncReady?.());

    const copy = await until(() => storedList().find((project) => project.id !== "p1"), "rescue copy for finished drag 81");
    await until(() => seen.stored.has(copy.id), "rescue copy saved");
    expect(await widths(seen.stored.get(copy.id)!.lylPackage)).toEqual([81]);
    expect(editor().initialShapes[0]?.width).toBe(30);
  });

  it("rescues the latest finished state (81) instead of an older unsaved state (77) when interaction finishes on already-emitted 81", async () => {
    await mountEditorOnP1();

    seen.refuses = true;
    await act(async () => { sendEdit(77); });
    await until(() => editor().projectUnsaved, "p1 unsaved 77");

    seen.hold = { dragging: true, cadBusy: false, openGroup: false, sketchOpen: false, pendingSync: false, editorVisible: true };
    await act(async () => { sendEdit(81, { duringDrag: true }); });
    await dispatchOtherTabSave("p1", 30, Date.now() + 60_000);
    await pause(80);
    expect(storedList()).toHaveLength(1);

    // Drag finishes on 81 without emitting again -> latest held state 81 counts.
    seen.hold = { dragging: false, cadBusy: false, openGroup: false, sketchOpen: false, pendingSync: false, editorVisible: true };
    seen.refuses = false;
    await act(async () => editor().onUnsavedSyncReady?.());

    const copy = await until(() => storedList().find((project) => project.id !== "p1"), "rescue copy 81");
    await until(() => seen.stored.has(copy.id), "copy 81 stored");
    expect(await widths(seen.stored.get(copy.id)!.lylPackage)).toEqual([81]);
    expect(editor().initialShapes[0]?.width).toBe(30);
  });

  for (const mode of ["sketchOpen", "openGroup", "dragging", "cadBusy"] as const) {
    it(`does not overwrite Tab B when deferred takeover (${mode}) finishes after storage frees up`, async () => {
      await mountEditorOnP1();

      // 1. Storage full in Tab A: unsaved edit width 77 fails.
      seen.refuses = true;
      await act(async () => { sendEdit(77); });
      await until(() => editor().projectUnsaved, "p1 unsaved");

      // 2. Tab A enters deferred state (sketch / group / drag / CAD).
      seen.hold = {
        dragging: mode === "dragging",
        cadBusy: mode === "cadBusy",
        openGroup: mode === "openGroup",
        sketchOpen: mode === "sketchOpen",
        pendingSync: false,
        editorVisible: true,
      };

      // 3. Tab B saves width 30 while Tab A is deferred.
      const revB = Date.now() + 60_000;
      await dispatchOtherTabSave("p1", 30, revB);
      await pause(100);
      expect(storedList()).toHaveLength(1);

      // 4. Storage frees up; Tab A finishes its sketch/group/drag/CAD and commits finished width 99.
      seen.refuses = false;
      seen.hold = { dragging: false, cadBusy: false, openGroup: false, sketchOpen: false, pendingSync: false, editorVisible: true };
      await act(async () => {
        sendEdit(99);
        editor().onUnsavedSyncReady?.();
      });

      // Tab B's width 30 MUST remain on p1; Tab A's finished width 99 MUST become the rescue copy!
      const copy = await until(() => storedList().find((project) => project.id !== "p1"), `rescue copy after ${mode}`);
      await until(() => seen.stored.has(copy.id), `rescue copy stored after ${mode}`);
      await until(() => editor().initialShapes[0]?.width === 30, `p1 takes Tab B 30 after ${mode}`);
      expect(await widths(seen.stored.get("p1")!.lylPackage)).toEqual([30]);
      expect(await widths(seen.stored.get(copy.id)!.lylPackage)).toEqual([99]);
      expect(editor().projectUnsaved).toBeNull();
    });
  }

  it("does not overwrite Tab B when Tab B saves to IndexedDB while Tab A's save is already in flight", async () => {
    await mountEditorOnP1();

    // 1. Storage full in Tab A: unsaved edit 77 fails.
    seen.refuses = true;
    await act(async () => { sendEdit(77); });
    await until(() => editor().projectUnsaved, "p1 unsaved");

    // 2. Storage frees up; Tab A starts saving a new edit (width 99) BEFORE receiving any storage event from Tab B.
    //    Right as Tab A's IndexedDB write transaction checks the store, Tab B's newer save (width 30) lands in IndexedDB!
    seen.refuses = false;
    const revB = OLD + 500;
    const tabBRecord = await makeRecord("p1", revB, 30);
    seen.beforePut = ({ id }) => {
      if (id !== "p1") return;
      seen.stored.set("p1", tabBRecord);
      const next = storedList().map((project) => (project.id === "p1" ? { ...project, revision: revB, updatedAt: revB, shapes: 1 } : project));
      window.localStorage.setItem("layerling.projects", JSON.stringify(next));
    };

    await act(async () => { sendEdit(99); });

    // Tab A's in-flight write must NOT overwrite Tab B's 30 in IndexedDB; Tab A's 99 becomes the rescue copy and p1 gets 30!
    const copy = await until(() => storedList().find((project) => project.id !== "p1"), "rescue copy after in-flight race");
    await until(() => seen.stored.has(copy.id), "rescue copy stored after in-flight race");
    await until(() => editor().initialShapes[0]?.width === 30, "p1 shows Tab B 30 after in-flight race");
    expect(await widths(seen.stored.get("p1")!.lylPackage)).toEqual([30]);
    expect(await widths(seen.stored.get(copy.id)!.lylPackage)).toEqual([99]);
    expect(editor().projectUnsaved).toBeNull();
  });
});
