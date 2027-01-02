// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { WorkplaneShape } from "@/types/layerling";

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
          // Real Chromium/Edge QuotaExceededError has an empty message ("")!
          transaction.error = new DOMException("", "QuotaExceededError");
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
import { writeDesignDescription } from "@/lib/designDescription";
import { writeDesignView } from "@/lib/designView";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { t } from "@/lib/i18n";
import { exportLylProject, forgetProjectPackingCaches, importLylProject } from "@/lib/lylProject";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";

vi.setConfig({ testTimeout: 60_000 });
const OLD = 1_700_000_100_000;
const box = (id: string, width: number): WorkplaneShape => ({ ...makeShapeFromAsset(toolbarShapeAssets.find((asset) => asset.kind === "box")!, { x: 0, z: 0 }, {}), id, width });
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
const dashboardNotice = () => document.querySelector(".dashboard-import-notice")?.textContent?.trim() ?? "";
const button = (text: string, where: ParentNode = document) => [...where.querySelectorAll("button")].find((entry) => entry.textContent?.trim() === text);

async function leaveUnsavedTwoShapes() {
  window.localStorage.setItem("layerling.projects", JSON.stringify([{
    id: "p1", name: "Part", createdAt: 1_700_000_000_000, updatedAt: OLD, revision: OLD, shapes: 1, accent: "cyan", thumbnailUrl: null,
    workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0, folderId: null,
  }]));
  writeDesignDescription("p1", "Important note");
  writeDesignView("p1", { target: [0, 0, 0], position: [100, 100, 100], zoom: 1 });
  seen.stored.set("p1", {
    id: "p1", revision: OLD, updatedAt: OLD,
    lylPackage: await exportLylProject({
      projectId: "p1", projectName: "Part", createdAt: 1_700_000_000_000, modifiedAt: OLD, shapes: [box("b1", 20)], history: [editorHistoryEntry([box("b1", 20)], [])], historyIndex: 0,
      assets: [], workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0, compressionLevel: 1,
    }),
  });
  window.history.replaceState(null, "", "/?editor=1&project=p1");
  host = document.body.appendChild(document.createElement("div"));
  root = createRoot(host);
  await act(async () => root!.render(createElement(Home)));
  await until(() => editor()?.projectId === "p1", "the editor");
  seen.refuses = true;
  await act(async () => editor().onProjectShapesChange({
    projectId: "p1", shapes: [box("b1", 20), box("b2", 77)],
    history: [editorHistoryEntry([box("b1", 20)], []), editorHistoryEntry([box("b1", 20), box("b2", 77)], [])], historyIndex: 1,
    assets: [], attachments: [], projectName: "Part", projectCreatedAt: 1_700_000_000_000,
    workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0, immediate: true,
  }));
  await until(() => editor().projectUnsaved, "the refused save");
  await act(async () => editor().onHome({ itemCount: 2 }));
  await until(() => host!.querySelector(".project-card .project-menu-trigger"), "the start page");
}

describe("Audit gp57-25: duplicateProject and openProjectWithoutHistory under full storage", () => {
  it("duplicateProject cleans up copied sidecars and shows error.storageFull on empty-message QuotaExceededError", async () => {
    await leaveUnsavedTwoShapes();
    const keysBefore = new Set(Object.keys(window.localStorage));
    await act(async () => host!.querySelector<HTMLButtonElement>(".project-card .project-menu-trigger")!.click());
    await act(async () => (await until(() => button(t("common.duplicate")), "duplicate menu")).click());
    await until(() => dashboardNotice().includes(t("error.storageFull")), "storageFull notice after failed duplicate");
    const leaked = Object.keys(window.localStorage).filter((key) => !keysBefore.has(key) && /designView|designDescription/.test(key));
    expect(leaked).toEqual([]);
  });

  it("duplicateProject copies the newest unsaved state once storage is freed", async () => {
    await leaveUnsavedTwoShapes();
    seen.refuses = false;
    await act(async () => host!.querySelector<HTMLButtonElement>(".project-card .project-menu-trigger")!.click());
    await act(async () => (await until(() => button(t("common.duplicate")), "duplicate menu")).click());
    await until(() => host!.querySelectorAll(".project-card").length === 2, "duplicate card");
    const copyId = [...seen.stored.keys()].find((id) => id !== "p1")!;
    expect(await widths(seen.stored.get(copyId)!.lylPackage)).toEqual([20, 77]);
  });

  it("openProjectWithoutHistory shows error.storageFull when storage still refuses with empty-message QuotaExceededError", async () => {
    await leaveUnsavedTwoShapes();
    await act(async () => host!.querySelector<HTMLButtonElement>(".project-card .project-menu-trigger")!.click());
    await act(async () => (await until(() => button(t("dashboard.openWithoutHistory")), "history cut menu")).click());
    const dialog = await until(() => document.querySelector("[aria-labelledby='history-cut-project-title']"), "confirm dialog");
    await act(async () => button(t("dashboard.openWithoutHistory"), dialog)!.click());
    await until(() => dashboardNotice().includes(t("error.storageFull")), "storageFull notice after failed history cut");
  });

  it("openProjectWithoutHistory updates the card revision and shape count in localStorage after saving", async () => {
    await leaveUnsavedTwoShapes();
    seen.refuses = false;
    await act(async () => host!.querySelector<HTMLButtonElement>(".project-card .project-menu-trigger")!.click());
    await act(async () => (await until(() => button(t("dashboard.openWithoutHistory")), "history cut menu")).click());
    const dialog = await until(() => document.querySelector("[aria-labelledby='history-cut-project-title']"), "confirm dialog");
    await act(async () => button(t("dashboard.openWithoutHistory"), dialog)!.click());
    await until(() => (seen.stored.get("p1")?.revision ?? 0) > OLD, "stored cut design");
    await pause(80);
    const list = JSON.parse(window.localStorage.getItem("layerling.projects") ?? "[]") as Array<{ id: string; revision: number; shapes: number }>;
    const card = list.find((entry) => entry.id === "p1")!;
    expect(card.revision).toBe(seen.stored.get("p1")!.revision);
    expect(card.shapes).toBe(2);
  });
});
