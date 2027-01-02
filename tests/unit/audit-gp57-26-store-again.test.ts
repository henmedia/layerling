// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * The browser's storage is full and refused the newest state of a design, so that state is in the page alone. It was tried
 * again only with the next change of the design: whoever made room as the note says and then left, lost it. The real page,
 * with the editor replaced and a browser database in memory.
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
const saved = { matchMedia: window.matchMedia, fetch: globalThis.fetch };

beforeEach(() => {
  window.localStorage.clear();
  window.localStorage.setItem("layerling.lostDesignsLookedFor", "1");
  seen.stored.clear();
  seen.editor = null;
  seen.refuses = false;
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
  throw new Error(`${what} never came: ${host?.textContent?.slice(0, 600)}`);
}
const notices = () => [...document.querySelectorAll("[role=status], [role=alert]")].map((entry) => entry.textContent).join(" | ");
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

/** Two designs; the one with a box 20 wide is open and its box made 77 wide, which the full storage refuses. */
async function editUnsaved() {
  window.localStorage.setItem("layerling.projects", JSON.stringify([card("p1", "Part"), card("p2", "Other")]));
  seen.stored.set("p1", await record("p1", OLD, 20));
  seen.stored.set("p2", await record("p2", OLD, 5));
  window.history.replaceState(null, "", "/?editor=1&project=p1");
  host = document.body.appendChild(document.createElement("div"));
  root = createRoot(host);
  await act(async () => root!.render(createElement(Home)));
  await until(() => editor()?.projectId === "p1", "the editor");
  seen.refuses = true;
  await act(async () => editor().onProjectShapesChange({
    projectId: "p1", shapes: [box(77)], history: [editorHistoryEntry([box(20)], []), editorHistoryEntry([box(77)], [])], historyIndex: 1, assets: [], attachments: [],
    projectName: "Part", projectCreatedAt: 1_700_000_000_000, workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0, immediate: true,
  }));
  await until(() => editor().projectUnsaved, "the refused save");
  expect(await storedWidths()).toEqual([20]);
}

describe("a design the full storage did not take", () => {
  it("is stored once another design was deleted to make room", async () => {
    await editUnsaved();
    await act(async () => editor().onHome({ itemCount: 1 }));
    const other = await until(() => [...host!.querySelectorAll(".project-card")].find((entry) => entry.textContent?.includes("Other")), "the start page");
    await act(async () => other.querySelector<HTMLButtonElement>(".project-menu-trigger")!.click());
    await act(async () => (await until(() => button(t("common.delete")), "the menu")).click());
    const dialog = await until(() => document.querySelector("[aria-labelledby='delete-project-title']"), "the question");
    seen.refuses = false;
    await act(async () => dialog.querySelector<HTMLButtonElement>(".dashboard-confirm-delete")!.click());
    await pause(1500);
    expect(seen.stored.has("p2")).toBe(false);
    expect(await storedWidths()).toEqual([77]);
    expect(leaves()).toBe(true);
  });

  it("is stored when the window is shown again, and its red note goes", async () => {
    await editUnsaved();
    seen.refuses = false;
    await act(async () => void document.dispatchEvent(new Event("visibilitychange")));
    await until(() => !editor().projectUnsaved, "the design stored");
    expect(await storedWidths()).toEqual([77]);
    expect(leaves()).toBe(true);
  });

  it("is tried again as the tab is about to close, and stays marked where it is refused once more", async () => {
    await editUnsaved();
    const note = editor().projectUnsaved;
    expect(leaves()).toBe(false);
    await pause(1000);
    expect(await storedWidths()).toEqual([20]);
    expect(editor().projectUnsaved).toBe(note);
    seen.refuses = false;
    // The browser asks; whoever stays has it stored by then.
    expect(leaves()).toBe(false);
    await pause(1000);
    expect(await storedWidths()).toEqual([77]);
    expect(leaves()).toBe(true);
  });

  it("does not count as stored where another tab has stored a newer state meanwhile", async () => {
    await editUnsaved();
    seen.stored.set("p1", await record("p1", Date.now() + 60_000, 30));
    seen.refuses = false;
    await act(async () => void document.dispatchEvent(new Event("visibilitychange")));
    await pause(1500);
    expect(await storedWidths()).toEqual([30]);
    expect(editor().projectUnsaved).toBeTruthy();
    expect(leaves()).toBe(false);
  });
});
