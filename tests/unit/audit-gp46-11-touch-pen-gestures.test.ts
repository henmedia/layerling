// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { act, createElement as h } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { SketchWorkspace } from "@/components/SketchWorkspace";
import type { SketchProfile } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

beforeAll(() => {
  const g = globalThis as unknown as Record<string, unknown>;
  g.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };
  g.PointerEvent ??= class extends MouseEvent {
    pointerId: number;
    pointerType: string;
    isPrimary: boolean;
    pressure: number;
    constructor(type: string, init: PointerEventInit = {}) {
      super(type, init);
      this.pointerId = init.pointerId ?? 1;
      this.pointerType = init.pointerType ?? "mouse";
      this.isPrimary = init.isPrimary ?? true;
      this.pressure = init.pressure ?? 0;
    }
  };
  const matrix = { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0, inverse() { return matrix; } };
  const element = Element.prototype as unknown as Record<string, unknown>;
  element.hasPointerCapture = () => false;
  element.setPointerCapture = () => undefined;
  element.releasePointerCapture = () => undefined;
  const proto = SVGElement.prototype as unknown as Record<string, unknown>;
  proto.getScreenCTM = () => matrix;
  proto.createSVGPoint = () => ({ x: 0, y: 0, matrixTransform(this: { x: number; y: number }) { return { x: this.x, y: this.y }; } });
  window.matchMedia ??= ((query: string) => ({ matches: false, media: query, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, onchange: null, dispatchEvent: () => false })) as typeof window.matchMedia;
});

const emptyProfile = { points: [], segments: [] } as unknown as SketchProfile;

function fire(target: EventTarget, type: string, init: PointerEventInit) {
  target.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, button: 0, buttons: type === "pointerup" || type === "pointercancel" ? 0 : 1, ...init }));
}

describe("Audit gp46-11: Sketch freehand palm/pen/two-finger & 3D viewport touch/pen guards", () => {
  let cleanup: (() => void) | null = null;
  afterEach(() => {
    cleanup?.();
    cleanup = null;
  });

  function mountFreehand() {
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    const onFreehandStroke = vi.fn();
    const noop = vi.fn();
    act(() => {
      root.render(h(SketchWorkspace, {
        profile: emptyProfile,
        referenceShapes: [],
        tool: "freehand",
        activePointId: null,
        selected: null,
        measurement: null,
        pendingMeasurementStart: null,
        initialSnap: 1,
        onFreehandStroke,
        onMovePoint: noop,
        onSelectMany: noop,
        onPointPress: noop,
        onSelectSegment: noop,
        onToggleSelect: noop,
        onClearMeasurement: noop,
        onMeasureTool: noop,
        onPlanePoint: noop,
      } as never));
    });
    const svg = host.querySelector<SVGSVGElement>("svg.sketch-plate")!;
    const preview = host.querySelector<SVGPolylineElement>(".sketch-freehand-preview");
    if (preview && !preview.points) {
      Object.defineProperty(preview, "points", { value: { appendItem: () => undefined }, configurable: true });
    }
    cleanup = () => {
      act(() => root.unmount());
      host.remove();
    };
    return { svg, onFreehandStroke };
  }

  it("lets a pen take over and draw when a palm touch lands first in Sketch freehand", () => {
    const { svg, onFreehandStroke } = mountFreehand();
    // Palm touch rests first
    act(() => {
      fire(svg, "pointerdown", { pointerId: 10, pointerType: "touch", clientX: 200, clientY: 200 });
    });
    // Pen lands and draws while palm is still resting
    act(() => {
      fire(svg, "pointerdown", { pointerId: 20, pointerType: "pen", clientX: 20, clientY: 20, pressure: 0.5 });
      fire(svg, "pointermove", { pointerId: 20, pointerType: "pen", clientX: 60, clientY: 30, pressure: 0.6 });
      fire(svg, "pointermove", { pointerId: 20, pointerType: "pen", clientX: 100, clientY: 40, pressure: 0.7 });
      fire(svg, "pointerup", { pointerId: 20, pointerType: "pen", clientX: 100, clientY: 40, pressure: 0 });
      fire(svg, "pointerup", { pointerId: 10, pointerType: "touch", clientX: 200, clientY: 200 });
    });

    expect(onFreehandStroke).toHaveBeenCalledTimes(1);
    const samples = onFreehandStroke.mock.calls[0][0] as Array<{ x: number; z: number }>;
    expect(samples.length).toBeGreaterThanOrEqual(3);
    expect(samples[0]).toEqual({ x: 20, z: 20 });
  });

  it("drops a touch freehand stroke when a second finger lands (two-finger gesture)", () => {
    const { svg, onFreehandStroke } = mountFreehand();
    act(() => {
      fire(svg, "pointerdown", { pointerId: 30, pointerType: "touch", clientX: 40, clientY: 40 });
      fire(svg, "pointermove", { pointerId: 30, pointerType: "touch", clientX: 70, clientY: 50 });
      // Second finger arrives -> cancels touch freehand
      fire(svg, "pointerdown", { pointerId: 31, pointerType: "touch", clientX: 140, clientY: 50 });
      fire(svg, "pointermove", { pointerId: 30, pointerType: "touch", clientX: 90, clientY: 70 });
      fire(svg, "pointerup", { pointerId: 31, pointerType: "touch", clientX: 140, clientY: 50 });
      fire(svg, "pointerup", { pointerId: 30, pointerType: "touch", clientX: 90, clientY: 70 });
    });

    expect(onFreehandStroke).not.toHaveBeenCalled();
  });

  it("keeps a pen freehand stroke undisturbed when a palm touches mid-stroke", () => {
    const { svg, onFreehandStroke } = mountFreehand();
    act(() => {
      fire(svg, "pointerdown", { pointerId: 40, pointerType: "pen", clientX: 10, clientY: 10, pressure: 0.5 });
      fire(svg, "pointerdown", { pointerId: 41, pointerType: "touch", clientX: 200, clientY: 200 });
      fire(svg, "pointermove", { pointerId: 40, pointerType: "pen", clientX: 50, clientY: 10, pressure: 0.6 });
      fire(svg, "pointerup", { pointerId: 41, pointerType: "touch", clientX: 200, clientY: 200 });
      fire(svg, "pointerup", { pointerId: 40, pointerType: "pen", clientX: 50, clientY: 10, pressure: 0 });
    });

    expect(onFreehandStroke).toHaveBeenCalledTimes(1);
    const samples = onFreehandStroke.mock.calls[0][0] as Array<{ x: number; z: number }>;
    expect(samples.length).toBeGreaterThanOrEqual(2);
  });

  it("does not swallow mouse/pen pointermove on cameraTouchRef and ignores 0 pressure while pen hovers paint brush", () => {
    const src = readFileSync(resolve(process.cwd(), "apps/web/src/components/WorkplaneViewport.tsx"), "utf8");
    const moveStart = src.indexOf("const handlePointerMove = useCallback(");
    expect(moveStart).toBeGreaterThan(0);
    const cameraGuard = src.slice(moveStart, moveStart + 600);
    expect(cameraGuard).toContain('if (cameraTouchRef.current && event.pointerType === "touch") return;');
    const paintCursorStart = src.indexOf("paintCursorAtRef.current =", moveStart);
    expect(paintCursorStart).toBeGreaterThan(moveStart);
    expect(src.slice(paintCursorStart, paintCursorStart + 200)).toContain('event.pointerType === "pen" && event.buttons !== 0 ? event.pressure : null');
  });

  it("restores note pin, corner ruler handle/arm, and tape point on pointercancel", () => {
    const src = readFileSync(resolve(process.cwd(), "apps/web/src/components/WorkplaneViewport.tsx"), "utf8");
    const noteUp = src.slice(src.indexOf("const handleNotePinPointerUp = useCallback("), src.indexOf("const handleNotePinPointerUp = useCallback(") + 900);
    expect(noteUp).toContain("drag.startX");
    const rulerUp = src.slice(src.indexOf("const handleCornerRulerHandlePointerUp = useCallback("), src.indexOf("const handleCornerRulerHandlePointerUp = useCallback(") + 800);
    expect(rulerUp).toContain("drag.startCorner");
    const armUp = src.slice(src.indexOf("const handleCornerRulerArmPointerUp = useCallback("), src.indexOf("const handleCornerRulerArmPointerUp = useCallback(") + 800);
    expect(armUp).toContain("drag.startLength");
    const tapeUp = src.slice(src.indexOf("const handleTapePointPointerUp = useCallback("), src.indexOf("const handleTapePointPointerUp = useCallback(") + 900);
    expect(tapeUp).toContain("drag.startPoints");
  });
});
