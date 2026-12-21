// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { SketchWorkspace, type SketchSelection, type SketchTool } from "@/components/SketchWorkspace";
import { setLengthUnit } from "@/lib/measurementUnits";
import { sketchCornerAt } from "@/lib/sketchAngles";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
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
        return { x: 0, y: 0, matrixTransform() { return { x: this.x, y: this.y }; } } as unknown as DOMPoint;
      };
    }
    if (!SVGSVGElement.prototype.getScreenCTM) {
      SVGSVGElement.prototype.getScreenCTM = function () {
        return { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0, inverse() { return this; } } as unknown as DOMMatrix;
      };
    }
  }
});

let root: Root | null = null;
let host: HTMLElement | null = null;

beforeEach(() => setLengthUnit(DEFAULT_WORKPLANE_WORKSPACE));
afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
});

function setInput(input: HTMLInputElement, value: string) {
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

// Corner p1 has interior angle atan2(10, 5) ≈ 63.4349488°, formatted as "63.4" in the pill input.
const angledProfile: SketchProfile = {
  points: [
    { id: "p0", x: 0, z: 0, mode: "corner" },
    { id: "p1", x: 10, z: 0, mode: "corner" },
    { id: "p2", x: 5, z: 10, mode: "corner" },
  ],
  segments: [
    { id: "s0", startId: "p0", endId: "p1", kind: "line" },
    { id: "s1", startId: "p1", endId: "p2", kind: "line" },
  ],
};

function makeProps(overrides: Partial<Parameters<typeof SketchWorkspace>[0]> = {}): Parameters<typeof SketchWorkspace>[0] {
  return {
    profile: angledProfile,
    referenceShapes: [],
    tool: "select" as SketchTool,
    activePointId: null,
    selected: { kind: "point", id: "p1" } as SketchSelection,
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

describe("Audit gp19-13: SketchWorkspace angle edit-flag guard", () => {
  it("skips untouched blur and Enter without rounding the corner angle, and commits typed values", () => {
    const onTransformPoints = vi.fn();
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
    act(() => root!.render(createElement(SketchWorkspace, makeProps({ onTransformPoints }))));

    const pill = host.querySelector<SVGGElement>(".sketch-corner-angle .sketch-dimension-pill.clickable")!;
    expect(pill).toBeTruthy();

    // Untouched blur
    act(() => { pill.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true })); });
    const inputBlur = host.querySelector<HTMLInputElement>("input.sketch-dimension-input")!;
    expect(inputBlur.value).toBe("63.4");
    act(() => inputBlur.blur());
    expect(onTransformPoints).not.toHaveBeenCalled();

    // Untouched Enter
    act(() => { pill.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true })); });
    const inputEnter = host.querySelector<HTMLInputElement>("input.sketch-dimension-input")!;
    expect(inputEnter.value).toBe("63.4");
    act(() => {
      inputEnter.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
    });
    expect(onTransformPoints).not.toHaveBeenCalled();

    // Typed angle commits
    act(() => { pill.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true })); });
    const inputTyped = host.querySelector<HTMLInputElement>("input.sketch-dimension-input")!;
    setInput(inputTyped, "60");
    act(() => {
      inputTyped.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
    });
    expect(onTransformPoints).toHaveBeenCalledTimes(1);
    const updatedPoints = onTransformPoints.mock.calls[0][0] as SketchProfile["points"];
    const nextCorner = sketchCornerAt({ ...angledProfile, points: updatedPoints }, "p1")!;
    expect(nextCorner.degrees).toBeCloseTo(60, 5);
  });
});
