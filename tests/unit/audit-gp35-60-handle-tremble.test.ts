// @vitest-environment jsdom
import { act, createElement as h, useState } from "react";
import { createRoot } from "react-dom/client";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { SketchWorkspace, type SketchSelection } from "@/components/SketchWorkspace";
import { setLengthUnit } from "@/lib/measurementUnits";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { SketchImage, SketchPoint, SketchProfile } from "@/types/layerling";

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
    pressure: number;
    constructor(type: string, init: PointerEventInit = {}) {
      super(type, init);
      this.pointerId = init.pointerId ?? 1;
      this.pointerType = init.pointerType ?? "mouse";
      this.isPrimary = init.isPrimary ?? true;
      this.pressure = init.pressure ?? 0.5;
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

function makeProfile(extra: Partial<SketchProfile> = {}): SketchProfile {
  return {
    points: [
      { id: "a", x: 0, z: 0, mode: "corner" },
      { id: "b", x: 10, z: 0, mode: "corner" },
      { id: "c", x: 10, z: 17, mode: "corner" },
      { id: "d", x: 0, z: 17, mode: "corner" },
    ],
    segments: [
      { id: "s1", startId: "a", endId: "b", kind: "line" },
      { id: "s2", startId: "b", endId: "c", kind: "line" },
      { id: "s3", startId: "c", endId: "d", kind: "line" },
      { id: "s4", startId: "d", endId: "a", kind: "line" },
    ],
    ...extra,
  };
}

function makeImage(extra: Partial<SketchImage> = {}): SketchImage {
  return {
    id: "img1",
    name: "first.png",
    dataUrl: "data:image/png;base64,AA==",
    x: 10,
    z: 0,
    width: 100,
    depth: 50,
    pixelWidth: 200,
    pixelHeight: 100,
    rotation: 0,
    opacity: 0.5,
    lockAspect: true,
    ...extra,
  };
}

function mountStateful(options: { profile?: SketchProfile; selected?: SketchSelection } = {}) {
  const initial = options.profile ?? makeProfile();
  const state = {
    profile: initial,
    history: [structuredClone(initial)] as SketchProfile[],
  };

  function Host() {
    const [profile, setProfile] = useState<SketchProfile>(initial);
    const [selected, setSelected] = useState<SketchSelection>(options.selected ?? null);
    const commit = (next: SketchProfile) => {
      state.profile = next;
      setProfile(next);
      if (JSON.stringify(state.history.at(-1)) !== JSON.stringify(next)) {
        state.history.push(structuredClone(next));
      }
    };
    return h(SketchWorkspace, {
      profile,
      referenceShapes: [],
      tool: "select",
      activePointId: null,
      selected,
      measurement: null,
      pendingMeasurementStart: null,
      initialSnap: 1,
      initialWorkspace: DEFAULT_WORKPLANE_WORKSPACE,
      onPlanePoint: () => {},
      onAddPrimitive: () => {},
      onPointPress: (id: string) => setSelected({ kind: "point", id }),
      onSelectSegment: (id: string) => setSelected({ kind: "segment", id }),
      onSelectMany: (pointIds: string[], segmentIds: string[], imageIds: string[] = []) => {
        setSelected(pointIds.length || segmentIds.length || imageIds.length ? { kind: "multiple", pointIds, segmentIds, imageIds } : null);
      },
      onToggleSelect: () => {},
      onSelectImage: (id: string) => setSelected({ kind: "image", id }),
      onUpdateImage: (id: string, patch: Partial<SketchImage>) => {
        commit({ ...profile, images: (profile.images ?? []).map((img) => (img.id === id ? { ...img, ...patch } : img)) });
        setSelected({ kind: "image", id });
      },
      onDeleteImage: () => {},
      onDeletePoint: () => {},
      onDeleteSegment: () => {},
      onMovePoint: () => {},
      onTransformPoints: (points: SketchPoint[]) => {
        const byId = new Map(points.map((pt) => [pt.id, pt]));
        commit({ ...profile, points: profile.points.map((pt) => byId.get(pt.id) ?? pt) });
      },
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

  const svg = () => host.querySelector<SVGSVGElement>("svg.sketch-plate")!;
  const point = (id: string) => state.profile.points.find((p) => p.id === id)!;
  const image = (id: string) => (state.profile.images ?? []).find((img) => img.id === id)!;
  const undoSteps = () => state.history.length - 1;
  return { host, svg, point, image, undoSteps };
}

function typeInto(input: HTMLInputElement, text: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
  act(() => {
    input.focus();
    setter.call(input, text);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

function firePointer(target: EventTarget, type: string, x: number, y: number, init: PointerEventInit = {}) {
  act(() => {
    target.dispatchEvent(new PointerEvent(type, {
      bubbles: true,
      cancelable: true,
      button: 0,
      buttons: type === "pointerup" ? 0 : 1,
      pointerId: 1,
      pointerType: "mouse",
      isPrimary: true,
      clientX: x,
      clientY: y,
      ...init,
    }));
  });
}

function rectCenter(el: SVGElement) {
  return {
    x: Number(el.getAttribute("x")) + Number(el.getAttribute("width")) / 2,
    y: Number(el.getAttribute("y")) + Number(el.getAttribute("height")) / 2,
  };
}

describe("Audit gp35-60: resize, crop and picture rotate handles stay still within click reach", () => {
  it("a 1 px tremble on a picture resize handle does not snap an odd typed width (83) onto the 1 mm grid", () => {
    const ctx = mountStateful({
      profile: makeProfile({ images: [makeImage()] }),
      selected: { kind: "image", id: "img1" },
    });
    const handle = ctx.host.querySelector<SVGElement>('[data-sketch-entity="image-handle"].handle-e')!;
    const oldSpot = rectCenter(handle);
    const widthInput = ctx.host.querySelectorAll<HTMLInputElement>(".sketch-image-inspector .sketch-image-number-input")[0]!;
    typeInto(widthInput, "83");

    // 1 px tremble (within the 4 px click reach): 83/2 = 41.5 must NOT snap to 42 (width 83.5).
    firePointer(handle, "pointerdown", oldSpot.x, oldSpot.y);
    firePointer(ctx.svg(), "pointermove", oldSpot.x + 1, oldSpot.y);
    firePointer(ctx.svg(), "pointerup", oldSpot.x + 1, oldSpot.y);

    expect(ctx.image("img1").width).toBeCloseTo(83, 6);
    expect(ctx.image("img1").x).toBeCloseTo(10, 6);
    expect(ctx.undoSteps()).toBe(1);

    // Wheel nudge while holding the handle without moving still resizes.
    const handle2 = ctx.host.querySelector<SVGElement>('[data-sketch-entity="image-handle"].handle-e')!;
    const spot2 = rectCenter(handle2);
    firePointer(handle2, "pointerdown", spot2.x, spot2.y);
    act(() => { ctx.svg().dispatchEvent(new WheelEvent("wheel", { bubbles: true, cancelable: true, deltaY: -100 })); });
    firePointer(ctx.svg(), "pointerup", spot2.x, spot2.y);
    expect(ctx.image("img1").width).toBeGreaterThan(83);
    expect(ctx.undoSteps()).toBe(2);
  });

  it("a 1 px tremble on a selection box handle does not snap a fractional typed width (41.3) onto the 1 mm grid", () => {
    const multi: SketchSelection = { kind: "multiple", pointIds: ["a", "b", "c", "d"], segmentIds: ["s1", "s2", "s3", "s4"] };
    const ctx = mountStateful({ selected: multi });
    const eastHandle = ctx.host.querySelector<SVGElement>('[data-sketch-entity="selection-handle"].handle-e')!;
    const oldSpot = rectCenter(eastHandle);

    const widthPill = ctx.host.querySelector<SVGGElement>(".sketch-geometry-dimension.clickable")!;
    act(() => { widthPill.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true })); });
    const input = ctx.host.querySelector<HTMLInputElement>("input.sketch-dimension-input")!;
    typeInto(input, "41.3");

    firePointer(eastHandle, "pointerdown", oldSpot.x, oldSpot.y);
    firePointer(ctx.svg(), "pointermove", oldSpot.x + 1, oldSpot.y);
    firePointer(ctx.svg(), "pointerup", oldSpot.x + 1, oldSpot.y);

    expect(ctx.point("b").x - ctx.point("a").x).toBeCloseTo(41.3, 5);
    expect(ctx.undoSteps()).toBe(1);
  });

  it("clicking a picture rotate handle without dragging (or with a 1 px tremble) keeps a fractional typed rotation (12.4)", () => {
    const ctx = mountStateful({
      profile: makeProfile({ images: [makeImage({ rotation: 0 })] }),
      selected: { kind: "image", id: "img1" },
    });
    const rotHandle = ctx.host.querySelector<SVGElement>('[data-sketch-entity="image-handle"].sketch-rotate-handle')!;
    const rotInput = ctx.host.querySelectorAll<HTMLInputElement>(".sketch-image-inspector .sketch-image-number-input")[5]!;
    typeInto(rotInput, "12.4");

    firePointer(rotHandle, "pointerdown", 80, -40);
    firePointer(ctx.svg(), "pointermove", 81, -40);
    firePointer(ctx.svg(), "pointerup", 81, -40);

    expect(ctx.image("img1").rotation).toBeCloseTo(12.4, 4);
    expect(ctx.undoSteps()).toBe(1);
  });
});
