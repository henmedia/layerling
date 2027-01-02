// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { unzipSync, zipSync } from "fflate";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * The browser would not store the newest state of a design (its storage is full), so that state is in the page alone. The
 * start page worked with the older stored copy all the same: "Open without history" put it over the newest state, "Back up
 * all" packed it and counted the design as backed up, and it was the one that went to the server. The real page, with the
 * editor replaced and a browser database in memory.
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
  /** The versions put under "Earlier versions". */
  kept: [] as { bytes: Uint8Array }[],
  /** Packing a body of this width runs out of memory. */
  unpackable: 0,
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
vi.mock("@/lib/fileBackups", async (original) => ({
  ...(await original<object>()),
  addFileBackup: async (version: { bytes: Uint8Array }) => void seen.kept.push(version),
}));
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
  seen.kept = [];
  seen.unpackable = 0;
  downloads = [];
  forgetProjectPackingCaches();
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
  delete (HTMLAnchorElement.prototype as { click?: unknown }).click;
  URL.createObjectURL = saved.create;
  URL.revokeObjectURL = saved.revoke;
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
const button = (text: string, where: ParentNode = document) => [...where.querySelectorAll("button")].find((entry) => entry.textContent?.trim() === text);

/** A design stored with a box 20 wide (`stored`) or never stored, its box made 77 wide, which the full storage refuses, and back on the start page. */
async function leaveUnsaved({ stored = true } = {}) {
  window.localStorage.setItem("layerling.projects", JSON.stringify([{
    id: "p1", name: "Part", createdAt: 1_700_000_000_000, updatedAt: OLD, revision: OLD, shapes: stored ? 1 : 0, accent: "cyan", thumbnailUrl: null,
    workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0, folderId: null,
  }]));
  if (stored) {
    seen.stored.set("p1", {
      id: "p1", revision: OLD, updatedAt: OLD,
      lylPackage: await exportLylProject({
        projectId: "p1", projectName: "Part", createdAt: 1_700_000_000_000, modifiedAt: OLD, shapes: [box(20)], history: [editorHistoryEntry([box(20)], [])], historyIndex: 0,
        assets: [], workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0, compressionLevel: 1,
      }),
    });
  }
  window.history.replaceState(null, "", "/?editor=1&project=p1");
  host = document.body.appendChild(document.createElement("div"));
  root = createRoot(host);
  await act(async () => root!.render(createElement(Home)));
  await until(() => editor()?.projectId === "p1", "the editor");
  expect(editor().initialShapes.map((shape) => shape.width)).toEqual(stored ? [20] : []);
  seen.refuses = true;
  await act(async () => editor().onProjectShapesChange({
    projectId: "p1", shapes: [box(77)], history: [editorHistoryEntry([box(20)], []), editorHistoryEntry([box(77)], [])], historyIndex: 1, assets: [], attachments: [],
    projectName: "Part", projectCreatedAt: 1_700_000_000_000, workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0, immediate: true,
  }));
  await until(() => editor().projectUnsaved, "the refused save");
  expect(seen.stored.get("p1")?.revision).toBe(stored ? OLD : undefined);
  await act(async () => editor().onHome({ itemCount: 1 }));
  await until(() => host!.querySelector(".project-card .project-menu-trigger"), "the start page");
}

const bytesOf = (blob: Blob) => new Promise<Uint8Array>((resolve) => {
  const reader = new FileReader();
  reader.onload = () => resolve(new Uint8Array(reader.result as ArrayBuffer));
  reader.readAsArrayBuffer(blob);
});

async function backUpAll() {
  await act(async () => button("Back up all", host!)!.click());
  const zip = await until(() => downloads[0], "the backup");
  await pause();
  return unzipSync(await bytesOf(zip));
}

describe("a design whose newest state the browser did not store", () => {
  it("opens without its history as it is now, not as it was last stored", async () => {
    await leaveUnsaved();
    // A single step is small enough to be stored.
    seen.refuses = false;
    await act(async () => host!.querySelector<HTMLButtonElement>(".project-card .project-menu-trigger")!.click());
    await act(async () => (await until(() => button("Open without history"), "the menu")).click());
    const dialog = await until(() => document.querySelector("[aria-labelledby='history-cut-project-title']"), "the question");
    await act(async () => button("Open without history", dialog)!.click());
    await until(() => (seen.stored.get("p1")?.revision ?? 0) > OLD, "the shorter design");
    expect(await widths(seen.stored.get("p1")!.lylPackage)).toEqual([77]);
    await pause(100);
    expect(editor().initialShapes.map((shape) => shape.width)).toEqual([77]);
  });

  it("goes into the backup as it is now", async () => {
    await leaveUnsaved();
    const files = await backUpAll();
    expect(await widths(files["Part.lyl"])).toEqual([77]);
  });

  it("goes into the backup when it was never stored at all", async () => {
    await leaveUnsaved({ stored: false });
    const files = await backUpAll();
    expect(await widths(files["Part.lyl"])).toEqual([77]);
    expect(notices()).not.toContain("no content stored");
  });

  it("goes into the backup as last stored when the newest state cannot be packed, which is said and does not count as backed up", async () => {
    await leaveUnsaved();
    seen.unpackable = 77;
    const files = await backUpAll();
    expect(await widths(files["Part.lyl"])).toEqual([20]);
    expect(notices()).toContain("Part (");
    expect(window.localStorage.getItem("layerling.lastFullBackupAt")).toBeNull();
    expect(JSON.parse(window.localStorage.getItem("layerling.designBackups") ?? "{}").copies?.p1).toBeUndefined();
  });
});

describe("the same design put on the server", () => {
  it("goes there as it is now", async () => {
    const sent: Blob[] = [];
    globalThis.fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (!url.includes("shared-projects")) throw new Error("offline");
      if (init?.method === "POST" && url.includes("fileName=")) {
        const body = init.body as Blob | FormData;
        sent.push(body instanceof FormData ? body.get("project") as Blob : body);
        return Response.json({ project: { fileName: "Part.lyl", name: "Part", path: "", updatedAt: 1, size: 1, revision: "r1" } }, { status: 201 });
      }
      return Response.json({ enabled: true, path: "", projects: [], folders: [], allFolders: [], total: 0, truncated: false });
    }) as unknown as typeof fetch;
    await leaveUnsaved();
    await act(async () => (await until(() => document.querySelector<HTMLButtonElement>("button[title='" + t("dashboard.sendAllToServerTitle") + "']"), "the way to the server")).click());
    const packed = await until(() => sent[0], `the upload (${notices()})`);
    expect(await widths(await bytesOf(packed))).toEqual([77]);
  });
});

describe("a backup restored over the same design", () => {
  async function restore(width: number, modifiedAt: number) {
    const zip = zipSync({
      "Part.lyl": await exportLylProject({
        projectId: "p1", projectName: "Part", createdAt: 1_700_000_000_000, modifiedAt, shapes: [box(width)], history: [], historyIndex: 0,
        assets: [], workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0, compressionLevel: 1,
      }),
    });
    const file = new File([zip as BlobPart], "layerling backup 2026-12-28 12-00-00.zip");
    Object.defineProperty(file, "arrayBuffer", { value: async () => zip.slice().buffer, configurable: true });
    const input = host!.querySelector<HTMLInputElement>("input.hidden-file-input[multiple]")!;
    Object.defineProperty(input, "files", { value: [file], configurable: true });
    await act(async () => void input.dispatchEvent(new Event("change", { bubbles: true })));
  }
  /** What the editor shows when the design is opened again. */
  async function reopened() {
    await act(async () => host!.querySelector<HTMLButtonElement>(".project-card button")!.click());
    await pause(100);
    return editor().initialShapes.map((shape) => shape.width);
  }

  it("does not put an older version over a state that was never stored", async () => {
    await leaveUnsaved({ stored: false });
    seen.refuses = false;
    await restore(50, OLD);
    await until(() => /is already here|Restored 1/.test(notices()), "the answer");
    expect(seen.stored.has("p1")).toBe(false);
    expect(await reopened()).toEqual([77]);
  });

  it("knows that the state here is newer than the backup, though the stored one is older", async () => {
    await leaveUnsaved();
    seen.refuses = false;
    await restore(50, OLD + 1000);
    await until(() => document.querySelector("[aria-labelledby='backup-differs-title']") || /is already here/.test(notices()), "the answer");
    expect(document.querySelector("[aria-labelledby='backup-differs-title']")).toBeNull();
    expect(await reopened()).toEqual([77]);
  });

  it("keeps the state here among the earlier versions when a newer one takes its place", async () => {
    await leaveUnsaved();
    seen.refuses = false;
    await restore(50, Date.now() + 3_600_000);
    const dialog = await until(() => document.querySelector("[aria-labelledby='backup-differs-title']"), "the question");
    await act(async () => dialog.querySelector<HTMLButtonElement>(".dashboard-confirm-save")!.click());
    const kept = await until(() => seen.kept[0], "the version kept");
    expect(await widths(kept.bytes)).toEqual([77]);
    await until(() => (seen.stored.get("p1")?.revision ?? 0) > OLD, "the version of the backup");
    expect(await widths(seen.stored.get("p1")!.lylPackage)).toEqual([50]);
  });
});
