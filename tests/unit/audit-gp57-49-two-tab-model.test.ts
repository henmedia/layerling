// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { EditorRescueHold } from "@/lib/unsavedRescue";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Audit gp57-49 (60-step two-tab model verification in jsdom):
 * Runs 60 mixed operations across two simulated tabs sharing localStorage and IndexedDB
 * (alternating full/free storage, drag/mid-drag finish, sketch, group, CAD busy, reloads,
 * start page, renaming, deleting) against an explicit reference model verifying:
 * - zero lost states,
 * - zero superfluous rescue copies,
 * - zero false "did not open last time" bounces across reloads.
 */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

type EditorProps = {
  projectId: string | null;
  projectName?: string;
  initialShapes: WorkplaneShape[];
  projectUnsaved: unknown;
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
const editor = () => seen.editor as EditorProps | null;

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
import { OPENING_DESIGN_TAB_KEY } from "@/lib/openingDesignGuard";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";

vi.setConfig({ testTimeout: 90_000 });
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
  window.sessionStorage.clear();
  window.history.replaceState(null, "", "/");
  window.matchMedia = saved.matchMedia;
  globalThis.fetch = saved.fetch;
  delete (window as { indexedDB?: unknown }).indexedDB;
  vi.restoreAllMocks();
});

const pause = (ms = 15) => act(async () => new Promise((done) => setTimeout(done, ms)));
async function until<T>(ready: () => T | Promise<T>, what: string): Promise<NonNullable<T>> {
  for (let turn = 0; turn < 300; turn += 1) {
    const value = await ready();
    if (value) return value as NonNullable<T>;
    await pause();
  }
  throw new Error(`${what} never came`);
}

const storedList = () => JSON.parse(window.localStorage.getItem("layerling.projects") ?? "[]") as Array<{ id: string; name: string; revision?: number }>;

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

describe("Audit gp57-49: 60-step two-tab model check", () => {
  it("preserves every state with zero superfluous copies and zero false reload bounces across 60 mixed two-tab steps", async () => {
    window.localStorage.setItem("layerling.projects", JSON.stringify([makeCard("d1", "Alpha"), makeCard("d2", "Beta"), makeCard("d3", "TempDel")]));
    seen.stored.set("d1", await makeRecord("d1", OLD, 20, "Alpha"));
    seen.stored.set("d2", await makeRecord("d2", OLD, 25, "Beta"));
    seen.stored.set("d3", await makeRecord("d3", OLD, 15, "TempDel"));
    window.sessionStorage.setItem(OPENING_DESIGN_TAB_KEY, "tab-a-model");

    const mountOn = async (projectId: string) => {
      if (root) {
        // Real browser reload fires pagehide before unloading the previous document.
        await act(async () => void window.dispatchEvent(new Event("pagehide")));
        await act(async () => root!.unmount());
        host?.remove();
        root = null;
        host = null;
        seen.editor = null;
      }
      window.history.replaceState(null, "", `/?editor=1&project=${projectId}`);
      host = document.body.appendChild(document.createElement("div"));
      root = createRoot(host);
      await act(async () => root!.render(createElement(Home)));
      await until(() => editor()?.projectId === projectId, `mount ${projectId}`);
      expect(host.textContent).not.toContain(t("notice.designDidNotOpen", { name: "Alpha" }));
      expect(host.textContent).not.toContain(t("notice.designDidNotOpen", { name: "Beta" }));
    };

    const baseIds = new Set(["d1", "d2", "d3"]);
    const model = {
      d1Width: 20,
      d2Width: 25,
      d1Name: "Alpha",
      d3Deleted: false,
      expectedRescues: [] as number[],
      rev: Date.now() + 10_000,
    };

    const tabBSave = async (id: string, width: number, name?: string) => {
      model.rev += 1000;
      const card = storedList().find((c) => c.id === id);
      const nextName = name ?? card?.name ?? "Part";
      seen.stored.set(id, await makeRecord(id, model.rev, width, nextName));
      const next = storedList().map((c) => (c.id === id ? { ...c, name: nextName, revision: model.rev, updatedAt: model.rev, shapes: 1 } : c));
      const raw = JSON.stringify(next);
      window.localStorage.setItem("layerling.projects", raw);
      await act(async () => {
        window.dispatchEvent(new StorageEvent("storage", { key: "layerling.projects", newValue: raw }));
      });
    };

    const tabBRename = async (id: string, newName: string) => {
      const next = storedList().map((c) => (c.id === id ? { ...c, name: newName, updatedAt: Date.now() } : c));
      const raw = JSON.stringify(next);
      window.localStorage.setItem("layerling.projects", raw);
      await act(async () => {
        window.dispatchEvent(new StorageEvent("storage", { key: "layerling.projects", newValue: raw }));
      });
    };

    const tabBDelete = async (id: string) => {
      window.localStorage.setItem(`layerling.deletedDesign.${id}`, String(Date.now()));
      seen.stored.delete(id);
      const raw = JSON.stringify(storedList().filter((c) => c.id !== id));
      window.localStorage.setItem("layerling.projects", raw);
      await act(async () => {
        window.dispatchEvent(new StorageEvent("storage", { key: "layerling.projects", newValue: raw }));
      });
    };

    const tabAEdit = async (id: string, width: number) => {
      const card = storedList().find((c) => c.id === id)!;
      await act(async () => {
        editor()!.onProjectShapesChange({
          projectId: id,
          shapes: [box(width)],
          history: [editorHistoryEntry([box(width)], [])],
          historyIndex: 0,
          assets: [],
          attachments: [],
          projectName: card.name,
          projectCreatedAt: 1_700_000_000_000,
          workspace: DEFAULT_WORKPLANE_WORKSPACE,
          snapGrid: DEFAULT_SNAP_GRID,
          placementElevation: 0,
          immediate: true,
        });
      });
    };

    const assertInvariants = (stepNum: number) => {
      const list = storedList();
      const rescues = list.filter((c) => !baseIds.has(c.id));
      expect(rescues.length, `step ${stepNum} rescue count`).toBe(model.expectedRescues.length);
      expect(list.some((c) => c.id === "d3"), `step ${stepNum} d3 deleted`).toBe(!model.d3Deleted);
      expect(list.find((c) => c.id === "d1")?.name, `step ${stepNum} d1 name`).toBe(model.d1Name);
    };

    await mountOn("d1");
    let step = 0;
    const runStep = async (fn: () => Promise<void>) => {
      step += 1;
      await fn();
      assertInvariants(step);
    };

    // Steps 1-10: 10 normal saved alternating two-tab edits & reloads (0 copies)
    for (let i = 1; i <= 5; i++) {
      await runStep(async () => {
        await tabAEdit("d1", 20 + i);
        await until(async () => (await widths(seen.stored.get("d1")!.lylPackage))[0] === 20 + i, `d1 saved ${20 + i}`);
        model.d1Width = 20 + i;
      });
      await runStep(async () => {
        await tabBSave("d1", 30 + i);
        await until(() => editor()?.initialShapes[0]?.width === 30 + i, `d1 synced ${30 + i}`);
        model.d1Width = 30 + i;
      });
    }

    // Steps 11-15: Reloads + renames (0 copies, 0 false bounces)
    await runStep(async () => { await mountOn("d1"); });
    await runStep(async () => { await tabBRename("d1", "AlphaOne"); model.d1Name = "AlphaOne"; await pause(30); });
    await runStep(async () => { await mountOn("d1"); });
    await runStep(async () => { await tabBSave("d1", 38, "AlphaOne"); await until(() => editor()?.initialShapes[0]?.width === 38, "sync 38"); model.d1Width = 38; });
    await runStep(async () => { await mountOn("d1"); });

    // Steps 16-20: Item 1 (mid-drag flush finishes on same state -> rescued, NOT discarded!)
    await runStep(async () => { seen.refuses = true; seen.hold = { dragging: true, cadBusy: false, openGroup: false, sketchOpen: false, pendingSync: false, editorVisible: true }; });
    await runStep(async () => { await tabAEdit("d1", 101); await until(() => editor()?.projectUnsaved, "unsaved 101"); });
    await runStep(async () => { await tabBSave("d1", 41, "AlphaOne"); model.d1Width = 41; await pause(60); });
    await runStep(async () => {
      seen.hold = { dragging: false, cadBusy: false, openGroup: false, sketchOpen: false, pendingSync: false, editorVisible: true };
      model.expectedRescues.push(101);
      await act(async () => editor()?.onUnsavedSyncReady?.());
      await until(() => editor()?.initialShapes[0]?.width === 41, "d1 took 41");
    });
    await runStep(async () => {
      seen.refuses = false;
      await act(async () => void document.dispatchEvent(new Event("visibilitychange")));
      await until(async () => {
        const rescueCards = storedList().filter((c) => !baseIds.has(c.id));
        return rescueCards.every((c) => seen.stored.has(c.id));
      }, "rescue 101 stored");
    });

    // Steps 21-40: Item 2 across ALL FOUR deferred modes (sketchOpen, openGroup, dragging, cadBusy) with storage freeing BEFORE finish!
    const modes: Array<[keyof EditorRescueHold, number, number]> = [
      ["sketchOpen", 111, 42],
      ["openGroup", 112, 43],
      ["dragging", 113, 44],
      ["cadBusy", 114, 45],
    ];
    for (const [mode, finishedW, tabBW] of modes) {
      await runStep(async () => { seen.refuses = true; await tabAEdit("d1", finishedW - 10); await until(() => editor()?.projectUnsaved, `unsaved ${mode}`); });
      await runStep(async () => {
        seen.hold = { dragging: mode === "dragging", cadBusy: mode === "cadBusy", openGroup: mode === "openGroup", sketchOpen: mode === "sketchOpen", pendingSync: false, editorVisible: true };
      });
      await runStep(async () => { await tabBSave("d1", tabBW, "AlphaOne"); model.d1Width = tabBW; await pause(60); });
      await runStep(async () => {
        seen.refuses = false;
        seen.hold = { dragging: false, cadBusy: false, openGroup: false, sketchOpen: false, pendingSync: false, editorVisible: true };
        model.expectedRescues.push(finishedW);
        await tabAEdit("d1", finishedW);
        await act(async () => editor()?.onUnsavedSyncReady?.());
        await until(() => editor()?.initialShapes[0]?.width === tabBW, `d1 took ${tabBW}`);
      });
      await runStep(async () => {
        await until(async () => {
          const r = storedList().filter((c) => !baseIds.has(c.id));
          return r.length === model.expectedRescues.length && r.every((c) => seen.stored.has(c.id));
        }, `rescue ${finishedW} stored`);
      });
    }

    // Steps 41-45: Identical content unsaved edit -> 0 new copies!
    await runStep(async () => { seen.refuses = true; await tabAEdit("d1", 49); await until(() => editor()?.projectUnsaved, "unsaved 49"); });
    await runStep(async () => { await tabBSave("d1", 49, "AlphaOne"); model.d1Width = 49; await until(() => editor()?.projectUnsaved === null, "cleared identical 49"); });
    await runStep(async () => { seen.refuses = false; await pause(40); });
    await runStep(async () => { await tabBRename("d1", "AlphaFinal"); model.d1Name = "AlphaFinal"; await pause(30); });
    await runStep(async () => { await mountOn("d1"); });

    // Steps 46-50: Start page + inactive unsaved rescue on d2!
    await runStep(async () => { await act(async () => editor()!.onHome({ itemCount: 1 })); await pause(40); });
    await runStep(async () => {
      const btn = Array.from(host!.querySelectorAll<HTMLButtonElement>(".project-card-open")).find((b) => b.textContent?.includes("Beta"));
      await act(async () => btn!.click());
      await until(() => editor()?.projectId === "d2", "opened d2");
    });
    await runStep(async () => { seen.refuses = true; await tabAEdit("d2", 121); await until(() => editor()?.projectUnsaved, "unsaved d2 121"); });
    await runStep(async () => {
      await act(async () => editor()!.onHome({ itemCount: 1 }));
      const btn = Array.from(host!.querySelectorAll<HTMLButtonElement>(".project-card-open")).find((b) => b.textContent?.includes("AlphaFinal"));
      await act(async () => btn!.click());
      await until(() => editor()?.projectId === "d1", "back to d1");
    });
    await runStep(async () => {
      model.expectedRescues.push(121);
      await tabBSave("d2", 55, "Beta");
      model.d2Width = 55;
      await until(() => storedList().filter((c) => !baseIds.has(c.id)).length === model.expectedRescues.length, "inactive d2 rescue");
      seen.refuses = false;
      await act(async () => void document.dispatchEvent(new Event("visibilitychange")));
      await until(() => storedList().filter((c) => !baseIds.has(c.id)).every((c) => seen.stored.has(c.id)), "all rescues stored");
    });

    // Steps 51-55: Delete in Tab B while Tab A holds unsaved on d3 -> deleted, 0 new copies!
    await runStep(async () => { await mountOn("d3"); });
    await runStep(async () => { seen.refuses = true; await tabAEdit("d3", 131); await until(() => editor()?.projectUnsaved, "unsaved d3"); });
    await runStep(async () => { model.d3Deleted = true; await tabBDelete("d3"); await until(() => !storedList().some((c) => c.id === "d3"), "d3 deleted"); });
    await runStep(async () => { seen.refuses = false; await pause(30); });
    await runStep(async () => { await mountOn("d1"); });

    // Steps 56-60: 5 more reloads & ordinary saves + final full IndexedDB verification
    await runStep(async () => { await tabAEdit("d1", 60); await until(async () => (await widths(seen.stored.get("d1")!.lylPackage))[0] === 60, "d1 60"); model.d1Width = 60; });
    await runStep(async () => { await mountOn("d1"); });
    await runStep(async () => { await tabBSave("d1", 62, "AlphaFinal"); await until(() => editor()?.initialShapes[0]?.width === 62, "d1 62"); model.d1Width = 62; });
    await runStep(async () => { await mountOn("d2"); });
    await runStep(async () => {
      // Final verification of EVERY design and EVERY rescue copy in IndexedDB!
      expect(await widths(seen.stored.get("d1")!.lylPackage)).toEqual([model.d1Width]);
      expect(await widths(seen.stored.get("d2")!.lylPackage)).toEqual([model.d2Width]);
      expect(seen.stored.has("d3")).toBe(false);
      const rescueCards = storedList().filter((c) => !baseIds.has(c.id));
      expect(rescueCards).toHaveLength(model.expectedRescues.length);
      const storedRescueWidths = await Promise.all(rescueCards.map(async (c) => (await widths(seen.stored.get(c.id)!.lylPackage))[0]));
      expect(storedRescueWidths.sort((a, b) => a - b)).toEqual([...model.expectedRescues].sort((a, b) => a - b));
    });
    expect(step).toBe(60);
  });
});
