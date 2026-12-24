// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { shapePivotWorld, type PivotPoint } from "@/lib/rotationPivot";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * GP33-84: a pivot set for several bodies goes to the hull or the intersection made of them, as it goes to a group. On the
 * real editor; the view, the toolbar and the kernel are replaced.
 */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
(globalThis as { ResizeObserver?: unknown }).ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };

const seen = vi.hoisted(() => ({ view: null as unknown, tools: null as unknown }));
const view = () => seen.view as { shapes: WorkplaneShape[]; onSelectShape: (id: string | string[]) => void; onPivotPick: (point: PivotPoint) => void };
const tools = () => seen.tools as { onIntersect: () => void; onHull: () => Promise<void> };
vi.mock("@/components/WorkplaneViewport", async (original) => ({ ...(await original<object>()), WorkplaneViewport: (props: unknown) => { seen.view = props; return null; } }));
vi.mock("@/components/workplane/SecondaryToolbar", async (original) => ({ ...(await original<object>()), SecondaryToolbar: (props: unknown) => { seen.tools = props; return null; } }));
vi.mock("@/lib/editorBooleans", async (original) => {
  const made = async (parts: WorkplaneShape[]) => ({ group: { ...parts[0], id: "made", x: 15, width: 60, groupedShapes: parts }, empty: false, failureNotice: "" });
  return { ...(await original<object>()), buildIntersectionShapeFromSelection: made, buildHullShapeFromSelection: made };
});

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
  vi.unstubAllGlobals();
});

const body = (id: string, more: object = {}) => ({ id, kind: "box", name: id, x: 0, z: 0, elevation: 0, width: 40, depth: 40, height: 20, rotation: 0, color: "#cc8844", ...more }) as unknown as WorkplaneShape;

async function openEditor() {
  const { LayerlingEditor } = await import("@/components/LayerlingEditor");
  const { canonicalizeShape } = await import("@/lib/workplaneShapes");
  const { editorHistoryEntry } = await import("@/lib/editorHistory");
  const { horizontalPlacementWorkplane } = await import("@/lib/placementWorkplane");
  vi.stubGlobal("fetch", () => new Promise(() => {}));
  const shapes = [body("one"), body("two", { x: 30 }), body("three", { x: 90 })].map(canonicalizeShape);
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => root!.render(createElement(LayerlingEditor, {
    projectId: "p1", projectName: "Part", projectRevision: 1, initialShapes: shapes,
    initialHistory: [editorHistoryEntry(shapes, [], [], horizontalPlacementWorkplane())], initialHistoryIndex: 0,
    initialAttachments: [], initialAssets: [], onHome: () => {}, onProjectShapesChange: () => {},
  } as never)));
  await act(async () => view().onSelectShape(["one", "two"]));
}
const pivot = { x: 7, y: 3, z: -11 };
const there = { x: expect.closeTo(7, 6), y: expect.closeTo(3, 6), z: expect.closeTo(-11, 6) };
const made = () => view().shapes.find((shape) => shape.id === "made")!;

describe("gp33-84: hull and intersection keep the pivot that was set", () => {
  it("gp33-84 the hull", async () => {
    await openEditor();
    await act(async () => view().onPivotPick(pivot));
    await act(async () => tools().onHull());
    expect(shapePivotWorld(made())).toMatchObject(there);
  });

  it("gp33-84 the intersection, shown first and then applied", async () => {
    await openEditor();
    await act(async () => view().onPivotPick(pivot));
    await act(async () => tools().onIntersect());
    expect(made()).toBeUndefined();
    await act(async () => tools().onIntersect());
    expect(shapePivotWorld(made())).toMatchObject(there);
  });

  it("gp33-84 not the pivot of one body picked while the intersection is shown", async () => {
    await openEditor();
    await act(async () => tools().onIntersect());
    await act(async () => view().onSelectShape("two"));
    await act(async () => view().onPivotPick(pivot));
    await act(async () => tools().onIntersect());
    expect(made()).toBeDefined();
    expect(made().rotationPivot).toBeUndefined();
  });

  it("gp33-84 none where none was set", async () => {
    await openEditor();
    await act(async () => tools().onHull());
    expect(made()).toBeDefined();
    expect(made().rotationPivot).toBeUndefined();
  });
});
