// @vitest-environment jsdom
import { act, createElement as h } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { SketchWorkspace, type SketchSelection, type SketchTool } from "@/components/SketchWorkspace";
import { cubicPoint } from "@/lib/sketchPaths";
import {
  bendPointOnSegment,
  bendSegmentHandles,
  bendSketchSegment,
  canBendSketchSegment,
  isSegmentStraightForBend,
  pickBendSegment,
} from "@/lib/sketchSegmentBend";
import { curveSketchSegment, isSegmentCurved } from "@/lib/sketchSegmentCurve";
import { withSmoothSketchHandles } from "@/lib/sketchSmoothHandles";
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

function rectangle(): SketchProfile {
  const points: SketchPoint[] = [
    { id: "a", x: 0, z: 0, mode: "corner" },
    { id: "b", x: 40, z: 0, mode: "corner" },
    { id: "c", x: 40, z: 20, mode: "corner" },
    { id: "d", x: 0, z: 20, mode: "corner" },
  ];
  return {
    points,
    segments: points.map((point, index) => ({
      id: `s${index}`,
      kind: "line" as const,
      startId: point.id,
      endId: points[(index + 1) % 4].id,
    })),
  };
}

function openChain(): SketchProfile {
  return {
    points: [
      { id: "p0", x: 0, z: 0, mode: "corner" },
      { id: "p1", x: 30, z: 0, mode: "corner" },
      { id: "p2", x: 60, z: 20, mode: "corner" },
      { id: "p3", x: 90, z: 0, mode: "corner" },
    ],
    segments: [
      { id: "s0", kind: "line", startId: "p0", endId: "p1" },
      { id: "s1", kind: "line", startId: "p1", endId: "p2" },
      { id: "s2", kind: "line", startId: "p2", endId: "p3" },
    ],
  };
}

function pointOf(profile: SketchProfile, id: string): SketchPoint {
  return profile.points.find((point) => point.id === id)!;
}

describe("bend tool geometry (Discussion #2885)", () => {
  it("bends a straight segment through the dragged point at midpoint and off-center", () => {
    const start = { x: 0, z: 0 };
    const end = { x: 40, z: 0 };

    const midTarget = { x: 20, z: -15 };
    const midHandles = bendSegmentHandles(start, end, midTarget, { t: 0.5 })!;
    expect(midHandles.handleOut.x).toBeCloseTo(40 / 3, 9);
    expect(midHandles.handleIn.x).toBeCloseTo(80 / 3, 9);
    expect(midHandles.handleOut.z).toBeCloseTo(-20, 9);
    expect(midHandles.handleIn.z).toBeCloseTo(-20, 9);
    const midSample = cubicPoint(start as SketchPoint, midHandles.handleOut, midHandles.handleIn, end as SketchPoint, 0.5);
    expect(midSample.x).toBeCloseTo(midTarget.x, 9);
    expect(midSample.z).toBeCloseTo(midTarget.z, 9);

    const offTarget = { x: 12, z: -10 };
    const offHandles = bendSegmentHandles(start, end, offTarget, { t: 0.25 })!;
    const offSample = cubicPoint(start as SketchPoint, offHandles.handleOut, offHandles.handleIn, end as SketchPoint, 0.25);
    expect(offSample.x).toBeCloseTo(offTarget.x, 9);
    expect(offSample.z).toBeCloseTo(offTarget.z, 9);
    // Grabbing closer to the start moves the start handle more than the end handle.
    expect(Math.abs(offHandles.handleOut.z)).toBeGreaterThan(Math.abs(offHandles.handleIn.z));
  });

  it("reshapes an already curved segment and flips its bow cleanly across the chord", () => {
    const curved = curveSketchSegment(rectangle(), "s0")!;
    const target = { x: 20, z: 12 };
    const bent = bendSketchSegment(curved, "s0", target, 0.5)!;
    const a = pointOf(bent, "a");
    const b = pointOf(bent, "b");
    expect(a.x).toBe(0);
    expect(a.z).toBe(0);
    expect(b.x).toBe(40);
    expect(b.z).toBe(0);
    const sample = cubicPoint(a, a.handleOut!, b.handleIn!, b, 0.5);
    expect(sample.x).toBeCloseTo(target.x, 9);
    expect(sample.z).toBeCloseTo(target.z, 9);
  });

  it("reshapes a circular arc segment while keeping smooth opposite handles collinear and preserving their lengths", () => {
    const k = 0.5522847498;
    const r = 20;
    const circle: SketchProfile = {
      points: [
        { id: "p0", x: r, z: 0, mode: "smooth", handleIn: { x: r, z: -r * k }, handleOut: { x: r, z: r * k } },
        { id: "p1", x: 0, z: r, mode: "smooth", handleIn: { x: r * k, z: r }, handleOut: { x: -r * k, z: r } },
        { id: "p2", x: -r, z: 0, mode: "smooth", handleIn: { x: -r, z: r * k }, handleOut: { x: -r, z: -r * k } },
        { id: "p3", x: 0, z: -r, mode: "smooth", handleIn: { x: -r * k, z: -r }, handleOut: { x: r * k, z: -r } },
      ],
      segments: [
        { id: "s0", kind: "bezier", startId: "p0", endId: "p1" },
        { id: "s1", kind: "bezier", startId: "p1", endId: "p2" },
        { id: "s2", kind: "bezier", startId: "p2", endId: "p3" },
        { id: "s3", kind: "bezier", startId: "p3", endId: "p0" },
      ],
    };
    const target = { x: 24, z: 24 };
    const bent = bendSketchSegment(circle, "s0", target, 0.5)!;
    const p0 = pointOf(bent, "p0");
    const p1 = pointOf(bent, "p1");
    expect(p0.x).toBe(r);
    expect(p0.z).toBe(0);
    expect(p1.x).toBe(0);
    expect(p1.z).toBe(r);
    const sample = cubicPoint(p0, p0.handleOut!, p1.handleIn!, p1, 0.5);
    expect(sample.x).toBeCloseTo(target.x, 9);
    expect(sample.z).toBeCloseTo(target.z, 9);

    for (const [point, moved, opposite] of [
      [p0, p0.handleOut!, p0.handleIn!],
      [p1, p1.handleIn!, p1.handleOut!],
    ] as const) {
      const mx = moved.x - point.x;
      const mz = moved.z - point.z;
      const ox = opposite.x - point.x;
      const oz = opposite.z - point.z;
      expect(Math.hypot(ox, oz)).toBeCloseTo(r * k, 9);
      expect(mx * oz - mz * ox).toBeCloseTo(0, 7);
      expect(mx * ox + mz * oz).toBeLessThan(0);
    }
    // Far points remain untouched.
    expect(pointOf(bent, "p2")).toEqual(pointOf(circle, "p2"));
    expect(pointOf(bent, "p3")).toEqual(pointOf(circle, "p3"));
  });

  it("handles multiple bends on a closed outline, flips direction when a slot is held, and refuses a third curve at a vertex", () => {
    const profile = rectangle();
    profile.segments[3] = { id: "s3", kind: "line", startId: "a", endId: "d" };
    const first = bendSketchSegment(profile, "s0", { x: 20, z: -12 }, 0.5)!;
    const handleOfTop = pointOf(first, "a").handleOut!;
    const second = bendSketchSegment(first, "s3", { x: -12, z: 10 }, 0.5)!;
    const s3 = second.segments.find((entry) => entry.id === "s3")!;
    expect([s3.startId, s3.endId]).toEqual(["d", "a"]);
    expect(pointOf(second, "a").handleOut).toEqual(handleOfTop);
    expect(isSegmentCurved(second, second.segments[0])).toBe(true);
    expect(isSegmentCurved(second, s3)).toBe(true);
    // Split/corner points keep their opposite handle untouched.
    const sampleS3 = cubicPoint(pointOf(second, "d"), pointOf(second, "d").handleOut!, pointOf(second, "a").handleIn!, pointOf(second, "a"), 0.5);
    expect(sampleS3.x).toBeCloseTo(-12, 9);
    expect(sampleS3.z).toBeCloseTo(10, 9);

    // Third curve touching vertex `a` cannot claim a free slot.
    second.points.push({ id: "e", x: -20, z: -20, mode: "corner" });
    second.segments.push({ id: "s4", kind: "line", startId: "a", endId: "e" });
    expect(canBendSketchSegment(second, "s4")).toBe(false);
    expect(bendSketchSegment(second, "s4", { x: -10, z: -5 }, 0.5)).toBeNull();
  });

  it("bends the first and last segments of an open path and keeps neighbouring points untouched", () => {
    const chain = openChain();
    const bentFirst = bendSketchSegment(chain, "s0", { x: 15, z: -10 }, 0.5)!;
    expect(pointOf(bentFirst, "p0").x).toBe(0);
    expect(pointOf(bentFirst, "p1").x).toBe(30);
    expect(pointOf(bentFirst, "p2")).toEqual(pointOf(chain, "p2"));
    expect(pointOf(bentFirst, "p3")).toEqual(pointOf(chain, "p3"));
    const firstSample = cubicPoint(pointOf(bentFirst, "p0"), pointOf(bentFirst, "p0").handleOut!, pointOf(bentFirst, "p1").handleIn!, pointOf(bentFirst, "p1"), 0.5);
    expect(firstSample.z).toBeCloseTo(-10, 9);

    const bentLast = bendSketchSegment(bentFirst, "s2", { x: 75, z: 25 }, 0.5)!;
    expect(pointOf(bentLast, "p2").x).toBe(60);
    expect(pointOf(bentLast, "p3").x).toBe(90);
    const lastSample = cubicPoint(pointOf(bentLast, "p2"), pointOf(bentLast, "p2").handleOut!, pointOf(bentLast, "p3").handleIn!, pointOf(bentLast, "p3"), 0.5);
    expect(lastSample.x).toBeCloseTo(75, 9);
    expect(lastSample.z).toBeCloseTo(25, 9);
  });

  it("turns adjacent smooth segments into plain bezier curves so later smoothing preserves the bend", () => {
    const smooth: SketchProfile = {
      points: [
        { id: "a", x: 0, z: 0 },
        { id: "b", x: 20, z: 15 },
        { id: "c", x: 40, z: 0 },
      ],
      segments: [
        { id: "s0", kind: "smooth", startId: "a", endId: "b" },
        { id: "s1", kind: "smooth", startId: "b", endId: "c" },
      ],
    };
    const laid = withSmoothSketchHandles(smooth);
    const bent = bendSketchSegment(laid, "s1", { x: 30, z: -12 }, 0.5)!;
    expect(bent.segments.map((entry) => entry.kind)).toEqual(["bezier", "bezier"]);
    const b = pointOf(bent, "b");
    expect(pointOf(withSmoothSketchHandles(bent), "b").handleOut).toEqual(b.handleOut);
  });

  it("bends double-degenerate bezier segments smoothly from the 1/3 and 2/3 chord points", () => {
    const flatBezier: SketchProfile = {
      points: [
        { id: "a", x: 0, z: 0, mode: "corner", handleOut: { x: 0, z: 0 } },
        { id: "b", x: 30, z: 0, mode: "corner", handleIn: { x: 30, z: 0 } },
      ],
      segments: [{ id: "s", kind: "bezier", startId: "a", endId: "b" }],
    };
    expect(isSegmentStraightForBend(flatBezier, flatBezier.segments[0], flatBezier.points[0], flatBezier.points[1])).toBe(true);
    const hit = bendPointOnSegment(flatBezier.segments[0], flatBezier.points[0], flatBezier.points[1], { x: 15, z: 0 });
    expect(hit.t).toBeCloseTo(0.5, 9);
    const untouched = bendSketchSegment(flatBezier, "s", { x: 15, z: 0 }, 0.5)!;
    expect(pointOf(untouched, "a").handleOut!.x).toBeCloseTo(10, 9);
    expect(pointOf(untouched, "b").handleIn!.x).toBeCloseTo(20, 9);
  });

  it("refuses zero-length segments and locked endpoints", () => {
    const degenerate: SketchProfile = {
      points: [
        { id: "a", x: 10, z: 10, mode: "corner" },
        { id: "b", x: 10, z: 10, mode: "corner" },
      ],
      segments: [{ id: "s", kind: "line", startId: "a", endId: "b" }],
    };
    expect(canBendSketchSegment(degenerate, "s")).toBe(false);
    expect(bendSketchSegment(degenerate, "s", { x: 15, z: 20 }, 0.5)).toBeNull();
    expect(bendSegmentHandles({ x: 5, z: 5 }, { x: 5, z: 5 }, { x: 10, z: 10 })).toBeNull();

    const locked = rectangle();
    locked.points[0].locked = true;
    expect(canBendSketchSegment(locked, "s0")).toBe(false);
    expect(bendSketchSegment(locked, "s0", { x: 20, z: -10 }, 0.5)).toBeNull();
  });

  it("picks the nearest bendable segment within reach and yields to nearby points", () => {
    const profile = rectangle();
    profile.points[2].locked = true; // locks s1 and s2
    const picked = pickBendSegment(profile, { x: 20, z: 4 }, 10, 6);
    expect(picked?.segmentId).toBe("s0");
    expect(picked?.t).toBeCloseTo(0.5, 9);
    expect(pickBendSegment(profile, { x: 20, z: 15 }, 10, 6)).toBeNull();
    // Near point `a` yields to point priority.
    expect(pickBendSegment(profile, { x: 3, z: 1 }, 10, 6)).toBeNull();
    // Locked segment s1 is skipped (42, 10 is 2 mm from s1 and ~10.2 mm from s0 and s2).
    expect(pickBendSegment(profile, { x: 42, z: 10 }, 10, 6)).toBeNull();
  });
});

describe("SketchWorkspace Alt + hover and Alt + drag bending (Discussion #2885)", () => {
  let cleanup: (() => void) | null = null;
  afterEach(() => {
    cleanup?.();
    cleanup = null;
  });

  function mount(profile = rectangle(), tool: SketchTool = "select", selected: SketchSelection = null) {
    const onBendSegment = vi.fn();
    const onTransformPoints = vi.fn();
    const onSelectSegment = vi.fn();
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    const props = {
      profile,
      referenceShapes: [],
      tool,
      activePointId: null,
      selected,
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
      onTransformPoints,
      onMoveHandle: vi.fn(),
      onBendSegment,
      onInsertPoint: vi.fn(),
      onSetPointMode: vi.fn(),
      onClearMeasurement: vi.fn(),
      onMeasureTool: vi.fn(),
    };
    act(() => root.render(h(SketchWorkspace, props as never)));
    cleanup = () => {
      act(() => root.unmount());
      host.remove();
    };
    return { host, onBendSegment, onTransformPoints, onSelectSegment };
  }

  const firePointer = (target: EventTarget, type: string, init: PointerEventInit) => act(() => {
    target.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, button: 0, buttons: 1, pointerType: "mouse", pointerId: 1, ...init }));
  });

  it("highlights a segment with bend cursor and hint on Alt + hover and clears when Alt is released", () => {
    const { host } = mount();
    const svg = host.querySelector("svg.sketch-plate")!;
    const seg = host.querySelector('[data-segment-id="s0"]')!;

    firePointer(seg, "pointermove", { clientX: 20, clientY: 0, altKey: true, buttons: 0 });
    expect(svg.classList.contains("bend-ready")).toBe(true);
    expect(seg.classList.contains("bendable")).toBe(true);
    expect(host.querySelector(".sketch-bend-point")).toBeTruthy();
    expect(host.querySelector(".sketch-bend-hint")).toBeTruthy();

    act(() => { window.dispatchEvent(new KeyboardEvent("keyup", { key: "Alt", bubbles: true })); });
    expect(svg.classList.contains("bend-ready")).toBe(false);
    expect(seg.classList.contains("bendable")).toBe(false);
    expect(host.querySelector(".sketch-bend-hint")).toBeNull();
  });

  it("previews live on Alt + drag and commits once on release without moving points", () => {
    const { host, onBendSegment, onTransformPoints, onSelectSegment } = mount();
    const svg = host.querySelector("svg.sketch-plate")!;
    const seg = host.querySelector('[data-segment-id="s0"]')!;

    firePointer(seg, "pointerdown", { clientX: 20, clientY: 0, altKey: true });
    expect(onSelectSegment).toHaveBeenCalledWith("s0");
    // Before exceeding the click threshold, no bend preview or commit occurs.
    expect(seg.getAttribute("d")).toMatch(/^M 0 0 L 40 0$/);

    firePointer(svg, "pointermove", { clientX: 20, clientY: -12, altKey: true });
    expect(svg.classList.contains("bending")).toBe(true);
    expect(seg.classList.contains("bending")).toBe(true);
    expect(seg.getAttribute("d")).toMatch(/^M 0 0 C /);
    expect(onBendSegment).not.toHaveBeenCalled();

    firePointer(svg, "pointerup", { clientX: 20, clientY: -12, altKey: true, buttons: 0 });
    expect(onBendSegment).toHaveBeenCalledTimes(1);
    expect(onBendSegment).toHaveBeenCalledWith("s0", { x: 20, z: -12 }, 0.5);
    expect(onTransformPoints).not.toHaveBeenCalled();
  });

  it("keeps plain drag moving the segment without bending", () => {
    const { host, onBendSegment, onTransformPoints } = mount();
    const svg = host.querySelector("svg.sketch-plate")!;
    const seg = host.querySelector('[data-segment-id="s0"]')!;

    firePointer(seg, "pointerdown", { clientX: 20, clientY: 0, altKey: false });
    firePointer(svg, "pointermove", { clientX: 20, clientY: -12, altKey: false });
    firePointer(svg, "pointerup", { clientX: 20, clientY: -12, altKey: false, buttons: 0 });
    expect(onBendSegment).not.toHaveBeenCalled();
    expect(onTransformPoints).toHaveBeenCalledTimes(1);
  });

  it("does not commit on Alt + click without dragging past the 4px threshold", () => {
    const { host, onBendSegment } = mount();
    const svg = host.querySelector("svg.sketch-plate")!;
    const seg = host.querySelector('[data-segment-id="s0"]')!;

    firePointer(seg, "pointerdown", { clientX: 20, clientY: 0, altKey: true });
    firePointer(svg, "pointermove", { clientX: 22, clientY: 1, altKey: true });
    firePointer(svg, "pointerup", { clientX: 22, clientY: 1, altKey: true, buttons: 0 });
    expect(onBendSegment).not.toHaveBeenCalled();
  });

  it.each(["Escape", "pointercancel", "blur"] as const)(
    "restores the segment cleanly on %s without calling onBendSegment",
    (trigger) => {
      const { host, onBendSegment } = mount();
      const svg = host.querySelector("svg.sketch-plate")!;
      const seg = host.querySelector('[data-segment-id="s0"]')!;

      firePointer(seg, "pointerdown", { clientX: 20, clientY: 0, altKey: true });
      firePointer(svg, "pointermove", { clientX: 20, clientY: -15, altKey: true });
      expect(seg.getAttribute("d")).toMatch(/^M 0 0 C /);

      if (trigger === "Escape") {
        act(() => { window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true })); });
      } else if (trigger === "pointercancel") {
        firePointer(svg, "pointercancel", { clientX: 20, clientY: -15, buttons: 0 });
      } else {
        act(() => { window.dispatchEvent(new Event("blur")); });
      }

      expect(seg.getAttribute("d")).toBe("M 0 0 L 40 0");
      firePointer(svg, "pointerup", { clientX: 20, clientY: -15, buttons: 0 });
      expect(onBendSegment).not.toHaveBeenCalled();
    },
  );

  it("ignores Alt + hover and Alt + drag on locked segments", () => {
    const locked = rectangle();
    locked.points[0].locked = true;
    const { host, onBendSegment } = mount(locked);
    const svg = host.querySelector("svg.sketch-plate")!;
    const seg = host.querySelector('[data-segment-id="s0"]')!;

    firePointer(seg, "pointermove", { clientX: 20, clientY: 0, altKey: true, buttons: 0 });
    expect(seg.classList.contains("bendable")).toBe(false);
    expect(host.querySelector(".sketch-bend-hint")).toBeNull();

    firePointer(seg, "pointerdown", { clientX: 20, clientY: 0, altKey: true });
    firePointer(svg, "pointermove", { clientX: 20, clientY: -12, altKey: true });
    expect(seg.getAttribute("d")).toBe("M 0 0 L 40 0");
    firePointer(svg, "pointerup", { clientX: 20, clientY: -12, altKey: true, buttons: 0 });
    expect(onBendSegment).not.toHaveBeenCalled();
  });
});
