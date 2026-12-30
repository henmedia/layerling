// @vitest-environment jsdom
import { act, createElement, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { RangeProperty, ShapeInspector, propertyUsesLengthUnit } from "@/components/workplane/ShapeInspector";
import { OPEN_GRID_PITCH, SKADIS_OPEN_PERIOD } from "@/lib/skadisGeometry";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { loadTextFonts } from "@/lib/textFonts";
import { setSimpleMode } from "@/lib/simpleMode";
import { SETTINGS_KEYWORDS } from "@/lib/settingsKeywords";
import { setWheelSettings, stepButtonBaseStep, wheelNextValue } from "@/lib/wheelValueStep";
import { DEFAULT_WORKPLANE_WORKSPACE, normalizeWorkspaceSettings } from "@/lib/workplaneSettings";
import type { WorkplaneWorkspaceSettings } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let host: HTMLElement | null = null;

const WITH_BUTTONS: WorkplaneWorkspaceSettings = {
  ...DEFAULT_WORKPLANE_WORKSPACE,
  showFieldStepButtons: true,
};

const INCH_FRACTION_WITH_BUTTONS: WorkplaneWorkspaceSettings = {
  ...WITH_BUTTONS,
  units: "Imperial",
  scale: "1:1 (inches)",
  inchFormat: "fraction",
};

const INCH_DECIMAL_WITH_BUTTONS: WorkplaneWorkspaceSettings = {
  ...WITH_BUTTONS,
  units: "Imperial",
  scale: "1:1 (inches)",
  inchFormat: "decimal",
};

beforeEach(() => {
  setSimpleMode(false);
  setWheelSettings({ fieldStep: 0, dragStep: 0.01, turnStep: 0.1, millimetersPerUnit: 1 });
});

afterEach(() => {
  vi.useRealTimers();
  act(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
  setSimpleMode(false);
  setWheelSettings({ fieldStep: 0, dragStep: 0.01, turnStep: 0.1, millimetersPerUnit: 1 });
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

describe("stepButtonBaseStep (Discussion #3209)", () => {
  it("picks 0.1 mm for regular lengths (even with coarse slider steps), respects stated steps on short ranges, and keeps fixed pitches", () => {
    expect(stepButtonBaseStep({ isLength: true, min: 0.01, max: 160, controlStep: 0.01, explicitStep: undefined, unit: "mm" })).toBe(0.1);
    expect(stepButtonBaseStep({ isLength: true, min: -300, max: 300, controlStep: 0.5, explicitStep: 0.5, unit: "mm" })).toBe(0.1);
    expect(stepButtonBaseStep({ isLength: true, min: 1, max: 50, controlStep: 1, explicitStep: 1, unit: "mm" })).toBe(0.1);
    expect(stepButtonBaseStep({ isLength: true, min: 50, max: 550, controlStep: 10, explicitStep: 10, unit: "mm" })).toBe(0.1);
    expect(stepButtonBaseStep({ isLength: true, min: 0, max: 10, controlStep: 0.05, explicitStep: 0.05, unit: "mm" })).toBe(0.05);
    // Short ranges (< 2 mm): keep stated step (0.05, 0.1), use 0.01 only when nothing is stated.
    expect(stepButtonBaseStep({ isLength: true, min: 0, max: 1, controlStep: 0.05, explicitStep: 0.05, unit: "mm" })).toBe(0.05);
    expect(stepButtonBaseStep({ isLength: true, min: 0, max: 1, controlStep: 0.1, explicitStep: 0.1, unit: "mm" })).toBe(0.1);
    expect(stepButtonBaseStep({ isLength: true, min: 0, max: 1, controlStep: 0.01, explicitStep: undefined, unit: "mm" })).toBe(0.01);
    // Pitch-snapped fields keep their pitch.
    expect(stepButtonBaseStep({ isLength: true, min: 28, max: 280, controlStep: 28, explicitStep: 28, stepFixed: true, unit: "mm" })).toBe(28);
    expect(stepButtonBaseStep({ isLength: true, min: 40, max: 2000, controlStep: 40, explicitStep: 40, stepFixed: true, unit: "mm" })).toBe(40);
  });

  it("picks 1/64 in for fractional inches, 0.01 in for decimal inches, and 0.01 cm for centimetres", () => {
    expect(stepButtonBaseStep({ isLength: true, min: 0.01, max: 10, controlStep: 0.0004, explicitStep: undefined, unit: "in", inchFractions: true })).toBe(1 / 64);
    expect(stepButtonBaseStep({ isLength: true, min: 0.01, max: 10, controlStep: 0.0004, explicitStep: undefined, unit: "in", inchFractions: false })).toBe(0.01);
    expect(stepButtonBaseStep({ isLength: true, min: 0, max: 0.1, controlStep: 0.0004, explicitStep: undefined, unit: "in", inchFractions: false })).toBe(0.001);
    expect(stepButtonBaseStep({ isLength: true, min: 0.001, max: 16, controlStep: 0.001, explicitStep: undefined, unit: "cm" })).toBe(0.01);
  });

  it("uses the field's own step for angles, counts, percentages and ratios", () => {
    expect(stepButtonBaseStep({ isLength: false, min: -180, max: 180, controlStep: 1, explicitStep: 1, unit: "°" })).toBe(1);
    expect(stepButtonBaseStep({ isLength: false, min: 3, max: 64, controlStep: 1, explicitStep: 1, unit: null })).toBe(1);
    expect(stepButtonBaseStep({ isLength: false, min: 0, max: 100, controlStep: 1, explicitStep: 1, unit: null })).toBe(1);
    expect(stepButtonBaseStep({ isLength: false, min: 0, max: 1, controlStep: 0.05, explicitStep: 0.05, unit: null })).toBe(0.05);
  });

  it("steps repeatedly without floating-point drift in mm and fractional inches", () => {
    let mm = 20;
    for (let i = 0; i < 10; i += 1) mm = wheelNextValue(mm, 1, 0.1, {});
    expect(mm).toBe(21);

    let inches = 1;
    for (let i = 0; i < 64; i += 1) inches = wheelNextValue(inches, 1, 1 / 64, {});
    expect(inches).toBe(2);
  });

  it("defaults showFieldStepButtons to false and normalizes saved values", () => {
    expect(DEFAULT_WORKPLANE_WORKSPACE.showFieldStepButtons).toBe(false);
    expect(normalizeWorkspaceSettings({}).showFieldStepButtons).toBe(false);
    expect(normalizeWorkspaceSettings({ showFieldStepButtons: true }).showFieldStepButtons).toBe(true);
    expect(normalizeWorkspaceSettings({ showFieldStepButtons: "yes" }).showFieldStepButtons).toBe(false);
    expect(SETTINGS_KEYWORDS["workspace.showFieldStepButtons"]).toEqual(expect.arrayContaining(["stepper", "spinner", "plus", "minus"]));
  });
});

describe("RangeProperty step buttons", () => {
  it("stays hidden by default and appears with the setting or in simple mode", () => {
    const container = mount(createElement(RangeProperty, {
      id: "width",
      label: "Width",
      value: 20,
      min: 1,
      max: 200,
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      onChange: vi.fn(),
    }));
    expect(container.querySelectorAll(".range-step-button").length).toBe(0);
    expect(container.querySelector(".range-value-stepper")).toBeNull();

    rerender(createElement(RangeProperty, {
      id: "width",
      label: "Width",
      value: 20,
      min: 1,
      max: 200,
      workspace: WITH_BUTTONS,
      onChange: vi.fn(),
    }));
    const buttons = container.querySelectorAll<HTMLButtonElement>(".range-step-button");
    expect(buttons.length).toBe(2);
    expect(buttons[0].type).toBe("button");
    expect(buttons[1].type).toBe("button");
    expect(buttons[0].tabIndex).toBe(-1);
    expect(buttons[1].tabIndex).toBe(-1);
    expect(buttons[0].getAttribute("aria-label")).toContain("Width");
    expect(buttons[1].getAttribute("aria-label")).toContain("Width");

    // Off in workspace, but simple mode turns them on unconditionally.
    rerender(createElement(RangeProperty, {
      id: "width",
      label: "Width",
      value: 20,
      min: 1,
      max: 200,
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      onChange: vi.fn(),
    }));
    expect(container.querySelectorAll(".range-step-button").length).toBe(0);
    act(() => setSimpleMode(true));
    expect(container.querySelectorAll(".range-step-button").length).toBe(2);
  });

  it("steps by 0.1 mm on click, ignores wheelFieldStep, supports modifiers, and never focuses the input", () => {
    setWheelSettings({ fieldStep: 5, dragStep: 0.01, turnStep: 0.1, millimetersPerUnit: 1 });
    const onChange = vi.fn();
    const onInteractionActiveChange = vi.fn();
    const container = mount(createElement(RangeProperty, {
      id: "width",
      label: "Width",
      value: 20,
      min: 1,
      max: 200,
      workspace: WITH_BUTTONS,
      onChange,
      onInteractionActiveChange,
    }));
    const input = container.querySelector<HTMLInputElement>('input[type="text"]')!;
    const [dec, inc] = Array.from(container.querySelectorAll<HTMLButtonElement>(".range-step-button"));

    pressButton(inc);
    releaseButton(inc);
    expect(onChange).toHaveBeenLastCalledWith(20.1);
    expect(document.activeElement).not.toBe(input);
    expect(onInteractionActiveChange.mock.calls).toEqual([[true], [false]]);

    // Shift scales by 10x (1 mm), Ctrl by 0.1x (0.01 mm), Alt by 0.01x (0.001 mm).
    pressButton(inc, { shiftKey: true });
    releaseButton(inc);
    expect(onChange).toHaveBeenLastCalledWith(21);

    pressButton(dec, { ctrlKey: true });
    releaseButton(dec);
    expect(onChange).toHaveBeenLastCalledWith(19.99);

    pressButton(inc, { altKey: true });
    releaseButton(inc);
    expect(onChange).toHaveBeenLastCalledWith(20.001);
  });

  it("repeats while held after 400 ms, speeds up, and uses one undo step for the whole hold", () => {
    vi.useFakeTimers();
    const values: number[] = [];
    const onInteractionActiveChange = vi.fn();

    function Controlled() {
      const [val, setVal] = useState(20);
      return createElement(RangeProperty, {
        id: "width",
        label: "Width",
        value: val,
        min: 1,
        max: 200,
        workspace: WITH_BUTTONS,
        onChange: (next: number) => {
          values.push(next);
          setVal(next);
        },
        onInteractionActiveChange,
      });
    }

    const container = mount(createElement(Controlled));
    const [, inc] = Array.from(container.querySelectorAll<HTMLButtonElement>(".range-step-button"));

    pressButton(inc, { pointerId: 7 });
    expect(values).toEqual([20.1]);
    expect(onInteractionActiveChange.mock.calls).toEqual([[true]]);

    // Before 400 ms: no repeat yet.
    act(() => { vi.advanceTimersByTime(350); });
    expect(values.length).toBe(1);

    // Past 400 ms + frame: repeats begin.
    act(() => { vi.advanceTimersByTime(100); });
    expect(values.length).toBe(2);
    expect(values[1]).toBe(20.2);

    // Hold longer: repeats accelerate and stay drift-free (20 -> ... -> 21 -> ...).
    act(() => { vi.advanceTimersByTime(1500); });
    const countAfterHold = values.length;
    expect(countAfterHold).toBeGreaterThanOrEqual(12);
    expect(values[9]).toBe(21);

    // Releasing outside (on window) stops repeating and closes the single undo step.
    releaseButton(window, { pointerId: 7 });
    expect(onInteractionActiveChange.mock.calls).toEqual([[true], [false]]);

    act(() => { vi.advanceTimersByTime(1000); });
    expect(values.length).toBe(countAfterHold);
  });

  it("stops repeating on window blur, when disabled, and when selection changes", () => {
    vi.useFakeTimers();
    const onChange = vi.fn();
    const onInteractionActiveChange = vi.fn();

    // 1. Window blur
    const container = mount(createElement(RangeProperty, {
      id: "width",
      label: "Width",
      value: 20,
      min: 1,
      max: 200,
      target: "shape-1",
      workspace: WITH_BUTTONS,
      onChange,
      onInteractionActiveChange,
    }));
    const [, inc] = Array.from(container.querySelectorAll<HTMLButtonElement>(".range-step-button"));
    pressButton(inc, { pointerId: 1 });
    act(() => { vi.advanceTimersByTime(500); });
    const afterBlur = onChange.mock.calls.length;
    expect(afterBlur).toBeGreaterThanOrEqual(2);
    act(() => { window.dispatchEvent(new Event("blur")); });
    act(() => { vi.advanceTimersByTime(600); });
    expect(onChange.mock.calls.length).toBe(afterBlur);
    expect(onInteractionActiveChange).toHaveBeenLastCalledWith(false);

    // 2. Disabled while held
    onChange.mockClear();
    pressButton(inc, { pointerId: 2 });
    act(() => { vi.advanceTimersByTime(500); });
    const beforeDisable = onChange.mock.calls.length;
    rerender(createElement(RangeProperty, {
      id: "width",
      label: "Width",
      value: 20,
      min: 1,
      max: 200,
      target: "shape-1",
      disabled: true,
      workspace: WITH_BUTTONS,
      onChange,
      onInteractionActiveChange,
    }));
    act(() => { vi.advanceTimersByTime(600); });
    expect(onChange.mock.calls.length).toBe(beforeDisable);

    // 3. Selection changes while held
    onChange.mockClear();
    rerender(createElement(RangeProperty, {
      id: "width",
      label: "Width",
      value: 20,
      min: 1,
      max: 200,
      target: "shape-1",
      disabled: false,
      workspace: WITH_BUTTONS,
      onChange,
      onInteractionActiveChange,
    }));
    pressButton(inc, { pointerId: 3 });
    act(() => { vi.advanceTimersByTime(500); });
    const beforeTargetChange = onChange.mock.calls.length;
    rerender(createElement(RangeProperty, {
      id: "width",
      label: "Width",
      value: 20,
      min: 1,
      max: 200,
      target: "shape-2",
      disabled: false,
      workspace: WITH_BUTTONS,
      onChange,
      onInteractionActiveChange,
    }));
    act(() => { vi.advanceTimersByTime(600); });
    expect(onChange.mock.calls.length).toBe(beforeTargetChange);
  });

  it("respects limits, gap, full turn, mixed values, disabled state, and inches", () => {
    const onChange = vi.fn();
    // At minimum: − disabled, + enabled
    const container = mount(createElement(RangeProperty, {
      id: "width",
      label: "Width",
      value: 1,
      min: 1,
      max: 10,
      typedMax: 10,
      workspace: WITH_BUTTONS,
      onChange,
    }));
    let [dec, inc] = Array.from(container.querySelectorAll<HTMLButtonElement>(".range-step-button"));
    expect(dec.disabled).toBe(true);
    expect(inc.disabled).toBe(false);

    // At typedMax: + disabled
    rerender(createElement(RangeProperty, {
      id: "width",
      label: "Width",
      value: 10,
      min: 1,
      max: 10,
      typedMax: 10,
      workspace: WITH_BUTTONS,
      onChange,
    }));
    expect(dec.disabled).toBe(false);
    expect(inc.disabled).toBe(true);

    // Mixed with no number: both disabled
    rerender(createElement(RangeProperty, {
      id: "width",
      label: "Width",
      value: 5,
      min: 1,
      max: 10,
      mixed: true,
      workspace: WITH_BUTTONS,
      onChange,
    }));
    expect(dec.disabled).toBe(true);
    expect(inc.disabled).toBe(true);

    // Gap: stepping into [2, 4] jumps across to 4
    rerender(createElement(RangeProperty, {
      id: "width",
      label: "Width",
      value: 2,
      min: 0,
      max: 10,
      gap: { from: 2, to: 4 },
      workspace: WITH_BUTTONS,
      onChange,
    }));
    pressButton(inc);
    releaseButton(inc);
    expect(onChange).toHaveBeenLastCalledWith(4);

    // Full turn: wraps past 180° to -179° and neither button is disabled at 180°
    rerender(createElement(RangeProperty, {
      id: "rotateX",
      label: "Rotate X",
      value: 180,
      min: -180,
      max: 180,
      step: 1,
      workspace: WITH_BUTTONS,
      onChange,
    }));
    [dec, inc] = Array.from(container.querySelectorAll<HTMLButtonElement>(".range-step-button"));
    expect(dec.disabled).toBe(false);
    expect(inc.disabled).toBe(false);
    pressButton(inc);
    releaseButton(inc);
    expect(onChange).toHaveBeenLastCalledWith(-179);

    // Fractional inches: steps by 1/64 in
    rerender(createElement(RangeProperty, {
      id: "width",
      label: "Width",
      value: 25.4,
      min: 1,
      max: 200,
      workspace: INCH_FRACTION_WITH_BUTTONS,
      onChange,
    }));
    [dec, inc] = Array.from(container.querySelectorAll<HTMLButtonElement>(".range-step-button"));
    pressButton(inc);
    releaseButton(inc);
    expect(onChange.mock.calls.at(-1)?.[0]).toBeCloseTo((1 + 1 / 64) * 25.4, 5);

    // Decimal inches: steps by 0.01 in
    rerender(createElement(RangeProperty, {
      id: "width",
      label: "Width",
      value: 25.4,
      min: 1,
      max: 200,
      workspace: INCH_DECIMAL_WITH_BUTTONS,
      onChange,
    }));
    pressButton(inc);
    releaseButton(inc);
    expect(onChange.mock.calls.at(-1)?.[0]).toBeCloseTo(1.01 * 25.4, 5);
  });

  it("steps from a half-typed number in this field, and commits another focused field first as its own undo step", () => {
    const events: string[] = [];
    const onChangeA = vi.fn((v: number) => events.push(`A:${v}`));
    const onChangeB = vi.fn((v: number) => events.push(`B:${v}`));
    const onHoldA = vi.fn((active: boolean) => events.push(`holdA:${active}`));
    const onHoldB = vi.fn((active: boolean) => events.push(`holdB:${active}`));

    const container = mount(createElement("div", null,
      createElement(RangeProperty, {
        id: "width",
        label: "Width",
        value: 20,
        min: 1,
        max: 200,
        workspace: WITH_BUTTONS,
        onChange: onChangeA,
        onInteractionActiveChange: onHoldA,
      }),
      createElement(RangeProperty, {
        id: "height",
        label: "Height",
        value: 30,
        min: 1,
        max: 200,
        workspace: WITH_BUTTONS,
        onChange: onChangeB,
        onInteractionActiveChange: onHoldB,
      }),
    ));

    const inputs = container.querySelectorAll<HTMLInputElement>('input[type="text"]');
    const rows = container.querySelectorAll<HTMLElement>(".range-property");
    const incA = rows[0].querySelector<HTMLButtonElement>(".range-step-increase")!;
    const incB = rows[1].querySelector<HTMLButtonElement>(".range-step-increase")!;

    // 1. Focus A, type half-typed "25.", press + on A -> steps to 25.1 and keeps focus in A.
    act(() => inputs[0].focus());
    typeIn(inputs[0], "25.");
    pressButton(incA);
    releaseButton(incA);
    expect(onChangeA).toHaveBeenLastCalledWith(25.1);
    expect(document.activeElement).toBe(inputs[0]);
    expect(inputs[0].value).toBe("25.10");

    // 2. Type "40" into A, then press + on B -> A commits 40 and ends holdA BEFORE B starts holdB and steps to 30.1.
    events.length = 0;
    typeIn(inputs[0], "40");
    pressButton(incB);
    releaseButton(incB);
    expect(events).toEqual(["A:40", "holdA:false", "holdB:true", "B:30.1", "holdB:false"]);
    expect(document.activeElement).not.toBe(inputs[1]);
  });

  it("still handles a programmatic button.click() after a pointer press that released outside, without double-stepping normal clicks", () => {
    const values: number[] = [];
    function Controlled() {
      const [val, setVal] = useState(20);
      return createElement(RangeProperty, {
        id: "width",
        label: "Width",
        value: val,
        min: 1,
        max: 200,
        workspace: WITH_BUTTONS,
        onChange: (next: number) => {
          values.push(next);
          setVal(next);
        },
      });
    }
    const container = mount(createElement(Controlled));
    const [, inc] = Array.from(container.querySelectorAll<HTMLButtonElement>(".range-step-button"));

    // Press on button, release outside (window): no click event fires on button.
    pressButton(inc, { pointerId: 11 });
    releaseButton(window, { pointerId: 11 });
    expect(values).toEqual([20.1]);

    // Subsequent programmatic/AT click (detail === 0) must still step once.
    act(() => { inc.click(); });
    expect(values).toEqual([20.1, 20.2]);

    // A normal mouse click (pointerdown + pointerup + click with detail === 1) steps only once.
    pressButton(inc, { pointerId: 12 });
    releaseButton(inc, { pointerId: 12 });
    act(() => { inc.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, detail: 1 })); });
    expect(values).toEqual([20.1, 20.2, 20.3]);
  });

  it("steps every catalogue shape length field by 0.1 mm (or its finer step / fixed pitch) on one + click", async () => {
    await loadTextFonts();
    if (!HTMLElement.prototype.scrollTo) HTMLElement.prototype.scrollTo = () => {};
    /** Length fields whose model snaps to a pitch rather than taking 0.1 mm. */
    const PITCH_SNAPPED_STEPS: Record<string, number> = {
      "openGrid:width": OPEN_GRID_PITCH,
      "openGrid:height": OPEN_GRID_PITCH,
      "skadis-open:width": SKADIS_OPEN_PERIOD,
      "skadis-open:height": SKADIS_OPEN_PERIOD,
    };

    const cases: Array<{ label: string; shape: ReturnType<typeof makeShapeFromAsset> }> = toolbarShapeAssets.map((asset) => ({
      label: asset.id,
      shape: { ...makeShapeFromAsset(asset), id: `cat-${asset.id}` },
    }));
    // Also test Skadis OpenGrid, Skadis Board with open edges (pitch-snapped variants), Skadis snap-peg (skadisArm), and Gridfinity with a label shelf.
    const skadisAsset = toolbarShapeAssets.find((asset) => asset.kind === "skadis");
    if (skadisAsset) {
      cases.push({
        label: "openGrid",
        shape: { ...makeShapeFromAsset(skadisAsset), id: "cat-openGrid", skadisPart: "openGrid", width: OPEN_GRID_PITCH * 4, height: OPEN_GRID_PITCH * 4 },
      });
      cases.push({
        label: "skadis-open",
        shape: {
          ...makeShapeFromAsset(skadisAsset),
          id: "cat-skadis-open",
          skadisPart: "board",
          skadisOpenEdges: "left,right,top,bottom",
          width: SKADIS_OPEN_PERIOD * 4,
          height: SKADIS_OPEN_PERIOD * 4,
        },
      });
      cases.push({
        label: "skadis-snapPeg",
        shape: { ...makeShapeFromAsset(skadisAsset), id: "cat-skadis-snapPeg", skadisPart: "snapPeg" },
      });
    }
    const gridfinityAsset = toolbarShapeAssets.find((asset) => asset.kind === "gridfinityBin");
    if (gridfinityAsset) {
      cases.push({
        label: "gridfinity-label",
        shape: { ...makeShapeFromAsset(gridfinityAsset), id: "cat-gridfinity-label", gridfinityLabelFront: true },
      });
    }

    const failures: string[] = [];
    let checkedFields = 0;

    let current = cases[0].shape;
    const renderShape = (s: (typeof cases)[number]["shape"]) =>
      createElement(ShapeInspector, {
        shape: s,
        snap: 1,
        snapOpen: false,
        workspace: WITH_BUTTONS,
        onUpdate: (patch) => {
          current = { ...current, ...patch };
        },
        onSnapChange: vi.fn(),
        onSnapOpenChange: vi.fn(),
      });
    const container = mount(renderShape(current));

    for (const { label, shape: initialShape } of cases) {
      current = initialShape;
      rerender(renderShape(current));
      const rows = Array.from(container.querySelectorAll<HTMLElement>("label.range-property[data-property]"));
      const lengthIds = rows
        .map((row) => row.getAttribute("data-property")!)
        .filter((id) => propertyUsesLengthUnit(id));

      for (const id of lengthIds) {
        // Reset shape before testing each field independently.
        if (current !== initialShape) {
          current = initialShape;
          rerender(renderShape(current));
        }
        const row = container.querySelector<HTMLElement>(`label.range-property[data-property="${id}"]`);
        if (!row) continue;
        const inc = row.querySelector<HTMLButtonElement>(".range-step-increase");
        const input = row.querySelector<HTMLInputElement>('input[type="text"]');
        const range = row.querySelector<HTMLInputElement>('input[type="range"]');
        if (!inc || !input || !range || inc.disabled) continue;

        const before = Number.parseFloat(input.value);
        if (!Number.isFinite(before)) continue;
        const rangeStep = Number.parseFloat(range.step);
        const rangeMin = Number.parseFloat(range.min);
        const rangeMax = Number.parseFloat(range.max);
        const span = Math.abs(rangeMax - rangeMin);

        checkedFields += 1;
        act(() => { inc.click(); });
        rerender(renderShape(current));

        const updatedInput = container.querySelector<HTMLInputElement>(`label.range-property[data-property="${id}"] input[type="text"]`);
        const after = updatedInput ? Number.parseFloat(updatedInput.value) : Number.NaN;
        let delta = Math.round((after - before) * 1e6) / 1e6;

        const pitchKey = `${label}:${id}`;
        const expected = PITCH_SNAPPED_STEPS[pitchKey]
          ?? (Number.isFinite(rangeStep) && rangeStep > 0 && rangeStep < 0.1 && (rangeStep !== 0.01 || span < 2) ? rangeStep : 0.1);

        // Fields that start at 0 with a gap to their minimum (e.g. eggHole, hingeKnuckleWidth, pipeClampDiameter2, skadisScrewSpacing)
        // jump across the gap on the first click; verify that the next click steps by `expected` (0.1 mm).
        if (!PITCH_SNAPPED_STEPS[pitchKey] && before === 0 && delta > expected) {
          const nextInc = container.querySelector<HTMLButtonElement>(`label.range-property[data-property="${id}"] .range-step-increase`);
          if (nextInc && !nextInc.disabled) {
            act(() => { nextInc.click(); });
            rerender(renderShape(current));
            const secondInput = container.querySelector<HTMLInputElement>(`label.range-property[data-property="${id}"] input[type="text"]`);
            const afterSecond = secondInput ? Number.parseFloat(secondInput.value) : Number.NaN;
            delta = Math.round((afterSecond - after) * 1e6) / 1e6;
          }
        }

        if (!(delta > 0)) {
          failures.push(`${label}.${id}: value did not increase (before=${before}, after=${after}, expected +${expected})`);
        } else if (Math.abs(delta - expected) > 1e-4 && after < rangeMax - 1e-4) {
          failures.push(`${label}.${id}: delta=${delta} !== expected ${expected} (before=${before}, after=${after}, rangeStep=${rangeStep}, span=${span})`);
        }
      }
    }

    expect(checkedFields).toBeGreaterThan(100);
    expect(failures).toEqual([]);
  }, 60_000);
});
