// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * GP33-84: Create in the panels of the hole pattern and of pushing a face says what is wrong with the cut, as Group and the
 * other tools that cut do. On the real editor; the view, the toolbar, the two panels and the kernel are replaced, the kernel
 * by one that leaves three open edges and closes one small hole.
 */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
(globalThis as { ResizeObserver?: unknown }).ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };

const cut = vi.hoisted(() => ({ news: {} as object }));
const seen = vi.hoisted(() => ({ view: null as unknown, tools: null as unknown, panel: null as unknown }));
const view = () => seen.view as { shapes: WorkplaneShape[]; onSelectShape: (id: string) => void; onMateFacePick: (pick: object) => void };
const tools = () => seen.tools as { onHolePattern: () => void; onFaceTool: () => void };
const panel = () => seen.panel as { busy: boolean; thickness: number; onChange: (patch: object) => void; onApply: () => void };
vi.mock("@/components/workplane/SecondaryToolbar", async (original) => ({ ...(await original<object>()), SecondaryToolbar: (props: unknown) => { seen.tools = props; return null; } }));
vi.mock("@/components/workplane/HolePatternPanel", async (original) => ({ ...(await original<object>()), HolePatternPanel: (props: unknown) => { seen.panel = props; return null; } }));
vi.mock("@/components/workplane/FaceToolPanel", async (original) => ({ ...(await original<object>()), FaceToolPanel: (props: unknown) => { seen.panel = props; return null; } }));
vi.mock("@/components/WorkplaneViewport", async (original) => ({ ...(await original<object>()), WorkplaneViewport: (props: unknown) => { seen.view = props; return null; } }));
vi.mock("@/lib/geometryWorker", async (original) => ({
  ...(await original<object>()),
  buildGroupedShapeOffThread: async (parts: WorkplaneShape[]) => ({
    group: { ...parts[0], id: "made", groupedShapes: parts },
    failureNotice: "",
    ...cut.news,
  }),
}));
// A frame round the holes where a border is asked for, without the kernel that would cut the holes off at it.
vi.mock("@/lib/holePatternShapes", async (original) => {
  const real = await original<typeof import("@/lib/holePatternShapes")>();
  return {
    ...real,
    holePatternShapes: (...given: Parameters<typeof real.holePatternShapes>) => {
      const plan = real.holePatternShapes(...given);
      return given[1].edgeBorder ? { ...plan, frame: { ...plan.holes[0], id: "frame", hole: false } } : plan;
    },
  };
});
// The pocket's own body: one hole, without the kernel that would build it.
vi.mock("@/lib/faceToolBody", async (original) => ({
  ...(await original<object>()),
  faceToolBodies: async (source: WorkplaneShape) => [{ ...source, id: "pocket", hole: true, width: 10, depth: 10 }],
}));

let root: Root | null = null;
let container: HTMLDivElement | null = null;
vi.setConfig({ testTimeout: 60000 });
beforeAll(async () => { await import("@/components/LayerlingEditor"); }, 240000);
beforeEach(() => {
  Element.prototype.scrollTo ??= () => {};
  window.matchMedia ??= ((media: string) => ({ matches: false, media, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} })) as never;
  HTMLCanvasElement.prototype.getContext = (() => null) as never;
});
afterEach(async () => {
  await act(async () => root?.unmount());
  container?.remove();
  seen.panel = null;
  vi.unstubAllGlobals();
});

const body = (id: string, more: object = {}) => ({ id, kind: "box", name: id, x: 0, z: 0, elevation: 0, width: 40, depth: 40, height: 20, rotation: 0, color: "#cc8844", ...more }) as unknown as WorkplaneShape;

const settle = () => act(async () => { await new Promise((resolve) => setTimeout(resolve, 60)); });
/** Selects the box, starts the tool, picks its front face, sets the panel and presses Create. */
async function create(tool: "onHolePattern" | "onFaceTool", patch: object) {
  const { LayerlingEditor } = await import("@/components/LayerlingEditor");
  const { canonicalizeShape } = await import("@/lib/workplaneShapes");
  const { editorHistoryEntry } = await import("@/lib/editorHistory");
  const { horizontalPlacementWorkplane } = await import("@/lib/placementWorkplane");
  vi.stubGlobal("fetch", () => new Promise(() => {}));
  const shapes = [canonicalizeShape(body("box"))];
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => root!.render(createElement(LayerlingEditor, {
    projectId: "p1", projectName: "Part", projectRevision: 1, initialShapes: shapes,
    initialHistory: [editorHistoryEntry(shapes, [], [], horizontalPlacementWorkplane())], initialHistoryIndex: 0,
    initialAttachments: [], initialAssets: [], onHome: () => {}, onProjectShapesChange: () => {},
  } as never)));
  await act(async () => view().onSelectShape("box"));
  await act(async () => tools()[tool]());
  await act(async () => view().onMateFacePick({ shapeId: "box", point: { x: 0, y: 10, z: 20 }, normal: { x: 0, y: 0, z: 1 } }));
  await vi.waitFor(async () => { await settle(); expect(panel()?.thickness).toBeGreaterThan(0); }, 20000);
  await act(async () => panel().onChange(patch));
  await act(async () => panel().onApply());
  await vi.waitFor(async () => { await settle(); expect(view().shapes.map((shape) => shape.id)).toEqual(["made"]); }, 20000);
}

const panels = [
  ["the hole pattern", "onHolePattern", { size: 6 }, 1],
  // With a frame laid round the holes: two cuts, both counted.
  ["the hole pattern with a frame", "onHolePattern", { size: 6, edgeBorder: 3 }, 2],
  ["pushing a face in", "onFaceTool", { direction: "in", depth: 2 }, 1],
] as const;

describe("gp33-84: a panel that cuts says what is wrong with the cut", () => {
  it.each(panels)("gp33-84 %s left the body open", async (_name, tool, patch, cuts) => {
    const { t } = await import("@/lib/i18n");
    cut.news = { openGapEdges: 3 };
    await create(tool, patch);
    expect(container!.textContent).toContain(t("status.cutLeftOpen", { count: 3 * cuts }));
  });

  it.each(panels)("gp33-84 %s says what it did when the cut is clean, and which small holes were closed", async (_name, tool, patch, cuts) => {
    const { withClosedHolesNote } = await import("@/lib/editorBooleans");
    const { t } = await import("@/lib/i18n");
    cut.news = { closedHoles: 1 };
    await create(tool, patch);
    const text = container!.textContent!;
    expect(text).toContain(withClosedHolesNote("", cuts).replace(". ", ""));
    expect(text).not.toContain(t("status.cutLeftOpen", { count: 3 }));
  });
});
