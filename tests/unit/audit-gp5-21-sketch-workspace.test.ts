// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { SketchWorkspace, type SketchSelection, type SketchTool } from "@/components/SketchWorkspace";
import type { SketchProfile } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

beforeAll(() => {
  if (typeof globalThis.ResizeObserver === "undefined") {
    globalThis.ResizeObserver = class {
      observe() {}
      unobserve() {}
      disconnect() {}
    };
  }
  if (typeof SVGSVGElement !== "undefined") {
    if (!SVGSVGElement.prototype.createSVGPoint) {
      SVGSVGElement.prototype.createSVGPoint = function () {
        return {
          x: 0,
          y: 0,
          matrixTransform() {
            return { x: this.x, y: this.y };
          },
        } as unknown as DOMPoint;
      };
    }
    if (!SVGSVGElement.prototype.getScreenCTM) {
      SVGSVGElement.prototype.getScreenCTM = function () {
        return {
          a: 1, b: 0, c: 0, d: 1, e: 0, f: 0,
          inverse() { return this; },
        } as unknown as DOMMatrix;
      };
    }
  }
});

let root: Root | null = null;
let host: HTMLElement | null = null;

afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
});

const squareProfile: SketchProfile = {
  points: [
    { id: "p1", x: 0, z: 0, mode: "corner" },
    { id: "p2", x: 20, z: 0, mode: "corner" },
    { id: "p3", x: 20, z: 20, mode: "corner" },
    { id: "p4", x: 0, z: 20, mode: "corner" },
  ],
  segments: [
    { id: "s1", startId: "p1", endId: "p2", kind: "line" },
    { id: "s2", startId: "p2", endId: "p3", kind: "line" },
    { id: "s3", startId: "p3", endId: "p4", kind: "line" },
    { id: "s4", startId: "p4", endId: "p1", kind: "line" },
  ],
};

function makeProps(overrides: Partial<Parameters<typeof SketchWorkspace>[0]> = {}): Parameters<typeof SketchWorkspace>[0] {
  return {
    profile: squareProfile,
    referenceShapes: [],
    tool: "select" as SketchTool,
    activePointId: null,
    selected: null as SketchSelection,
    measurement: null,
    pendingMeasurementStart: null,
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
    ...overrides,
  };
}

function mountWorkspace(props: Parameters<typeof SketchWorkspace>[0]) {
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => root!.render(createElement(SketchWorkspace, props)));
  return host;
}

describe("audit gp5-21: SketchWorkspace pointer buttons and box-size editor cleanup", () => {
  it("ignores right-click on segments and points with erase and refine tools", () => {
    const onDeleteSegment = vi.fn();
    const onDeletePoint = vi.fn();
    const container = mountWorkspace(makeProps({ tool: "erase", onDeleteSegment, onDeletePoint }));

    const segmentEl = container.querySelector('[data-segment-id="s1"]')!;
    const pointEl = container.querySelector('[data-sketch-entity="point"]')!;
    expect(segmentEl).toBeTruthy();
    expect(pointEl).toBeTruthy();

    act(() => {
      segmentEl.dispatchEvent(new MouseEvent("pointerdown", { bubbles: true, cancelable: true, button: 2 }));
      pointEl.dispatchEvent(new MouseEvent("pointerdown", { bubbles: true, cancelable: true, button: 2 }));
    });
    expect(onDeleteSegment).not.toHaveBeenCalled();
    expect(onDeletePoint).not.toHaveBeenCalled();

    // Left-click still deletes.
    act(() => {
      segmentEl.dispatchEvent(new MouseEvent("pointerdown", { bubbles: true, cancelable: true, button: 0 }));
      pointEl.dispatchEvent(new MouseEvent("pointerdown", { bubbles: true, cancelable: true, button: 0 }));
    });
    expect(onDeleteSegment).toHaveBeenCalledTimes(1);
    expect(onDeletePoint).toHaveBeenCalledTimes(1);

    // Also in refine tool, right-click on a point must not delete it.
    onDeletePoint.mockClear();
    act(() => root!.render(createElement(SketchWorkspace, makeProps({ tool: "refine", onDeleteSegment, onDeletePoint }))));
    const refinePointEl = container.querySelector('[data-sketch-entity="point"]')!;
    act(() => {
      refinePointEl.dispatchEvent(new MouseEvent("pointerdown", { bubbles: true, cancelable: true, button: 2 }));
    });
    expect(onDeletePoint).not.toHaveBeenCalled();
  });

  it("closes the multi-selection box-size input when selection or tool changes", () => {
    const selectionA: SketchSelection = {
      kind: "multiple",
      pointIds: ["p1", "p2", "p3", "p4"],
      segmentIds: ["s1", "s2", "s3", "s4"],
    };
    const props = makeProps({ tool: "select", selected: selectionA });
    const container = mountWorkspace(props);

    const pill = container.querySelector(".sketch-geometry-dimension.clickable")!;
    expect(pill).toBeTruthy();
    act(() => {
      pill.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
    });
    expect(container.querySelector("input.sketch-dimension-input")).toBeTruthy();

    // Changing selection clears the open box-size editor.
    act(() => root!.render(createElement(SketchWorkspace, makeProps({ tool: "select", selected: null }))));
    expect(container.querySelector("input.sketch-dimension-input")).toBeNull();

    // Reopen and switch tool: must also close.
    act(() => root!.render(createElement(SketchWorkspace, makeProps({ tool: "select", selected: selectionA }))));
    const pill2 = container.querySelector(".sketch-geometry-dimension.clickable")!;
    act(() => {
      pill2.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
    });
    expect(container.querySelector("input.sketch-dimension-input")).toBeTruthy();
    act(() => root!.render(createElement(SketchWorkspace, makeProps({ tool: "line", selected: selectionA }))));
    expect(container.querySelector("input.sketch-dimension-input")).toBeNull();
  });
});
