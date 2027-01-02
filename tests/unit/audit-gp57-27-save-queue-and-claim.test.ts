// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { zipSync } from "fflate";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Audit gp57-27: refutation of gp57-26 queueProjectSave / storeUnsavedAgain and open item claimStoredWriteRevision.
 *
 * 1. If a start-page write claims a revision (superseding a queued editor save) and then fails, the skipped editor state
 *    must still be saved (or marked unsaved if storage still refuses).
 * 2. If another tab deletes a design (deletion mark + IDB delete) while a save is queued in this tab, the queued save
 *    must not write the deleted design back into IndexedDB.
 * 3. storeUnsavedAgain must not repack on non-freeing FILE_BACKUPS_CHANGED_EVENT (e.g. addFileBackup) and must not
 *    endlessly repack a design already overtaken by a newer revision in IndexedDB.
 * 4. storeUnsavedAgain firing while restoreBackup (replace) holds a claimed write must not leave the replaced design
 *    stuck in unsavedProjectsRef.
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
  failAboveRevision: 0,
  exportCalls: 0,
  pauseNextGet: null as null | (() => Promise<void>),
  pauseNextPut: null as null | (() => Promise<void>),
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
      seen.exportCalls += 1;
      return real.exportLylProject(input);
    },
  };
});
vi.mock("@/lib/fileBackups", async (original) => ({
  ...(await original<object>()),
  addFileBackup: async () => ({ backup: null, folder: "none" }),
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
      const run = (value: () => unknown, wait?: Promise<void>) => {
        open += 1;
        const request: { result?: unknown; onsuccess?: () => void } = {};
        void (wait ?? Promise.resolve()).then(() => {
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
          const gate = name === "projectShapes" && seen.pauseNextGet ? seen.pauseNextGet : null;
          if (gate) seen.pauseNextGet = null;
          return run(() => (name === "projectShapes" ? seen.stored.get(id) : undefined), gate?.());
        },
        getAllKeys: () => run(() => (name === "projectShapes" ? [...seen.stored.keys()] : [])),
        getAll: () => run(() => []),
        openCursor: () => run(() => null),
        put: (record: { id: string; revision: number; updatedAt: number; lylPackage: Uint8Array }) => {
          const gate = name === "projectShapes" && seen.pauseNextPut ? seen.pauseNextPut : null;
          if (gate) seen.pauseNextPut = null;
          const fail = seen.refuses || (seen.failAboveRevision > 0 && record.revision > seen.failAboveRevision);
          if (!fail) {
            return run(() => {
              if (name === "projectShapes") seen.stored.set(record.id, record);
            }, gate?.());
          }
          open += 1;
          transaction.error = new DOMException("full", "QuotaExceededError");
          void (gate?.() ?? Promise.resolve()).then(() => transaction.onabort?.());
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
import { FILE_BACKUPS_CHANGED_EVENT } from "@/lib/fileBackups";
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
const saved = { matchMedia: window.matchMedia, fetch: globalThis.fetch };

beforeEach(() => {
  window.localStorage.clear();
  window.localStorage.setItem("layerling.lostDesignsLookedFor", "1");
  seen.stored.clear();
  seen.editor = null;
  seen.refuses = false;
  seen.failAboveRevision = 0;
  seen.exportCalls = 0;
  seen.pauseNextGet = null;
  seen.pauseNextPut = null;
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
async function until<T>(ready: () => T | Promise<T>, what: string): Promise<NonNullable<T>> {
  for (let turn = 0; turn < 500; turn += 1) {
    const value = await ready();
    if (value) return value as NonNullable<T>;
    await pause();
  }
  throw new Error(`${what} never came: ${host?.textContent?.slice(0, 600)}`);
}
const button = (text: string, where: ParentNode = document) => [...where.querySelectorAll("button")].find((entry) => entry.textContent?.trim() === text);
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
const storedWidths = () => widths(seen.stored.get("p1")!.lylPackage);
const leaves = () => {
  const event = new Event("beforeunload", { cancelable: true });
  window.dispatchEvent(event);
  return !event.defaultPrevented;
};

async function openDesign() {
  window.localStorage.setItem("layerling.projects", JSON.stringify([card("p1", "Part")]));
  seen.stored.set("p1", await record("p1", OLD, 20));
  window.history.replaceState(null, "", "/?editor=1&project=p1");
  host = document.body.appendChild(document.createElement("div"));
  root = createRoot(host);
  await act(async () => root!.render(createElement(Home)));
  await until(() => editor()?.projectId === "p1", "the editor");
}

describe("Audit gp57-27: claimStoredWriteRevision, storeUnsavedAgain, and deleted-design guards", () => {
  it("still saves an editor state skipped by claimStoredWriteRevision when the claimed write fails", async () => {
    await openDesign();
    await act(async () => editor().onHome({ itemCount: 1 }));
    const partCard = await until(() => [...host!.querySelectorAll(".project-card")].find((entry) => entry.textContent?.includes("Part")), "the card");

    // Pause loadProjectShapes inside openProjectWithoutHistory so an editor edit arrives before claimStoredWriteRevision.
    let releaseGet!: () => void;
    let getPaused!: () => void;
    const getReached = new Promise<void>((resolve) => { getPaused = resolve; });
    seen.pauseNextGet = () => {
      getPaused();
      return new Promise<void>((resolve) => { releaseGet = resolve; });
    };

    await act(async () => partCard.querySelector<HTMLButtonElement>(".project-menu-trigger")!.click());
    await act(async () => (await until(() => button("Open without history"), "open without history menu item")).click());
    const confirmDialog = await until(() => document.querySelector("[aria-labelledby='history-cut-project-title']"), "confirm dialog");
    await act(async () => button("Open without history", confirmDialog)!.click());
    await getReached;

    // While openProjectWithoutHistory is mid-flight, an editor edit queues a non-immediate save (waiting in inputPause).
    let editRev = 0;
    await act(async () => {
      editRev = Number(editor().onProjectShapesChange({
        projectId: "p1",
        shapes: [box(77)],
        history: [editorHistoryEntry([box(20)], []), editorHistoryEntry([box(77)], [])],
        historyIndex: 1,
        assets: [],
        attachments: [],
        projectName: "Part",
        projectCreatedAt: 1_700_000_000_000,
        workspace: DEFAULT_WORKPLANE_WORKSPACE,
        snapGrid: DEFAULT_SNAP_GRID,
        placementElevation: 0,
        immediate: false,
      }));
    });
    expect(editRev).toBeGreaterThan(OLD);

    // Fail the claiming write (whose claimed revision is strictly above editRev), while allowing editRev itself to save.
    seen.failAboveRevision = editRev;
    releaseGet();

    await until(async () => {
      const current = seen.stored.get("p1");
      if (!current || current.revision <= OLD) return false;
      const w = await widths(current.lylPackage);
      return w[0] === 77;
    }, "the skipped editor state stored after claimed write failure");
    expect(await storedWidths()).toEqual([77]);
  });

  it("does not write a queued save back into IndexedDB after another tab deletes the design", async () => {
    await openDesign();
    await act(async () => editor().onProjectShapesChange({
      projectId: "p1",
      shapes: [box(88)],
      history: [editorHistoryEntry([box(20)], []), editorHistoryEntry([box(88)], [])],
      historyIndex: 1,
      assets: [],
      attachments: [],
      projectName: "Part",
      projectCreatedAt: 1_700_000_000_000,
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      snapGrid: DEFAULT_SNAP_GRID,
      placementElevation: 0,
      immediate: false,
    }));

    // Another tab marks the design deleted and deletes its IndexedDB record before the queued save runs.
    window.localStorage.setItem("layerling.deletedDesign.p1", String(Date.now()));
    seen.stored.delete("p1");

    // Flush the queued save via save-now (without waiting for storage event).
    await act(async () => void window.dispatchEvent(new Event("layerling:save-now")));
    await pause(300);

    expect(seen.stored.has("p1")).toBe(false);
  });

  it("does not repack on non-freeing backup events or endlessly repack an overtaken unsaved design", async () => {
    await openDesign();
    seen.refuses = true;
    await act(async () => editor().onProjectShapesChange({
      projectId: "p1",
      shapes: [box(77)],
      history: [editorHistoryEntry([box(20)], []), editorHistoryEntry([box(77)], [])],
      historyIndex: 1,
      assets: [],
      attachments: [],
      projectName: "Part",
      projectCreatedAt: 1_700_000_000_000,
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      snapGrid: DEFAULT_SNAP_GRID,
      placementElevation: 0,
      immediate: true,
    }));
    await until(() => editor().projectUnsaved, "the refused save");
    await pause(100);

    // 1. A non-freeing FILE_BACKUPS_CHANGED_EVENT (e.g. addFileBackup / allowBackupFolder) must not trigger repacking.
    const callsBeforeBackupEvent = seen.exportCalls;
    await act(async () => void window.dispatchEvent(new CustomEvent(FILE_BACKUPS_CHANGED_EVENT)));
    await pause(300);
    expect(seen.exportCalls).toBe(callsBeforeBackupEvent);

    // 2. Another tab stores a newer revision; repeated visibilitychange events must not repack the overtaken design.
    seen.stored.set("p1", await record("p1", Date.now() + 60_000, 30));
    seen.refuses = false;
    const callsBeforeVisible = seen.exportCalls;
    await act(async () => void document.dispatchEvent(new Event("visibilitychange")));
    await pause(200);
    await act(async () => void document.dispatchEvent(new Event("visibilitychange")));
    await pause(200);
    await act(async () => void document.dispatchEvent(new Event("visibilitychange")));
    await pause(200);
    expect(seen.exportCalls).toBe(callsBeforeVisible);
    expect(await storedWidths()).toEqual([30]);
    expect(editor().projectUnsaved).toBeTruthy();
    expect(leaves()).toBe(false);
  });

  it("does not leave a design stuck unsaved when storeUnsavedAgain fires during restoreBackup replace", async () => {
    await openDesign();
    seen.refuses = true;
    await act(async () => editor().onProjectShapesChange({
      projectId: "p1",
      shapes: [box(77)],
      history: [editorHistoryEntry([box(20)], []), editorHistoryEntry([box(77)], [])],
      historyIndex: 1,
      assets: [],
      attachments: [],
      projectName: "Part",
      projectCreatedAt: 1_700_000_000_000,
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      snapGrid: DEFAULT_SNAP_GRID,
      placementElevation: 0,
      immediate: true,
    }));
    await until(() => editor().projectUnsaved, "the refused save");
    await act(async () => editor().onHome({ itemCount: 1 }));
    await until(() => host!.querySelector(".project-card"), "start page");

    const backupBytes = (await record("p1", Date.now() + 3_600_000, 15)).lylPackage;
    const zipBytes = zipSync({ "Part.lyl": backupBytes });
    const backupFile = new File([zipBytes as BlobPart], "layerling backup 2026-12-28 12-00-00.zip", { type: "application/zip" });
    Object.defineProperty(backupFile, "arrayBuffer", { value: async () => zipBytes.slice().buffer, configurable: true });

    // Trigger restore backup via the hidden file input for backup restore.
    const input = await until(() => host!.querySelector<HTMLInputElement>("input.hidden-file-input[multiple]"), "restore input");
    seen.refuses = false;

    let releasePut!: () => void;
    let putPaused!: () => void;
    const putReached = new Promise<void>((resolve) => { putPaused = resolve; });
    seen.pauseNextPut = () => {
      putPaused();
      return new Promise<void>((resolve) => { releasePut = resolve; });
    };

    Object.defineProperty(input, "files", { configurable: true, value: [backupFile] });
    await act(async () => void input.dispatchEvent(new Event("change", { bubbles: true })));

    // Choose "Replace" in the conflict dialog.
    const dialog = await until(() => document.querySelector("[aria-labelledby='backup-differs-title']"), "conflict dialog");
    await act(async () => dialog.querySelector<HTMLButtonElement>(".dashboard-confirm-save")!.click());
    await putReached;

    // While restoreBackup's claimed write is mid-flight, visibilitychange triggers storeUnsavedAgain.
    await act(async () => void document.dispatchEvent(new Event("visibilitychange")));
    await pause(60);

    releasePut();
    await until(async () => {
      const current = seen.stored.get("p1");
      if (!current) return false;
      return (await widths(current.lylPackage))[0] === 15;
    }, "restored design in storage");
    await pause(300);

    expect(await storedWidths()).toEqual([15]);
    expect(leaves()).toBe(true);
  });
});
