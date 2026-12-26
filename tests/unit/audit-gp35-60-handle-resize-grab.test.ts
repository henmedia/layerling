// @vitest-environment jsdom
import { act, createElement as h, useState } from "react";
import { createRoot } from "react-dom/client";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { SketchWorkspace, type SketchSelection, type SketchTool } from "@/components/SketchWorkspace";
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
  SVGElement.prototype.getBoundingClientRect = savedSvg.rect;
});

let cleanup: (() => void) | null = null;
beforeEach(() => setLengthUnit(DEFAULT_WORKPLANE_WORKSPACE));
afterEach(() => {
  cleanup?.();
  cleanup = null;
});

function makeRectProfile(extra: Partial<SketchProfile> = {}): SketchProfile {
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

function mountStateful(options: {
  profile?: SketchProfile;
  selected?: SketchSelection;
  tool?: SketchTool;
} = {}) {
  const initial = options.profile ?? makeRectProfile();
  const state = {
    profile: initial,
    selected: (options.selected ?? null) as SketchSelection,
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
      tool: options.tool ?? "select",
      activePointId: null,
      selected,
      measurement: null,
      pendingMeasurementStart: null,
      initialSnap: 1,
      initialWorkspace: DEFAULT_WORKPLANE_WORKSPACE,
      onPlanePoint: () => {},
      onAddPrimitive: () => {},
      onPointPress: (id: string) => { state.selected = { kind: "point", id }; setSelected({ kind: "point", id }); },
      onSelectSegment: (id: string) => { state.selected = { kind: "segment", id }; setSelected({ kind: "segment", id }); },
      onSelectMany: (pointIds: string[], segmentIds: string[], imageIds: string[] = []) => {
        const nextSel: SketchSelection = pointIds.length || segmentIds.length || imageIds.length
          ? { kind: "multiple", pointIds, segmentIds, imageIds }
          : null;
        state.selected = nextSel;
        setSelected(nextSel);
      },
      onToggleSelect: () => {},
      onSelectImage: (id: string) => { state.selected = { kind: "image", id }; setSelected({ kind: "image", id }); },
      onUpdateImage: (id: string, patch: Partial<SketchImage>) => {
        commit({
          ...profile,
          images: (profile.images ?? []).map((img) => (img.id === id ? { ...img, ...patch } : img)),
        });
        state.selected = { kind: "image", id };
        setSelected({ kind: "image", id });
      },
      onDeleteImage: () => {},
      onDeletePoint: () => {},
      onDeleteSegment: () => {},
      onMovePoint: (id: string, pos: { x: number; z: number }) => {
        commit({
          ...profile,
          points: profile.points.map((pt) => (pt.id === id ? { ...pt, x: pos.x, z: pos.z } : pt)),
        });
      },
      onTransformPoints: (points: SketchPoint[]) => {
        const byId = new Map(points.map((pt) => [pt.id, pt]));
        commit({
          ...profile,
          points: profile.points.map((pt) => byId.get(pt.id) ?? pt),
        });
      },
      onMoveHandle: () => {},
      onInsertPoint: () => {},
      onSetPointMode: () => {},
      onClearMeasurement: () => {},
      onMeasureTool: () => {},
      onCurveSegment: () => {},
      onStraightenSegment: () => {},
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
  return { host, state, svg, point, image, undoSteps };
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

function handleCenter(el: SVGElement) {
  return {
    x: Number(el.getAttribute("x")) + Number(el.getAttribute("width")) / 2,
    y: Number(el.getAttribute("y")) + Number(el.getAttribute("height")) / 2,
  };
}

describe("Audit gp35-60 follow-up 1: handles size relative to the press after a typed value", () => {
  it.each(["e", "se"] as const)(
    "clicking picture handle %s at its pre-commit spot keeps the typed width and one undo step, and dragging sizes from the typed width",
    (handleId) => {
      const ctx = mountStateful({
        profile: makeRectProfile({ images: [makeImage()] }),
        selected: { kind: "image", id: "img1" },
      });

      const handle = ctx.host.querySelector<SVGElement>(`[data-sketch-entity="image-handle"].handle-${handleId}`)!;
      const oldSpot = handleCenter(handle);

      const widthInput = ctx.host.querySelectorAll<HTMLInputElement>(".sketch-image-inspector .sketch-image-number-input")[0]!;
      expect(widthInput.value).toBe("100.00");
      typeInto(widthInput, "200");

      // Press and release where the handle stood BEFORE 200 was taken over.
      firePointer(handle, "pointerdown", oldSpot.x, oldSpot.y);
      firePointer(ctx.svg(), "pointerup", oldSpot.x, oldSpot.y);

      expect(ctx.image("img1").width).toBeCloseTo(200, 6);
      expect(ctx.image("img1").x).toBeCloseTo(10, 6);
      expect(ctx.undoSteps()).toBe(1);

      // Tremble by 0.2 mm after typing 240: still keeps 240 and adds no extra step.
      const handleBefore240 = ctx.host.querySelector<SVGElement>(`[data-sketch-entity="image-handle"].handle-${handleId}`)!;
      const spotBefore240 = handleCenter(handleBefore240);
      typeInto(widthInput, "240");
      firePointer(handleBefore240, "pointerdown", spotBefore240.x, spotBefore240.y);
      firePointer(ctx.svg(), "pointermove", spotBefore240.x + 0.2, spotBefore240.y + 0.1);
      firePointer(ctx.svg(), "pointerup", spotBefore240.x + 0.2, spotBefore240.y + 0.1);

      expect(ctx.image("img1").width).toBeCloseTo(240, 6);
      expect(ctx.image("img1").x).toBeCloseTo(10, 6);
      expect(ctx.undoSteps()).toBe(2);

      // Type 200, then press at the pre-commit spot and drag +15 mm right -> 215 mm, one extra step.
      const handleBeforeDrag = ctx.host.querySelector<SVGElement>(`[data-sketch-entity="image-handle"].handle-${handleId}`)!;
      const spotBeforeDrag = handleCenter(handleBeforeDrag);
      typeInto(widthInput, "200");
      firePointer(handleBeforeDrag, "pointerdown", spotBeforeDrag.x, spotBeforeDrag.y);
      firePointer(ctx.svg(), "pointermove", spotBeforeDrag.x + 15, spotBeforeDrag.y);
      firePointer(ctx.svg(), "pointerup", spotBeforeDrag.x + 15, spotBeforeDrag.y);

      expect(ctx.image("img1").width).toBeCloseTo(215, 6);
      expect(ctx.undoSteps()).toBe(4);
    },
  );

  it("clicking a rotated picture handle at its pre-commit spot keeps the typed width and one undo step", () => {
    const ctx = mountStateful({
      profile: makeRectProfile({ images: [makeImage({ rotation: 30 })] }),
      selected: { kind: "image", id: "img1" },
    });

    const handle = ctx.host.querySelector<SVGElement>('[data-sketch-entity="image-handle"].handle-e')!;
    const oldSpot = handleCenter(handle);
    const widthInput = ctx.host.querySelectorAll<HTMLInputElement>(".sketch-image-inspector .sketch-image-number-input")[0]!;
    typeInto(widthInput, "180");

    firePointer(handle, "pointerdown", oldSpot.x, oldSpot.y);
    firePointer(ctx.svg(), "pointerup", oldSpot.x, oldSpot.y);

    expect(ctx.image("img1").width).toBeCloseTo(180, 6);
    expect(ctx.image("img1").x).toBeCloseTo(10, 6);
    expect(ctx.undoSteps()).toBe(1);
  });

  it("clicking a picture crop handle at its pre-commit spot keeps the typed width and uncropped state", () => {
    const ctx = mountStateful({
      profile: makeRectProfile({ images: [makeImage()] }),
      selected: { kind: "image", id: "img1" },
    });

    const buttons = Array.from(ctx.host.querySelectorAll<HTMLButtonElement>(".sketch-image-inspector button.sketch-image-aspect-toggle"));
    const cropBtn = buttons.find((btn) => btn.textContent?.toLowerCase().includes("crop") && !btn.disabled)!;
    act(() => cropBtn.click());

    const handle = ctx.host.querySelector<SVGElement>('[data-sketch-entity="image-handle"].handle-e.crop')!;
    const oldSpot = handleCenter(handle);
    const widthInput = ctx.host.querySelectorAll<HTMLInputElement>(".sketch-image-inspector .sketch-image-number-input")[0]!;
    typeInto(widthInput, "200");

    firePointer(handle, "pointerdown", oldSpot.x, oldSpot.y);
    firePointer(ctx.svg(), "pointerup", oldSpot.x, oldSpot.y);

    expect(ctx.image("img1").width).toBeCloseTo(200, 6);
    expect(ctx.image("img1").crop).toBeUndefined();
    expect(ctx.undoSteps()).toBe(1);

    // Dragging left by -20 from the pre-commit spot after typing 160 crops 20 mm off the 160 mm picture -> 140 mm.
    const handle2 = ctx.host.querySelector<SVGElement>('[data-sketch-entity="image-handle"].handle-e.crop')!;
    const spot2 = handleCenter(handle2);
    typeInto(widthInput, "160");
    firePointer(handle2, "pointerdown", spot2.x, spot2.y);
    firePointer(ctx.svg(), "pointermove", spot2.x - 20, spot2.y);
    firePointer(ctx.svg(), "pointerup", spot2.x - 20, spot2.y);

    expect(ctx.image("img1").width).toBeCloseTo(140, 6);
    expect(ctx.image("img1").crop?.right).toBeCloseTo(20 / 160, 4);
    expect(ctx.undoSteps()).toBe(3);
  });

  it("pressing a selection box handle at its pre-commit spot and trembling or dragging sizes from the typed width, not back to the old size", () => {
    const multi: SketchSelection = { kind: "multiple", pointIds: ["a", "b", "c", "d"], segmentIds: ["s1", "s2", "s3", "s4"] };
    const ctx = mountStateful({ selected: multi });

    const eastHandle = ctx.host.querySelector<SVGElement>('[data-sketch-entity="selection-handle"].handle-e')!;
    const oldSpot = handleCenter(eastHandle);

    // Type box width 10 -> 40 (no Enter).
    const widthPill = ctx.host.querySelector<SVGGElement>(".sketch-geometry-dimension.clickable")!;
    act(() => { widthPill.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true })); });
    const input = ctx.host.querySelector<HTMLInputElement>("input.sketch-dimension-input")!;
    typeInto(input, "40");

    // Press at the handle's OLD spot, tremble by 0.2 mm, and release: width must stay 40 (NOT jump back to 10!) and only 1 undo step.
    firePointer(eastHandle, "pointerdown", oldSpot.x, oldSpot.y);
    firePointer(ctx.svg(), "pointermove", oldSpot.x + 0.2, oldSpot.y);
    firePointer(ctx.svg(), "pointerup", oldSpot.x + 0.2, oldSpot.y);

    expect(ctx.point("b").x - ctx.point("a").x).toBeCloseTo(40, 5);
    expect(ctx.undoSteps()).toBe(1);

    // Type 50% (40 -> 20), press at the handle's OLD spot (from width 40), drag +10 mm right -> width 30, 2 more steps (3 total).
    const eastBefore50 = ctx.host.querySelector<SVGElement>('[data-sketch-entity="selection-handle"].handle-e')!;
    const oldSpot40 = handleCenter(eastBefore50);
    const widthPill2 = ctx.host.querySelector<SVGGElement>(".sketch-geometry-dimension.clickable")!;
    act(() => { widthPill2.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true })); });
    const input2 = ctx.host.querySelector<HTMLInputElement>("input.sketch-dimension-input")!;
    typeInto(input2, "50%");

    firePointer(eastBefore50, "pointerdown", oldSpot40.x, oldSpot40.y);
    firePointer(ctx.svg(), "pointermove", oldSpot40.x + 10, oldSpot40.y);
    firePointer(ctx.svg(), "pointerup", oldSpot40.x + 10, oldSpot40.y);

    expect(ctx.point("b").x - ctx.point("a").x).toBeCloseTo(30, 5);
    expect(ctx.undoSteps()).toBe(3);
  });

  it("control: clicking picture or selection handles without a typed value leaves size untouched with zero undo steps", () => {
    const imgCtx = mountStateful({
      profile: makeRectProfile({ images: [makeImage()] }),
      selected: { kind: "image", id: "img1" },
    });
    const imgHandle = imgCtx.host.querySelector<SVGElement>('[data-sketch-entity="image-handle"].handle-e')!;
    const imgSpot = handleCenter(imgHandle);
    firePointer(imgHandle, "pointerdown", imgSpot.x, imgSpot.y);
    firePointer(imgCtx.svg(), "pointerup", imgSpot.x, imgSpot.y);
    expect(imgCtx.image("img1").width).toBe(100);
    expect(imgCtx.undoSteps()).toBe(0);
    cleanup?.();

    const multi: SketchSelection = { kind: "multiple", pointIds: ["a", "b", "c", "d"], segmentIds: ["s1", "s2", "s3", "s4"] };
    const selCtx = mountStateful({ selected: multi });
    const selHandle = selCtx.host.querySelector<SVGElement>('[data-sketch-entity="selection-handle"].handle-e')!;
    const selSpot = handleCenter(selHandle);
    firePointer(selHandle, "pointerdown", selSpot.x, selSpot.y);
    firePointer(selCtx.svg(), "pointerup", selSpot.x, selSpot.y);
    expect(selCtx.point("b").x - selCtx.point("a").x).toBe(10);
    expect(selCtx.undoSteps()).toBe(0);
  });
});
