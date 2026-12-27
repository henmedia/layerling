// @vitest-environment jsdom
import { act, createElement as h, useState } from "react";
import { createRoot } from "react-dom/client";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { SketchWorkspace, type SketchSelection, type SketchTool } from "@/components/SketchWorkspace";
import { setLengthUnit } from "@/lib/measurementUnits";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { SketchProfile, WorkplaneWorkspaceSettings } from "@/types/layerling";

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

function mountDrawing(options: { workspace?: WorkplaneWorkspaceSettings } = {}) {
  const initial: SketchProfile = { points: [{ id: "p0", x: 0, z: 0, mode: "corner" }], segments: [] };
  const state = {
    planePoints: [] as Array<{ x: number; z: number }>,
  };

  function Host() {
    const [profile, setProfile] = useState<SketchProfile>(initial);
    const [activePointId, setActivePointId] = useState<string | null>("p0");
    const [selected, setSelected] = useState<SketchSelection>(null);

    return h(SketchWorkspace, {
      profile,
      referenceShapes: [],
      tool: "line" as SketchTool,
      activePointId,
      selected,
      measurement: null,
      pendingMeasurementStart: null,
      initialSnap: 1,
      initialWorkspace: options.workspace ?? DEFAULT_WORKPLANE_WORKSPACE,
      onOperationChange: () => {},
      // A sweep has a list beside the switch: which edge runs along the path.
      operation: "sweep" as const,
      onSweepAnchorChange: () => {},
      onPlanePoint: (pt: { x: number; z: number }) => {
        state.planePoints.push(pt);
        const newId = `p${profile.points.length + 1}`;
        setProfile((prev) => ({ ...prev, points: [...prev.points, { id: newId, x: pt.x, z: pt.z, mode: "corner" }] }));
        setActivePointId(newId);
      },
      onAddPrimitive: () => {},
      onPointPress: (id: string) => setSelected({ kind: "point", id }),
      onSelectSegment: () => {},
      onSelectMany: () => {},
      onToggleSelect: () => {},
      onSelectImage: () => {},
      onUpdateImage: () => {},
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
      onFinishLine: () => setActivePointId(null),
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
  return { host, state, svg };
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

describe("Audit gp35-60 follow-up 2: panning the view keeps a typed line length", () => {
  it.each([
    { label: "middle mouse button", init: { button: 1, buttons: 4 }, scheme: "layerling" as const },
    { label: "Ctrl + left button", init: { button: 0, buttons: 1, ctrlKey: true }, scheme: "layerling" as const },
    { label: "right button in slicer scheme", init: { button: 2, buttons: 2 }, scheme: "slicer" as const },
  ])("panning with $label while typing a line length keeps the field, its value, and commits on Enter", ({ init, scheme }) => {
    const ctx = mountDrawing({ workspace: { ...DEFAULT_WORKPLANE_WORKSPACE, mouseScheme: scheme } });

    firePointer(ctx.svg(), "pointermove", 50, 0, { buttons: 0 });
    act(() => { window.dispatchEvent(new KeyboardEvent("keydown", { key: "4", bubbles: true, cancelable: true })); });
    const lengthInput = ctx.host.querySelector<HTMLInputElement>(".sketch-typed-line input")!;
    expect(lengthInput).not.toBeNull();
    typeInto(lengthInput, "40");
    expect(document.activeElement).toBe(lengthInput);

    const viewBefore = ctx.svg().getAttribute("viewBox");
    firePointer(ctx.svg(), "pointerdown", 60, 20, init);
    firePointer(ctx.svg(), "pointermove", 20, 40, { button: -1, buttons: init.buttons, ctrlKey: init.ctrlKey });
    firePointer(ctx.svg(), "pointerup", 20, 40, { button: init.button, buttons: 0, ctrlKey: init.ctrlKey });

    expect(ctx.svg().getAttribute("viewBox")).not.toBe(viewBefore);
    expect(ctx.state.planePoints).toHaveLength(0);
    const stillOpen = ctx.host.querySelector<HTMLInputElement>(".sketch-typed-line input");
    expect(stillOpen).not.toBeNull();
    expect(stillOpen!.value).toBe("40");
    expect(document.activeElement).toBe(stillOpen);

    act(() => { stillOpen!.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true })); });
    expect(ctx.state.planePoints).toHaveLength(1);
    expect(ctx.state.planePoints[0].x).toBeCloseTo(40, 5);
    expect(ctx.state.planePoints[0].z).toBeCloseTo(0, 5);
  });

  it("control: a plain left click still dismisses the typed-line fields and places a point, and middle pan still blurs a non-text select", () => {
    const ctx = mountDrawing();

    const select = ctx.host.querySelector<HTMLSelectElement>(".sketch-mode-badge select")!;
    select.focus();
    expect(document.activeElement).toBe(select);
    firePointer(ctx.svg(), "pointerdown", 60, 20, { button: 1, buttons: 4 });
    expect(document.activeElement).not.toBe(select);
    firePointer(ctx.svg(), "pointerup", 60, 20, { button: 1, buttons: 0 });

    firePointer(ctx.svg(), "pointermove", 50, 0, { buttons: 0 });
    act(() => { window.dispatchEvent(new KeyboardEvent("keydown", { key: "4", bubbles: true, cancelable: true })); });
    expect(ctx.host.querySelector(".sketch-typed-line input")).not.toBeNull();
    firePointer(ctx.svg(), "pointerdown", 30, 20, { button: 0, buttons: 1 });
    firePointer(ctx.svg(), "pointerup", 30, 20, { button: 0, buttons: 0 });
    expect(ctx.host.querySelector(".sketch-typed-line")).toBeNull();
    expect(ctx.state.planePoints).toEqual([{ x: 30, z: 20 }]);
  });
});
