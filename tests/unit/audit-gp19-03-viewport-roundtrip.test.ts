// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MoveDimensionOverlay } from "@/components/workplane/MoveDimensionOverlay";
import { SplitPanel } from "@/components/workplane/SplitPanel";
import { PointCoordinateField } from "@/components/workplane/ViewportOverlays";
import { NO_SPLIT_ROTATION } from "@/lib/modelSplit";
import { splitConnectorDefaults } from "@/lib/splitConnectors";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneWorkspaceSettings } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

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

function setInput(input: HTMLInputElement, value: string) {
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

const INCHES: WorkplaneWorkspaceSettings = {
  ...DEFAULT_WORKPLANE_WORKSPACE,
  units: "Imperial",
  scale: "1:1 (inches)",
  inchFormat: "decimal",
  accuracy: 2,
};

const METERS: WorkplaneWorkspaceSettings = {
  ...DEFAULT_WORKPLANE_WORKSPACE,
  units: "Metric (Default)",
  scale: "1:1000 (meters)",
  accuracy: 2,
};

describe("Audit gp19-03: viewport overlays and SplitPanel edit-flag commit rule", () => {
  it("PointCoordinateField skips untouched blur/Enter and commits re-typed text in inches and meters", () => {
    const onCommit = vi.fn();
    const host = mount(createElement(PointCoordinateField, { label: "X", value: 10, workspace: INCHES, onCommit }));
    const input = host.querySelector<HTMLInputElement>("input")!;
    expect(input.value).toBe("0.39");

    act(() => input.focus());
    act(() => input.blur());
    expect(onCommit).not.toHaveBeenCalled();

    act(() => input.focus());
    act(() => { input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true })); });
    expect(onCommit).not.toHaveBeenCalled();

    act(() => input.focus());
    setInput(input, "1");
    setInput(input, "0.39");
    act(() => input.blur());
    expect(onCommit).toHaveBeenCalledTimes(1);
    expect(onCommit.mock.calls[0][0]).toBeCloseTo(9.906, 6);

    onCommit.mockClear();
    act(() => input.focus());
    setInput(input, "0.39");
    act(() => { input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true })); });
    expect(onCommit).toHaveBeenCalledTimes(1);
    expect(onCommit.mock.calls[0][0]).toBeCloseTo(9.906, 6);

    onCommit.mockClear();
    act(() => input.focus());
    setInput(input, "1");
    act(() => { input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true })); });
    expect(onCommit).toHaveBeenCalledTimes(1);
    expect(onCommit.mock.calls[0][0]).toBeCloseTo(25.4, 6);

    const onMeterCommit = vi.fn();
    const meterHost = mount(createElement(PointCoordinateField, { label: "X", value: 12, workspace: METERS, onCommit: onMeterCommit }));
    const meterInput = meterHost.querySelector<HTMLInputElement>("input")!;
    expect(meterInput.value).toBe("0.01");
    act(() => meterInput.focus());
    act(() => meterInput.blur());
    expect(onMeterCommit).not.toHaveBeenCalled();

    act(() => meterInput.focus());
    act(() => { meterInput.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true })); });
    expect(onMeterCommit).not.toHaveBeenCalled();
  });

  it("MoveDimensionOverlay skips untouched blur/Enter/Tab and commits re-typed text", () => {
    const onCommit = vi.fn();
    const host = mount(createElement(MoveDimensionOverlay, {
      active: false,
      onCommit,
      overlay: {
        lines: [
          { axis: "x", label: "25/64", value: 10, x1: 0, y1: 0, x2: 40, y2: 0, labelX: 20, labelY: 0 },
          { axis: "z", label: "1/2", value: 12.7, x1: 40, y1: 0, x2: 40, y2: 40, labelX: 40, labelY: 20 },
        ],
        guides: [],
      },
    }));

    const xBtn = host.querySelector<HTMLButtonElement>('button[data-axis="x"]')!;
    act(() => xBtn.click());
    const xInput = host.querySelector<HTMLInputElement>("input.move-dimension-input")!;
    expect(xInput.value).toBe("25/64");
    act(() => xInput.blur());
    expect(onCommit).not.toHaveBeenCalled();

    act(() => host.querySelector<HTMLButtonElement>('button[data-axis="x"]')!.click());
    const xInputEnter = host.querySelector<HTMLInputElement>("input.move-dimension-input")!;
    act(() => { xInputEnter.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true })); });
    expect(onCommit).not.toHaveBeenCalled();

    // Tab from X to Z and blur Z unchanged must not commit either axis.
    act(() => host.querySelector<HTMLButtonElement>('button[data-axis="x"]')!.click());
    const xInput2 = host.querySelector<HTMLInputElement>("input.move-dimension-input")!;
    act(() => { xInput2.dispatchEvent(new KeyboardEvent("keydown", { key: "Tab", bubbles: true, cancelable: true })); });
    const zInput = host.querySelector<HTMLInputElement>('input.move-dimension-input[data-axis="y"]')!;
    expect(zInput).toBeTruthy();
    act(() => zInput.blur());
    expect(onCommit).not.toHaveBeenCalled();

    // Re-type shown value on X and press Enter -> commits what was typed.
    act(() => host.querySelector<HTMLButtonElement>('button[data-axis="x"]')!.click());
    const xInput3 = host.querySelector<HTMLInputElement>("input.move-dimension-input")!;
    setInput(xInput3, "1");
    setInput(xInput3, "25/64");
    act(() => { xInput3.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true })); });
    expect(onCommit).toHaveBeenCalledTimes(1);
    expect(onCommit).toHaveBeenCalledWith("x", "25/64");

    // Direct same-text input on X and Tab to Z -> commits X only, untouched Z blur does not commit.
    onCommit.mockClear();
    act(() => host.querySelector<HTMLButtonElement>('button[data-axis="x"]')!.click());
    const xInputSame = host.querySelector<HTMLInputElement>("input.move-dimension-input")!;
    setInput(xInputSame, "25/64");
    act(() => { xInputSame.dispatchEvent(new KeyboardEvent("keydown", { key: "Tab", bubbles: true, cancelable: true })); });
    const zInput2 = host.querySelector<HTMLInputElement>('input.move-dimension-input[data-axis="y"]')!;
    expect(zInput2).toBeTruthy();
    act(() => zInput2.blur());
    expect(onCommit).toHaveBeenCalledTimes(1);
    expect(onCommit).toHaveBeenCalledWith("x", "25/64");

    // Actual change commits.
    onCommit.mockClear();
    act(() => host.querySelector<HTMLButtonElement>('button[data-axis="x"]')!.click());
    const xInput4 = host.querySelector<HTMLInputElement>("input.move-dimension-input")!;
    setInput(xInput4, "1/2");
    act(() => { xInput4.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true })); });
    expect(onCommit).toHaveBeenCalledTimes(1);
    expect(onCommit).toHaveBeenCalledWith("x", "1/2");
  });

  it("SplitPanel skips untouched blur/Enter and commits re-typed position or face offset", () => {
    const onPositionChange = vi.fn();
    const host = mount(createElement(SplitPanel, {
      axis: "y",
      rotation: NO_SPLIT_ROTATION,
      position: 10,
      facePosition: 5,
      min: -20,
      max: 20,
      targetCount: 1,
      workspace: INCHES,
      busy: false,
      error: null,
      picking: false,
      connectors: splitConnectorDefaults(null),
      connectorPreview: { state: "idle" },
      onPickToggle: () => {},
      onAxisChange: () => {},
      onAlignToWorkplane: () => {},
      onRotationChange: () => {},
      onPositionChange,
      onConnectorsChange: () => {},
      onApply: () => {},
      onCancel: () => {},
    }));

    const posInput = host.querySelector<HTMLInputElement>(".split-position-control:not(.split-rotation-control) input[type=text]")!;
    const faceInput = host.querySelector<HTMLInputElement>(".split-position-face input[type=text]")!;
    expect(posInput.value).toBe("0.39");
    expect(faceInput.value).toBe("0.20");

    // Blind blur and blind Enter on both fields -> no commit.
    act(() => posInput.focus());
    act(() => posInput.blur());
    act(() => posInput.focus());
    act(() => { posInput.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true })); });
    act(() => faceInput.focus());
    act(() => faceInput.blur());
    act(() => faceInput.focus());
    act(() => { faceInput.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true })); });
    expect(onPositionChange).not.toHaveBeenCalled();

    // Re-type position via intermediate edit -> commits 0.39 in = 9.906 mm.
    act(() => posInput.focus());
    setInput(posInput, "1");
    setInput(posInput, "0.39");
    act(() => posInput.blur());
    expect(onPositionChange).toHaveBeenCalledTimes(1);
    expect(onPositionChange.mock.calls[0][0]).toBeCloseTo(9.906, 6);

    // Direct same-text input on position + Enter -> commits 0.39 in = 9.906 mm.
    onPositionChange.mockClear();
    act(() => posInput.focus());
    setInput(posInput, "0.39");
    act(() => { posInput.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true })); });
    expect(onPositionChange).toHaveBeenCalledTimes(1);
    expect(onPositionChange.mock.calls[0][0]).toBeCloseTo(9.906, 6);

    // Re-type face offset via intermediate edit -> commits 5 + 0.20 * 25.4 = 10.08 mm.
    onPositionChange.mockClear();
    act(() => faceInput.focus());
    setInput(faceInput, "1");
    setInput(faceInput, "0.20");
    act(() => faceInput.blur());
    expect(onPositionChange).toHaveBeenCalledTimes(1);
    expect(onPositionChange.mock.calls[0][0]).toBeCloseTo(10.08, 6);

    // Direct same-text input on face offset + Enter -> commits 5 + 0.20 * 25.4 = 10.08 mm.
    onPositionChange.mockClear();
    act(() => faceInput.focus());
    setInput(faceInput, "0.20");
    act(() => { faceInput.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true })); });
    expect(onPositionChange).toHaveBeenCalledTimes(1);
    expect(onPositionChange.mock.calls[0][0]).toBeCloseTo(10.08, 6);

    onPositionChange.mockClear();
    act(() => posInput.focus());
    setInput(posInput, "1");
    act(() => posInput.blur());
    expect(onPositionChange).toHaveBeenCalledTimes(1);
    expect(onPositionChange.mock.calls[0][0]).toBeCloseTo(25.4, 6);
  });

  it("WorkplaneViewport ruler dimension, ruler coordinate, and section offset use edit-flag guards", () => {
    const source = readFileSync(resolve(process.cwd(), "apps/web/src/components/WorkplaneViewport.tsx"), "utf8");
    const slice = (marker: string, len = 900) => {
      const idx = source.indexOf(marker);
      expect(idx, marker).toBeGreaterThan(-1);
      return source.slice(idx, idx + len);
    };

    const beginRulerDim = slice("const beginRulerDimensionEdit =");
    const commitRulerDim = slice("const commitRulerDimensionEdit =");
    const rulerDimInput = slice("value={rulerDimensionEditing.value}");
    expect(beginRulerDim).toContain("rulerDimensionEditedRef.current = false");
    expect(commitRulerDim).toContain("const edited = rulerDimensionEditedRef.current");
    expect(commitRulerDim).toContain("if (!edit || !edited) return;");
    expect(commitRulerDim).not.toContain("edit.value.trim() === edit.original.trim()");
    expect(rulerDimInput).toContain("onInput={() => { rulerDimensionEditedRef.current = true; }}");
    expect(rulerDimInput).toContain("rulerDimensionEditedRef.current = true; setRulerDimensionEditing");

    const beginRulerCoord = slice("const beginRulerCoordinateEdit =");
    const commitRulerCoord = slice("const commitRulerCoordinateEdit =");
    const rulerCoordInput = slice("value={rulerCoordinateEditing.value}");
    expect(beginRulerCoord).toContain("rulerCoordinateEditedRef.current = false");
    expect(commitRulerCoord).toContain("const edited = rulerCoordinateEditedRef.current");
    expect(commitRulerCoord).toContain("if (!edit || !edited) return;");
    expect(commitRulerCoord).not.toContain("edit.value.trim() === edit.original.trim()");
    expect(rulerCoordInput).toContain("onInput={() => { rulerCoordinateEditedRef.current = true; }}");
    expect(rulerCoordInput).toContain("rulerCoordinateEditedRef.current = true; setRulerCoordinateEditing");

    const sectionDecl = slice("const sectionWheelShownRef =", 1300);
    const sectionInput = slice("sectionOffsetEditedRef.current = false;\n                            sectionOffsetCancelRef.current = false;", 1700);
    expect(sectionDecl).toContain("const sectionOffsetEditedRef = useRef(false);");
    expect(sectionDecl).toContain("sectionOffsetEditedRef.current = false;");
    expect(source).not.toContain("sectionOpenedWithRef");
    expect(sectionInput).toContain("onInput={() => {");
    expect(sectionInput).toContain("sectionOffsetEditedRef.current = true;");
    expect(sectionInput).toContain("if (sectionOffsetEditedRef.current && !fromWheel && !sectionOffsetCancelRef.current && Number.isFinite(val))");
  });
});
