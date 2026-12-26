// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { PivotPoint } from "@/lib/rotationPivot";
import type { WorkplaneWorkspaceSettings } from "@/lib/workplaneSettings";
import type { ShapeUpdatePatch, WorkplaneShape } from "@/types/layerling";

/*
 * The real editor, its view replaced by the panel at the right. One visible body selected together with hidden ones lost
 * its own pivot, so the arrow, a typed turn and the turn keys went round its middle.
 */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
(globalThis as { ResizeObserver?: unknown }).ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };

type ViewProps = {
  shapes: WorkplaneShape[]; selectedIds: string[]; rotationPivot?: PivotPoint | null;
  onSelectShape: (id: string | string[] | null, mode?: "replace" | "toggle") => void;
  onUpdateShape: (id: string, patch: ShapeUpdatePatch) => void;
  onPivotPick?: (point: PivotPoint | null) => void;
  onSelectionPivotChange?: (change: Partial<PivotPoint>) => void; onSelectionPivotRemove?: () => void;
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
        onSetHole: () => {}, onSetColor: () => {}, onToggleLocked: () => {}, onSnapChange: () => {}, onSnapOpenChange: () => {},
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
  const made = ["a", "b", "c"].map((id, index) => canonicalizeShape({ ...makeShapeFromAsset(box, { x: index * 40, z: 0 }), ...(id === "a" ? more : {}), ...(id === "b" ? { hidden: true } : {}), id } as WorkplaneShape));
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

const shape = (id: string) => view().shapes.find((entry) => entry.id === id)!;
const pressR = async () => {
  await act(async () => { window.dispatchEvent(new KeyboardEvent("keydown", { key: "r", code: "KeyR", bubbles: true, cancelable: true })); });
  await settle(50);
};
const near = (got: PivotPoint | null | undefined, want: PivotPoint) => (["x", "y", "z"] as const).forEach((axis) => expect(got?.[axis], JSON.stringify([got, want])).toBeCloseTo(want[axis], 4));
/** a at 0 with its own pivot at the corner x 10, z 10 of the plate; b beside it, hidden, at x 40; c visible at x 80. */
const own = { rotationPivot: [0.5, -0.5, 0.5] as [number, number, number] };
const corner = { x: 10, y: 0, z: 10 };

describe("The pivot of a visible body beside hidden ones", () => {
  it.each([[["a", "b"]], [["b", "a"]]])("is read and shown, and the turn keys go round it: %j", async (ids) => {
    await open(own);
    await select("a");
    near(view().rotationPivot, corner);
    await select(...ids);
    near(view().rotationPivot, corner);
    await pressR();
    const [turned, hidden] = [shape("a"), shape("b")];
    expect(Math.abs(turned.rotation ?? 0)).toBeGreaterThan(1);
    // Both keep their distance to the pivot: 14.14 for the body, the other from x 40.
    expect(Math.hypot(turned.x - 10, turned.z - 10)).toBeCloseTo(Math.hypot(10, 10), 3);
    expect(Math.hypot(turned.x, turned.z)).toBeGreaterThan(1);
    expect(Math.hypot(hidden.x - 10, hidden.z - 10)).toBeCloseTo(Math.hypot(30, 10), 3);
    expect(hidden.hidden).toBe(true);
    near(view().rotationPivot, corner);
  });

  it("is the one that is set, typed and taken away, and it stays the body's", async () => {
    await open();
    await select("a", "b");
    expect(view().rotationPivot).toBeNull();
    await setPivot(corner);
    near(view().rotationPivot, corner);
    expect(shape("a").rotationPivot).toEqual([0.5, -0.5, 0.5]);
    expect(shape("b").rotationPivot).toBeUndefined();
    type("pivotX", "-4");
    near(view().rotationPivot, { x: -4, y: 0, z: 10 });
    await select("a");
    near(view().rotationPivot, { x: -4, y: 0, z: 10 });
    await select("a", "b");
    const late = view().onSelectionPivotChange!;
    act(() => view().onSelectionPivotRemove!());
    await settle(50);
    expect(view().rotationPivot).toBeNull();
    expect(shape("a").rotationPivot).toBeUndefined();
    act(() => late({ x: 9 }));
    expect(view().rotationPivot).toBeNull();
  });

  it("a number left late, with another selection by then, sets none", async () => {
    await open(own);
    await select("a", "b");
    const late = view().onSelectionPivotChange!;
    await select("a", "c");
    act(() => late({ x: 77 }));
    expect(shape("a").rotationPivot).toEqual([0.5, -0.5, 0.5]);
  });

  it("several visible ones have the pivot of the selection, not that of one of them, with a hidden one too", async () => {
    await open(own);
    await select("a", "b", "c");
    expect(view().rotationPivot).toBeNull();
    await setPivot({ x: 3, y: 0, z: -7 });
    expect(view().rotationPivot).toEqual({ x: 3, y: 0, z: -7 });
    expect(shape("a").rotationPivot).toEqual([0.5, -0.5, 0.5]);
    await pressR();
    expect(Math.hypot(shape("b").x - 3, shape("b").z + 7)).toBeCloseTo(Math.hypot(37, 7), 3);
    act(() => view().onSelectionPivotRemove!());
    expect(view().rotationPivot).toBeNull();
    expect(shape("a").rotationPivot).toEqual([0.5, -0.5, 0.5]);
  });
});
