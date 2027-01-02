// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Audit gp57-49 (Item 3):
 * openingDesignGuard must track openings per tab (sessionStorage tab id) and never re-set the guard mark when an
 * already-open design reloads an update from another tab, so reloading Tab B while Tab A is open on the same design
 * never falsely bounces Tab B to the start page with "did not open last time". A real crash while opening still
 * prevents auto-reopen on both tab reload and browser restart (#1157).
 */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

type EditorProps = {
  projectId: string | null;
  initialShapes: WorkplaneShape[];
};

const seen = vi.hoisted(() => ({
  editor: null as unknown,
  stored: new Map<string, { id: string; revision: number; updatedAt: number; lylPackage: Uint8Array }>(),
}));
const editor = () => seen.editor as EditorProps | null;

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
        put: (record: { id: string; revision: number; updatedAt: number; lylPackage: Uint8Array }) =>
          run(() => { if (name === "projectShapes") seen.stored.set(record.id, record); }),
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
import {
  answerForOpeningTab,
  anyOpeningTabAlive,
  clearDesignOpening,
  forgetDesignOpening,
  markDesignOpening,
  OPENING_DESIGN_KEY,
  OPENING_DESIGN_TAB_KEY,
  OPENING_MARK_STALE_MS,
  pendingForeignOpeningTabs,
  resolveOpeningTab,
  takeDeadForeignOpening,
  takeUnfinishedOpening,
} from "@/lib/openingDesignGuard";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";

vi.setConfig({ testTimeout: 60_000 });
const OLD = 1_700_000_100_000;
const box = (width: number): WorkplaneShape => ({
  ...makeShapeFromAsset(toolbarShapeAssets.find((asset) => asset.kind === "box")!, { x: 0, z: 0 }, {}),
  id: "box-1",
  width,
});

let root: Root | null = null;
let host: HTMLElement | null = null;
const saved = { matchMedia: window.matchMedia, fetch: globalThis.fetch };

beforeEach(() => {
  window.localStorage.clear();
  window.sessionStorage.clear();
  window.localStorage.setItem("layerling.lostDesignsLookedFor", "1");
  seen.stored.clear();
  seen.editor = null;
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

const pause = (ms = 20) => act(async () => new Promise((done) => setTimeout(done, ms)));
async function until<T>(ready: () => T | Promise<T>, what: string): Promise<NonNullable<T>> {
  for (let turn = 0; turn < 300; turn += 1) {
    const value = await ready();
    if (value) return value as NonNullable<T>;
    await pause();
  }
  throw new Error(`${what} never came: ${host?.textContent?.slice(0, 400)}`);
}

const makeCard = (id: string, name: string) => ({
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
});

const makeRecord = async (id: string, revision: number, width: number, name = "Part") => ({
  id,
  revision,
  updatedAt: revision,
  lylPackage: await exportLylProject({
    projectId: id,
    projectName: name,
    createdAt: 1_700_000_000_000,
    modifiedAt: revision,
    shapes: [box(width)],
    notes: [],
    history: [editorHistoryEntry([box(width)], [])],
    historyIndex: 0,
    assets: [],
    attachments: [],
    workspace: DEFAULT_WORKPLANE_WORKSPACE,
    snapGrid: DEFAULT_SNAP_GRID,
    placementElevation: 0,
    compressionLevel: 1,
  }),
});

describe("Audit gp57-49 (Item 3): per-tab openingDesignGuard without cross-tab false positives", () => {
  it("does not re-set the opening mark when an already-open design reloads an update from another tab", async () => {
    window.localStorage.setItem("layerling.projects", JSON.stringify([makeCard("p1", "Bracket")]));
    seen.stored.set("p1", await makeRecord("p1", OLD, 20, "Bracket"));
    window.history.replaceState(null, "", "/?editor=1&project=p1");

    host = document.body.appendChild(document.createElement("div"));
    root = createRoot(host);
    await act(async () => root!.render(createElement(Home)));
    await until(() => editor()?.projectId === "p1" && editor()?.initialShapes[0]?.width === 20, "initial open p1");

    // Simulate initial open completing (mark cleared after 10 s).
    clearDesignOpening(window.localStorage, "p1");
    window.localStorage.removeItem(OPENING_DESIGN_KEY);
    expect(window.localStorage.getItem(OPENING_DESIGN_KEY)).toBeNull();

    // Another tab saves a newer revision of p1 -> this tab reloads p1 in place, and must NOT re-arm OPENING_DESIGN_KEY!
    const revB = Date.now() + 60_000;
    seen.stored.set("p1", await makeRecord("p1", revB, 42, "Bracket"));
    const nextList = JSON.stringify([{ ...makeCard("p1", "Bracket"), revision: revB, updatedAt: revB }]);
    window.localStorage.setItem("layerling.projects", nextList);
    await act(async () => {
      window.dispatchEvent(new StorageEvent("storage", { key: "layerling.projects", newValue: nextList }));
    });
    await until(() => editor()?.initialShapes[0]?.width === 42, "p1 synced to 42");
    expect(window.localStorage.getItem(OPENING_DESIGN_KEY)).toBeNull();
  });

  it("does not falsely bounce Tab B to the start page when Tab A holds an active opening mark for the same design", async () => {
    window.localStorage.setItem("layerling.projects", JSON.stringify([makeCard("p1", "Bracket")]));
    seen.stored.set("p1", await makeRecord("p1", OLD, 20, "Bracket"));

    // Tab A is currently live and opening p1 (different sessionStorage from Tab B).
    const tabAHost = document.body.appendChild(document.createElement("div"));
    const tabARoot = createRoot(tabAHost);
    window.history.replaceState(null, "", "/?editor=1&project=p1");
    await act(async () => tabARoot.render(createElement(Home)));
    await until(() => editor()?.projectId === "p1", "Tab A opened p1");

    // Tab B already had its own tab session (now reloading p1 while Tab A's opening mark is still active in localStorage).
    const tabASessionEntries = Object.entries(window.sessionStorage);
    window.sessionStorage.clear();
    window.sessionStorage.setItem("layerling.openingDesignTab", "tab-b-existing");
    seen.editor = null;
    host = document.body.appendChild(document.createElement("div"));
    root = createRoot(host);
    await act(async () => root!.render(createElement(Home)));
    await until(() => editor()?.projectId === "p1", "Tab B opened p1 without false bounce");
    expect(host.textContent).not.toContain(t("notice.designDidNotOpen", { name: "Bracket" }));

    // Cleanup Tab A.
    window.sessionStorage.clear();
    for (const [k, v] of tabASessionEntries) window.sessionStorage.setItem(k, v);
    await act(async () => tabARoot.unmount());
    tabAHost.remove();
  });

  it("opens normally in a brand-new tab while a live sibling tab holds an opening mark (via BroadcastChannel)", async () => {
    window.localStorage.setItem("layerling.projects", JSON.stringify([makeCard("p1", "Bracket")]));
    seen.stored.set("p1", await makeRecord("p1", OLD, 20, "Bracket"));
    window.history.replaceState(null, "", "/?editor=1&project=p1");

    // Live sibling Tab A is currently opening p1 and answering BroadcastChannel probes.
    markDesignOpening(window.localStorage, "p1", "live-tab-a");
    const stopA = answerForOpeningTab("live-tab-a");
    try {
      // Fresh sessionStorage simulates a brand-new Tab B.
      window.sessionStorage.clear();
      host = document.body.appendChild(document.createElement("div"));
      root = createRoot(host);
      await act(async () => root!.render(createElement(Home)));
      await until(() => editor()?.projectId === "p1", "new Tab B opens while live Tab A answers");
      expect(host.textContent).not.toContain(t("notice.designDidNotOpen", { name: "Bracket" }));
    } finally {
      stopA();
    }
  });

  it("still blocks auto-reopen after a real crash on both tab reload and browser restart (#1157)", async () => {
    window.localStorage.setItem("layerling.projects", JSON.stringify([makeCard("p1", "HeavyPart")]));
    seen.stored.set("p1", await makeRecord("p1", OLD, 20, "HeavyPart"));
    window.history.replaceState(null, "", "/?editor=1&project=p1");

    // 1. Same-tab crash reload: sessionStorage keeps tabId, mark stays in localStorage -> lands on start page with notice.
    window.sessionStorage.setItem(OPENING_DESIGN_TAB_KEY, "crashed-tab-1");
    markDesignOpening(window.localStorage, "p1", "crashed-tab-1");
    host = document.body.appendChild(document.createElement("div"));
    root = createRoot(host);
    await act(async () => root!.render(createElement(Home)));
    await until(() => host!.textContent?.includes(t("notice.designDidNotOpen", { name: "HeavyPart" })), "crash reload notice");
    expect(editor()).toBeNull();
    expect(window.localStorage.getItem(OPENING_DESIGN_KEY)).toBeNull();

    await act(async () => root!.unmount());
    host.remove();
    root = null;
    host = null;

    // 2. Browser restart without session restore: fresh empty sessionStorage, dead tab's mark in localStorage -> blocks reopen.
    window.sessionStorage.clear();
    markDesignOpening(window.localStorage, "p1", "dead-tab-before-restart");
    window.history.replaceState(null, "", "/?editor=1&project=p1");
    host = document.body.appendChild(document.createElement("div"));
    root = createRoot(host);
    await act(async () => root!.render(createElement(Home)));
    await until(() => host!.textContent?.includes(t("notice.designDidNotOpen", { name: "HeavyPart" })), "browser restart crash notice");
    expect(editor()).toBeNull();
    expect(window.localStorage.getItem(OPENING_DESIGN_KEY)).toBeNull();
  });

  it("isolates per-tab marks, forgetDesignOpening, stale fallback, and live-tab probes in openingDesignGuard", async () => {
    const store = new Map<string, string>();
    const mem = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
      removeItem: (k: string) => void store.delete(k),
    };
    const sessA = new Map<string, string>();
    const tabAStore = {
      getItem: (k: string) => sessA.get(k) ?? null,
      setItem: (k: string, v: string) => void sessA.set(k, v),
      removeItem: (k: string) => void sessA.delete(k),
    };
    const first = resolveOpeningTab(tabAStore);
    expect(first.isNewTab).toBe(true);
    const second = resolveOpeningTab(tabAStore);
    expect(second.isNewTab).toBe(false);
    expect(second.tabId).toBe(first.tabId);

    const t0 = 1_000_000;
    markDesignOpening(mem, "p1", "tab-a", t0);
    // Tab B reloading at t0 + 1000 must NOT trigger on Tab A's fresh mark.
    expect(takeUnfinishedOpening(mem, "p1", "tab-b", { now: t0 + 1000 })).toBe(false);
    expect(pendingForeignOpeningTabs(mem, "p1", "tab-b")).toEqual(["tab-a"]);
    // Tab B leaving (pagehide) must NOT wipe Tab A's mark.
    forgetDesignOpening(mem, "tab-b");
    expect(pendingForeignOpeningTabs(mem, "p1", "tab-b")).toEqual(["tab-a"]);

    // Live-tab probe sees answering tab-a, and times out false for dead tab.
    const stop = answerForOpeningTab("tab-a");
    try {
      expect(await anyOpeningTabAlive(["tab-a"], 200)).toBe(true);
    } finally {
      stop();
    }
    expect(await anyOpeningTabAlive(["tab-a"], 60)).toBe(false);

    // Past OPENING_MARK_STALE_MS, even without a probe a crashed foreign mark triggers once.
    expect(takeUnfinishedOpening(mem, "p1", "tab-b", { now: t0 + OPENING_MARK_STALE_MS })).toBe(true);
    expect(takeUnfinishedOpening(mem, "p1", "tab-b", { now: t0 + OPENING_MARK_STALE_MS })).toBe(false);

    // takeDeadForeignOpening removes dead foreign marks cleanly.
    markDesignOpening(mem, "p1", "tab-dead", t0);
    expect(takeDeadForeignOpening(mem, "p1", ["tab-dead"])).toBe(true);
    expect(takeDeadForeignOpening(mem, "p1", ["tab-dead"])).toBe(false);
  });
});
