// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { serverDesignParts, type ServerOpening } from "@/lib/serverDesignParts";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
(globalThis as { ResizeObserver?: unknown }).ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };

type ViewProps = { onUpdateShape: (id: string, patch: object) => void };
const seen = vi.hoisted(() => ({ view: null as ViewProps | null }));

vi.mock("@/components/WorkplaneViewport", async (original) => ({
  ...(await original<object>()),
  WorkplaneViewport: (props: unknown) => {
    seen.view = props as ViewProps;
    return null;
  },
}));
vi.mock("@/components/workplane/TopActionPanel", async (original) => ({
  ...(await original<object>()),
  TopActionPanel: () => null,
}));
vi.mock("@/lib/textFonts", async (original) => ({ ...(await original<object>()), loadTextFonts: async () => undefined }));
vi.mock("@/lib/customFontStore", async (original) => ({ ...(await original<object>()), loadStoredCustomFonts: async () => undefined }));
vi.mock("@/lib/editorMeshCore", async (original) => ({ ...(await original<object>()), getManifoldRuntime: async () => undefined }));
vi.mock("@/lib/sketchDraftStore", async (original) => ({
  ...(await original<object>()),
  loadSketchDraft: async () => null,
  saveSketchDraft: async () => undefined,
  deleteSketchDraft: async () => undefined,
}));

import { LayerlingEditor } from "@/components/LayerlingEditor";

const emptyParts = () => ({ attachments: [], notes: [] });
const ask = { owed: true, stopped: false, running: false, held: false };

function makeMemoryStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v),
    removeItem: (k: string) => void map.delete(k),
  } as unknown as Storage;
}

describe("Audit gp38-22: serverDesignParts standing, goneOwes, and live editorGone", () => {
  it.each(["opened", "replaced", "untied", "wroteElsewhere"] as const)(
    "does not resurrect a superseded opening after %s followed by refuse and a late sent",
    (transition) => {
      const parts = serverDesignParts("p1", makeMemoryStorage());
      const first = parts.start({ at: 1, mine: emptyParts(), bodies: "v1" });
      const packedFirst = parts.packing(emptyParts(), first, "v1");

      if (transition === "opened") {
        parts.opened(emptyParts(), { revision: "r2", storedAt: 2, bodies: "v2", copyBodies: "v2" });
      } else if (transition === "replaced") {
        parts.replaced();
      } else if (transition === "untied") {
        parts.untied();
      } else {
        parts.wroteElsewhere(null);
      }

      // A later limit refusal sets own.full = true; a late save from the closed first editor must not restore `first` as latest.
      parts.refuse();
      parts.sent(packedFirst, "r3");

      expect(parts.outdated({ opening: first })).toBe(true);
      expect(parts.mayGo({ ...ask, opening: first, gone: true })).toBe("no");
    },
  );

  it("does not let a late sent from an older opening clear goneOwes of the current closed editor", () => {
    const parts = serverDesignParts("p1", makeMemoryStorage());
    const first = parts.start({ at: 1, mine: emptyParts(), bodies: "v1" });
    const packedFirst = parts.packing(emptyParts(), first, "v1");

    const second = parts.start({ at: 2, mine: emptyParts(), bodies: "v2" });
    parts.triesAgain(second);
    expect(parts.busy()).toBe(true);

    // Older editor's in-flight upload finishes: second editor still owes its newer state.
    parts.sent(packedFirst, "r2");
    expect(parts.busy()).toBe(true);
    expect(parts.outdated({ opening: second })).toBe(false);

    // Same when base is unknown (came + sent returns early) or via mayGo(gone: true):
    parts.gaveUp(second);
    expect(parts.busy()).toBe(false);
  });

  it("preserves standing/latest, goneOwes, savesOver termination, and gaveUp across 1000 seeded random sequences", () => {
    let seed = 20261227;
    const rng = () => {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
      return seed / 0x100000000;
    };
    const pick = <T,>(arr: T[]) => arr[Math.floor(rng() * arr.length)]!;

    for (let trial = 0; trial < 1000; trial += 1) {
      const parts = serverDesignParts("p1", makeMemoryStorage());
      let revNum = 1;
      const nextRev = () => `r${++revNum}`;
      let storeAt = 1;
      const openings: ServerOpening[] = [];
      let currentOpening: ServerOpening | null = null;
      const deadOpenings = new Set<ServerOpening>();
      const packedList: Array<{ opening: ServerOpening; packed: ReturnType<typeof parts.packing> }> = [];
      let liveGoneOwesExpected = false;

      const supersede = () => {
        if (currentOpening) deadOpenings.add(currentOpening);
        currentOpening = null;
        liveGoneOwesExpected = false;
      };

      const o0 = parts.start({ at: ++storeAt, mine: emptyParts(), bodies: "b0" });
      openings.push(o0);
      currentOpening = o0;

      for (let step = 0; step < 30; step += 1) {
        const op = Math.floor(rng() * 14);
        if (op === 0) {
          if (currentOpening && !parts.waiting()) deadOpenings.add(currentOpening);
          const o = parts.start({ at: ++storeAt, mine: emptyParts(), bodies: `b${step}` });
          if (!parts.waiting()) {
            openings.push(o);
            currentOpening = o;
          }
          liveGoneOwesExpected = false;
        } else if (op === 1 && currentOpening) {
          packedList.push({ opening: currentOpening, packed: parts.packing(emptyParts(), currentOpening, `b${step}`) });
        } else if (op === 2 && packedList.length > 0) {
          const { opening, packed } = packedList.splice(Math.floor(rng() * packedList.length), 1)[0]!;
          const hadWaiting = parts.waiting() !== null;
          parts.sent(packed, nextRev());
          if (opening === currentOpening || hadWaiting) liveGoneOwesExpected = false;
          for (const dead of deadOpenings) {
            expect(parts.outdated({ opening: dead })).toBe(true);
          }
          if (liveGoneOwesExpected && opening !== currentOpening && !parts.full && !parts.waiting()) {
            expect(parts.busy()).toBe(true);
          }
        } else if (op === 3) {
          parts.opened(emptyParts(), { revision: nextRev(), storedAt: ++storeAt, bodies: `b${step}`, copyBodies: `b${step}` });
          supersede();
        } else if (op === 4) {
          parts.replaced();
          supersede();
        } else if (op === 5) {
          parts.untied();
          supersede();
        } else if (op === 6) {
          parts.wroteElsewhere(null);
          supersede();
        } else if (op === 7) {
          parts.refuse();
          liveGoneOwesExpected = false;
        } else if (op === 8) {
          parts.came({ shapes: [], notes: [], attachments: [], history: [], historyIndex: 0 } as never, { revision: nextRev(), storedAt: ++storeAt, bodies: `b${step}`, copyBodies: `b${step}` });
          liveGoneOwesExpected = false;
        } else if (op === 9 && parts.waiting()) {
          const res = parts.take(emptyParts(), { mine: "m", theirs: "t" });
          if (res && !res.limit) {
            if (currentOpening) deadOpenings.add(currentOpening);
            openings.push(res.opening);
            currentOpening = res.opening;
          }
          liveGoneOwesExpected = false;
        } else if (op === 10 && currentOpening) {
          const canGo = !parts.full && !parts.waiting();
          if (rng() < 0.5) parts.triesAgain(currentOpening);
          else parts.mayGo({ ...ask, opening: currentOpening, running: true, gone: true });
          if (canGo) liveGoneOwesExpected = true;
        } else if (op === 11 && currentOpening) {
          parts.gaveUp(currentOpening);
          liveGoneOwesExpected = false;
          expect(parts.busy()).toBe(false);
        } else if (op === 12) {
          parts.followed(`r${1 + Math.floor(rng() * Math.max(2, revNum))}`, `r${1 + Math.floor(rng() * Math.max(2, revNum))}`);
          if (packedList.length > 0) expect(typeof parts.savesOver("r999", pick(packedList).packed)).toBe("string");
        } else if (op === 13 && openings.length > 0) {
          const o = pick(openings);
          if (o !== currentOpening) {
            if (rng() < 0.5) parts.triesAgain(o);
            else parts.gaveUp(o);
            if (liveGoneOwesExpected && !parts.full && !parts.waiting()) expect(parts.busy()).toBe(true);
          }
        }
      }
    }
  });
});

describe("Audit gp38-22: LayerlingEditor saveToServerNow uses live editorGone after async capture", () => {
  const savedMatchMedia = window.matchMedia;
  const savedCapture = (window as { layerlingCaptureCanvasAsync?: () => Promise<string> }).layerlingCaptureCanvasAsync;
  let root: Root | null = null;
  let host: HTMLElement | null = null;

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval", "requestAnimationFrame", "cancelAnimationFrame"] });
    window.matchMedia = ((media: string) => ({ matches: false, media, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} })) as never;
    HTMLCanvasElement.prototype.getContext = (() => null) as never;
    Element.prototype.scrollTo ??= () => {};
    URL.createObjectURL ??= () => "blob:test";
    URL.revokeObjectURL ??= () => {};
    seen.view = null;
  });

  afterEach(async () => {
    await act(async () => root?.unmount());
    host?.remove();
    root = null;
    host = null;
    vi.useRealTimers();
  });

  afterAll(() => {
    window.matchMedia = savedMatchMedia;
    (window as { layerlingCaptureCanvasAsync?: () => Promise<string> }).layerlingCaptureCanvasAsync = savedCapture;
  });

  it("calls gaveUp immediately without scheduling a retry when the editor unmounts while capture resolves empty", async () => {
    const parts = serverDesignParts("p1", makeMemoryStorage());
    const box = { ...makeShapeFromAsset(toolbarShapeAssets.find((entry) => entry.kind === "box")!, { x: 0, z: 0 }), id: "a", name: "a", width: 20 } as WorkplaneShape;
    let resolveCapture: ((value: string) => void) | null = null;
    let captureCalls = 0;
    (window as { layerlingCaptureCanvasAsync?: () => Promise<string> }).layerlingCaptureCanvasAsync = () => {
      captureCalls += 1;
      if (captureCalls === 1) {
        return new Promise<string>((resolve) => { resolveCapture = resolve; });
      }
      return Promise.resolve("");
    };

    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
    await act(async () => {
      root!.render(createElement(LayerlingEditor, {
        projectId: "p1",
        projectName: "Part",
        projectCreatedAt: 1000,
        projectModifiedAt: 1001,
        projectRevision: 1,
        initialShapes: [box],
        initialSnap: DEFAULT_SNAP_GRID,
        initialWorkspace: DEFAULT_WORKPLANE_WORKSPACE,
        serverFileName: "Part.lyl",
        serverParts: parts,
        onSaveSharedProject: async () => "Saved",
      }));
    });
    expect(seen.view).not.toBeNull();

    // First edit starts automatic server save after idle delay; capture stays pending.
    await act(async () => { seen.view!.onUpdateShape("a", { width: 35 }); });
    await act(async () => { await vi.advanceTimersByTimeAsync(6000); });
    expect(captureCalls).toBe(1);
    expect(parts.busy()).toBe(true);

    // Second edit + unmount while the first save is still awaiting canvas capture.
    await act(async () => { seen.view!.onUpdateShape("a", { width: 40 }); });
    await act(async () => { root!.unmount(); });
    root = null;

    // Now the in-flight capture resolves empty; because the editor is already gone, it must call gaveUp immediately instead of retrying.
    await act(async () => { resolveCapture?.(""); await Promise.resolve(); await Promise.resolve(); });
    expect(parts.busy()).toBe(false);
  });
});
