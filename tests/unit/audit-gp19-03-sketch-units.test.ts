// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { SketchImageRange, SketchWorkspace, type SketchSelection, type SketchTool } from "@/components/SketchWorkspace";
import { setLengthUnit } from "@/lib/measurementUnits";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { SketchProfile, WorkplaneWorkspaceSettings } from "@/types/layerling";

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

beforeEach(() => {
  setLengthUnit(DEFAULT_WORKPLANE_WORKSPACE);
});
afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
  setLengthUnit(DEFAULT_WORKPLANE_WORKSPACE);
});

function mount(element: ReturnType<typeof createElement>) {
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => root!.render(element));
  return { host, root: root! };
}

function setInput(input: HTMLInputElement, value: string) {
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

function ws(
  units: WorkplaneWorkspaceSettings["units"],
  scale: WorkplaneWorkspaceSettings["scale"],
  inchFormat: WorkplaneWorkspaceSettings["inchFormat"] = "fraction",
): WorkplaneWorkspaceSettings {
  return { ...DEFAULT_WORKPLANE_WORKSPACE, units, scale, inchFormat, accuracy: 2 };
}

const tenMmSquare: SketchProfile = {
  points: [
    { id: "p1", x: 0, z: 0, mode: "corner" },
    { id: "p2", x: 10, z: 0, mode: "corner" },
    { id: "p3", x: 10, z: 10, mode: "corner" },
    { id: "p4", x: 0, z: 10, mode: "corner" },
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
    profile: tenMmSquare,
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

describe("Audit gp19-03: SketchWorkspace unit sync and edit-flag commit rule", () => {
  it("SketchImageRange re-formats when global length unit changes, skips untouched blur/Enter, and commits re-typed text", () => {
    const onChange = vi.fn();
    const { host: el, root: r } = mount(createElement(SketchImageRange, {
      label: "Width",
      value: 25.4,
      min: 0.5,
      max: 200,
      accuracy: 2,
      onChange,
    }));
    const input = el.querySelector<HTMLInputElement>('input[type="text"]')!;
    expect(input.value).toBe("25.40");

    const decInches = ws("Imperial", "1:1 (inches)", "decimal");
    setLengthUnit(decInches);
    act(() => r.render(createElement(SketchImageRange, {
      label: "Width",
      value: 25.4,
      min: 0.5,
      max: 200,
      accuracy: 2,
      onChange,
    })));
    expect(input.value).toBe("1.00");

    const studs = ws("Bricks", "1:1 (studs)");
    setLengthUnit(studs);
    act(() => r.render(createElement(SketchImageRange, {
      label: "Width",
      value: 16,
      min: 0.5,
      max: 200,
      accuracy: 2,
      onChange,
    })));
    expect(input.value).toBe("2.00");

    const fracInches = ws("Imperial", "1:1 (inches)", "fraction");
    setLengthUnit(fracInches);
    act(() => r.render(createElement(SketchImageRange, {
      label: "Width",
      value: 10,
      min: 0.5,
      max: 200,
      accuracy: 2,
      onChange,
    })));
    expect(input.value).toBe("25/64");
    onChange.mockClear();

    act(() => input.focus());
    act(() => input.blur());
    expect(onChange).not.toHaveBeenCalled();

    act(() => input.focus());
    act(() => {
      input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
    });
    expect(onChange).not.toHaveBeenCalled();

    act(() => input.focus());
    setInput(input, "1");
    setInput(input, "25/64");
    act(() => input.blur());
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange.mock.calls[0][0]).toBeCloseTo(9.921875, 6);

    onChange.mockClear();
    act(() => input.focus());
    setInput(input, "25/64");
    act(() => input.blur());
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange.mock.calls[0][0]).toBeCloseTo(9.921875, 6);

    onChange.mockClear();
    act(() => input.focus());
    setInput(input, "1/2");
    act(() => input.blur());
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange.mock.calls[0][0]).toBeCloseTo(12.7, 6);
  });

  it("resets corner dialog draft when workspace scale changes from mm to cm", () => {
    const onApplyFillet = vi.fn();
    const { host: el, root: r } = mount(createElement(SketchWorkspace, makeProps({
      initialWorkspace: DEFAULT_WORKPLANE_WORKSPACE,
      selected: { kind: "point", id: "p2" },
      cornerDialog: "fillet",
      onApplyFillet,
    })));
    const cornerInput = el.querySelector<HTMLInputElement>("input.sketch-corner-input")!;
    expect(cornerInput).toBeTruthy();
    setInput(cornerInput, "4");
    expect(cornerInput.value).toBe("4");

    act(() => r.render(createElement(SketchWorkspace, makeProps({
      initialWorkspace: ws("Metric (Default)", "1:10 (centimeters)"),
      selected: { kind: "point", id: "p2" },
      cornerDialog: "fillet",
      onApplyFillet,
    }))));
    expect(el.querySelector<HTMLInputElement>("input.sketch-corner-input")!.value).not.toBe("4");
  });

  it("skips untouched blur/Enter and commits re-typed point coordinates in fractional inches", () => {
    const onMovePoint = vi.fn();
    const fracInches = ws("Imperial", "1:1 (inches)", "fraction");
    const { host: el } = mount(createElement(SketchWorkspace, makeProps({
      initialWorkspace: fracInches,
      selected: { kind: "point", id: "p2" },
      onMovePoint,
    })));
    const xInput = el.querySelector<HTMLInputElement>(".sketch-point-position input")!;
    expect(xInput.value).toBe("25/64");

    act(() => xInput.focus());
    act(() => xInput.blur());
    expect(onMovePoint).not.toHaveBeenCalled();

    act(() => xInput.focus());
    act(() => {
      xInput.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
    });
    expect(onMovePoint).not.toHaveBeenCalled();

    act(() => xInput.focus());
    setInput(xInput, "1");
    setInput(xInput, "25/64");
    act(() => xInput.blur());
    expect(onMovePoint).toHaveBeenCalledTimes(1);
    expect(onMovePoint.mock.calls[0][1].x).toBeCloseTo(9.921875, 6);

    onMovePoint.mockClear();
    act(() => xInput.focus());
    setInput(xInput, "25/64");
    act(() => xInput.blur());
    expect(onMovePoint).toHaveBeenCalledTimes(1);
    expect(onMovePoint.mock.calls[0][1].x).toBeCloseTo(9.921875, 6);
  });

  it("skips untouched Enter/blur and commits re-typed line length in fractional inches", () => {
    const onTransformPoints = vi.fn();
    const fracInches = ws("Imperial", "1:1 (inches)", "fraction");
    const { host: el } = mount(createElement(SketchWorkspace, makeProps({
      initialWorkspace: fracInches,
      selected: { kind: "segment", id: "s1" },
      onTransformPoints,
    })));
    const pill = el.querySelector<SVGGElement>(".sketch-dimension-pill.clickable")!;
    expect(pill).toBeTruthy();

    act(() => { pill.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true })); });
    const dimInput = el.querySelector<HTMLInputElement>("input.sketch-dimension-input")!;
    expect(dimInput.value).toBe("25/64");
    act(() => {
      dimInput.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
    });
    expect(onTransformPoints).not.toHaveBeenCalled();

    act(() => { pill.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true })); });
    const dimInputBlur = el.querySelector<HTMLInputElement>("input.sketch-dimension-input")!;
    act(() => dimInputBlur.blur());
    expect(onTransformPoints).not.toHaveBeenCalled();

    act(() => { pill.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true })); });
    const dimInput2 = el.querySelector<HTMLInputElement>("input.sketch-dimension-input")!;
    setInput(dimInput2, "1");
    setInput(dimInput2, "25/64");
    act(() => dimInput2.blur());
    expect(onTransformPoints).toHaveBeenCalledTimes(1);
    const retypedPoints = onTransformPoints.mock.calls[0][0] as SketchProfile["points"];
    const rp1 = retypedPoints.find((p) => p.id === "p1")!;
    const rp2 = retypedPoints.find((p) => p.id === "p2")!;
    expect(Math.hypot(rp2.x - rp1.x, rp2.z - rp1.z)).toBeCloseTo(9.921875, 6);

    onTransformPoints.mockClear();
    act(() => { pill.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true })); });
    const dimInputSame = el.querySelector<HTMLInputElement>("input.sketch-dimension-input")!;
    setInput(dimInputSame, "25/64");
    act(() => {
      dimInputSame.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
    });
    expect(onTransformPoints).toHaveBeenCalledTimes(1);
    const samePoints = onTransformPoints.mock.calls[0][0] as SketchProfile["points"];
    const sp1 = samePoints.find((p) => p.id === "p1")!;
    const sp2 = samePoints.find((p) => p.id === "p2")!;
    expect(Math.hypot(sp2.x - sp1.x, sp2.z - sp1.z)).toBeCloseTo(9.921875, 6);

    onTransformPoints.mockClear();
    act(() => { pill.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true })); });
    const dimInput3 = el.querySelector<HTMLInputElement>("input.sketch-dimension-input")!;
    setInput(dimInput3, "1/2");
    act(() => {
      dimInput3.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
    });
    expect(onTransformPoints).toHaveBeenCalledTimes(1);
    const updatedPoints = onTransformPoints.mock.calls[0][0] as SketchProfile["points"];
    const p1 = updatedPoints.find((p) => p.id === "p1")!;
    const p2 = updatedPoints.find((p) => p.id === "p2")!;
    expect(Math.hypot(p2.x - p1.x, p2.z - p1.z)).toBeCloseTo(12.7, 6);
  });

  it("skips untouched Enter/blur and commits re-typed multi-selection box size in fractional inches", () => {
    const onTransformPoints = vi.fn();
    const fracInches = ws("Imperial", "1:1 (inches)", "fraction");
    const selection: SketchSelection = {
      kind: "multiple",
      pointIds: ["p1", "p2", "p3", "p4"],
      segmentIds: ["s1", "s2", "s3", "s4"],
    };
    const { host: el } = mount(createElement(SketchWorkspace, makeProps({
      initialWorkspace: fracInches,
      selected: selection,
      onTransformPoints,
    })));
    const boxPill = el.querySelector<SVGGElement>(".sketch-geometry-dimension.clickable")!;
    expect(boxPill).toBeTruthy();
    act(() => { boxPill.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true })); });
    const dimInput = el.querySelector<HTMLInputElement>("input.sketch-dimension-input")!;
    expect(dimInput.value).toBe("25/64");
    act(() => {
      dimInput.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
    });
    expect(onTransformPoints).not.toHaveBeenCalled();

    act(() => { boxPill.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true })); });
    const dimInputBlur = el.querySelector<HTMLInputElement>("input.sketch-dimension-input")!;
    act(() => dimInputBlur.blur());
    expect(onTransformPoints).not.toHaveBeenCalled();

    act(() => { boxPill.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true })); });
    const dimInput2 = el.querySelector<HTMLInputElement>("input.sketch-dimension-input")!;
    setInput(dimInput2, "1");
    setInput(dimInput2, "25/64");
    act(() => {
      dimInput2.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
    });
    expect(onTransformPoints).toHaveBeenCalledTimes(1);
    const retypedPoints = onTransformPoints.mock.calls[0][0] as SketchProfile["points"];
    const rxs = retypedPoints.map((p) => p.x);
    expect(Math.max(...rxs) - Math.min(...rxs)).toBeCloseTo(9.921875, 6);

    onTransformPoints.mockClear();
    act(() => { boxPill.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true })); });
    const dimInputSame = el.querySelector<HTMLInputElement>("input.sketch-dimension-input")!;
    setInput(dimInputSame, "25/64");
    act(() => dimInputSame.blur());
    expect(onTransformPoints).toHaveBeenCalledTimes(1);
    const samePoints = onTransformPoints.mock.calls[0][0] as SketchProfile["points"];
    const sxs = samePoints.map((p) => p.x);
    expect(Math.max(...sxs) - Math.min(...sxs)).toBeCloseTo(9.921875, 6);
  });

  it("updates SketchImageInspector calibration draft when workspace scale changes", () => {
    const profileWithImage: SketchProfile = {
      ...tenMmSquare,
      images: [{
        id: "img1",
        name: "ref.png",
        dataUrl: "data:image/png;base64,AA==",
        x: 0,
        z: 0,
        width: 100,
        depth: 100,
        rotation: 0,
        opacity: 0.5,
      }],
    };
    const { host: el, root: r } = mount(createElement(SketchWorkspace, makeProps({
      profile: profileWithImage,
      initialWorkspace: DEFAULT_WORKPLANE_WORKSPACE,
      selected: { kind: "image", id: "img1" },
    })));
    const calibrateBtn = Array.from(el.querySelectorAll<HTMLButtonElement>(".sketch-image-inspector button"))
      .find((btn) => btn.textContent?.toLowerCase().includes("calibrat") || btn.textContent?.toLowerCase().includes("scale"));
    expect(calibrateBtn).toBeTruthy();
    act(() => calibrateBtn!.click());

    const imgEl = el.querySelector("image.calibrating")!;
    expect(imgEl).toBeTruthy();
    act(() => {
      imgEl.dispatchEvent(new MouseEvent("pointerdown", { bubbles: true, cancelable: true, button: 0, clientX: 0, clientY: 0 }));
    });
    act(() => {
      imgEl.dispatchEvent(new MouseEvent("pointerdown", { bubbles: true, cancelable: true, button: 0, clientX: 25.4, clientY: 0 }));
    });

    const calInput = el.querySelector<HTMLInputElement>(".sketch-image-calibrate-field input")!;
    expect(calInput).toBeTruthy();
    expect(calInput.value).toBe("25.40");

    act(() => r.render(createElement(SketchWorkspace, makeProps({
      profile: profileWithImage,
      initialWorkspace: ws("Imperial", "1:1 (inches)", "decimal"),
      selected: { kind: "image", id: "img1" },
    }))));
    expect(el.querySelector<HTMLInputElement>(".sketch-image-calibrate-field input")!.value).toBe("1.00");
  });
});
