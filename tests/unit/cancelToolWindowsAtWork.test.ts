// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Cancel and Escape while a tool window calculates: the work is called off, the window stays open and usable, what comes
 * back late never lands in the design, a held Escape does no more than that, and the next Cancel closes the window.
 */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
(globalThis as { ResizeObserver?: unknown }).ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };

const seen = vi.hoisted(() => ({
  view: null as unknown,
  tools: null as unknown,
  waiting: [] as Array<{ what: string; signal?: AbortSignal; finish: (value: unknown) => void }>,
}));
const hang = (what: string, signal?: AbortSignal) => new Promise((finish) => { seen.waiting.push({ what, signal, finish }); });

vi.mock("@/components/workplane/SecondaryToolbar", async (original) => ({
  ...(await original<object>()),
  SecondaryToolbar: (props: unknown) => { seen.tools = props; return null; },
}));
vi.mock("@/components/WorkplaneViewport", async (original) => ({
  ...(await original<object>()),
  WorkplaneViewport: (props: unknown) => { seen.view = props; return null; },
}));
vi.mock("@/components/workplane/groupColorsAsPaint", async (original) => ({
  ...(await original<object>()),
  splitShapesByPlaneInColors: (_targets: unknown, _plane: unknown, _still: unknown, signal?: AbortSignal) => hang("split", signal),
}));
// The kernel does not load here; Punch asks it for the outline before its cut.
vi.mock("@/lib/editorMeshCore", async (original) => ({ ...(await original<object>()), getManifoldRuntime: async () => ({}) }));
vi.mock("@/lib/punchTool", async (original) => ({
  ...(await original<object>()),
  punchPlan: () => ({ ok: true, through: true }),
  punchHoleShape: async () => ({ id: "punch-hole", kind: "box", hole: true, x: 0, z: 0, elevation: 0, width: 5, depth: 5, height: 5, rotation: 0 }),
}));
vi.mock("@/lib/geometryWorker", async (original) => ({
  ...(await original<object>()),
  warmGeometryWorker: () => {},
  buildGroupedShapeOffThread: (_shapes: unknown, _limit: unknown, signal?: AbortSignal) => hang("group", signal),
  lidPreviewOffThread: () => new Promise(() => {}),
  lidForShapesOffThread: (_targets: unknown, _options: unknown, signal?: AbortSignal) => hang("lid", signal),
  articulateShapesOffThread: (_targets: unknown, _options: unknown, signal?: AbortSignal) => hang("flexi", signal),
  moldForShapesOffThread: (_targets: unknown, _options: unknown, signal?: AbortSignal) => hang("mold", signal),
}));

class IdleWorker {
  onmessage: unknown = null;
  onerror: unknown = null;
  onmessageerror: unknown = null;
  postMessage() {}
  terminate() {}
  addEventListener() {}
  removeEventListener() {}
}

const view = () => seen.view as { shapes: WorkplaneShape[]; onSelectShape: (id: string | string[]) => void };
const tools = () => seen.tools as Record<string, () => void>;
let root: Root | null = null;
let container: HTMLDivElement | null = null;
vi.setConfig({ testTimeout: 60000 });
beforeAll(async () => { await import("@/components/LayerlingEditor"); }, 600000);
beforeEach(() => {
  Element.prototype.scrollTo ??= () => {};
  window.matchMedia ??= ((media: string) => ({ matches: false, media, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} })) as never;
  HTMLCanvasElement.prototype.getContext = (() => null) as never;
  seen.waiting = [];
  vi.stubGlobal("Worker", IdleWorker);
  vi.stubGlobal("fetch", () => new Promise(() => {}));
});
afterEach(async () => {
  await act(async () => root?.unmount());
  container?.remove();
  container = null;
  root = null;
  vi.unstubAllGlobals();
});

const settle = (ms = 40) => act(async () => { await new Promise((resolve) => setTimeout(resolve, ms)); });
async function until(check: () => void, limitMs = 10000) {
  for (const end = Date.now() + limitMs; ;) {
    await settle(25);
    try { return check(); } catch (error) { if (Date.now() > end) throw error; }
  }
}
const button = (kind: "primary" | "secondary") => container!.querySelector<HTMLButtonElement>(`.edge-modifier-footer .${kind}, .split-panel-footer .${kind}`);
const click = async (kind: "primary" | "secondary") => { await act(async () => button(kind)!.click()); await settle(); };
const escape = async (repeat = false) => {
  await act(async () => { window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", code: "Escape", repeat, bubbles: true, cancelable: true })); });
  await settle();
};

async function openEditor() {
  const { LayerlingEditor } = await import("@/components/LayerlingEditor");
  const { canonicalizeShape } = await import("@/lib/workplaneShapes");
  const { editorHistoryEntry } = await import("@/lib/editorHistory");
  const { horizontalPlacementWorkplane } = await import("@/lib/placementWorkplane");
  const shapes = [0, 1].map((index) => canonicalizeShape({
    id: `box-${index + 1}`, kind: "box", name: `Box ${index + 1}`, x: index * 10, z: index * 5, elevation: 0,
    width: 40, depth: 20, height: 20, rotation: 0, color: "#cc8844",
  } as unknown as WorkplaneShape));
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => root!.render(createElement(LayerlingEditor, {
    projectId: "p1", projectName: "Part", projectRevision: 1, initialShapes: shapes,
    initialHistory: [editorHistoryEntry(shapes, [], [], horizontalPlacementWorkplane())], initialHistoryIndex: 0,
    initialAttachments: [], initialAssets: [], onHome: () => {}, onProjectShapesChange: () => {},
  } as never)));
}

const CASES = [
  { tool: "onSplit", work: "split", select: ["box-1"], late: (shapes: WorkplaneShape[]) => ({ status: "done", splitCount: 1, replacements: new Map([[shapes[0].id, [{ ...shapes[0], id: "late" }]]]) }) },
  { tool: "onLid", work: "lid", select: ["box-1"], late: (shapes: WorkplaneShape[]) => ({ lid: { ...shapes[0], id: "late" } }) },
  { tool: "onFlexi", work: "flexi", select: ["box-1"], late: (shapes: WorkplaneShape[]) => ({ links: [{ ...shapes[0], id: "late" }], joints: 1, swing: 20, axis: "x", bend: "side" }) },
  { tool: "onMold", work: "mold", select: ["box-1"], late: (shapes: WorkplaneShape[]) => ({ parts: [{ ...shapes[0], id: "late" }] }) },
  { tool: "onCutOut", work: "group", select: ["box-1", "box-2"], late: (shapes: WorkplaneShape[]) => ({ group: { ...shapes[0], id: "late" } }) },
  { tool: "onPunch", work: "group", select: ["box-1", "box-2"], late: (shapes: WorkplaneShape[]) => ({ group: { ...shapes[0], id: "late" } }) },
];

describe("Cancel and Escape while a tool window calculates", () => {
  for (const way of ["Escape", "Cancel"] as const) {
    it.each(CASES)(`${way}: $tool stops, stays open, and nothing lands late`, async ({ tool, work, select, late }) => {
      await openEditor();
      await act(async () => view().onSelectShape(select));
      await act(async () => tools()[tool]());
      await until(() => expect(button("primary")?.disabled).toBe(false));
      const before = view().shapes;

      await click("primary");
      await until(() => expect(seen.waiting.some((entry) => entry.what === work), container!.querySelector(".edge-modifier-error")?.textContent ?? "").toBe(true));
      const run = seen.waiting.find((entry) => entry.what === work)!;
      expect(button("primary")!.disabled).toBe(true);
      expect(button("secondary")!.disabled).toBe(false);

      if (way === "Escape") await escape(); else await click("secondary");
      expect(button("primary"), "the window stays").toBeTruthy();
      expect(button("primary")!.disabled).toBe(false);
      expect(run.signal?.aborted).toBe(true);
      // The key still held down from calling it off must not close the window.
      if (way === "Escape") {
        await escape(true);
        expect(button("primary")).toBeTruthy();
      }

      await act(async () => run.finish(late(before)));
      await settle(120);
      expect(view().shapes).toBe(before);
      expect(button("primary")!.disabled).toBe(false);

      if (way === "Escape") await escape(); else await click("secondary");
      expect(button("primary"), "the second one closes it").toBeNull();
      expect(view().shapes).toBe(before);
    });
  }

  it("the toolbar button closes a lid at work, and the worker is told to stop", async () => {
    await openEditor();
    await act(async () => view().onSelectShape(["box-1"]));
    await act(async () => tools().onLid());
    await until(() => expect(button("primary")?.disabled).toBe(false));
    const before = view().shapes;
    await click("primary");
    await until(() => expect(seen.waiting.some((entry) => entry.what === "lid")).toBe(true));
    await act(async () => tools().onLid());
    await settle();
    expect(button("primary")).toBeNull();
    expect(seen.waiting.find((entry) => entry.what === "lid")!.signal?.aborted).toBe(true);
    expect(view().shapes).toBe(before);
  });
});
