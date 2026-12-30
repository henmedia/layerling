// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { zipSync } from "fflate";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const database = vi.hoisted(() => ({
  stored: new Map<string, { id: string; revision: number; updatedAt: number; lylPackage: Uint8Array }>(),
  pausePutCount: 0,
  putCount: 0,
  onPutPaused: null as null | (() => void),
  releasePut: null as null | (() => void),
}));

const folderMock = vi.hoisted(() => ({
  writeCalls: 0,
}));

vi.mock("@/components/LayerlingEditor", () => ({ LayerlingEditor: () => null }));
vi.mock("@/lib/textFonts", async (original) => ({ ...(await original<object>()), loadTextFonts: async () => undefined }));
vi.mock("@/lib/customFontStore", async (original) => ({ ...(await original<object>()), loadStoredCustomFonts: async () => undefined }));
vi.mock("@/lib/editorMeshCore", async (original) => ({ ...(await original<object>()), getManifoldRuntime: async () => undefined }));
vi.mock("@/lib/fileBackups", async (original) => ({
  ...(await original<typeof import("@/lib/fileBackups")>()),
  backupFolderSupported: () => true,
  backupFolderState: async () => ({ name: "Backups", permission: "granted" as const }),
  backupFolderWritable: async () => true,
  writeFullBackupIntoFolder: vi.fn(async () => {
    folderMock.writeCalls += 1;
    return "written" as const;
  }),
  addFileBackup: vi.fn(async () => ({ backup: { id: "snap-1" }, folder: "none" as const })),
}));

vi.mock("@/lib/projectShapesDb", async (original) => ({
  ...(await original<object>()),
  openProjectShapesDatabase: async () => ({
    close() {},
    transaction() {
      let open = 0;
      const transaction: { oncomplete?: () => void; abort: () => void; objectStore: (name: string) => unknown } = {
        abort() {},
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
      const runAsync = (work: () => Promise<unknown>) => {
        open += 1;
        const request: { result?: unknown; onsuccess?: () => void } = {};
        void work().then((result) => {
          request.result = result;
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
        put: (record: { id: string; revision: number; updatedAt: number; lylPackage: Uint8Array }) => runAsync(async () => {
          if (name === "projectShapes") {
            database.putCount += 1;
            if (database.pausePutCount > 0 && database.putCount === database.pausePutCount) {
              await new Promise<void>((resolve) => {
                database.releasePut = resolve;
                database.onPutPaused?.();
              });
            }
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

const packDesign = (id: string, projectName: string, createdAt: number) => exportLylProject({
  projectId: id,
  projectName,
  createdAt,
  modifiedAt: createdAt,
  shapes: [box(10)],
  history: [],
  historyIndex: 0,
  assets: [],
  workspace: DEFAULT_WORKPLANE_WORKSPACE,
  snapGrid: DEFAULT_SNAP_GRID,
  placementElevation: 0,
  compressionLevel: 1,
});

let root: Root | null = null;
let host: HTMLElement | null = null;
const saved = { matchMedia: window.matchMedia, fetch: globalThis.fetch };

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  window.localStorage.clear();
  window.localStorage.setItem("layerling.lostDesignsLookedFor", "1");
  window.history.replaceState(null, "", "/");
  database.stored.clear();
  database.pausePutCount = 0;
  database.putCount = 0;
  database.onPutPaused = null;
  database.releasePut = null;
  folderMock.writeCalls = 0;
  forgetProjectPackingCaches();
  Object.defineProperty(window, "indexedDB", { configurable: true, value: { open: () => { throw new Error("none"); }, databases: async () => [] } });
  window.matchMedia = vi.fn().mockImplementation((media: string) => ({ matches: false, media, addEventListener: vi.fn(), removeEventListener: vi.fn() })) as unknown as typeof window.matchMedia;
  globalThis.fetch = vi.fn().mockRejectedValue(new Error("offline")) as unknown as typeof fetch;
});

afterEach(() => {
  database.releasePut?.();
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
  vi.useRealTimers();
});

describe("audit gp43-03: hourly folder backup waits while a backup restore is running", () => {
  it("does not write an automatic folder backup mid-restore", async () => {
    const zip = zipSync({
      "Part 1.lyl": await packDesign("p1", "Part 1", 1_700_000_001_000),
      "Part 2.lyl": await packDesign("p2", "Part 2", 1_700_000_002_000),
    });
    const file = new File([zip as BlobPart], "layerling backup 2026-12-28 12-00-00.zip");
    Object.defineProperty(file, "arrayBuffer", { value: async () => zip.slice().buffer, configurable: true });

    let paused!: () => void;
    const hitPause = new Promise<void>((resolve) => { paused = resolve; });
    database.pausePutCount = 2;
    database.onPutPaused = paused;

    host = document.body.appendChild(document.createElement("div"));
    root = createRoot(host);
    await act(async () => { root!.render(createElement(Home)); });
    await act(async () => { await vi.advanceTimersByTimeAsync(100); });

    // Start restore before the 5 s initial hourly-backup timer fires.
    const input = host.querySelector<HTMLInputElement>("input.hidden-file-input[multiple]")!;
    Object.defineProperty(input, "files", { value: [file], configurable: true });
    await act(async () => void input.dispatchEvent(new Event("change", { bubbles: true })));
    await act(async () => { await hitPause; });

    // While paused on design 2 of 2, advance past both the 5 s startup timer and the 60 s interval.
    await act(async () => { await vi.advanceTimersByTimeAsync(65_000); });
    expect(folderMock.writeCalls).toBe(0);

    // Finish restore: now the next interval writes the complete backup.
    await act(async () => { database.releasePut!(); });
    await act(async () => { await vi.advanceTimersByTimeAsync(65_000); });
    expect(folderMock.writeCalls).toBe(1);
  }, 30_000);
});
