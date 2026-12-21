// @vitest-environment jsdom
import { act, createElement as h } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { SketchWorkspace, type SketchSelection, type SketchTool } from "@/components/SketchWorkspace";
import { bendSegmentHandles, bendSketchSegment } from "@/lib/sketchSegmentBend";
import { cubicPoint } from "@/lib/sketchPaths";
import type { SketchPoint, SketchProfile } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

beforeAll(() => {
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
  const element = Element.prototype as unknown as Record<string, unknown>;
  element.hasPointerCapture ??= () => false;
  element.setPointerCapture ??= () => undefined;
  element.releasePointerCapture ??= () => undefined;
  const proto = SVGElement.prototype as unknown as Record<string, unknown>;
  proto.getScreenCTM ??= () => matrix;
  proto.createSVGPoint ??= () => ({ x: 0, y: 0, matrixTransform(this: { x: number; y: number }) { return { x: this.x, y: this.y }; } });
  Object.defineProperty(proto, "points", { value: { appendItem() {} }, configurable: true });
  window.matchMedia ??= ((query: string) => ({ matches: false, media: query, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, onchange: null, dispatchEvent: () => false })) as typeof window.matchMedia;
});

function pointOf(profile: SketchProfile, id: string): SketchPoint {
  return profile.points.find((point) => point.id === id)!;
}

describe("Audit gp20-02: sketchSegmentBend edge cases", () => {
  it("does not deform an outline curve when bending a construction line at a shared smooth point", () => {
    const profile: SketchProfile = {
      points: [
        { id: "a", x: 0, z: 0, mode: "corner", handleOut: { x: 10, z: -10 } },
        { id: "b", x: 20, z: 0, mode: "smooth", handleIn: { x: 10, z: 0 }, handleOut: { x: 30, z: 0 } },
        { id: "c", x: 20, z: 20, mode: "corner" },
        { id: "d", x: 0, z: 20, mode: "corner" },
        { id: "k", x: 40, z: 10, mode: "corner" },
      ],
      segments: [
        { id: "s0", kind: "bezier", startId: "a", endId: "b" },
        { id: "s1", kind: "line", startId: "b", endId: "c" },
        { id: "s2", kind: "line", startId: "c", endId: "d" },
        { id: "s3", kind: "line", startId: "d", endId: "a" },
        { id: "c0", kind: "line", construction: true, startId: "b", endId: "k" },
      ],
    };

    const bent = bendSketchSegment(profile, "c0", { x: 30, z: 20 }, 0.5)!;
    expect(bent).not.toBeNull();
    // Outline curve s0's handle at b must stay bit-identical; b becomes split so later drags don't pull s0.
    expect(pointOf(bent, "b").handleIn).toEqual({ x: 10, z: 0 });
    expect(pointOf(bent, "b").mode).toBe("split");
    // Construction curve c0 passes through the target.
    const sample = cubicPoint(pointOf(bent, "b"), pointOf(bent, "b").handleOut!, pointOf(bent, "k").handleIn!, pointOf(bent, "k"), 0.5);
    expect(sample.x).toBeCloseTo(30, 9);
    expect(sample.z).toBeCloseTo(20, 9);
  });

  it("does not deform an existing curve when bending an already-curved construction line at a shared smooth point", () => {
    const profile: SketchProfile = {
      points: [
        { id: "a", x: 0, z: 0, mode: "corner", handleOut: { x: 10, z: -10 } },
        { id: "b", x: 20, z: 0, mode: "smooth", handleIn: { x: 10, z: 0 }, handleOut: { x: 30, z: 0 } },
        { id: "k", x: 40, z: 10, mode: "corner", handleIn: { x: 35, z: 5 } },
      ],
      segments: [
        { id: "s0", kind: "bezier", startId: "a", endId: "b" },
        { id: "c0", kind: "bezier", construction: true, startId: "b", endId: "k" },
      ],
    };

    const bent = bendSketchSegment(profile, "c0", { x: 30, z: 20 }, 0.5)!;
    expect(bent).not.toBeNull();
    expect(pointOf(bent, "b").handleIn).toEqual({ x: 10, z: 0 });
    expect(pointOf(bent, "b").mode).toBe("split");
  });

  it("splits a smooth corner instead of warping an adjacent curve when bending a straight line for the first time", () => {
    const profile: SketchProfile = {
      points: [
        { id: "a", x: 0, z: 0, mode: "corner", handleOut: { x: 10, z: -10 } },
        { id: "b", x: 20, z: 0, mode: "smooth", handleIn: { x: 10, z: 0 }, handleOut: { x: 30, z: 0 } },
        { id: "c", x: 20, z: 20, mode: "corner" },
        { id: "d", x: 0, z: 20, mode: "corner" },
      ],
      segments: [
        { id: "s0", kind: "bezier", startId: "a", endId: "b" },
        { id: "s1", kind: "line", startId: "b", endId: "c" },
        { id: "s2", kind: "line", startId: "c", endId: "d" },
        { id: "s3", kind: "line", startId: "d", endId: "a" },
      ],
    };

    const bent = bendSketchSegment(profile, "s1", { x: 35, z: 10 }, 0.5)!;
    expect(bent).not.toBeNull();
    expect(pointOf(bent, "b").handleIn).toEqual({ x: 10, z: 0 });
    expect(pointOf(bent, "b").mode).toBe("split");
    const sample = cubicPoint(pointOf(bent, "b"), pointOf(bent, "b").handleOut!, pointOf(bent, "c").handleIn!, pointOf(bent, "c"), 0.5);
    expect(sample.x).toBeCloseTo(35, 9);
    expect(sample.z).toBeCloseTo(10, 9);
  });

  it("rejects non-finite target, endpoint, or parameter values instead of writing NaN handles", () => {
    expect(bendSegmentHandles({ x: 0, z: 0 }, { x: 40, z: 0 }, { x: Number.NaN, z: 0 })).toBeNull();
    expect(bendSegmentHandles({ x: 0, z: 0 }, { x: 40, z: 0 }, { x: 20, z: Number.POSITIVE_INFINITY })).toBeNull();
    expect(bendSegmentHandles({ x: 0, z: 0 }, { x: 40, z: 0 }, { x: 20, z: -10 }, { t: Number.NaN })).toBeNull();
    expect(bendSegmentHandles({ x: Number.NaN, z: 0 }, { x: 40, z: 0 }, { x: 20, z: -10 })).toBeNull();

    const line: SketchProfile = {
      points: [
        { id: "a", x: 0, z: 0, mode: "corner" },
        { id: "b", x: 40, z: 0, mode: "corner" },
      ],
      segments: [{ id: "s0", kind: "line", startId: "a", endId: "b" }],
    };
    expect(bendSketchSegment(line, "s0", { x: Number.NaN, z: -10 }, 0.5)).toBeNull();
    expect(bendSketchSegment(line, "s0", { x: 20, z: -10 }, Number.NaN)).toBeNull();
  });

  it("still keeps smooth opposite handles collinear when reshaping two connected curved construction segments", () => {
    const sweepPath: SketchProfile = {
      points: [
        { id: "p0", x: 0, z: 0, mode: "corner", handleOut: { x: 10, z: 0 } },
        { id: "p1", x: 20, z: 0, mode: "smooth", handleIn: { x: 10, z: 0 }, handleOut: { x: 30, z: 0 } },
        { id: "p2", x: 40, z: 0, mode: "corner", handleIn: { x: 30, z: 0 } },
      ],
      segments: [
        { id: "c0", kind: "bezier", construction: true, startId: "p0", endId: "p1" },
        { id: "c1", kind: "bezier", construction: true, startId: "p1", endId: "p2" },
      ],
    };
    const bent = bendSketchSegment(sweepPath, "c0", { x: 10, z: -10 }, 0.5)!;
    const p1 = pointOf(bent, "p1");
    expect(p1.mode).toBe("smooth");
    const ix = p1.handleIn!.x - p1.x;
    const iz = p1.handleIn!.z - p1.z;
    const ox = p1.handleOut!.x - p1.x;
    const oz = p1.handleOut!.z - p1.z;
    expect(Math.hypot(ox, oz)).toBeCloseTo(10, 9);
    expect(ix * oz - iz * ox).toBeCloseTo(0, 7);
    expect(ix * ox + iz * oz).toBeLessThan(0);
  });

  describe("SketchWorkspace Alt + drag guards", () => {
    let cleanup: (() => void) | null = null;
    afterEach(() => {
      cleanup?.();
      cleanup = null;
    });

    function mount(profile: SketchProfile, extraProps: Record<string, unknown> = {}) {
      const onBendSegment = vi.fn();
      const onSelectSegment = vi.fn();
      const host = document.createElement("div");
      document.body.appendChild(host);
      const root = createRoot(host);
      const props = {
        profile,
        referenceShapes: [],
        tool: "select" as SketchTool,
        activePointId: null,
        selected: null as SketchSelection,
        measurement: null,
        pendingMeasurementStart: null,
        initialSnap: 1,
        onPlanePoint: vi.fn(),
        onAddPrimitive: vi.fn(),
        onPointPress: vi.fn(),
        onSelectSegment,
        onSelectMany: vi.fn(),
        onToggleSelect: vi.fn(),
        onSelectImage: vi.fn(),
        onUpdateImage: vi.fn(),
        onDeleteImage: vi.fn(),
        onDeletePoint: vi.fn(),
        onDeleteSegment: vi.fn(),
        onMovePoint: vi.fn(),
        onTransformPoints: vi.fn(),
        onMoveHandle: vi.fn(),
        onBendSegment,
        onInsertPoint: vi.fn(),
        onSetPointMode: vi.fn(),
        onClearMeasurement: vi.fn(),
        onMeasureTool: vi.fn(),
        ...extraProps,
      };
      act(() => root.render(h(SketchWorkspace, props as never)));
      cleanup = () => {
        act(() => root.unmount());
        host.remove();
      };
      return { host, onBendSegment, onSelectSegment };
    }

    const firePointer = (target: EventTarget, type: string, init: PointerEventInit) => act(() => {
      target.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, button: 0, buttons: 1, pointerType: "mouse", pointerId: 1, ...init }));
    });

    it("does not start bending when Alt + pointerdown lands on a segment within point priority radius", () => {
      const rect: SketchProfile = {
        points: [
          { id: "a", x: 0, z: 0, mode: "corner" },
          { id: "b", x: 40, z: 0, mode: "corner" },
          { id: "c", x: 40, z: 20, mode: "corner" },
          { id: "d", x: 0, z: 20, mode: "corner" },
        ],
        segments: [
          { id: "s0", kind: "line", startId: "a", endId: "b" },
          { id: "s1", kind: "line", startId: "b", endId: "c" },
          { id: "s2", kind: "line", startId: "c", endId: "d" },
          { id: "s3", kind: "line", startId: "d", endId: "a" },
        ],
      };
      const { host, onBendSegment } = mount(rect);
      const svg = host.querySelector("svg.sketch-plate")!;
      const seg = host.querySelector('[data-segment-id="s0"]')!;

      // Hover at (1, 0) is within BEND_POINT_PRIORITY_PX * screenUnit of point `a` (0, 0).
      firePointer(seg, "pointermove", { clientX: 1, clientY: 0, altKey: true, buttons: 0 });
      expect(seg.classList.contains("bendable")).toBe(false);

      // Clicking and dragging from that same near-point spot must also not bend.
      firePointer(seg, "pointerdown", { clientX: 1, clientY: 0, altKey: true });
      firePointer(svg, "pointermove", { clientX: 1, clientY: -12, altKey: true });
      expect(seg.getAttribute("d")).toBe("M 0 0 L 40 0");
      firePointer(svg, "pointerup", { clientX: 1, clientY: -12, altKey: true, buttons: 0 });
      expect(onBendSegment).not.toHaveBeenCalled();
    });
  });
});
