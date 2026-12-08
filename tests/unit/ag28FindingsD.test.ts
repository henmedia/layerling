// @vitest-environment jsdom
import manifoldModule from "manifold-3d";
import { act, createElement as h } from "react";
import { createRoot } from "react-dom/client";
import * as THREE from "three";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { SketchWorkspace } from "@/components/SketchWorkspace";
import { pointerOwnsDrag } from "@/components/workplane/TransformOverlay";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { normalizePaintStroke, type PaintStroke } from "@/lib/paint";
import { brushWidthFactor, clearPaintedMeshCache, paintedBodyMesh, rebasePaintStrokes, stretchedLassoFrame, type PaintedMesh } from "@/lib/paintMesh";
import type { SketchProfile, WorkplaneShape } from "@/types/layerling";

/*
 * Antigravity round 28, findings 13, 14 and 17: a second finger or the pen does not take over or end the drag of
 * the first (handles in the view, drags on the sketch plate), a cancelled pointer takes a drag back instead of
 * writing it; strokes rebased from a body stretched unevenly keep the width across a slanted brush line and a lasso
 * seen at a slant keeps a square frame.
 */

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const kernel = vi.hoisted(() => ({ runtime: null as Promise<unknown> | null }));
vi.mock("@/lib/editorMeshCore", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/editorMeshCore")>()),
  getManifoldRuntime: () => kernel.runtime,
}));

beforeAll(async () => {
  const runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
  kernel.runtime = Promise.resolve(runtime);
  const g = globalThis as unknown as Record<string, unknown>;
  g.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };
  g.PointerEvent ??= class extends MouseEvent {
    pointerId: number;
    pointerType: string;
    constructor(type: string, init: PointerEventInit = {}) {
      super(type, init);
      this.pointerId = init.pointerId ?? 1;
      this.pointerType = init.pointerType ?? "mouse";
    }
  };
  const matrix = { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0, inverse() { return matrix; } };
  // jsdom has no pointer capture.
  const element = Element.prototype as unknown as Record<string, unknown>;
  element.hasPointerCapture ??= () => false;
  element.setPointerCapture ??= () => undefined;
  element.releasePointerCapture ??= () => undefined;
  const proto = SVGElement.prototype as unknown as Record<string, unknown>;
  proto.getScreenCTM ??= () => matrix;
  proto.createSVGPoint ??= () => ({ x: 0, y: 0, matrixTransform(this: { x: number; y: number }) { return { x: this.x, y: this.y }; } });
  window.matchMedia ??= ((query: string) => ({ matches: false, media: query, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, onchange: null, dispatchEvent: () => false })) as typeof window.matchMedia;
});

beforeEach(() => clearPaintedMeshCache());

describe("#13 a second pointer neither takes over nor ends a drag", () => {
  it("lets only the drag's own pointer move or end it, and any pointer when nothing is dragged", () => {
    expect(pointerOwnsDrag(null, 7)).toBe(true);
    expect(pointerOwnsDrag(undefined, 7)).toBe(true);
    expect(pointerOwnsDrag({ pointerId: 7 }, 7)).toBe(true);
    expect(pointerOwnsDrag({ pointerId: 7 }, 8)).toBe(false);
  });

  it("lets anyone end a drag whose pointer is no longer down (its end went elsewhere)", () => {
    const held = new Set([7]);
    expect(pointerOwnsDrag({ pointerId: 7 }, 8, (id) => held.has(id))).toBe(false);
    held.delete(7);
    expect(pointerOwnsDrag({ pointerId: 7 }, 8, (id) => held.has(id))).toBe(true);
  });
});

describe("#14 the sketch plate keeps the drag of the first pointer", () => {
  const profile = {
    points: [{ id: "a", x: 0, z: 0 }, { id: "b", x: 10, z: 0 }, { id: "c", x: 10, z: 10 }],
    segments: [{ id: "s1", startId: "a", endId: "b" }, { id: "s2", startId: "b", endId: "c" }],
  } as unknown as SketchProfile;
  let cleanup: (() => void) | null = null;
  afterEach(() => {
    cleanup?.();
    cleanup = null;
  });

  function mount() {
    const onMovePoint = vi.fn();
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    const props = {
      profile, referenceShapes: [], tool: "select", activePointId: null, selected: { kind: "point", id: "b" }, measurement: null, pendingMeasurementStart: null,
      onAddPrimitive: vi.fn(), onSelectMany: vi.fn(), onSelectImage: vi.fn(), onDeleteImage: vi.fn(), onMovePoint,
      onInsertPoint: vi.fn(), onSetPointMode: vi.fn(), onClearMeasurement: vi.fn(), onMeasureTool: vi.fn(),
      onPointPress: vi.fn(), onSelectSegment: vi.fn(), onToggleSelect: vi.fn(), onDeletePoint: vi.fn(), onDeleteSegment: vi.fn(),
    };
    act(() => root.render(h(SketchWorkspace, props as never)));
    cleanup = () => {
      act(() => root.unmount());
      host.remove();
    };
    return { host, onMovePoint };
  }

  const fire = (element: Element, type: string, init: PointerEventInit) => act(() => {
    element.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, button: 0, pointerType: "touch", ...init }));
  });

  function dragPointB() {
    const { host, onMovePoint } = mount();
    const svg = host.querySelector("svg.sketch-plate")!;
    const point = host.querySelector('.sketch-points circle[data-sketch-entity="point"][data-point-id="b"]')
      ?? host.querySelectorAll('.sketch-points circle[data-sketch-entity="point"]')[1];
    fire(point, "pointerdown", { pointerId: 1, clientX: 10, clientY: 0 });
    fire(svg, "pointermove", { pointerId: 1, clientX: 10, clientY: 20 });
    return { svg, onMovePoint };
  }

  it("a second finger moving, pressing and cancelled leaves the point with the first", () => {
    const { svg, onMovePoint } = dragPointB();
    fire(svg, "pointerdown", { pointerId: 2, clientX: 60, clientY: 60 });
    fire(svg, "pointermove", { pointerId: 2, clientX: 70, clientY: 70 });
    fire(svg, "pointercancel", { pointerId: 2, clientX: 70, clientY: 70 });
    fire(svg, "pointerup", { pointerId: 1, clientX: 10, clientY: 20 });
    expect(onMovePoint).toHaveBeenCalledTimes(1);
    expect(onMovePoint.mock.calls[0][0]).toBe("b");
    expect(onMovePoint.mock.calls[0][1].x).toBeCloseTo(10, 6);
    expect(onMovePoint.mock.calls[0][1].z).toBeCloseTo(20, 6);
  });

  it("a cancelled first pointer drops the drag and writes nothing", () => {
    const { svg, onMovePoint } = dragPointB();
    fire(svg, "pointercancel", { pointerId: 1, clientX: 10, clientY: 20 });
    fire(svg, "pointerup", { pointerId: 1, clientX: 10, clientY: 20 });
    expect(onMovePoint).not.toHaveBeenCalled();
  });
});

const GREEN = "#00ff00";
const stroke = (patch: Record<string, unknown>) => normalizePaintStroke({ mode: "fill", color: GREEN, size: [20, 20, 20], point: [0, 20, 0], normal: [0, 1, 0], ...patch })!;

function box(patch: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return { id: "b", name: "b", kind: "box", color: "#ff0000", x: 0, z: 0, elevation: 0, size: 20, width: 20, depth: 20, height: 20, rotation: 0, ...patch } as unknown as WorkplaneShape;
}

function areaOf(painted: PaintedMesh, color: string | null) {
  let area = 0;
  painted.faces.forEach(([i, j, k], face) => {
    if (painted.colors[face] !== color) return;
    area += new THREE.Triangle(new THREE.Vector3(...painted.vertices[i]), new THREE.Vector3(...painted.vertices[j]), new THREE.Vector3(...painted.vertices[k])).getArea();
  });
  return area;
}

describe("#17 strokes rebased from a body stretched unevenly", () => {
  it("measures a slanted brush line's width square across the stretched line", () => {
    // 45° on a face across z, stretched 3 times along x: 3/√5 ≈ 1.34, not |S·w| = √5 ≈ 2.24.
    const factor = brushWidthFactor(new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 1, 0), new THREE.Vector3(3, 1, 1))!;
    expect(factor).toBeCloseTo(3 / Math.sqrt(5), 9);
    // Along the stretch the width does not change, across it it takes all of it.
    expect(brushWidthFactor(new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0), new THREE.Vector3(3, 1, 1))).toBeCloseTo(1, 9);
    expect(brushWidthFactor(new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 1, 0), new THREE.Vector3(3, 1, 1))).toBeCloseTo(3, 9);
    // A part of the line along the normal does not count; a line straight along it has no width to give.
    expect(brushWidthFactor(new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 1, 0.7), new THREE.Vector3(3, 1, 1))).toBeCloseTo(3 / Math.sqrt(5), 9);
    expect(brushWidthFactor(new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 0, 2), new THREE.Vector3(3, 1, 1))).toBeNull();
  });

  const diagonal = stroke({ mode: "brush", path: [[-5, 20, -5], [0, 20, 0], [5, 20, 5]], normals: [[0, 1, 0], [0, 1, 0], [0, 1, 0]], diameter: 2 });
  const wide = box({ width: 60, size: 60 });

  it("gives a 45° line on a body stretched 3 times along x the width it was painted with", () => {
    const [moved] = rebasePaintStrokes([diagonal], wide, wide);
    expect(moved.diameter).toBeCloseTo((2 * 3) / Math.sqrt(5), 4);
    expect(moved.diameters).toBeUndefined();
  });

  it("paints as much of the body built anew as the stretched brush line painted of the old one", () => {
    const before = areaOf(paintedBodyMesh({ ...wide, paint: [diagonal] as PaintStroke[] })!, GREEN);
    const [moved] = rebasePaintStrokes([diagonal], wide, wide);
    clearPaintedMeshCache();
    const after = areaOf(paintedBodyMesh({ ...wide, paint: [moved] })!, GREEN);
    expect(before).toBeGreaterThan(5);
    // Only the round ends differ (an ellipse stretched, a circle rebased); the old width was 1.67 times too much.
    expect(after / before).toBeGreaterThan(0.93);
    expect(after / before).toBeLessThan(1.07);
  });

  // A view from above at a slant, as orbited: forward down and to the side, right and up square on it.
  const forward = new THREE.Vector3(-1, -1.4, -0.6).normalize();
  const right = forward.clone().cross(new THREE.Vector3(0, 1, 0)).normalize();
  const up = right.clone().cross(forward).normalize();
  const lassoOf = (perspective: boolean) => stroke({
    mode: "lasso",
    origin: new THREE.Vector3(0, 10, 0).addScaledVector(forward, -60).toArray(),
    right: right.toArray(),
    up: up.toArray(),
    forward: forward.toArray(),
    perspective,
    outline: perspective ? [[-0.08, -0.06], [0.07, -0.05], [0.06, 0.08], [-0.05, 0.07]] : [[-5, -4], [4, -3], [3, 5], [-4, 4]],
  });

  for (const perspective of [false, true]) {
    it(`keeps a square frame for a lasso seen at a slant (${perspective ? "perspective" : "orthographic"}), each corner on its line of sight`, () => {
      const lasso = lassoOf(perspective);
      const stretch = new THREE.Vector3(3, 1, 1);
      const frame = stretchedLassoFrame(lasso, stretch)!;
      expect(frame.right.length()).toBeCloseTo(1, 9);
      expect(frame.up.length()).toBeCloseTo(1, 9);
      expect(frame.forward.length()).toBeCloseTo(1, 9);
      expect(frame.right.dot(frame.up)).toBeCloseTo(0, 9);
      expect(frame.right.dot(frame.forward)).toBeCloseTo(0, 9);
      expect(frame.up.dot(frame.forward)).toBeCloseTo(0, 9);
      // The stretched line of sight through each corner comes out at the corner in the new frame.
      const origin = new THREE.Vector3(...lasso.origin!).multiply(stretch);
      lasso.outline!.forEach(([x, y], index) => {
        const depth = 37;
        const onLine = new THREE.Vector3(...lasso.origin!)
          .addScaledVector(right, perspective ? x * depth : x)
          .addScaledVector(up, perspective ? y * depth : y)
          .addScaledVector(forward, depth)
          .multiply(stretch)
          .sub(origin);
        const seen = perspective ? 1 / onLine.dot(frame.forward) : 1;
        expect(onLine.dot(frame.right) * seen).toBeCloseTo(frame.outline[index][0], 4);
        expect(onLine.dot(frame.up) * seen).toBeCloseTo(frame.outline[index][1], 4);
      });
    });

    it(`paints as much of the body built anew as the slanted ${perspective ? "perspective" : "orthographic"} lasso painted of the old one`, () => {
      const lasso = lassoOf(perspective);
      const before = areaOf(paintedBodyMesh({ ...wide, paint: [lasso] as PaintStroke[] })!, GREEN);
      const [moved] = rebasePaintStrokes([lasso], wide, wide);
      const [r, u, f] = [moved.right!, moved.up!, moved.forward!].map((entry) => new THREE.Vector3(...entry));
      expect(r.dot(u)).toBeCloseTo(0, 5);
      expect(r.dot(f)).toBeCloseTo(0, 5);
      clearPaintedMeshCache();
      const after = areaOf(paintedBodyMesh({ ...wide, paint: [moved] })!, GREEN);
      expect(before).toBeGreaterThan(5);
      expect(after).toBeCloseTo(before, 0);
    });
  }

  it("leaves a lasso with no stretch as it was", () => {
    expect(stretchedLassoFrame(lassoOf(false), new THREE.Vector3(1, 1, 1))).toBeNull();
  });
});
