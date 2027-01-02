// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { WorkplaneShape } from "@/types/layerling";
import { editorSource } from "./editorPiece";

/*
 * Audit gp57-32:
 * 1. A finished sketch whose draft deletion is deferred until the committed body lands in IndexedDB must not re-open
 *    when switching to another design and back in the same session (which otherwise re-opens the finished sketch on top
 *    of the committed body and re-saves it past clearSketchDraftUpTo).
 * 2. When a design with a deferred sketch draft is saved via a start-page write (e.g. openProjectWithoutHistory) rather
 *    than queueProjectSave, clearUnsavedProject must still drain pendingSketchDraftClearRef and delete the old draft.
 * 3. finishSketch and cancelSketch must clear sketchDraftWriteRef synchronously so a save-now / beforeunload before
 *    React flushes effects cannot re-write the closed sketch past clearSketchDraftUpTo.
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
import { t } from "@/lib/i18n";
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
  await draftStore.deleteSketchDraft("p-defer").catch(() => undefined);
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
const button = (text: string, where: ParentNode = document) => [...where.querySelectorAll("button")].find((entry) => entry.textContent?.trim() === text);

describe("Audit gp57-32: deferred sketch draft hiding, synchronous write-ref clear, and start-page drain", () => {
  it("hides a deferred finished draft from loadSketchDraft in the same session while keeping it in IndexedDB until deleted", async () => {
    const defer = (draftStore as unknown as { deferSketchDraftDeletion?: (id: string, upTo: number) => void }).deferSketchDraftDeletion;
    expect(typeof defer).toBe("function");

    await draftStore.saveSketchDraft(draft("p-defer", 12, 1000));
    const finishedAt = draftStore.currentSketchDraftWrite("p-defer");
    defer!("p-defer", finishedAt);

    // Same session (switching designs while body save is pending/refused): must NOT resurrect finished draft,
    // yet IndexedDB still holds it in case the user reloads before the body is stored.
    expect(await draftStore.loadSketchDraft("p-defer")).toBeNull();
    expect(seen.drafts.has("p-defer")).toBe(true);

    // Starting a genuinely new sketch afterwards clears the suppression and loads normally.
    await draftStore.saveSketchDraft(draft("p-defer", 28, 2000));
    expect((await draftStore.loadSketchDraft("p-defer"))?.extrudeHeight).toBe(28);
  });

  it("drains pendingSketchDraftClearRef and deletes the deferred sketch draft when openProjectWithoutHistory stores the design", async () => {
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
    const finishedAt = draftStore.currentSketchDraftWrite("p1");

    window.history.replaceState(null, "", "/?editor=1&project=p1");
    host = document.body.appendChild(document.createElement("div"));
    root = createRoot(host);
    await act(async () => root!.render(createElement(Home)));
    await until(() => editor()?.projectId === "p1", "the editor");

    // Storage is full when Finish commits the body.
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

    // Go to start page, free storage, and save via "Open without history" (bypasses queueProjectSave).
    await act(async () => editor().onHome({ itemCount: 1 }));
    const card = await until(() => host!.querySelector(".project-card"), "start page card");
    seen.refuses = false;
    await act(async () => card.querySelector<HTMLButtonElement>(".project-menu-trigger")!.click());
    await act(async () => (await until(() => button(t("dashboard.openWithoutHistory")), "history cut menu")).click());
    const dialog = await until(() => document.querySelector("[aria-labelledby='history-cut-project-title']"), "confirm dialog");
    await act(async () => button(t("dashboard.openWithoutHistory"), dialog)!.click());

    await until(() => !seen.drafts.has("p1"), "deferred sketch draft deleted after openProjectWithoutHistory stored body");
    expect(seen.drafts.has("p1")).toBe(false);
  });

  it("clears sketchDraftWriteRef synchronously in finishSketch and cancelSketch", () => {
    const cancelSrc = editorSource("const cancelSketch = useCallback(() => {", "// A closed sketch lets go");
    const finishSrc = editorSource("const finishSketch = useCallback(async () => {", "/** What this design has beside its scene right now");
    expect(cancelSrc).toContain("sketchDraftWriteRef.current = null;");
    expect(finishSrc).toContain("sketchDraftWriteRef.current = null;");
    expect(finishSrc).toContain("deferSketchDraftDeletion(");
  });
});
