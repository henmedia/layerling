// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { EditorRescueHold } from "@/lib/unsavedRescue";
import type { ProjectAttachment, WorkplaneNote, WorkplaneShape } from "@/types/layerling";

/*
 * Audit gp57-46:
 * - Teil A: When Tab A has an unsaved state (storage full) and Tab B saves a newer version of the same design,
 *   Tab A rescues its unsaved state into a separate local design ("<Name> (unsaved, <time>)", same folder,
 *   notes/attachments/history preserved, never bound to sharedProject), displays a notice with both names,
 *   keeps the rescue copy unsaved until room frees up (never evicted by releaseIdleProjectShapes), creates
 *   at most one copy per lost state, respects drag/CAD/open-group/open-sketch holds, never copies identical
 *   content or normal saved two-tab syncs, and still drops designs deleted in Tab B.
 * - Teil B: Start-page cards of unsaved designs carry a persistent badge (grid, list, folders, search, favorites)
 *   that vanishes automatically once saving succeeds.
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
  window.localStorage.setItem("layerling.lostDesignsLookedFor", "1");
  seen.stored.clear();
  seen.editor = null;
  seen.refuses = false;
  seen.hold = null;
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
  for (let turn = 0; turn < 400; turn += 1) {
    const value = await ready();
    if (value) return value as NonNullable<T>;
    await pause();
  }
  throw new Error(`${what} never came: ${host?.textContent?.slice(0, 600)}`);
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

const makeRecord = async (
  id: string,
  revision: number,
  width: number,
  options: { name?: string; notes?: WorkplaneNote[]; attachments?: ProjectAttachment[] } = {},
) => ({
  id,
  revision,
  updatedAt: revision,
  lylPackage: await exportLylProject({
    projectId: id,
    projectName: options.name ?? "Part",
    createdAt: 1_700_000_000_000,
    modifiedAt: revision,
    shapes: [box(width)],
    notes: options.notes ?? [],
    history: [editorHistoryEntry([box(width)], [], options.notes ?? [])],
    historyIndex: 0,
    assets: [],
    attachments: options.attachments ?? [],
    workspace: DEFAULT_WORKPLANE_WORKSPACE,
    snapGrid: DEFAULT_SNAP_GRID,
    placementElevation: 0,
    compressionLevel: 1,
  }),
});

const leaves = () => {
  const event = new Event("beforeunload", { cancelable: true });
  window.dispatchEvent(event);
  return !event.defaultPrevented;
};

const debugProjects = () => JSON.parse(host!.querySelector("pre[data-codex-projects]")?.textContent ?? "[]") as Array<{ id: string; revision: number; shapes: number; designShapes: number | null }>;
const storedList = () => JSON.parse(window.localStorage.getItem("layerling.projects") ?? "[]") as Array<{ id: string; name: string; revision?: number; folderId?: string | null; sharedProject?: unknown }>;

async function dispatchOtherTabSave(id: string, width: number, rev: number, extra: Record<string, unknown> = {}) {
  seen.stored.set(id, await makeRecord(id, rev, width));
  const current = storedList();
  const next = current.map((project) => (project.id === id ? { ...project, revision: rev, updatedAt: rev, shapes: 1, ...extra } : project));
  const raw = JSON.stringify(next);
  window.localStorage.setItem("layerling.projects", raw);
  await act(async () => {
    window.dispatchEvent(new StorageEvent("storage", { key: "layerling.projects", newValue: raw }));
  });
}

describe("Audit gp57-46: two-tab unsaved rescue and start-page unsaved badge", () => {
  it("rescues Tab A's unsaved state once into the same folder with notes/attachments/history, keeps it across idle release, and saves once storage frees up", async () => {
    window.localStorage.setItem("layerling.designFolders", JSON.stringify([{ id: "f1", name: "Workshop", parentId: null, createdAt: OLD }]));
    window.localStorage.setItem("layerling.projects", JSON.stringify([makeCard("p1", "Part", { folderId: "f1" }), makeCard("p2", "Other")]));
    seen.stored.set("p1", await makeRecord("p1", OLD, 20));
    seen.stored.set("p2", await makeRecord("p2", OLD, 10));
    window.history.replaceState(null, "", "/?editor=1&project=p1");

    host = document.body.appendChild(document.createElement("div"));
    root = createRoot(host);
    await act(async () => root!.render(createElement(Home)));
    await until(() => editor()?.projectId === "p1", "editor p1");

    // 1. Storage full in Tab A: edit shapes, note, and attachment -> fails and marks p1 unsaved.
    seen.refuses = true;
    const note: WorkplaneNote = { id: "note-a", text: "Tab A unsaved note", x: 1, y: 2, z: 3 };
    const attachment: ProjectAttachment = { id: "att-a", name: "readme.txt", mediaType: "text/plain", bytes: new TextEncoder().encode("hello"), sha256: "sha-a", addedAt: OLD + 5 };
    await act(async () => {
      editor().onProjectShapesChange({
        projectId: "p1",
        shapes: [box(77)],
        history: [editorHistoryEntry([box(20)], []), editorHistoryEntry([box(77)], [], [note])],
        historyIndex: 1,
        assets: [],
        attachments: [attachment],
        projectName: "Part",
        projectCreatedAt: 1_700_000_000_000,
        workspace: DEFAULT_WORKPLANE_WORKSPACE,
        snapGrid: DEFAULT_SNAP_GRID,
        placementElevation: 0,
        immediate: true,
      });
    });
    await until(() => editor().projectUnsaved, "p1 unsaved");

    // 2. Tab B saves a newer version of p1 (width 30) while storage in Tab A is still full.
    const revB = Date.now() + 60_000;
    await dispatchOtherTabSave("p1", 30, revB);

    // Wait for rescue copy to appear and p1 to take Tab B's width 30.
    const copyCard = await until(() => storedList().find((project) => project.id !== "p1" && project.id !== "p2"), "rescue copy");
    expect(copyCard.folderId).toBe("f1");
    expect(copyCard.name).toMatch(/^Part \(unsaved, .+\)$/);
    expect(copyCard.sharedProject).toBeUndefined();

    // p1 got Tab B's state and is no longer marked unsaved; notice mentions both names.
    await until(() => editor().initialShapes[0]?.width === 30, "p1 updated to Tab B state");
    expect(editor().projectUnsaved).toBeNull();
    expect(editor().openedMessage?.text).toContain("Part");
    expect(editor().openedMessage?.text).toContain(copyCard.name);

    // Repeated storage events, visibility changes, and switching to p2 must NOT create a second copy or evict the unsaved copy.
    await dispatchOtherTabSave("p1", 30, revB + 5_000);
    await act(async () => void document.dispatchEvent(new Event("visibilitychange")));
    await pause(120);
    expect(storedList().filter((project) => project.id !== "p1" && project.id !== "p2")).toHaveLength(1);
    expect(leaves()).toBe(false);

    // Go to Startseite, open folder f1, check badge on the rescue copy (NOT on p1), then open p2 to trigger releaseIdleProjectShapes.
    await act(async () => editor().onHome({ itemCount: 1 }));
    await until(() => host!.querySelector(".local-folder-card"), "folder card on start page");
    await act(async () => host!.querySelector<HTMLButtonElement>(".local-folder-card .project-card-open")!.click());
    const copyBadge = await until(() => host!.querySelector('[data-testid="project-card-unsaved"]'), "unsaved badge in folder");
    expect(copyBadge.textContent?.trim()).toBe(t("dashboard.unsavedBadge"));
    expect(copyBadge.getAttribute("title")).toBe(t("dashboard.unsavedBadgeTitle"));
    expect(host!.querySelectorAll('[data-testid="project-card-unsaved"]')).toHaveLength(1);

    // Copy stays in memory even while switching to another design (releaseIdleProjectShapes never evicts it).
    expect(debugProjects().find((project) => project.id === copyCard.id)?.designShapes).toBe(1);

    // 3. Free storage -> visibilitychange triggers storeUnsavedAgain -> copy saves to IndexedDB & badge disappears!
    seen.refuses = false;
    await act(async () => void document.dispatchEvent(new Event("visibilitychange")));
    await until(() => seen.stored.has(copyCard.id), "rescue copy persisted to IndexedDB");
    await until(() => host!.querySelectorAll('[data-testid="project-card-unsaved"]').length === 0, "unsaved badge cleared");
    expect(leaves()).toBe(true);

    // Verify full content of rescued copy (shapes, note, attachment, history) AND p1 (Tab B's width 30).
    const rescued = await importLylProject(seen.stored.get(copyCard.id)!.lylPackage.slice());
    expect(rescued.shapes.map((shape) => shape.width)).toEqual([77]);
    expect(rescued.notes.map((entry) => entry.text)).toEqual(["Tab A unsaved note"]);
    expect(rescued.attachments?.map((entry) => entry.name)).toEqual(["readme.txt"]);
    expect(rescued.history.length).toBe(2);
    expect(await widths(seen.stored.get("p1")!.lylPackage)).toEqual([30]);
  });

  it("creates no copy when Tab A's unsaved content is identical to Tab B's saved content", async () => {
    window.localStorage.setItem("layerling.projects", JSON.stringify([makeCard("p1", "Part")]));
    seen.stored.set("p1", await makeRecord("p1", OLD, 20));
    window.history.replaceState(null, "", "/?editor=1&project=p1");

    host = document.body.appendChild(document.createElement("div"));
    root = createRoot(host);
    await act(async () => root!.render(createElement(Home)));
    await until(() => editor()?.projectId === "p1", "editor p1");

    seen.refuses = true;
    await act(async () => {
      editor().onProjectShapesChange({
        projectId: "p1",
        shapes: [box(55)],
        history: [editorHistoryEntry([box(55)], [])],
        historyIndex: 0,
        assets: [],
        attachments: [],
        projectName: "Part",
        projectCreatedAt: 1_700_000_000_000,
        workspace: DEFAULT_WORKPLANE_WORKSPACE,
        snapGrid: DEFAULT_SNAP_GRID,
        placementElevation: 0,
        immediate: true,
      });
    });
    await until(() => editor().projectUnsaved, "p1 unsaved");

    // Tab B saves the exact same box(55).
    await dispatchOtherTabSave("p1", 55, Date.now() + 60_000);
    await until(() => editor().projectUnsaved === null, "p1 unsaved cleared");
    await pause(120);
    expect(storedList()).toHaveLength(1);
    expect(leaves()).toBe(true);
  });

  it("creates zero copies across 20 normal saved two-tab switches", async () => {
    window.localStorage.setItem("layerling.projects", JSON.stringify([makeCard("p1", "Part")]));
    seen.stored.set("p1", await makeRecord("p1", OLD, 20));
    window.history.replaceState(null, "", "/?editor=1&project=p1");

    host = document.body.appendChild(document.createElement("div"));
    root = createRoot(host);
    await act(async () => root!.render(createElement(Home)));
    await until(() => editor()?.projectId === "p1", "editor p1");

    let rev = Date.now() + 10_000;
    for (let step = 1; step <= 20; step += 1) {
      rev += 1000;
      await dispatchOtherTabSave("p1", 20 + step, rev);
      await until(() => editor().initialShapes[0]?.width === 20 + step, `sync ${step}`);
    }
    expect(storedList()).toHaveLength(1);
    expect(leaves()).toBe(true);
  });

  it("detaches sharedProject when rescuing a server design and keeps deleted-in-Tab-B behavior without a copy", async () => {
    window.localStorage.setItem("layerling.projects", JSON.stringify([
      makeCard("p1", "ServerPart", { sharedProject: { fileName: "ServerPart.lyl", revision: "r1", path: "team" } }),
      makeCard("p2", "SoonDeleted"),
    ]));
    seen.stored.set("p1", await makeRecord("p1", OLD, 20, { name: "ServerPart" }));
    seen.stored.set("p2", await makeRecord("p2", OLD, 15, { name: "SoonDeleted" }));
    window.history.replaceState(null, "", "/?editor=1&project=p1");

    host = document.body.appendChild(document.createElement("div"));
    root = createRoot(host);
    await act(async () => root!.render(createElement(Home)));
    await until(() => editor()?.projectId === "p1", "editor p1");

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
        projectCreatedAt: 1_700_000_000_000,
        workspace: DEFAULT_WORKPLANE_WORKSPACE,
        snapGrid: DEFAULT_SNAP_GRID,
        placementElevation: 0,
        immediate: true,
      });
    });
    await until(() => editor().projectUnsaved, "p1 unsaved");

    await dispatchOtherTabSave("p1", 33, Date.now() + 60_000);
    const copy = await until(() => storedList().find((project) => project.id !== "p1" && project.id !== "p2"), "local rescue of server design");
    expect(copy.sharedProject).toBeUndefined();
    expect(copy.folderId ?? null).toBeNull();
    expect(copy.name).toMatch(/^ServerPart \(unsaved, .+\)$/);

    // Now simulate Tab B deleting p1 while p1 has unsaved changes again: stays deleted, no copy.
    await act(async () => {
      editor().onProjectShapesChange({
        projectId: "p1",
        shapes: [box(99)],
        history: [editorHistoryEntry([box(99)], [])],
        historyIndex: 0,
        assets: [],
        attachments: [],
        projectName: "ServerPart",
        projectCreatedAt: 1_700_000_000_000,
        workspace: DEFAULT_WORKPLANE_WORKSPACE,
        snapGrid: DEFAULT_SNAP_GRID,
        placementElevation: 0,
        immediate: true,
      });
    });
    await until(() => editor().projectUnsaved, "p1 unsaved again");
    const countBeforeDelete = storedList().length;
    window.localStorage.setItem("layerling.deletedDesign.p1", String(Date.now()));
    seen.stored.delete("p1");
    const withoutP1 = JSON.stringify(storedList().filter((project) => project.id !== "p1"));
    window.localStorage.setItem("layerling.projects", withoutP1);
    await act(async () => {
      window.dispatchEvent(new StorageEvent("storage", { key: "layerling.projects", newValue: withoutP1 }));
    });
    await until(() => host!.textContent?.includes("deleted in another tab"), "deleted notice");
    expect(storedList().length).toBe(countBeforeDelete - 1);
  });

  it("defers takeover during active drag / CAD build / open group / open sketch and rescues the final settled state", async () => {
    window.localStorage.setItem("layerling.projects", JSON.stringify([makeCard("p1", "Part")]));
    seen.stored.set("p1", await makeRecord("p1", OLD, 20));
    window.history.replaceState(null, "", "/?editor=1&project=p1");

    host = document.body.appendChild(document.createElement("div"));
    root = createRoot(host);
    await act(async () => root!.render(createElement(Home)));
    await until(() => editor()?.projectId === "p1", "editor p1");

    // Unsaved edit (width 77) followed by a live drag flush (width 81).
    seen.refuses = true;
    await act(async () => {
      editor().onProjectShapesChange({
        projectId: "p1",
        shapes: [box(77)],
        history: [editorHistoryEntry([box(77)], [])],
        historyIndex: 0,
        assets: [],
        attachments: [],
        projectName: "Part",
        projectCreatedAt: 1_700_000_000_000,
        workspace: DEFAULT_WORKPLANE_WORKSPACE,
        snapGrid: DEFAULT_SNAP_GRID,
        placementElevation: 0,
        immediate: true,
      });
    });
    await until(() => editor().projectUnsaved, "committed unsaved");

    seen.hold = { dragging: true, cadBusy: false, openGroup: false, sketchOpen: false, pendingSync: false, editorVisible: true };
    await act(async () => {
      editor().onProjectShapesChange({
        projectId: "p1",
        shapes: [box(81)],
        history: [editorHistoryEntry([box(81)], [])],
        historyIndex: 0,
        assets: [],
        attachments: [],
        projectName: "Part",
        projectCreatedAt: 1_700_000_000_000,
        workspace: DEFAULT_WORKPLANE_WORKSPACE,
        snapGrid: DEFAULT_SNAP_GRID,
        placementElevation: 0,
        immediate: true,
      });
    });

    // Tab B saves width 30 while Tab A is dragging -> must wait, NO copy yet, NO overwrite yet.
    await dispatchOtherTabSave("p1", 30, Date.now() + 60_000);
    await pause(150);
    expect(storedList()).toHaveLength(1);
    expect(editor().initialShapes[0]?.width).not.toBe(30);

    // Drag cancelled with Esc (editor restores 77 before clearing hold) -> takeover runs and rescues 77.
    seen.hold = { dragging: false, cadBusy: false, openGroup: false, sketchOpen: false, pendingSync: false, editorVisible: true };
    seen.refuses = false;
    await act(async () => {
      editor().onProjectShapesChange({
        projectId: "p1",
        shapes: [box(77)],
        history: [editorHistoryEntry([box(77)], [])],
        historyIndex: 0,
        assets: [],
        attachments: [],
        projectName: "Part",
        projectCreatedAt: 1_700_000_000_000,
        workspace: DEFAULT_WORKPLANE_WORKSPACE,
        snapGrid: DEFAULT_SNAP_GRID,
        placementElevation: 0,
        immediate: true,
      });
      editor().onUnsavedSyncReady?.();
    });
    const copy = await until(() => storedList().find((project) => project.id !== "p1"), "deferred rescue copy");
    await until(() => seen.stored.has(copy.id), "deferred copy stored");
    expect(await widths(seen.stored.get(copy.id)!.lylPackage)).toEqual([77]);
    expect(editor().initialShapes[0]?.width).toBe(30);
  });

  it("shows the unsaved badge on grid, list, search, and favorite cards on the start page and removes it after save", async () => {
    window.localStorage.setItem("layerling.projects", JSON.stringify([makeCard("p1", "Bracket")]));
    window.localStorage.setItem("layerling.designFavorites", JSON.stringify({ browser: ["p1"], server: [] }));
    seen.stored.set("p1", await makeRecord("p1", OLD, 20, { name: "Bracket" }));
    window.history.replaceState(null, "", "/?editor=1&project=p1");

    host = document.body.appendChild(document.createElement("div"));
    root = createRoot(host);
    await act(async () => root!.render(createElement(Home)));
    await until(() => editor()?.projectId === "p1", "editor p1");

    seen.refuses = true;
    await act(async () => {
      editor().onProjectShapesChange({
        projectId: "p1",
        shapes: [box(66)],
        history: [editorHistoryEntry([box(66)], [])],
        historyIndex: 0,
        assets: [],
        attachments: [],
        projectName: "Bracket",
        projectCreatedAt: 1_700_000_000_000,
        workspace: DEFAULT_WORKPLANE_WORKSPACE,
        snapGrid: DEFAULT_SNAP_GRID,
        placementElevation: 0,
        immediate: true,
      });
    });
    await until(() => editor().projectUnsaved, "p1 unsaved");

    await act(async () => editor().onHome({ itemCount: 1 }));
    // Both Favorites section and main grid show the badge.
    await until(() => host!.querySelectorAll('[data-testid="project-card-unsaved"]').length === 2, "badges on favorite + grid card");

    // Switch to List view -> badges stay visible.
    const listBtn = host!.querySelector<HTMLButtonElement>(`button[aria-label="${t("dashboard.listView")}"]`);
    if (listBtn) await act(async () => listBtn.click());
    expect(host!.querySelectorAll('[data-testid="project-card-unsaved"]').length).toBeGreaterThanOrEqual(1);

    // Search -> badge stays visible on search match.
    const searchInput = host!.querySelector<HTMLInputElement>(".dashboard-search input");
    expect(searchInput).toBeTruthy();
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
    await act(async () => {
      setter.call(searchInput, "Bracket");
      searchInput!.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await until(() => host!.querySelectorAll('[data-testid="project-card-unsaved"]').length === 1, "badge in search results");

    // Free storage -> visibilitychange saves p1 -> badge vanishes automatically.
    seen.refuses = false;
    await act(async () => void document.dispatchEvent(new Event("visibilitychange")));
    await until(() => host!.querySelectorAll('[data-testid="project-card-unsaved"]').length === 0, "badge removed after save");
  });

  it("rescues an inactive unsaved design when another tab saves it via onStorage (at most once)", async () => {
    window.localStorage.setItem(
      "layerling.projects",
      JSON.stringify([makeCard("p1", "BoxOne"), makeCard("p2", "BoxTwo")]),
    );
    seen.stored.set("p1", await makeRecord("p1", OLD, 20, { name: "BoxOne" }));
    seen.stored.set("p2", await makeRecord("p2", OLD, 40, { name: "BoxTwo" }));
    window.history.replaceState(null, "", "/?editor=1&project=p1");

    host = document.body.appendChild(document.createElement("div"));
    root = createRoot(host);
    await act(async () => root!.render(createElement(Home)));
    await until(() => editor()?.projectId === "p1", "editor p1");

    // Make p1 unsaved, then switch to p2 so p1 is inactive.
    seen.refuses = true;
    await act(async () => {
      editor().onProjectShapesChange({
        projectId: "p1",
        shapes: [box(95)],
        history: [editorHistoryEntry([box(95)], [])],
        historyIndex: 0,
        assets: [],
        attachments: [],
        projectName: "BoxOne",
        projectCreatedAt: 1_700_000_000_000,
        workspace: DEFAULT_WORKPLANE_WORKSPACE,
        snapGrid: DEFAULT_SNAP_GRID,
        placementElevation: 0,
        immediate: true,
      });
    });
    await until(() => editor().projectUnsaved, "p1 unsaved");

    await act(async () => editor().onHome({ itemCount: 1 }));
    await until(() => host!.querySelectorAll('[data-testid="project-card-unsaved"]').length === 1, "p1 badge on dashboard");

    // Open p2 so p1 is no longer activeProjectId.
    const cards = Array.from(host!.querySelectorAll<HTMLButtonElement>(".project-card-open"));
    const p2Btn = cards.find((btn) => btn.textContent?.includes("BoxTwo"));
    expect(p2Btn).toBeTruthy();
    await act(async () => p2Btn!.click());
    await until(() => editor()?.projectId === "p2", "editor p2");

    // Tab B saves a newer version of p1 while p2 is open -> p1's unsaved state is rescued into 1 local copy.
    await dispatchOtherTabSave("p1", 31, Date.now() + 60_000);
    const copy = await until(() => storedList().find((project) => project.id !== "p1" && project.id !== "p2"), "inactive rescue copy");
    expect(copy.name).toContain("BoxOne");

    // Repeating storage sync must not duplicate the copy.
    const raw = window.localStorage.getItem("layerling.projects")!;
    await act(async () => {
      window.dispatchEvent(new StorageEvent("storage", { key: "layerling.projects", newValue: raw }));
    });
    await pause(60);
    expect(storedList().filter((project) => project.id !== "p1" && project.id !== "p2")).toHaveLength(1);

    // Free space -> rescued copy persists with p1's width 95.
    seen.refuses = false;
    await act(async () => void document.dispatchEvent(new Event("visibilitychange")));
    await until(() => seen.stored.has(copy.id), "inactive rescued copy stored");
    expect(await widths(seen.stored.get(copy.id)!.lylPackage)).toEqual([95]);
  });

  it("rescues an unsaved design when opened from the start page after another tab already updated IndexedDB", async () => {
    window.localStorage.setItem(
      "layerling.projects",
      JSON.stringify([makeCard("p1", "Cover"), makeCard("p2", "Base")]),
    );
    seen.stored.set("p1", await makeRecord("p1", OLD, 20, { name: "Cover" }));
    seen.stored.set("p2", await makeRecord("p2", OLD, 40, { name: "Base" }));
    window.history.replaceState(null, "", "/?editor=1&project=p1");

    host = document.body.appendChild(document.createElement("div"));
    root = createRoot(host);
    await act(async () => root!.render(createElement(Home)));
    await until(() => editor()?.projectId === "p1", "editor p1");

    seen.refuses = true;
    await act(async () => {
      editor().onProjectShapesChange({
        projectId: "p1",
        shapes: [box(108)],
        history: [editorHistoryEntry([box(108)], [])],
        historyIndex: 0,
        assets: [],
        attachments: [],
        projectName: "Cover",
        projectCreatedAt: 1_700_000_000_000,
        workspace: DEFAULT_WORKPLANE_WORKSPACE,
        snapGrid: DEFAULT_SNAP_GRID,
        placementElevation: 0,
        immediate: true,
      });
    });
    await until(() => editor().projectUnsaved, "p1 unsaved");

    // Go to dashboard and open p2.
    await act(async () => editor().onHome({ itemCount: 1 }));
    await until(() => host!.querySelectorAll(".project-card-open").length >= 2, "dashboard cards");
    const p2Btn = Array.from(host!.querySelectorAll<HTMLButtonElement>(".project-card-open")).find((btn) =>
      btn.textContent?.includes("Base"),
    );
    await act(async () => p2Btn!.click());
    await until(() => editor()?.projectId === "p2", "editor p2");

    // Tab B saves newer p1 into IndexedDB + localStorage BEFORE a storage event arrives in Tab A.
    const newerAt = Date.now() + 60_000;
    seen.stored.set("p1", await makeRecord("p1", newerAt, 37, { name: "Cover" }));
    const nextList = storedList().map((project) =>
      project.id === "p1" ? { ...project, updatedAt: newerAt, revision: newerAt, shapes: 1 } : project,
    );
    window.localStorage.setItem("layerling.projects", JSON.stringify(nextList));

    // Return to dashboard and open p1 -> openEditor joins newer revision from storage, loader rescues width 108 and opens Tab B's 37.
    await act(async () => editor().onHome({ itemCount: 1 }));
    await until(() => host!.querySelectorAll(".project-card-open").length >= 2, "dashboard again");
    const p1Btn = Array.from(host!.querySelectorAll<HTMLButtonElement>(".project-card-open")).find((btn) =>
      btn.textContent?.includes("Cover"),
    );
    await act(async () => p1Btn!.click());
    await until(() => editor()?.projectId === "p1" && editor()?.initialShapes[0]?.width === 37, "p1 loaded Tab B 37");

    const copy = await until(() => storedList().find((project) => project.id !== "p1" && project.id !== "p2"), "open rescue copy");
    seen.refuses = false;
    await act(async () => void document.dispatchEvent(new Event("visibilitychange")));
    await until(() => seen.stored.has(copy.id), "open rescued copy stored");
    expect(await widths(seen.stored.get(copy.id)!.lylPackage)).toEqual([108]);
  });
});
