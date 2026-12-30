// @vitest-environment jsdom
import { act, createElement, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { EdgeModifierPanel, EdgeModifierSlider } from "@/components/workplane/EdgeModifierPanel";
import { LidPanel } from "@/components/workplane/LidPanel";
import { RangeProperty } from "@/components/workplane/ShapeInspector";
import { SplitPanel } from "@/components/workplane/SplitPanel";
import { SketchImageRange } from "@/components/SketchWorkspace";
import { escapeWasHandled } from "@/lib/escapeHandled";
import { LID_DEFAULTS } from "@/lib/lidTool";
import { SPLIT_CONNECTOR_DEFAULTS } from "@/lib/splitConnectors";
import { setLengthUnit } from "@/lib/measurementUnits";
import { setSimpleMode } from "@/lib/simpleMode";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneWorkspaceSettings } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let host: HTMLElement | null = null;

const WITH_BUTTONS: WorkplaneWorkspaceSettings = {
  ...DEFAULT_WORKPLANE_WORKSPACE,
  showFieldStepButtons: true,
};

const INCH_WITH_BUTTONS: WorkplaneWorkspaceSettings = {
  ...WITH_BUTTONS,
  units: "Imperial",
  scale: "1:1 (inches)",
  inchFormat: "decimal",
};

beforeEach(() => {
  setSimpleMode(false);
  setLengthUnit(DEFAULT_WORKPLANE_WORKSPACE);
});

afterEach(() => {
  vi.useRealTimers();
  act(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
  setSimpleMode(false);
  setLengthUnit(DEFAULT_WORKPLANE_WORKSPACE);
});

function mount(element: ReturnType<typeof createElement>) {
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => root!.render(element));
  return host;
}

function rerender(element: ReturnType<typeof createElement>) {
  act(() => root!.render(element));
}

function typeIn(input: HTMLInputElement, text: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
  act(() => {
    setter.call(input, text);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

function pointerEvent(type: string, init: Record<string, unknown> = {}) {
  const EventCtor = typeof PointerEvent !== "undefined" ? PointerEvent : MouseEvent;
  const event = new EventCtor(type, { bubbles: true, cancelable: true, button: 0, ...init });
  if (typeof (event as { pointerId?: number }).pointerId !== "number") {
    Object.defineProperty(event, "pointerId", { value: init.pointerId ?? 1 });
  }
  if (typeof (event as { pointerType?: string }).pointerType !== "string") {
    Object.defineProperty(event, "pointerType", { value: init.pointerType ?? "mouse" });
  }
  return event;
}

function pressButton(button: HTMLButtonElement, init: Record<string, unknown> = {}) {
  act(() => {
    button.dispatchEvent(pointerEvent("pointerdown", init));
  });
}

function releaseButton(target: EventTarget, init: Record<string, unknown> = {}) {
  act(() => {
    target.dispatchEvent(pointerEvent("pointerup", init));
  });
}

describe("Tool window step buttons (Discussion #3209)", () => {
  it("stays hidden by default and appears when showFieldStepButtons or simple mode is enabled", () => {
    const container = mount(createElement(EdgeModifierSlider, {
      label: "Radius",
      value: 2,
      min: 0.001,
      max: 20,
      step: 0.001,
      coarse: { step: 0.1, max: 10 },
      length: true,
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      onChange: vi.fn(),
    }));
    expect(container.querySelectorAll(".range-step-button").length).toBe(0);
    expect(container.querySelector(".range-value-stepper")).toBeNull();
    expect(container.querySelector(".range-property-header.has-step-buttons")).toBeNull();

    rerender(createElement(EdgeModifierSlider, {
      label: "Radius",
      value: 2,
      min: 0.001,
      max: 20,
      step: 0.001,
      coarse: { step: 0.1, max: 10 },
      length: true,
      workspace: WITH_BUTTONS,
      onChange: vi.fn(),
    }));
    const buttons = container.querySelectorAll<HTMLButtonElement>(".range-step-button");
    expect(buttons.length).toBe(2);
    expect(container.querySelector(".range-value-stepper")).not.toBeNull();
    expect(container.querySelector(".range-property-header.has-step-buttons")).not.toBeNull();
    expect(buttons[0].tabIndex).toBe(-1);
    expect(buttons[1].tabIndex).toBe(-1);

    rerender(createElement(EdgeModifierSlider, {
      label: "Radius",
      value: 2,
      min: 0.001,
      max: 20,
      step: 0.001,
      coarse: { step: 0.1, max: 10 },
      length: true,
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      onChange: vi.fn(),
    }));
    expect(container.querySelectorAll(".range-step-button").length).toBe(0);
    act(() => setSimpleMode(true));
    expect(container.querySelectorAll(".range-step-button").length).toBe(2);
  });

  it("steps fillet radius by 0.1 mm even with EDGE_MODIFIER_AMOUNT_STEP 0.001 and coarse slider, respects field limits beyond coarse.max, and avoids crooked values from 0.001", () => {
    const values: number[] = [];
    function ControlledRadius({ initial = 2, max = 20 }: { initial?: number; max?: number }) {
      const [val, setVal] = useState(initial);
      return createElement(EdgeModifierSlider, {
        label: "Radius",
        value: val,
        min: 0.001,
        max,
        step: 0.001,
        coarse: { step: 0.1, max: 10 },
        length: true,
        workspace: WITH_BUTTONS,
        onChange: (next: number) => {
          values.push(next);
          setVal(next);
        },
      });
    }

    // 1. Standard radius steps by 0.1 mm, even past coarse.max (10 mm) up to field max (20 mm).
    const c = mount(createElement(ControlledRadius, { initial: 10, max: 20 }));
    const [dec, inc] = Array.from(c.querySelectorAll<HTMLButtonElement>(".range-step-button"));
    expect(inc.disabled).toBe(false);
    pressButton(inc);
    releaseButton(inc);
    expect(values.at(-1)).toBe(10.1);
    expect(document.activeElement).not.toBe(c.querySelector('input[type="text"]'));

    // Shift/Ctrl/Alt scale by 10x / 0.1x / 0.01x.
    pressButton(inc, { shiftKey: true });
    releaseButton(inc);
    expect(values.at(-1)).toBe(11.1);
    pressButton(dec, { ctrlKey: true });
    releaseButton(dec);
    expect(values.at(-1)).toBe(11.09);
    pressButton(inc, { altKey: true });
    releaseButton(inc);
    expect(values.at(-1)).toBe(11.091);

    // 2. Even on a small edge (max = 1.5 mm < 2 mm), fillet radius still steps by 0.1 mm (coarse.step), not 0.001.
    values.length = 0;
    rerender(createElement(ControlledRadius, { key: "small", initial: 0.1, max: 1.5 }));
    const [dec2, inc2] = Array.from(c.querySelectorAll<HTMLButtonElement>(".range-step-button"));
    // Stepping down from 0.1 lands on min (0.001) and disables −.
    pressButton(dec2);
    releaseButton(dec2);
    expect(values.at(-1)).toBe(0.001);
    expect(dec2.disabled).toBe(true);
    // Stepping up from tiny floor 0.001 snaps cleanly to 0.1, not 0.101!
    pressButton(inc2);
    releaseButton(inc2);
    expect(values.at(-1)).toBe(0.1);
    pressButton(inc2);
    releaseButton(inc2);
    expect(values.at(-1)).toBe(0.2);

    // 3. Upper limit disables + button.
    rerender(createElement(EdgeModifierSlider, {
      label: "Radius",
      value: 20,
      min: 0.001,
      max: 20,
      step: 0.001,
      coarse: { step: 0.1, max: 10 },
      length: true,
      workspace: WITH_BUTTONS,
      onChange: vi.fn(),
    }));
    const [decMax, incMax] = Array.from(c.querySelectorAll<HTMLButtonElement>(".range-step-button"));
    expect(decMax.disabled).toBe(false);
    expect(incMax.disabled).toBe(true);
  });

  it("keeps whole numbers whole for integer fields even with Ctrl/Alt", () => {
    const onChange = vi.fn();
    const c = mount(createElement(EdgeModifierSlider, {
      label: "Copies",
      value: 3,
      min: 1,
      max: 20,
      step: 1,
      workspace: WITH_BUTTONS,
      onChange,
    }));
    const [, inc] = Array.from(c.querySelectorAll<HTMLButtonElement>(".range-step-button"));
    pressButton(inc, { ctrlKey: true });
    releaseButton(inc);
    expect(onChange).toHaveBeenLastCalledWith(4);
    pressButton(inc, { altKey: true });
    releaseButton(inc);
    expect(onChange).toHaveBeenLastCalledWith(4);
  });

  it("focuses the input on label click without activating the − button", () => {
    const onChange = vi.fn();
    const c = mount(createElement(EdgeModifierSlider, {
      label: "Radius",
      value: 2,
      min: 0.001,
      max: 20,
      step: 0.001,
      coarse: { step: 0.1, max: 10 },
      length: true,
      workspace: WITH_BUTTONS,
      onChange,
    }));
    const labelEl = c.querySelector<HTMLLabelElement>("label.edge-modifier-slider")!;
    const input = c.querySelector<HTMLInputElement>('input[type="text"]')!;
    const dec = c.querySelector<HTMLButtonElement>(".range-step-decrease")!;
    expect(labelEl.htmlFor).toBe(input.id);
    expect(input.id).toBeTruthy();
    expect(labelEl.control).toBe(input);

    const onDecClick = vi.fn();
    dec.addEventListener("click", onDecClick);
    const name = c.querySelector<HTMLElement>(".range-property-name")!;
    act(() => {
      name.click();
    });
    expect(onDecClick).not.toHaveBeenCalled();
    expect(onChange).not.toHaveBeenCalled();
  });

  it("uses a half-typed draft in the same field as the starting point and preserves exact unrounded values", () => {
    const values: number[] = [];
    function ControlledExact() {
      const [val, setVal] = useState(2.345);
      return createElement(EdgeModifierSlider, {
        label: "Wall",
        value: val,
        min: 0.4,
        max: 20,
        step: 0.1,
        length: true,
        workspace: { ...WITH_BUTTONS, accuracy: 1 },
        onChange: (next: number) => {
          values.push(next);
          setVal(next);
        },
      });
    }
    const c = mount(createElement(ControlledExact));
    const input = c.querySelector<HTMLInputElement>('input[type="text"]')!;
    const [, inc] = Array.from(c.querySelectorAll<HTMLButtonElement>(".range-step-button"));

    // Rounded reading is "2.3", exact value is 2.345: clicking + steps from exact 2.345 -> 2.445.
    expect(input.value).toBe("2.3");
    pressButton(inc);
    releaseButton(inc);
    expect(values.at(-1)).toBeCloseTo(2.445, 6);

    // Focus and type a half-typed draft "5.5", then click +: steps from 5.5 -> 5.6.
    act(() => input.focus());
    typeIn(input, "5.5");
    pressButton(inc);
    releaseButton(inc);
    expect(values.at(-1)).toBeCloseTo(5.6, 6);
    expect(input.value).toBe("5.6");
  });

  it("steps cleanly in inches without drift", () => {
    const values: number[] = [];
    function ControlledInch() {
      const [val, setVal] = useState(25.4);
      return createElement(EdgeModifierSlider, {
        label: "Wall",
        value: val,
        min: 0.4,
        max: 254,
        step: 0.1,
        length: true,
        workspace: INCH_WITH_BUTTONS,
        onChange: (next: number) => {
          values.push(next);
          setVal(next);
        },
      });
    }
    const c = mount(createElement(ControlledInch));
    const input = c.querySelector<HTMLInputElement>('input[type="text"]')!;
    const [, inc] = Array.from(c.querySelectorAll<HTMLButtonElement>(".range-step-button"));
    expect(input.value).toBe("1.00");
    pressButton(inc);
    releaseButton(inc);
    expect(input.value).toBe("1.01");
    expect(values.at(-1)).toBeCloseTo(1.01 * 25.4, 5);
  });

  it("repeats while held, stops on Escape without closing the tool window, and allows only one hold across inspector and tool windows", () => {
    vi.useFakeTimers();
    const toolValues: number[] = [];
    const inspectorValues: number[] = [];
    const onEscapeBubble = vi.fn();

    function Both() {
      const [toolVal, setToolVal] = useState(2);
      const [inspVal, setInspVal] = useState(20);
      return createElement("div", null,
        createElement(EdgeModifierSlider, {
          label: "Radius",
          value: toolVal,
          min: 0.001,
          max: 20,
          step: 0.001,
          coarse: { step: 0.1, max: 10 },
          length: true,
          workspace: WITH_BUTTONS,
          onChange: (next: number) => {
            toolValues.push(next);
            setToolVal(next);
          },
        }),
        createElement(RangeProperty, {
          id: "width",
          label: "Width",
          value: inspVal,
          min: 1,
          max: 200,
          workspace: WITH_BUTTONS,
          onChange: (next: number) => {
            inspectorValues.push(next);
            setInspVal(next);
          },
        }),
      );
    }

    window.addEventListener("keydown", onEscapeBubble);
    try {
      const c = mount(createElement(Both));
      const toolInc = c.querySelector<HTMLButtonElement>(".edge-modifier-slider .range-step-increase")!;
      const inspInc = c.querySelector<HTMLButtonElement>('[data-property="width"] .range-step-increase')!;

      // Hold tool window + button.
      pressButton(toolInc, { pointerId: 1 });
      expect(toolValues).toEqual([2.1]);

      // Competing press in inspector is ignored while tool hold is active.
      pressButton(inspInc, { pointerId: 2 });
      expect(inspectorValues).toEqual([]);

      // Repeat after 400 ms.
      act(() => { vi.advanceTimersByTime(500); });
      expect(toolValues.length).toBeGreaterThanOrEqual(2);
      const beforeEsc = toolValues.length;

      // Escape stops the hold, marks escape handled, and does NOT reach bubble listeners (window stays open).
      const escEvent = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
      act(() => { window.dispatchEvent(escEvent); });
      expect(escapeWasHandled(escEvent)).toBe(true);
      expect(onEscapeBubble).not.toHaveBeenCalled();

      act(() => { vi.advanceTimersByTime(600); });
      expect(toolValues.length).toBe(beforeEsc);
      releaseButton(window, { pointerId: 1 });
    } finally {
      window.removeEventListener("keydown", onEscapeBubble);
    }
  });

  it("renders working step buttons inside real EdgeModifierPanel, LidPanel, SplitPanel, and SketchImageRange", () => {
    // 1. EdgeModifierPanel (Fillet)
    const onAmount = vi.fn();
    const c1 = mount(createElement(EdgeModifierPanel, {
      kind: "fillet",
      amount: 2,
      maxAmount: 10,
      chamferAngle: 45,
      quality: "standard",
      sharpAngle: 30,
      workspace: WITH_BUTTONS,
      tangentChain: true,
      onlyVisibleEdges: false,
      preserveEdgeSize: true,
      targetName: "Box",
      groupedCount: 1,
      appliedFeatureCount: 0,
      reversibleFeatureCount: 0,
      historyOptions: [],
      selectedCount: 1,
      availableCount: 12,
      busy: false,
      prepared: true,
      error: null,
      onAmountChange: onAmount,
      onChamferAngleChange: vi.fn(),
      onKindChange: vi.fn(),
      onQualityChange: vi.fn(),
      onSharpAngleChange: vi.fn(),
      onTangentChainChange: vi.fn(),
      onOnlyVisibleEdgesChange: vi.fn(),
      onPreserveEdgeSizeChange: vi.fn(),
      onSelectAll: vi.fn(),
      onSelectTop: vi.fn(),
      onSelectBottom: vi.fn(),
      onSelectVertical: vi.fn(),
      onSelectHorizontal: vi.fn(),
      onClear: vi.fn(),
      onRemoveFeature: vi.fn(),
      onApply: vi.fn(),
      onCancel: vi.fn(),
    }));
    const edgeInc = c1.querySelector<HTMLButtonElement>(".edge-modifier-slider .range-step-increase")!;
    expect(edgeInc).not.toBeNull();
    pressButton(edgeInc);
    releaseButton(edgeInc);
    expect(onAmount).toHaveBeenLastCalledWith(2.1);
    act(() => root?.unmount()); host?.remove(); root = null; host = null;

    // 2. LidPanel
    const onLidChange = vi.fn();
    const c2 = mount(createElement(LidPanel, {
      targetName: "Box",
      settings: LID_DEFAULTS,
      workspace: WITH_BUTTONS,
      busy: false,
      error: null,
      onChange: onLidChange,
      onApply: vi.fn(),
      onCancel: vi.fn(),
    }));
    const lidSteppers = c2.querySelectorAll(".edge-modifier-slider .range-value-stepper");
    expect(lidSteppers.length).toBeGreaterThan(0);
    const lidFirstInc = lidSteppers[0].querySelector<HTMLButtonElement>(".range-step-increase")!;
    pressButton(lidFirstInc);
    releaseButton(lidFirstInc);
    expect(onLidChange).toHaveBeenCalledTimes(1);
    act(() => root?.unmount()); host?.remove(); root = null; host = null;

    // 3. SplitPanel (position + rotation)
    const onPositionChange = vi.fn();
    const onRotationChange = vi.fn();
    const c3 = mount(createElement(SplitPanel, {
      axis: "x",
      mode: "split",
      pieces: 2,
      stretchLength: 10,
      position: 0,
      min: -20,
      max: 20,
      facePosition: null,
      picking: false,
      workplaneAlignable: false,
      rotation: [0, 0],
      connectors: SPLIT_CONNECTOR_DEFAULTS,
      fitBed: null,
      fitBedSource: null,
      fitMargin: 0,
      fitPlan: null,
      fitOverhang: null,
      fitRefusal: null,
      colors: null,
      colorRefusal: null,
      colorDepth: 0.6,
      colorFit: false,
      workspace: WITH_BUTTONS,
      targetCount: 1,
      busy: false,
      error: null,
      onModeChange: vi.fn(),
      onPiecesChange: vi.fn(),
      onStretchLengthChange: vi.fn(),
      onAxisChange: vi.fn(),
      onAlignToWorkplane: vi.fn(),
      onPositionChange,
      onPickToggle: vi.fn(),
      onRotationChange,
      onConnectorsChange: vi.fn(),
      onFitBedChange: vi.fn(),
      onFitMarginChange: vi.fn(),
      onColorDepthChange: vi.fn(),
      onColorFitChange: vi.fn(),
      onApply: vi.fn(),
      onCancel: vi.fn(),
    }));
    const splitPosInc = c3.querySelector<HTMLButtonElement>(".split-position-control:not(.split-rotation-control) .range-step-increase")!;
    const splitRotInc = c3.querySelector<HTMLButtonElement>(".split-rotation-control .range-step-increase")!;
    pressButton(splitPosInc);
    releaseButton(splitPosInc);
    expect(onPositionChange).toHaveBeenLastCalledWith(0.1);
    pressButton(splitRotInc);
    releaseButton(splitRotInc);
    // For axis "x", the first rotation axis is internal z (display Y), which flips sign on onRotationChange.
    expect(onRotationChange).toHaveBeenLastCalledWith(0, -1);
    act(() => root?.unmount()); host?.remove(); root = null; host = null;

    // 4. SketchImageRange (shown with setting, hidden when allowStepButtons=false for opacity)
    const onSketchChange = vi.fn();
    const c4 = mount(createElement(SketchImageRange, {
      label: "Width",
      value: 50,
      min: 0.5,
      max: 200,
      accuracy: 2,
      showStepButtons: true,
      onChange: onSketchChange,
    }));
    const sketchInc = c4.querySelector<HTMLButtonElement>(".range-step-increase")!;
    pressButton(sketchInc);
    releaseButton(sketchInc);
    expect(onSketchChange).toHaveBeenLastCalledWith(50.1, 1);

    rerender(createElement(SketchImageRange, {
      label: "Opacity",
      value: 55,
      min: 5,
      max: 100,
      accuracy: 1,
      suffix: "%",
      showStepButtons: true,
      allowStepButtons: false,
      onChange: onSketchChange,
    }));
    expect(c4.querySelectorAll(".range-step-button").length).toBe(0);
  });
});
