// @vitest-environment jsdom
import { act, createElement as h, useState } from "react";
import { createRoot } from "react-dom/client";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { SketchWorkspace } from "@/components/SketchWorkspace";
import { setLengthUnit } from "@/lib/measurementUnits";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { SketchImage, SketchProfile } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const SIZE = 800;
const svgRect = { left: 0, top: 0, right: SIZE, bottom: SIZE, width: SIZE, height: SIZE, x: 0, y: 0, toJSON: () => ({}) } as DOMRect;
const savedSvg = {
  point: SVGElement.prototype.createSVGPoint,
  ctm: SVGElement.prototype.getScreenCTM,
  rect: SVGSVGElement.prototype.getBoundingClientRect,
};

beforeAll(() => {
  const g = globalThis as unknown as Record<string, unknown>;
  g.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };
  g.PointerEvent ??= class extends MouseEvent {
    pointerId: number;
    pointerType: string;
    isPrimary: boolean;
    constructor(type: string, init: PointerEventInit = {}) {
      super(type, init);
      this.pointerId = init.pointerId ?? 1;
      this.pointerType = init.pointerType ?? "mouse";
      this.isPrimary = init.isPrimary ?? true;
    }
  };
  const element = Element.prototype as unknown as Record<string, unknown>;
  element.hasPointerCapture ??= () => false;
  element.setPointerCapture ??= () => undefined;
  element.releasePointerCapture ??= () => undefined;
  window.matchMedia ??= ((query: string) => ({ matches: false, media: query, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, onchange: null, dispatchEvent: () => false })) as typeof window.matchMedia;
  const matrix = { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0, inverse() { return matrix; } } as unknown as DOMMatrix;
  SVGElement.prototype.getScreenCTM = () => matrix;
  SVGElement.prototype.createSVGPoint = () => ({
    x: 0,
    y: 0,
    matrixTransform(this: { x: number; y: number }) { return { x: this.x, y: this.y }; },
  }) as unknown as DOMPoint;
  SVGSVGElement.prototype.getBoundingClientRect = () => svgRect;
});

afterAll(() => {
  SVGElement.prototype.createSVGPoint = savedSvg.point;
  SVGElement.prototype.getScreenCTM = savedSvg.ctm;
  SVGSVGElement.prototype.getBoundingClientRect = savedSvg.rect;
});

let cleanup: (() => void) | null = null;
beforeEach(() => setLengthUnit(DEFAULT_WORKPLANE_WORKSPACE));
afterEach(() => {
  cleanup?.();
  cleanup = null;
});

const baseImage: SketchImage = {
  id: "img1",
  name: "ref.png",
  dataUrl: "data:image/png;base64,AA==",
  x: 0,
  z: 0,
  width: 200,
  depth: 100,
  pixelWidth: 400,
  pixelHeight: 200,
  rotation: 0,
  opacity: 0.55,
  lockAspect: true,
};

function mountImageWorkspace() {
  const state = {
    image: { ...baseImage },
    setImage: null as ((patch: Partial<SketchImage>) => void) | null,
  };

  function Host() {
    const [image, setImage] = useState<SketchImage>({ ...baseImage });
    state.setImage = (patch) => {
      setImage((prev) => {
        const next = { ...prev, ...patch };
        state.image = next;
        return next;
      });
    };
    const profile: SketchProfile = { points: [], segments: [], images: [image] };
    return h(SketchWorkspace, {
      profile,
      referenceShapes: [],
      tool: "select",
      activePointId: null,
      selected: { kind: "image", id: image.id },
      measurement: null,
      pendingMeasurementStart: null,
      initialSnap: 1,
      initialWorkspace: DEFAULT_WORKPLANE_WORKSPACE,
      onPlanePoint: () => {},
      onAddPrimitive: () => {},
      onPointPress: () => {},
      onSelectSegment: () => {},
      onSelectMany: () => {},
      onToggleSelect: () => {},
      onSelectImage: () => {},
      onUpdateImage: (_id: string, patch: Partial<SketchImage>) => state.setImage!(patch),
      onDeleteImage: () => {},
      onDeletePoint: () => {},
      onDeleteSegment: () => {},
      onMovePoint: () => {},
      onTransformPoints: () => {},
      onMoveHandle: () => {},
      onInsertPoint: () => {},
      onSetPointMode: () => {},
      onClearMeasurement: () => {},
      onMeasureTool: () => {},
    } as never);
  }

  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  act(() => root.render(h(Host)));
  cleanup = () => {
    act(() => root.unmount());
    host.remove();
  };

  const clickCalibrateToggle = () => {
    const btn = host.querySelector<HTMLButtonElement>(".sketch-image-calibrate-card button")!;
    act(() => btn.click());
  };
  const markPoint = (x: number, y: number) => {
    const imgEl = host.querySelector("image.calibrating")!;
    act(() => {
      imgEl.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, cancelable: true, button: 0, clientX: x, clientY: y }));
    });
  };
  const typeRange = (index: number, value: string) => {
    const input = host.querySelectorAll<HTMLInputElement>(".sketch-image-range .sketch-image-number-input")[index]!;
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
    act(() => {
      input.focus();
      setter.call(input, value);
      input.dispatchEvent(new Event("input", { bubbles: true }));
      input.blur();
    });
  };

  return { host, state, clickCalibrateToggle, markPoint, typeRange };
}

describe("Audit gp35-41 (S8-2): image calibration drops stale marks when picture pose changes", () => {
  it("clears both calibration marks when width, position, rotation or crop changes, and stays ready for the first mark", () => {
    const { host, state, clickCalibrateToggle, markPoint, typeRange } = mountImageWorkspace();

    clickCalibrateToggle();
    markPoint(-50, 0);
    markPoint(50, 0);
    // Two marks set -> length input is shown with 100.00 mm.
    expect(host.querySelector<HTMLInputElement>(".sketch-image-calibrate-field input")?.value).toBe("100.00");
    expect(host.querySelectorAll(".sketch-image-calibration g")).toHaveLength(2);

    // Change width from 200 to 400 -> old marks no longer match the picture and must be dropped.
    typeRange(0, "400");
    expect(state.image.width).toBeCloseTo(400, 6);
    expect(host.querySelector(".sketch-image-calibrate-field")).toBeNull();
    expect(host.querySelectorAll(".sketch-image-calibration g")).toHaveLength(0);
    // Calibration mode remains active, asking for the first point again.
    expect(host.querySelector(".sketch-image-calibrate-card .sketch-image-hint")).not.toBeNull();

    // Mark again on the resized picture, then change opacity -> non-pose change keeps marks!
    markPoint(-100, 0);
    markPoint(100, 0);
    expect(host.querySelector<HTMLInputElement>(".sketch-image-calibrate-field input")?.value).toBe("200.00");
    typeRange(2, "80");
    expect(host.querySelector<HTMLInputElement>(".sketch-image-calibrate-field input")?.value).toBe("200.00");
    expect(host.querySelectorAll(".sketch-image-calibration g")).toHaveLength(2);

    // Moving X or rotating drops the marks too.
    act(() => state.setImage!({ x: 30 }));
    expect(host.querySelector(".sketch-image-calibrate-field")).toBeNull();
    expect(host.querySelectorAll(".sketch-image-calibration g")).toHaveLength(0);

    markPoint(-70, 0);
    markPoint(130, 0);
    expect(host.querySelectorAll(".sketch-image-calibration g")).toHaveLength(2);
    act(() => state.setImage!({ rotation: 15 }));
    expect(host.querySelector(".sketch-image-calibrate-field")).toBeNull();
    expect(host.querySelectorAll(".sketch-image-calibration g")).toHaveLength(0);
  });
});
