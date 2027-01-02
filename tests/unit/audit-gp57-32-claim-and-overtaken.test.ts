// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import fs from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Audit gp57-32:
 * 1. If a follow-up `newerProjectShapesStored` read inside `queueProjectSave` (`again: true`) fails transiently after
 *    `writeProjectPackage` succeeded, it must NOT mark the revision in `overtakenUnsavedRef` (which permanently excluded
 *    the design from `storeUnsavedAgain` and left the unsaved banner / beforeunload stuck forever).
 * 2. In `openLylProjectFromFile`, the claimed project id must be captured BEFORE `await claimStoredWriteRevision` so a
 *    deletion arriving while awaiting `settledProjectSaves` cannot skip `releaseStoredWriteClaim` in `finally`.
 * 3. In `keepOwnVersion` and `takeIntoBrowser`, `try { ... } finally { releaseStoredWriteClaim(...) }` must immediately
 *    follow `await claimStoredWriteRevision(...)` with no unguarded work between them.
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
  failNextReadonlyGet: 0,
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
    transaction(_stores: unknown, mode?: string) {
      let open = 0;
      const transaction: { error?: unknown; oncomplete?: () => void; onabort?: () => void; onerror?: () => void; abort: () => void; objectStore: (name: string) => unknown } = {
        abort: () => transaction.onabort?.(),
        objectStore: () => null,
      };
      const run = (value: () => unknown) => {
        open += 1;
        const request: { result?: unknown; onsuccess?: () => void; onerror?: () => void } = {};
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
        get: (id: string) => {
          if (name === "projectShapes" && mode === "readonly" && seen.failNextReadonlyGet > 0) {
            seen.failNextReadonlyGet -= 1;
            open += 1;
            transaction.error = new DOMException("transient busy", "UnknownError");
            const request: { onerror?: () => void } = {};
            void Promise.resolve().then(() => {
              request.onerror?.();
              transaction.onabort?.();
            });
            return request;
          }
          return run(() => (name === "projectShapes" ? seen.stored.get(id) : undefined));
        },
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
  seen.failNextReadonlyGet = 0;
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

describe("Audit gp57-32: transient read failure in storeUnsavedAgain and claim release guards", () => {
  it("does not permanently blacklist an unsaved design in overtakenUnsavedRef when newerProjectShapesStored throws transiently", async () => {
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
    window.history.replaceState(null, "", "/?editor=1&project=p1");
    host = document.body.appendChild(document.createElement("div"));
    root = createRoot(host);
    await act(async () => root!.render(createElement(Home)));
    await until(() => editor()?.projectId === "p1", "the editor");

    // 1. Storage refuses initial save -> design is marked unsaved.
    seen.refuses = true;
    await act(async () => editor().onProjectShapesChange({
      projectId: "p1", shapes: [box(77)], history: [editorHistoryEntry([box(20)], []), editorHistoryEntry([box(77)], [])], historyIndex: 1, assets: [], attachments: [],
      projectName: "Part", projectCreatedAt: 1_700_000_000_000, workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0, immediate: true,
    }));
    await until(() => editor().projectUnsaved, "refused save");

    // 2. Room is freed, but the two readonly checks around the first retry throw transiently (put itself succeeds!).
    seen.refuses = false;
    seen.failNextReadonlyGet = 2;
    await act(async () => void document.dispatchEvent(new Event("visibilitychange")));
    await pause(300);

    // 3. A second visibilitychange once reads recover must clear unsaved status (not stay permanently locked out by overtakenUnsavedRef!).
    await act(async () => void document.dispatchEvent(new Event("visibilitychange")));
    await until(() => !editor().projectUnsaved, "unsaved status cleared on subsequent retry");
    expect(await widths(seen.stored.get("p1")!.lylPackage)).toEqual([77]);
  });

  it("captures claimed id before awaiting claimStoredWriteRevision in openLylProjectFromFile and guards keepOwnVersion/takeIntoBrowser immediately", () => {
    const pageSrc = fs.readFileSync(path.resolve(process.cwd(), "apps/web/src/app/page.tsx"), "utf8");
    // openLylProjectFromFile must capture claimId BEFORE awaiting claimStoredWriteRevision.
    const openStart = pageSrc.indexOf("const claimId = existing && !deleted(existing.id)");
    expect(openStart).toBeGreaterThan(-1);
    const openChunk = pageSrc.slice(openStart, openStart + 350);
    expect(openChunk).not.toContain("if (existing && !deleted(existing.id)) openClaim =");

    // keepOwnVersion must enter try immediately after claiming a revision.
    const keepStart = pageSrc.indexOf("const now = into ? await claimStoredWriteRevision(into.id, Date.now()) : Date.now();");
    const keepChunk = pageSrc.slice(keepStart, keepStart + 1000);
    expect(keepChunk.indexOf("try {")).toBeGreaterThan(-1);
    expect(keepChunk.indexOf("try {")).toBeLessThan(keepChunk.indexOf("projectShapeCacheEntryFromEditor"));

    // takeIntoBrowser must enter try before constructing project/entry after claiming a revision.
    const takeStart = pageSrc.indexOf("const claimedId = existing && !deleted(existing.id) ? existing.id : null;");
    const takeChunk = pageSrc.slice(takeStart, takeStart + 1200);
    expect(takeChunk.indexOf("try {")).toBeGreaterThan(-1);
    expect(takeChunk.indexOf("try {")).toBeLessThan(takeChunk.indexOf("activeExisting ="));
  });
});
