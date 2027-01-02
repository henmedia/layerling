// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ProjectAttachment, WorkplaneNote, WorkplaneShape } from "@/types/layerling";

/*
 * Audit gp57-49 (Item 4 — the two held-back cases from gp57-46):
 * 4a. `unsentHere` for a server-bound working copy without `layerling.serverBase.<id>`: when the local copy has an
 *     unsaved edit (`unsavedProjectsRef`), opening an updated server file must NOT silently overwrite and clear the
 *     unsaved edit without keeping a local copy.
 * 4b. `restoreBackup` empty-card auto-refill (`backupRefillsDesign`): an empty-shape card that holds unsaved notes or
 *     attachments must NOT be silently auto-refilled and cleared from a backup.
 */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

type EditorProps = {
  projectId: string | null;
  initialShapes: WorkplaneShape[];
  projectUnsaved: unknown;
  onHome: (leaving?: { itemCount: number }) => void;
  onProjectShapesChange: (snapshot: Record<string, unknown>) => number | void;
};

const seen = vi.hoisted(() => ({
  editor: null as unknown,
  stored: new Map<string, { id: string; revision: number; updatedAt: number; lylPackage: Uint8Array }>(),
  refuses: false,
  serverBytes: null as Uint8Array | null,
  serverRev: "rev-2",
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
import { exportLylProject, forgetProjectPackingCaches, importLylProject } from "@/lib/lylProject";
import { packBackup } from "@/lib/projectBackup";
import { backupRefillsDesign } from "@/lib/projectBackupNames";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";

vi.setConfig({ testTimeout: 60_000 });
const CREATED = 1_700_000_000_000;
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
  seen.serverBytes = null;
  seen.serverRev = "rev-2";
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

/** jsdom's File takes jsdom's blobs only; the ones a response of Node 22 gives are not (the CI runs on it). */
const withOwnBlob = (response: Response) => Object.assign(response, { blob: async () => new Blob([await response.arrayBuffer()], { type: response.headers.get("content-type") ?? "" }) });
const pause = (ms = 20) => act(async () => new Promise((done) => setTimeout(done, ms)));
async function until<T>(ready: () => T | Promise<T>, what: string): Promise<NonNullable<T>> {
  for (let turn = 0; turn < 400; turn += 1) {
    const value = await ready();
    if (value) return value as NonNullable<T>;
    await pause();
  }
  throw new Error(`${what} never came: ${host?.textContent?.slice(0, 250)} ... ${document.body.textContent?.slice(-1500)} | stored ${JSON.stringify([...seen.stored.values()].map(({ id, revision }) => [id, revision]))} | asked ${JSON.stringify((globalThis.fetch as unknown as { mock?: { calls: unknown[][] } }).mock?.calls.map(([url]) => String(url)).slice(-8))}`);
}

const storedList = () => JSON.parse(window.localStorage.getItem("layerling.projects") ?? "[]") as Array<{
  id: string; name: string; revision?: number; sharedProject?: { fileName: string; revision: string; path?: string };
}>;

const makePackage = (
  id: string,
  name: string,
  revision: number,
  shapes: WorkplaneShape[],
  notes: WorkplaneNote[] = [],
  attachments: ProjectAttachment[] = [],
) => exportLylProject({
  projectId: id,
  projectName: name,
  createdAt: CREATED,
  modifiedAt: revision,
  shapes,
  notes,
  history: [editorHistoryEntry(shapes, [], notes)],
  historyIndex: 0,
  assets: [],
  attachments,
  workspace: DEFAULT_WORKPLANE_WORKSPACE,
  snapGrid: DEFAULT_SNAP_GRID,
  placementElevation: 0,
  compressionLevel: 1,
});

describe("Audit gp57-49 (Item 4): unsentHere without serverBase and empty-card backup refill with unsaved notes/attachments", () => {
  it("preserves an unsaved local edit on a legacy server working copy without serverBase when opening an updated server file", async () => {
    const localInitialBytes = await makePackage("p1", "ServerPart", OLD, [box(20)]);
    seen.stored.set("p1", { id: "p1", revision: OLD, updatedAt: OLD, lylPackage: localInitialBytes });
    seen.serverBytes = await makePackage("p1", "ServerPart", OLD + 5_000, [box(30)]);

    // Legacy working copy bound to ServerPart.lyl with NO layerling.serverBase.p1 record in localStorage!
    window.localStorage.setItem("layerling.projects", JSON.stringify([{
      id: "p1",
      name: "ServerPart",
      createdAt: CREATED,
      updatedAt: OLD,
      revision: OLD,
      shapes: 1,
      accent: "cyan",
      thumbnailUrl: null,
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      snapGrid: DEFAULT_SNAP_GRID,
      placementElevation: 0,
      folderId: null,
      sharedProject: { fileName: "ServerPart.lyl", revision: "rev-1", path: "" },
    }]));
    expect(window.localStorage.getItem("layerling.serverBase.p1")).toBeNull();

    globalThis.fetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
      if (url.includes("/api/shared-projects") && url.includes("fileName=ServerPart.lyl")) {
        const bytes = seen.serverBytes!.slice();
        return withOwnBlob(new Response(bytes, {
          status: 200,
          headers: { "content-type": "application/octet-stream", etag: `"${seen.serverRev}"` },
        }));
      }
      if (url.includes("/api/shared-projects")) {
        return new Response(JSON.stringify({
          enabled: true,
          path: "",
          folders: [],
          total: 1,
          projects: [{
            fileName: "ServerPart.lyl",
            name: "ServerPart",
            path: "",
            revision: seen.serverRev,
            updatedAt: OLD + 5_000,
            size: seen.serverBytes!.byteLength,
          }],
        }), { status: 200, headers: { "content-type": "application/json" } });
      }
      return new Response("not found", { status: 404 });
    }) as unknown as typeof fetch;

    window.history.replaceState(null, "", "/?editor=1&project=p1");
    host = document.body.appendChild(document.createElement("div"));
    root = createRoot(host);
    await act(async () => root!.render(createElement(Home)));
    await until(() => editor()?.projectId === "p1", "editor p1");

    // 1. Storage full: user edits width to 88 -> fails -> p1 is unsaved (and STILL has no serverBase record!).
    seen.refuses = true;
    await act(async () => {
      editor().onProjectShapesChange({
        projectId: "p1",
        shapes: [box(88)],
        history: [editorHistoryEntry([box(88)], [])],
        historyIndex: 0,
        assets: [],
        attachments: [],
        projectName: "ServerPart",
        projectCreatedAt: CREATED,
        workspace: DEFAULT_WORKPLANE_WORKSPACE,
        snapGrid: DEFAULT_SNAP_GRID,
        placementElevation: 0,
        immediate: true,
      });
    });
    await until(() => editor().projectUnsaved, "p1 unsaved");
    expect(window.localStorage.getItem("layerling.serverBase.p1")).toBeNull();

    // 2. Return to start page, storage frees up, switch to Server tab and open ServerPart.lyl (width 30).
    await act(async () => editor().onHome({ itemCount: 1 }));
    seen.refuses = false;
    const serverTab = await until(
      () => Array.from(host!.querySelectorAll<HTMLButtonElement>('[role="tab"]')).find((btn) => btn.textContent?.includes(t("shared.trailRoot"))),
      "server tab button",
    );
    await act(async () => serverTab.click());
    const openServerBtn = await until(
      () => Array.from(host!.querySelectorAll<HTMLButtonElement>(".project-card-open")).find((btn) => btn.textContent?.includes("ServerPart")),
      "ServerPart card in server tab",
    );
    await act(async () => openServerBtn.click());

    // Wait for p1 to take server width 30.
    await until(async () => {
      const rec = seen.stored.get("p1");
      return rec && (await widths(rec.lylPackage))[0] === 30;
    }, "p1 updated to server width 30");

    // The unsaved local width 88 MUST have been kept as its own local copy (not silently dropped)!
    const copyCard = storedList().find((project) => project.id !== "p1");
    expect(copyCard).toBeTruthy();
    expect(copyCard!.sharedProject).toBeUndefined();
    const copyRecord = seen.stored.get(copyCard!.id);
    expect(copyRecord).toBeTruthy();
    expect(await widths(copyRecord!.lylPackage)).toEqual([88]);
  });

  it("does not silently auto-refill an empty-shape card from a backup when it holds unsaved notes or attachments", async () => {
    const initialBytes = await makePackage("p1", "NotesDesign", OLD, [box(20)]);
    seen.stored.set("p1", { id: "p1", revision: OLD, updatedAt: OLD, lylPackage: initialBytes });
    window.localStorage.setItem("layerling.projects", JSON.stringify([{
      id: "p1",
      name: "NotesDesign",
      createdAt: CREATED,
      updatedAt: OLD,
      revision: OLD,
      shapes: 1,
      accent: "cyan",
      thumbnailUrl: null,
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      snapGrid: DEFAULT_SNAP_GRID,
      placementElevation: 0,
      folderId: null,
    }]));

    window.history.replaceState(null, "", "/?editor=1&project=p1");
    host = document.body.appendChild(document.createElement("div"));
    root = createRoot(host);
    await act(async () => root!.render(createElement(Home)));
    await until(() => editor()?.projectId === "p1", "editor p1");

    // 1. Storage full: user removes all shapes and adds an unsaved note + attachment.
    seen.refuses = true;
    const note: WorkplaneNote = { id: "n1", text: "Keep this calibration note", x: 1, y: 2, z: 3 };
    const attachment: ProjectAttachment = {
      id: "a1",
      name: "wiring.txt",
      mediaType: "text/plain",
      bytes: new TextEncoder().encode("pinout"),
      sha256: "sha-wiring",
      addedAt: OLD + 10,
    };
    await act(async () => {
      editor().onProjectShapesChange({
        projectId: "p1",
        shapes: [],
        history: [editorHistoryEntry([], [], [note])],
        historyIndex: 0,
        assets: [],
        attachments: [attachment],
        projectName: "NotesDesign",
        projectCreatedAt: CREATED,
        workspace: DEFAULT_WORKPLANE_WORKSPACE,
        snapGrid: DEFAULT_SNAP_GRID,
        placementElevation: 0,
        immediate: true,
      });
    });
    await until(() => editor().projectUnsaved, "p1 unsaved with 0 shapes + note + attachment");

    // 2. Return to start page and restore an older backup that has 1 box and NO notes/attachments.
    await act(async () => editor().onHome({ itemCount: 0 }));
    await until(() => host!.querySelector('[data-testid="project-card-unsaved"]'), "unsaved badge on dashboard");
    seen.refuses = false;

    const backupZip = packBackup([{ name: "NotesDesign.lyl", bytes: initialBytes }]);
    const zipName = "layerling backup 2027-01-02 10-00-00.zip";
    const file = new File([backupZip as BlobPart], zipName);
    Object.defineProperty(file, "arrayBuffer", { value: async () => backupZip.slice().buffer, configurable: true });
    const prevStatus = host!.querySelector('[role="status"]')?.textContent ?? "";
    const input = await until(
      () => host!.querySelector<HTMLInputElement>(`input[aria-label="${t("dashboard.restoreBackup")}"]`),
      "restoreBackup file input",
    );
    Object.defineProperty(input, "files", { value: [file], configurable: true });
    await act(async () => void input.dispatchEvent(new Event("change", { bubbles: true })));

    await until(
      () => {
        const status = host!.querySelector('[role="status"]')?.textContent ?? "";
        return status.length > 0
          && status !== prevStatus
          && !status.includes(t("notice.validatingFile", { name: zipName }))
          && !status.includes(t("notice.restoringBackup", { index: 1, total: 1 }));
      },
      "restoreBackup done",
    );
    await pause(80);

    // Unsaved notes & attachments MUST NOT have been silently wiped by auto-refill!
    expect(host!.querySelector('[data-testid="project-card-unsaved"]')).toBeTruthy();

    // Now save via visibilitychange -> IndexedDB gets the unsaved note & attachment intact (not overwritten by backup's box)!
    await act(async () => void document.dispatchEvent(new Event("visibilitychange")));
    await until(() => host!.querySelectorAll('[data-testid="project-card-unsaved"]').length === 0, "p1 unsaved persisted");
    const persisted = await importLylProject(seen.stored.get("p1")!.lylPackage.slice());
    expect(persisted.notes.map((entry) => entry.text)).toEqual(["Keep this calibration note"]);
    expect(persisted.attachments?.map((entry) => entry.name)).toEqual(["wiring.txt"]);
  });

  it("backupRefillsDesign refuses auto-refill when an empty-shape design holds notes or attachments", () => {
    expect(backupRefillsDesign({ shapes: [], notes: [{ id: "n1" }] }, 2)).toBe(false);
    expect(backupRefillsDesign({ shapes: [], attachments: [{ id: "a1" }] }, 2)).toBe(false);
    expect(backupRefillsDesign({ shapes: [], notes: [], attachments: [] }, 2)).toBe(true);
    expect(backupRefillsDesign(null, 2)).toBe(true);
    expect(backupRefillsDesign("unreadable", 2)).toBe(true);
  });
});
