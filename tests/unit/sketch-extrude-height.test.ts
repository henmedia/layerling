// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import path from "node:path";
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ExtrudeHeightField, SketchWorkspace, type SketchTool } from "@/components/SketchWorkspace";
import { openedSketch, sameSketchInput, sketchEditChange } from "@/lib/sketchEditChange";
import {
  DEFAULT_SKETCH_EXTRUDE_HEIGHT,
  formatSketchExtrudeHeight,
  isSketchExtrudeHeight,
  MAX_SKETCH_EXTRUDE_HEIGHT,
  MIN_SKETCH_EXTRUDE_HEIGHT,
  parseSketchExtrudeHeightMm,
  type SketchExtrudeHeightWorkspace,
} from "@/lib/sketchExtrudeHeight";
import type { SketchProfile, WorkplaneShape } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const METRIC_MM: SketchExtrudeHeightWorkspace = { units: "Metric (Default)", scale: "1:1 (millimeters)", accuracy: 2 };
const METRIC_CM: SketchExtrudeHeightWorkspace = { units: "Metric (Default)", scale: "1:10 (centimeters)", accuracy: 2 };
const IMPERIAL_FRAC: SketchExtrudeHeightWorkspace = { units: "Imperial", scale: "1:1 (inches)", accuracy: 2 };
const IMPERIAL_DEC: SketchExtrudeHeightWorkspace = { units: "Imperial", scale: "1:1 (inches)", accuracy: 2, inchFormat: "decimal" };
const BRICKS: SketchExtrudeHeightWorkspace = { units: "Bricks", scale: "1:1 (studs)", accuracy: 2 };

const cleanups: Array<() => void> = [];
afterEach(() => {
  while (cleanups.length) cleanups.pop()!();
});

function mount(element: ReturnType<typeof createElement>) {
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  act(() => root.render(element));
  cleanups.push(() => {
    act(() => root.unmount());
    host.remove();
  });
  return host;
}

function typeInto(input: HTMLInputElement, text: string) {
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, text);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

describe("sketch extrude height helpers (#3200)", () => {
  it("validates bounds matching the 3D editor height field", () => {
    expect(DEFAULT_SKETCH_EXTRUDE_HEIGHT).toBe(10);
    expect(MIN_SKETCH_EXTRUDE_HEIGHT).toBe(0.01);
    expect(MAX_SKETCH_EXTRUDE_HEIGHT).toBe(100_000);
    expect(isSketchExtrudeHeight(0.01)).toBe(true);
    expect(isSketchExtrudeHeight(10)).toBe(true);
    expect(isSketchExtrudeHeight(100_000)).toBe(true);
    expect(isSketchExtrudeHeight(0)).toBe(false);
    expect(isSketchExtrudeHeight(-5)).toBe(false);
    expect(isSketchExtrudeHeight(0.009)).toBe(false);
    expect(isSketchExtrudeHeight(100_000.1)).toBe(false);
    expect(isSketchExtrudeHeight(Number.NaN)).toBe(false);
    expect(isSketchExtrudeHeight(Number.POSITIVE_INFINITY)).toBe(false);
  });

  it("formats and parses across units, expressions, explicit units and percentages", () => {
    expect(formatSketchExtrudeHeight(10, METRIC_MM)).toBe("10.00");
    expect(formatSketchExtrudeHeight(0.01, { ...METRIC_MM, accuracy: 1 })).toBe("0.01");
    expect(formatSketchExtrudeHeight(25, METRIC_CM)).toBe("2.50");
    expect(formatSketchExtrudeHeight(25.4, IMPERIAL_FRAC)).toBe("1");
    expect(formatSketchExtrudeHeight(25.4, IMPERIAL_DEC)).toBe("1.00");
    expect(formatSketchExtrudeHeight(16, BRICKS)).toBe("2.00");

    expect(parseSketchExtrudeHeightMm("25", 10, METRIC_MM)).toBeCloseTo(25, 6);
    expect(parseSketchExtrudeHeightMm("12,5*2", 10, METRIC_MM)).toBeCloseTo(25, 6);
    expect(parseSketchExtrudeHeightMm("(40+10)/2", 10, METRIC_MM)).toBeCloseTo(25, 6);
    expect(parseSketchExtrudeHeightMm("2 cm", 10, METRIC_MM)).toBeCloseTo(20, 6);
    expect(parseSketchExtrudeHeightMm("1 in + 5 mm", 10, METRIC_MM)).toBeCloseTo(30.4, 6);
    expect(parseSketchExtrudeHeightMm("2.5", 10, METRIC_CM)).toBeCloseTo(25, 6);
    expect(parseSketchExtrudeHeightMm("1 1/2", 10, IMPERIAL_FRAC)).toBeCloseTo(38.1, 6);
    expect(parseSketchExtrudeHeightMm("3", 10, BRICKS)).toBeCloseTo(24, 6);
    expect(parseSketchExtrudeHeightMm("150%", 10, METRIC_MM)).toBeCloseTo(15, 6);
    expect(Number.isNaN(parseSketchExtrudeHeightMm("abc", 10, METRIC_MM))).toBe(true);
    expect(Number.isNaN(parseSketchExtrudeHeightMm("10+10%", 10, METRIC_MM))).toBe(true);
  });
});

describe("ExtrudeHeightField (#3200)", () => {
  it("commits on Enter and blur, discards on Escape, and normalizes equal expressions", () => {
    const onChange = vi.fn();
    const host = mount(createElement(ExtrudeHeightField, { height: 10, workspace: METRIC_MM, onChange }));
    const input = host.querySelector<HTMLInputElement>("input")!;
    expect(input.value).toBe("10.00");
    expect(input.getAttribute("aria-invalid")).toBe("false");

    // Escape discards typed value without calling onChange.
    act(() => input.focus());
    typeInto(input, "35");
    act(() => {
      input.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
    });
    expect(onChange).not.toHaveBeenCalled();
    expect(input.value).toBe("10.00");

    // Expression equal to current value normalizes text without calling onChange.
    act(() => input.focus());
    typeInto(input, "5*2");
    act(() => {
      input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
    });
    expect(onChange).not.toHaveBeenCalled();
    expect(input.value).toBe("10.00");

    // Enter commits a valid expression and blurs.
    act(() => input.focus());
    typeInto(input, "12+8");
    act(() => {
      input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
    });
    expect(onChange).toHaveBeenCalledExactlyOnceWith(20);
    expect(document.activeElement).not.toBe(input);

    // Blur commits directly (e.g. when clicking Finish sketch).
    onChange.mockClear();
    act(() => input.focus());
    typeInto(input, "3 cm");
    act(() => input.blur());
    expect(onChange).toHaveBeenCalledExactlyOnceWith(30);
  });

  it("marks out-of-range or invalid input and restores the previous height on blur", () => {
    const onChange = vi.fn();
    const host = mount(createElement(ExtrudeHeightField, { height: 15, workspace: METRIC_MM, onChange }));
    const input = host.querySelector<HTMLInputElement>("input")!;

    act(() => input.focus());
    typeInto(input, "0");
    expect(input.getAttribute("aria-invalid")).toBe("true");
    act(() => input.blur());
    expect(onChange).not.toHaveBeenCalled();
    expect(input.value).toBe("15.00");

    act(() => input.focus());
    typeInto(input, "100001");
    expect(input.getAttribute("aria-invalid")).toBe("true");
    act(() => input.blur());
    expect(onChange).not.toHaveBeenCalled();
    expect(input.value).toBe("15.00");
  });

  it("does not alter height on unedited focus/blur in fractional inches", () => {
    const onChange = vi.fn();
    const host = mount(createElement(ExtrudeHeightField, { height: 10, workspace: IMPERIAL_FRAC, onChange }));
    const input = host.querySelector<HTMLInputElement>("input")!;
    // 10 mm displays as 3/8 in (9.525 mm); focusing and leaving without editing must keep 10 mm untouched.
    act(() => input.focus());
    act(() => input.blur());
    expect(onChange).not.toHaveBeenCalled();
  });

  it("stops keydown propagation and ignores IME composing Enter/Escape", () => {
    const onChange = vi.fn();
    const parentKeyDown = vi.fn();
    const host = mount(createElement("div", { onKeyDown: parentKeyDown }, createElement(ExtrudeHeightField, { height: 10, workspace: METRIC_MM, onChange })));
    const input = host.querySelector<HTMLInputElement>("input")!;

    act(() => input.focus());
    typeInto(input, "25");
    act(() => {
      const composing = new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true });
      Object.defineProperty(composing, "isComposing", { value: true });
      input.dispatchEvent(composing);
    });
    expect(document.activeElement).toBe(input);
    expect(onChange).not.toHaveBeenCalled();

    parentKeyDown.mockClear();
    for (const key of ["1", "x", "r", "Enter"]) {
      act(() => {
        input.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
      });
    }
    expect(parentKeyDown).not.toHaveBeenCalled();
    expect(onChange).toHaveBeenCalledExactlyOnceWith(25);
  });
});

describe("sketchEditChange and sameSketchInput with extrudeHeight (#3200)", () => {
  const square: SketchProfile = {
    points: [[0, 0], [20, 0], [20, 10], [0, 10]].map(([x, z], index) => ({ id: `p${index}`, x, z })),
    segments: [0, 1, 2, 3].map((index) => ({ id: `s${index}`, startId: `p${index}`, endId: `p${(index + 1) % 4}` })),
  };
  const body = {
    id: "body", name: "Box", kind: "mesh", color: "#fff", x: 0, z: 0, elevation: 0, rotation: 0, width: 20, depth: 10, height: 18, size: 20,
    sketchProfile: square, sketchOperation: "extrude", cadBrep: "exact", cadBrepFrame: { x: 10, z: 5, elevation: 0, width: 20, depth: 10, height: 18 },
  } as WorkplaneShape;

  it("leaves an unchanged body untouched and detects a height-only edit", () => {
    const opened = openedSketch(body, "extrude", square, square, undefined, undefined, 18);
    expect(sketchEditChange(opened, body, { profile: square, operation: "extrude", revolve: {}, extrudeHeight: 18 })).toBe("none");
    expect(sketchEditChange(opened, body, { profile: square, operation: "extrude", revolve: {}, extrudeHeight: 30 })).toBe("sketch");
  });

  it("tracks extrudeHeight in sameSketchInput for extrusions only", () => {
    const base = { profile: square, operation: "extrude" as const, revolve: {}, extrudeHeight: 10 };
    expect(sameSketchInput(base, { ...base, extrudeHeight: 10 })).toBe(true);
    expect(sameSketchInput(base, { ...base, extrudeHeight: 25 })).toBe(false);
    const rev = { profile: square, operation: "revolve" as const, revolve: {}, extrudeHeight: 10 };
    expect(sameSketchInput(rev, { ...rev, extrudeHeight: 25 })).toBe(true);
  });

  it("keeps narrow-screen clearance below the badge and wires Finish/switch in LayerlingEditor", () => {
    const css = readFileSync(path.resolve("apps/web/src/app/globals.css"), "utf8").replace(/\r\n/g, "\n");
    const selector = "  .sketch-mode-badge:has(.sketch-extrude-height) ~ .sketch-point-actions,\n  .sketch-workspace-stage .sketch-mode-badge:has(.sketch-extrude-height) ~ .axis-lock-badge";
    const at = css.indexOf(`\n${selector} {`);
    expect(at).toBeGreaterThan(0);
    expect(css.slice(css.lastIndexOf("@media", at), at)).toMatch(/^@media \(max-width: 720px\)/);

    const editor = readFileSync(path.resolve("apps/web/src/components/LayerlingEditor.tsx"), "utf8");
    const finish = editor.slice(editor.indexOf("const finishSketch = useCallback"), editor.indexOf("const designSidesNow ="));
    expect(finish).toContain('document.activeElement.dataset.sketchExtrudeHeight === "true"');
    expect(finish).toContain("await sketchBodyAsOperation(switchedBody, drawnProfile, sketchOperation, sketchRevolveSettings, extrudeHeight, geometryAbortRef.current?.signal)");
    expect(finish).toContain("await cadShapeFromSketchProfile(drawnProfile, height, existing, geometryAbortRef.current?.signal)");
  });
});

describe("SketchWorkspace badge visibility for extrude height (#3200)", () => {
  const profile: SketchProfile = { points: [{ id: "p0", x: 0, z: 0, mode: "corner" }], segments: [] };
  const baseProps = () => {
    const none = () => {};
    return {
      profile,
      referenceShapes: [],
      tool: "line" as SketchTool,
      activePointId: null,
      selected: null,
      measurement: null,
      pendingMeasurementStart: null,
      onOperationChange: none,
      onExtrudeHeightChange: none,
      extrudeHeight: 15,
      onPlanePoint: none,
      onAddArc: none,
      onAddPrimitive: none,
      onPointPress: none,
      onSelectSegment: none,
      onSelectMany: none,
      onToggleSelect: none,
      onSelectImage: none,
      onUpdateImage: none,
      onDeleteImage: none,
      onDeletePoint: none,
      onDeleteSegment: none,
      onMovePoint: none,
      onTransformPoints: none,
      onMoveHandle: none,
      onInsertPoint: none,
      onSetPointMode: none,
      onClearMeasurement: none,
      onMeasureTool: none,
      onFinishLine: none,
    } as unknown as Parameters<typeof SketchWorkspace>[0];
  };

  it("shows the height field only for editable extrude sketches, never for revolve, sweep, text-path or presentation", () => {
    globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };
    const extrudeHost = mount(createElement(SketchWorkspace, { ...baseProps(), operation: "extrude" }));
    const input = extrudeHost.querySelector<HTMLInputElement>(".sketch-extrude-height input");
    expect(input).not.toBeNull();
    expect(input!.value).toBe("15.00");

    const revolveHost = mount(createElement(SketchWorkspace, { ...baseProps(), operation: "revolve" }));
    expect(revolveHost.querySelector(".sketch-extrude-height")).toBeNull();

    const sweepHost = mount(createElement(SketchWorkspace, { ...baseProps(), operation: "sweep" }));
    expect(sweepHost.querySelector(".sketch-extrude-height")).toBeNull();

    const textPathHost = mount(createElement(SketchWorkspace, { ...baseProps(), operation: "extrude", onOperationChange: undefined, onExtrudeHeightChange: undefined, modeBadge: "Curve for the text" }));
    expect(textPathHost.querySelector(".sketch-extrude-height")).toBeNull();

    const presentationHost = mount(createElement(SketchWorkspace, { ...baseProps(), operation: "extrude", presentation: true }));
    expect(presentationHost.querySelector(".sketch-extrude-height")).toBeNull();
  });
});
