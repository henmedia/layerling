// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { PivotPoint } from "@/lib/rotationPivot";
import type { WorkplaneWorkspaceSettings } from "@/lib/workplaneSettings";
import type { ShapeUpdatePatch, WorkplaneShape } from "@/types/layerling";

/*
 * The real editor, its view replaced by the panel at the right. The pivot of several bodies could only be dragged in the
 * view; one body has X, Y and Z for its own. Wanted: the same three rows while a pivot is set for the selection.
 */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
(globalThis as { ResizeObserver?: unknown }).ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };

type ViewProps = {
  shapes: WorkplaneShape[]; selectedIds: string[]; rotationPivot?: PivotPoint | null;
  onSelectShape: (id: string | string[] | null, mode?: "replace" | "toggle") => void;
  onUpdateShape: (id: string, patch: ShapeUpdatePatch) => void;
  onPivotPick?: (point: PivotPoint | null) => void;
  onSelectionPivotChange?: (change: Partial<PivotPoint>) => void; onSelectionPivotRemove?: () => void;
  onSelectionLock?: () => void;
  onInteractionActiveChange: (active: boolean) => void;
  placementWorkplane: { normal: { x: number } };
};
type Snapshot = { shapes: WorkplaneShape[]; history: { shapes: WorkplaneShape[] }[]; historyIndex: number };
const seen = vi.hoisted(() => ({ view: null as unknown, workspace: {} as object }));

vi.mock("@/components/WorkplaneViewport", async (original) => {
  const { SelectionInspector } = await import("@/components/workplane/ShapeInspector");
  const { DEFAULT_WORKPLANE_WORKSPACE } = await import("@/lib/workplaneSettings");
  const real = await original<typeof import("@/components/WorkplaneViewport")>();
  return {
    ...real,
    WorkplaneViewport: (props: ViewProps) => {
      seen.view = props;
      const shapes = props.shapes.filter((entry) => props.selectedIds.includes(entry.id));
      return shapes.length > 1 ? createElement(SelectionInspector, {
        shapes, snap: 1, snapOpen: false, workspace: { ...DEFAULT_WORKPLANE_WORKSPACE, ...seen.workspace } as WorkplaneWorkspaceSettings,
        onSetHole: () => {}, onSetColor: () => {}, onToggleLocked: () => props.onSelectionLock?.(), onSnapChange: () => {}, onSnapOpenChange: () => {},
        onInteractionActiveChange: props.onInteractionActiveChange,
        pivot: props.rotationPivot, onPivotChange: props.onSelectionPivotChange, onPivotRemove: props.onSelectionPivotRemove,
      }) : null;
    },
  };
});

let root: Root | null = null;
let container: HTMLDivElement;
let latest: Snapshot | null = null;
vi.setConfig({ testTimeout: 60000 });
beforeAll(async () => {
  await import("@/components/LayerlingEditor");
  vi.useFakeTimers();
}, 180000);
afterAll(() => { vi.useRealTimers(); });
beforeEach(() => {
  Element.prototype.scrollTo ??= () => {};
  window.matchMedia ??= ((media: string) => ({ matches: false, media, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} })) as never;
  HTMLCanvasElement.prototype.getContext = (() => null) as never;
  latest = null;
  seen.workspace = {};
});
afterEach(async () => {
  await act(async () => root?.unmount());
  root = null;
  container.remove();
  await settle(1000);
});

const settle = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });
const view = () => seen.view as ViewProps;
const field = (id: string) => container.querySelector<HTMLInputElement>(`[data-property="${id}"] input[type="text"]`);
const slider = (id: string) => container.querySelector<HTMLInputElement>(`[data-property="${id}"] input[type="range"]`)!;
const write = (input: HTMLInputElement, value: string) => {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value);
  input.dispatchEvent(new Event("input", { bubbles: true }));
};
const type = (id: string, value: string) => {
  act(() => field(id)!.focus());
  act(() => write(field(id)!, value));
  act(() => field(id)!.blur());
};
const select = async (...ids: string[]) => {
  act(() => view().onSelectShape(ids));
  await settle(50);
  expect([...view().selectedIds].sort()).toEqual([...ids].sort());
};
/** What a click on a face, or the end of a drag of the red marker, hands over. */
const setPivot = async (point: PivotPoint) => {
  await act(async () => view().onPivotPick!(point));
  await settle(50);
};
const rows = () => ["pivotX", "pivotY", "pivotZ"].map((id) => field(id)?.value ?? null);

async function open(more: Partial<WorkplaneShape> = {}, props: object = {}) {
  const { LayerlingEditor } = await import("@/components/LayerlingEditor");
  const { makeShapeFromAsset, toolbarShapeAssets } = await import("@/lib/shapeCatalog");
  const { canonicalizeShape } = await import("@/lib/workplaneShapes");
  const { editorHistoryEntry } = await import("@/lib/editorHistory");
  const { horizontalPlacementWorkplane } = await import("@/lib/placementWorkplane");
  const box = toolbarShapeAssets.find((entry) => entry.kind === "box")!;
  const made = ["a", "b", "c"].map((id, index) => canonicalizeShape({ ...makeShapeFromAsset(box, { x: index * 40, z: 0 }), ...(id === "a" ? more : {}), id } as WorkplaneShape));
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => root!.render(createElement(LayerlingEditor, {
    projectId: "p", projectName: "Boxes", projectRevision: 1, initialShapes: made,
    initialHistory: [editorHistoryEntry(made, [], [], horizontalPlacementWorkplane())], initialHistoryIndex: 0, initialAttachments: [], initialAssets: [],
    onHome: () => {}, onProjectShapesChange: (snapshot: Snapshot) => { latest = snapshot; }, ...props,
  } as never)));
  await settle(500);
}

describe("The pivot of several bodies as numbers (package 91)", () => {
  it("three rows while one is set, with the signs of the position; a typed number moves that one only", async () => {
    await open();
    await select("a", "b");
    expect(rows()).toEqual([null, null, null]);
    await setPivot({ x: 12.5, y: 7, z: -30 });
    expect(rows()).toEqual(["12.50", "30.00", "7.00"]);
    type("pivotX", "3,25");
    expect(view().rotationPivot).toEqual({ x: 3.25, y: 7, z: -30 });
    type("pivotY", "10");
    type("pivotZ", "2*(3+1.5)");
    expect(view().rotationPivot).toEqual({ x: 3.25, y: 9, z: -10 });
    // Opened and left, and something that is no number: nothing moves.
    act(() => field("pivotX")!.focus());
    act(() => field("pivotX")!.blur());
    type("pivotX", "abc");
    expect(view().rotationPivot).toEqual({ x: 3.25, y: 9, z: -10 });
    // The view's own drag shows in the rows.
    await setPivot({ x: 1, y: 2, z: 3 });
    expect(rows()).toEqual(["1.00", "-3.00", "2.00"]);
  });

  it("goes beyond the slider when typed, as the pivot of one body does, and stops at the same end", async () => {
    await open();
    await select("a", "b");
    await setPivot({ x: 0, y: 0, z: 0 });
    type("pivotX", "5000");
    expect(view().rotationPivot!.x).toBe(5000);
    type("pivotZ", "-1e9");
    expect(view().rotationPivot!.y).toBe(-100000);
  });

  it("neither a number nor the slider is a step to undo, and no body changes; a drag is none either", async () => {
    await open();
    await select("a", "b");
    await setPivot({ x: 5, y: 0, z: 0 });
    await settle(30000);
    const before = { shapes: view().shapes, steps: latest?.history.length ?? 1 };
    type("pivotX", "8");
    act(() => slider("pivotZ").focus());
    act(() => write(slider("pivotZ"), "20"));
    act(() => slider("pivotZ").blur());
    expect(view().rotationPivot).toEqual({ x: 8, y: 20, z: 0 });
    await settle(30000);
    expect(view().shapes).toEqual(before.shapes);
    expect(latest?.history.length ?? 1).toBe(before.steps);
  });

  it("another selection, or one body more, has none; a field left late sets none on it", async () => {
    await open();
    await select("a", "b");
    await setPivot({ x: 5, y: 0, z: 0 });
    act(() => field("pivotX")!.focus());
    act(() => write(field("pivotX")!, "77"));
    const late = view().onSelectionPivotChange!;
    act(() => view().onSelectShape("c", "toggle"));
    await settle(50);
    act(() => late({ x: 77 }));
    expect(view().rotationPivot).toBeNull();
    expect(rows()).toEqual([null, null, null]);
    await select("a", "b");
    expect(view().rotationPivot).toBeNull();
  });

  it("the button takes it away, and a value that comes after it does not bring it back", async () => {
    await open();
    await select("a", "b");
    await setPivot({ x: 5, y: 0, z: 0 });
    const late = view().onSelectionPivotChange!;
    act(() => container.querySelector<HTMLButtonElement>(".selection-pivot .property-subheading-action")!.click());
    act(() => late({ x: 9 }));
    expect(view().rotationPivot).toBeNull();
    expect(rows()).toEqual([null, null, null]);
  });

  it("a locked body among them: the rows show the numbers and take none, as with one locked body", async () => {
    await open({ locked: true });
    await select("a", "b");
    await setPivot({ x: 5, y: 0, z: 0 });
    expect(rows()).toEqual(["5.00", "0.00", "0.00"]);
    for (const id of ["pivotX", "pivotY", "pivotZ"]) expect([field(id)!.disabled, slider(id).disabled]).toEqual([true, true]);
    expect(container.querySelector<HTMLButtonElement>(".selection-pivot .property-subheading-action")!.disabled).toBe(true);
  });

  it("in inches, and with a millimetre typed there", async () => {
    seen.workspace = { units: "Imperial", scale: "1:1 (inches)", inchFormat: "decimal" };
    await open();
    await select("a", "b");
    await setPivot({ x: 25.4, y: 0, z: 0 });
    expect(Number.parseFloat(field("pivotX")!.value)).toBe(1);
    type("pivotX", "2");
    expect(view().rotationPivot!.x).toBeCloseTo(50.8, 9);
    type("pivotY", "10 mm");
    expect(view().rotationPivot!.z).toBeCloseTo(-10, 9);
  });

  it("on a turned workplane it is counted along the plate, as the pivot and the position of one body are", async () => {
    const half = Math.SQRT1_2;
    await open({}, { initialPlacementWorkplane: { origin: { x: 10, y: 20, z: 0 }, normal: { x: half, y: half, z: 0 }, xAxis: { x: half, y: -half, z: 0 }, zAxis: { x: 0, y: 0, z: 1 } } });
    expect(view().placementWorkplane.normal.x).toBeCloseTo(half, 9);
    await select("a", "b");
    await setPivot({ x: 12.5, y: 7, z: -30 });
    expect(rows()).toEqual(["12.50", "30.00", "7.00"]);
    type("pivotX", "1");
    expect(view().rotationPivot).toEqual({ x: 1, y: 7, z: -30 });
  });

  it("on the second build plate it is counted from that plate's middle, as a body's position is", async () => {
    const { plateCenterX } = await import("@/lib/buildPlates");
    const { DEFAULT_WORKPLANE_WORKSPACE } = await import("@/lib/workplaneSettings");
    const plates = { ...DEFAULT_WORKPLANE_WORKSPACE, plates: ["", ""] };
    const middle = plateCenterX(plates, 1);
    expect(middle).toBeGreaterThan(100);
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    const { SelectionInspector } = await import("@/components/workplane/ShapeInspector");
    const { makeShapeFromAsset, toolbarShapeAssets } = await import("@/lib/shapeCatalog");
    const asset = toolbarShapeAssets.find((entry) => entry.kind === "box")!;
    const shapes = ["a", "b"].map((id, index) => ({ ...makeShapeFromAsset(asset, { x: middle + index * 30, z: 0 }), id }) as WorkplaneShape);
    const onPivotChange = vi.fn();
    act(() => root!.render(createElement(SelectionInspector, {
      shapes, snap: 1, snapOpen: false, workspace: plates, onSetHole: () => {}, onSetColor: () => {}, onToggleLocked: () => {}, onSnapChange: () => {}, onSnapOpenChange: () => {},
      pivot: { x: middle + 4, y: 0, z: 0 }, onPivotChange,
    })));
    expect(rows()).toEqual(["4.00", "0.00", "0.00"]);
    type("pivotX", "0");
    expect(onPivotChange).toHaveBeenCalledWith({ x: middle });
  });

  it("the view hands the pivot and both answers to the panel", async () => {
    const { readFileSync } = await import("node:fs");
    const { resolve } = await import("node:path");
    const source = readFileSync(resolve(__dirname, "../../apps/web/src/components/WorkplaneViewport.tsx"), "utf8");
    const panel = source.slice(source.indexOf("<SelectionInspector"), source.indexOf("/>", source.indexOf("onWrapPreview={setCylinderWrapPreview}", source.indexOf("<SelectionInspector"))));
    expect(panel).toContain("pivot={rotationPivot}");
    expect(panel).toContain("onPivotChange={onSelectionPivotChange}");
    expect(panel).toContain("onPivotRemove={onSelectionPivotRemove}");
  });
});
