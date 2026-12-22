// @vitest-environment jsdom
import { act, createElement as h } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { SketchWorkspace } from "@/components/SketchWorkspace";
import type { SketchProfile } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let spaceMouseCommandHandler: ((id: string) => void) | null = null;
vi.mock("@/lib/spaceMouseConnection", () => ({
  startSpaceMouseDriver: () => {},
  registerSpaceMouseDriverView: () => () => {},
  spaceMouseDriverMotion: () => null,
  onSpaceMouseDriverCommand: (handler: (id: string) => void) => {
    spaceMouseCommandHandler = handler;
    return () => {
      if (spaceMouseCommandHandler === handler) spaceMouseCommandHandler = null;
    };
  },
}));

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

const offsetRectProfile: SketchProfile = {
  points: [
    { id: "p1", x: 50, z: 50 },
    { id: "p2", x: 60, z: 50 },
    { id: "p3", x: 60, z: 60 },
    { id: "p4", x: 50, z: 60 },
  ],
  segments: [
    { id: "s1", startId: "p1", endId: "p2", kind: "line" },
    { id: "s2", startId: "p2", endId: "p3", kind: "line" },
    { id: "s3", startId: "p3", endId: "p4", kind: "line" },
    { id: "s4", startId: "p4", endId: "p1", kind: "line" },
  ],
};

describe("Audit gp31-02: sketch presentation locks snap menu and 3D mouse fit", () => {
  let cleanup: (() => void) | null = null;

  afterEach(() => {
    cleanup?.();
    cleanup = null;
  });

  function mount(presentation: boolean) {
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    const makeProps = (pres: boolean) => ({
      profile: offsetRectProfile,
      presentation: pres,
      referenceShapes: [],
      tool: "select" as const,
      activePointId: null,
      selected: { kind: "multiple" as const, pointIds: ["p1", "p2", "p3", "p4"], segmentIds: ["s1", "s2", "s3", "s4"], imageIds: [] },
      measurement: null,
      pendingMeasurementStart: null,
      initialSnap: 1 as const,
      onPlanePoint: vi.fn(),
      onAddPrimitive: vi.fn(),
      onPointPress: vi.fn(),
      onSelectSegment: vi.fn(),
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
      onInsertPoint: vi.fn(),
      onSetPointMode: vi.fn(),
      onClearMeasurement: vi.fn(),
      onMeasureTool: vi.fn(),
    });
    act(() => root.render(h(SketchWorkspace, makeProps(presentation) as never)));
    cleanup = () => {
      act(() => root.unmount());
      host.remove();
    };
    return {
      host,
      setPresentation: (pres: boolean) => act(() => root.render(h(SketchWorkspace, makeProps(pres) as never))),
    };
  }

  const middleClick = (el: EventTarget) => act(() => {
    el.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, cancelable: true, button: 1, buttons: 4, pointerType: "mouse", pointerId: 2, clientX: 50, clientY: 50 }));
    el.dispatchEvent(new PointerEvent("pointerup", { bubbles: true, cancelable: true, button: 1, buttons: 0, pointerType: "mouse", pointerId: 2, clientX: 50, clientY: 50 }));
  });

  it("blocks middle-click snap menu in presentation and closes an already-open snap menu on entering presentation", () => {
    const { host, setPresentation } = mount(false);
    const svg = host.querySelector("svg.sketch-plate")!;

    // Normal mode: middle click opens snap menu.
    middleClick(svg);
    expect(document.querySelector(".snap-menu-at-pointer")).not.toBeNull();

    // Entering presentation closes the open snap menu.
    setPresentation(true);
    expect(document.querySelector(".snap-menu-at-pointer")).toBeNull();

    // Middle click inside presentation must not reopen it.
    middleClick(svg);
    expect(document.querySelector(".snap-menu-at-pointer")).toBeNull();
  });

  it("frames the whole sketch on 3D mouse view-fit in presentation instead of zooming to the hidden selection", () => {
    const { host, setPresentation } = mount(false);
    const svg = host.querySelector("svg.sketch-plate")!;
    const defaultViewBox = svg.getAttribute("viewBox");

    // Outside presentation, view-fit zooms to the offset selection at (55, 55).
    act(() => { spaceMouseCommandHandler?.("view-fit"); });
    const focusedViewBox = svg.getAttribute("viewBox");
    expect(focusedViewBox).not.toBe(defaultViewBox);

    // In presentation, view-fit resets to the whole drawing rather than framing the hidden selection.
    setPresentation(true);
    act(() => { spaceMouseCommandHandler?.("view-fit"); });
    expect(svg.getAttribute("viewBox")).toBe(defaultViewBox);
  });
});
