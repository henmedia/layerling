// @vitest-environment jsdom
import { act, createElement as h } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { SketchWorkspace } from "@/components/SketchWorkspace";
import { escapeWasHandled } from "@/lib/escapeHandled";
import type { SketchProfile } from "@/types/layerling";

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

describe("SketchWorkspace ends active drags cleanly on blur, pagehide, Escape, and button-up move", () => {
  const profile = {
    points: [{ id: "a", x: 0, z: 0 }, { id: "b", x: 10, z: 0 }, { id: "c", x: 10, z: 10 }],
    segments: [{ id: "s1", startId: "a", endId: "b" }, { id: "s2", startId: "b", endId: "c" }],
  } as unknown as SketchProfile;
  let cleanup: (() => void) | null = null;

  afterEach(() => {
    cleanup?.();
    cleanup = null;
  });

  function mount(tool: "select" | "freehand" = "select") {
    const onMovePoint = vi.fn();
    const onFreehandStroke = vi.fn();
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    const props = {
      profile, referenceShapes: [], tool, activePointId: null, selected: tool === "select" ? { kind: "point", id: "b" } : null,
      measurement: null, pendingMeasurementStart: null,
      onAddPrimitive: vi.fn(), onSelectMany: vi.fn(), onSelectImage: vi.fn(), onDeleteImage: vi.fn(), onMovePoint, onFreehandStroke,
      onInsertPoint: vi.fn(), onSetPointMode: vi.fn(), onClearMeasurement: vi.fn(), onMeasureTool: vi.fn(),
      onPointPress: vi.fn(), onSelectSegment: vi.fn(), onToggleSelect: vi.fn(), onDeletePoint: vi.fn(), onDeleteSegment: vi.fn(),
    };
    act(() => root.render(h(SketchWorkspace, props as never)));
    cleanup = () => {
      act(() => root.unmount());
      host.remove();
    };
    return { host, onMovePoint, onFreehandStroke };
  }

  const fire = (element: EventTarget, type: string, init: PointerEventInit) => act(() => {
    element.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, button: 0, buttons: 1, pointerType: "mouse", pointerId: 1, ...init }));
  });

  it.each(["blur", "pagehide", "Escape"] as const)(
    "cancels a point drag on %s so neither move nor pointerup commits it",
    (trigger) => {
      const { host, onMovePoint } = mount("select");
      const svg = host.querySelector("svg.sketch-plate")!;
      const point = host.querySelector('.sketch-points [data-sketch-entity="point"][data-point-id="b"]')
        ?? host.querySelectorAll('.sketch-points [data-sketch-entity="point"]')[1];
      fire(point, "pointerdown", { clientX: 10, clientY: 0 });
      fire(svg, "pointermove", { clientX: 10, clientY: 20 });

      if (trigger === "blur") {
        act(() => { window.dispatchEvent(new Event("blur")); });
      } else if (trigger === "pagehide") {
        act(() => { window.dispatchEvent(new Event("pagehide")); });
      } else if (trigger === "Escape") {
        const esc = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
        act(() => { window.dispatchEvent(esc); });
        expect(escapeWasHandled(esc)).toBe(true);
      }

      fire(svg, "pointermove", { clientX: 50, clientY: 60, buttons: 0 });
      fire(svg, "pointerup", { clientX: 50, clientY: 60, buttons: 0 });
      expect(onMovePoint).not.toHaveBeenCalled();
    },
  );

  it.each(["blur", "pagehide", "Escape"] as const)(
    "cancels a freehand stroke on %s so pointerup does not commit it",
    (trigger) => {
      const { host, onFreehandStroke } = mount("freehand");
      const svg = host.querySelector("svg.sketch-plate")!;
      fire(svg, "pointerdown", { clientX: 10, clientY: 10 });
      fire(svg, "pointermove", { clientX: 25, clientY: 25 });

      if (trigger === "blur") {
        act(() => { window.dispatchEvent(new Event("blur")); });
      } else if (trigger === "pagehide") {
        act(() => { window.dispatchEvent(new Event("pagehide")); });
      } else if (trigger === "Escape") {
        const esc = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
        act(() => { window.dispatchEvent(esc); });
        expect(escapeWasHandled(esc)).toBe(true);
      }

      fire(svg, "pointerup", { clientX: 40, clientY: 40, buttons: 0 });
      expect(onFreehandStroke).not.toHaveBeenCalled();
    },
  );

  it("keeps a point drag alive and commits it when pointerdown and pointermove report buttons 0 (Mac trackpad, #2838)", () => {
    const { host, onMovePoint } = mount("select");
    const svg = host.querySelector("svg.sketch-plate")!;
    const point = host.querySelector('.sketch-points [data-sketch-entity="point"][data-point-id="b"]')
      ?? host.querySelectorAll('.sketch-points [data-sketch-entity="point"]')[1];
    fire(point, "pointerdown", { clientX: 10, clientY: 0, buttons: 0 });
    fire(svg, "pointermove", { clientX: 10, clientY: 20, buttons: 0 });
    fire(svg, "pointermove", { clientX: 30, clientY: 40, buttons: 0 });
    fire(svg, "pointerup", { clientX: 30, clientY: 40, buttons: 0 });
    expect(onMovePoint).toHaveBeenCalled();
  });

  it("keeps a freehand stroke alive and commits it when pointerdown and pointermove report buttons 0 (Mac trackpad, #2838)", () => {
    const { host, onFreehandStroke } = mount("freehand");
    const svg = host.querySelector("svg.sketch-plate")!;
    fire(svg, "pointerdown", { clientX: 10, clientY: 10, buttons: 0 });
    fire(svg, "pointermove", { clientX: 25, clientY: 25, buttons: 0 });
    fire(svg, "pointermove", { clientX: 40, clientY: 40, buttons: 0 });
    fire(svg, "pointerup", { clientX: 40, clientY: 40, buttons: 0 });
    expect(onFreehandStroke).toHaveBeenCalled();
  });
  // A move whose started button is up means the release was lost (let go outside the window) or came as a
  // chorded move: the drag ends as that release would have ended it, as in the 3D view (review of gp14-08).
  const pressPoint = (host: HTMLElement) => host.querySelector('.sketch-points [data-sketch-entity="point"][data-point-id="b"]')
    ?? host.querySelectorAll('.sketch-points [data-sketch-entity="point"]')[1];

  it("finishes a point drag on a move without the button (pointerup lost outside the window) and keeps the move", () => {
    const { host, onMovePoint } = mount("select");
    const svg = host.querySelector("svg.sketch-plate")!;
    fire(pressPoint(host), "pointerdown", { clientX: 10, clientY: 0 });
    fire(svg, "pointermove", { clientX: 10, clientY: 20 });
    fire(svg, "pointermove", { clientX: 10, clientY: 40, buttons: 0 });
    expect(onMovePoint).toHaveBeenCalledTimes(1);
    fire(svg, "pointermove", { clientX: 50, clientY: 60, buttons: 0 });
    fire(svg, "pointerup", { clientX: 50, clientY: 60, buttons: 0 });
    expect(onMovePoint).toHaveBeenCalledTimes(1);
  });

  it("finishes a point drag on a chorded release (left let go while right is held, move with buttons 2)", () => {
    const { host, onMovePoint } = mount("select");
    const svg = host.querySelector("svg.sketch-plate")!;
    fire(pressPoint(host), "pointerdown", { clientX: 10, clientY: 0 });
    fire(svg, "pointermove", { clientX: 10, clientY: 20 });
    fire(svg, "pointermove", { clientX: 10, clientY: 30, button: 2, buttons: 3 });
    fire(svg, "pointermove", { clientX: 10, clientY: 40, button: 0, buttons: 2 });
    fire(svg, "pointerup", { clientX: 10, clientY: 40, button: 2, buttons: 0 });
    expect(onMovePoint).toHaveBeenCalledTimes(1);
  });

  it("keeps a freehand stroke on a move without the button and does not draw it twice on a later pointerup", () => {
    const { host, onFreehandStroke } = mount("freehand");
    const svg = host.querySelector("svg.sketch-plate")!;
    fire(svg, "pointerdown", { clientX: 10, clientY: 10 });
    fire(svg, "pointermove", { clientX: 25, clientY: 25 });
    fire(svg, "pointermove", { clientX: 35, clientY: 35, buttons: 0 });
    expect(onFreehandStroke).toHaveBeenCalledTimes(1);
    fire(svg, "pointerup", { clientX: 40, clientY: 40, buttons: 0 });
    expect(onFreehandStroke).toHaveBeenCalledTimes(1);
  });
});
