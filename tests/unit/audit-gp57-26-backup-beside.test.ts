// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { unzipSync } from "fflate";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * What a design keeps beside its bodies - measurements, the title block, the presentation's text, named selections, saved
 * views, the plate settings - is stored on its own, not with the package of the design. Changed after the last change of a
 * body, it was missing from "Back up all", which took the package as it was, and the design counted as backed up.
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
import { writeDesignDrawingInfo } from "@/lib/drawingInfo";
import { writeTape } from "@/lib/tapeStore";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { exportLylProject, forgetProjectPackingCaches, importLylProject } from "@/lib/lylProject";
import { t } from "@/lib/i18n";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";

vi.setConfig({ testTimeout: 60_000 });
const OLD = 1_700_000_100_000;
const box = (width: number): WorkplaneShape => ({ ...makeShapeFromAsset(toolbarShapeAssets.find((asset) => asset.kind === "box")!, { x: 0, z: 0 }, {}), id: "box-1", width });
const widths = async (bytes: Uint8Array) => (await importLylProject(bytes.slice())).shapes.map((shape) => shape.width);

let root: Root | null = null;
let host: HTMLElement | null = null;
let downloads: Blob[] = [];
const saved = { matchMedia: window.matchMedia, fetch: globalThis.fetch, create: URL.createObjectURL, revoke: URL.revokeObjectURL };

beforeEach(() => {
  window.localStorage.clear();
  window.localStorage.setItem("layerling.lostDesignsLookedFor", "1");
  seen.stored.clear();
  seen.editor = null;
  seen.refuses = false;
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
const notices = () => [...document.querySelectorAll("[role=status], [role=alert]")].map((entry) => entry.textContent).join(" | ");
const button = (text: string, where: ParentNode = document) => [...where.querySelectorAll("button")].find((entry) => entry.textContent?.trim() === text);

const packed = (width = 20) => exportLylProject({
  projectId: "p1", projectName: "Part", createdAt: 1_700_000_000_000, modifiedAt: OLD, shapes: [box(width)], history: [editorHistoryEntry([box(width)], [])], historyIndex: 0,
  assets: [], workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0, compressionLevel: 1,
});
const tape = { points: [{ id: "tape-point-1", x: 0, y: 0, z: 0 }, { id: "tape-point-2", x: 20, y: 0, z: 0 }], segments: [{ id: "tape-segment-3", startId: "tape-point-1", endId: "tape-point-2" }] };

const bytesOf = (blob: Blob) => new Promise<Uint8Array>((resolve) => {
  const reader = new FileReader();
  reader.onload = () => resolve(new Uint8Array(reader.result as ArrayBuffer));
  reader.readAsArrayBuffer(blob);
});

/** The design's start page, with what `change` does to it after it was stored, and the design in "Back up all". */
async function backedUp(lylPackage: Uint8Array, change: () => void, workspace: object = DEFAULT_WORKPLANE_WORKSPACE) {
  window.localStorage.setItem("layerling.projects", JSON.stringify([{
    id: "p1", name: "Part", createdAt: 1_700_000_000_000, updatedAt: OLD, revision: OLD, shapes: 1, accent: "cyan", thumbnailUrl: null,
    workspace, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0, folderId: null,
  }]));
  seen.stored.set("p1", { id: "p1", revision: OLD, updatedAt: OLD, lylPackage });
  change();
  host = document.body.appendChild(document.createElement("div"));
  root = createRoot(host);
  await act(async () => root!.render(createElement(Home)));
  await act(async () => (await until(() => button("Back up all", host!), "the start page")).click());
  const zip = await until(() => downloads[0], "the backup");
  await pause();
  return unzipSync(await bytesOf(zip))["Part.lyl"]!;
}

describe("a backup of all designs", () => {
  it("holds what was changed beside the bodies since the design was stored", async () => {
    const bytes = await backedUp(await packed(), () => {
      writeTape("p1", tape);
      writeDesignDrawingInfo("p1", { number: "D-7", revision: "B" });
    }, { ...DEFAULT_WORKPLANE_WORKSPACE, width: 300, depth: 310 });
    const design = await importLylProject(bytes.slice());
    expect(design.shapes.map((shape) => shape.width)).toEqual([20]);
    expect(design.tapeMeasurements?.segments).toHaveLength(1);
    expect(design.drawingInfo).toMatchObject({ number: "D-7", revision: "B" });
    expect(design.workspace).toMatchObject({ width: 300, depth: 310 });
  });

  it("keeps what only the stored design has, and leaves one alone that has all of it", async () => {
    writeTape("p1", tape);
    const stored = await packed();
    const bytes = await backedUp(stored, () => writeTape("p1", null));
    expect(Buffer.from(bytes).equals(Buffer.from(stored))).toBe(true);
  });

  it("does not pack a design anew for a habit of this browser, which its card carries as well", async () => {
    const stored = await packed();
    const bytes = await backedUp(stored, () => undefined, { ...DEFAULT_WORKPLANE_WORKSPACE, flushFaces: !DEFAULT_WORKPLANE_WORKSPACE.flushFaces, viewCubeSideLock: !DEFAULT_WORKPLANE_WORKSPACE.viewCubeSideLock });
    expect(Buffer.from(bytes).equals(Buffer.from(stored))).toBe(true);
  });
});
