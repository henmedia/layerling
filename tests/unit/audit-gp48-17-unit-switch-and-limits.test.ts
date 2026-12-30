// @vitest-environment jsdom
import { act, createElement, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { setLanguage } from "@/lib/i18n";
import { setLengthUnit } from "@/lib/measurementUnits";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import { CompactMeasureField, RangeProperty } from "@/components/workplane/ShapeInspector";
import { EdgeModifierSlider } from "@/components/workplane/EdgeModifierPanel";
import { PointCoordinateField } from "@/components/workplane/ViewportOverlays";
import { SketchImageRange } from "@/components/SketchWorkspace";
import type { WorkplaneWorkspaceSettings } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const MM_WS: WorkplaneWorkspaceSettings = { ...DEFAULT_WORKPLANE_WORKSPACE, showFieldStepButtons: true };
const CM_WS: WorkplaneWorkspaceSettings = { ...MM_WS, units: "Metric (Default)", scale: "1:10 (centimeters)" };
const M_WS: WorkplaneWorkspaceSettings = { ...MM_WS, units: "Metric (Default)", scale: "1:1000 (meters)" };
const IN_FRAC_WS: WorkplaneWorkspaceSettings = { ...MM_WS, units: "Imperial", scale: "1:1 (inches)", inchFormat: "fraction" };
const IN_DEC_WS: WorkplaneWorkspaceSettings = { ...MM_WS, units: "Imperial", scale: "1:1 (inches)", inchFormat: "decimal" };
const FT_WS: WorkplaneWorkspaceSettings = { ...MM_WS, units: "Imperial", scale: "1:1 (feet)" };
const STUD_WS: WorkplaneWorkspaceSettings = { ...MM_WS, units: "Bricks", scale: "1:1 (studs)" };

let root: Root | null = null;
let host: HTMLElement | null = null;

function mount(el: ReturnType<typeof createElement>) {
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => root!.render(el));
  return host;
}

function unmount() {
  act(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
}

function setInputValue(input: HTMLInputElement, value: string) {
  const desc = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!;
  desc.set!.call(input, value);
  input.dispatchEvent(new Event("input", { bubbles: true }));
}

function ptr(type: string) {
  const EventCtor = typeof PointerEvent !== "undefined" ? PointerEvent : MouseEvent;
  const event = new EventCtor(type, { bubbles: true, cancelable: true, button: 0 });
  Object.defineProperty(event, "pointerId", { value: 1 });
  Object.defineProperty(event, "pointerType", { value: "mouse" });
  return event;
}

function clickStep(button: HTMLButtonElement) {
  act(() => { button.dispatchEvent(ptr("pointerdown")); });
  act(() => { button.dispatchEvent(ptr("pointerup")); });
}

beforeEach(() => {
  setLanguage("en", false);
  setLengthUnit(MM_WS);
});

afterEach(() => {
  unmount();
  setLengthUnit(MM_WS);
});

describe("GP48-17: unit switching while editing and exact step-button bounds", () => {
  it("resyncs RangeProperty draft when switching mm -> in while focused (untouched and edited)", () => {
    let latest = 25.4;
    function Harness() {
      const [ws, setWs] = useState(MM_WS);
      const [val, setVal] = useState(25.4);
      latest = val;
      return createElement("div", null,
        createElement("button", { type: "button", id: "to-in", onClick: () => setWs(IN_DEC_WS) }, "in"),
        createElement(RangeProperty, {
          id: "width",
          label: "Width",
          value: val,
          min: 0.1,
          max: 200,
          step: 0.1,
          workspace: ws,
          onChange: setVal,
        }),
      );
    }
    const c = mount(createElement(Harness));
    const input = c.querySelector<HTMLInputElement>('input[type="text"]')!;

    // Untouched: focus in mm ("25.40"), switch to in -> should show "1.00", ArrowUp should NOT jump to 646 mm!
    act(() => { input.focus(); });
    expect(input.value).toBe("25.40");
    act(() => { c.querySelector<HTMLButtonElement>("#to-in")!.click(); });
    expect(input.value).toBe("1.00");
    act(() => { input.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowUp", bubbles: true })); });
    expect(latest).toBeCloseTo(25.4 + 25.4 / 16, 3);
    unmount();

    // Edited: type "50.8" in mm, switch to in without blurring, blur -> commits 50.8 mm (2.00 in), NOT 50.8 in (1290 mm)
    let latestEdited = 25.4;
    function EditedHarness() {
      const [ws, setWs] = useState(MM_WS);
      const [val, setVal] = useState(25.4);
      latestEdited = val;
      return createElement("div", null,
        createElement("button", { type: "button", id: "to-in", onClick: () => setWs(IN_DEC_WS) }, "in"),
        createElement(RangeProperty, {
          id: "width",
          label: "Width",
          value: val,
          min: 0.1,
          max: 2000,
          step: 0.1,
          workspace: ws,
          onChange: setVal,
        }),
      );
    }
    const c2 = mount(createElement(EditedHarness));
    const input2 = c2.querySelector<HTMLInputElement>('input[type="text"]')!;
    act(() => { input2.focus(); setInputValue(input2, "50.8"); });
    act(() => { c2.querySelector<HTMLButtonElement>("#to-in")!.click(); });
    expect(input2.value).toBe("2.00");
    act(() => { input2.blur(); });
    expect(latestEdited).toBeCloseTo(50.8, 4);
  });

  it("resyncs EdgeModifierSlider, CompactMeasureField, and PointCoordinateField when unit switches while focused", () => {
    // EdgeModifierSlider
    function SliderHarness() {
      const [ws, setWs] = useState(MM_WS);
      const [val, setVal] = useState(25.4);
      return createElement("div", null,
        createElement("button", { type: "button", id: "to-in", onClick: () => setWs(IN_DEC_WS) }, "in"),
        createElement(EdgeModifierSlider, {
          label: "Wall",
          value: val,
          min: 0.1,
          max: 200,
          step: 0.1,
          length: true,
          workspace: ws,
          onChange: setVal,
        }),
      );
    }
    const sc = mount(createElement(SliderHarness));
    const sInput = sc.querySelector<HTMLInputElement>('input[type="text"]')!;
    act(() => { sInput.focus(); });
    expect(sInput.value).toBe("25.40");
    act(() => { sc.querySelector<HTMLButtonElement>("#to-in")!.click(); });
    expect(sInput.value).toBe("1.00");
    unmount();

    // CompactMeasureField
    function CompactHarness() {
      const [ws, setWs] = useState(MM_WS);
      const [val, setVal] = useState(25.4);
      return createElement("div", null,
        createElement("button", { type: "button", id: "to-in", onClick: () => setWs(IN_DEC_WS) }, "in"),
        createElement(CompactMeasureField, {
          label: "Shaft",
          value: val,
          min: 0.5,
          max: 200,
          workspace: ws,
          onChange: setVal,
        }),
      );
    }
    const cc = mount(createElement(CompactHarness));
    const cInput = cc.querySelector<HTMLInputElement>('input[type="text"]')!;
    act(() => { cInput.focus(); });
    expect(cInput.value).toBe("25.40");
    act(() => { cc.querySelector<HTMLButtonElement>("#to-in")!.click(); });
    expect(cInput.value).toBe("1.00");
    unmount();

    // PointCoordinateField
    function PointHarness() {
      const [ws, setWs] = useState(MM_WS);
      return createElement("div", null,
        createElement("button", { type: "button", id: "to-in", onClick: () => setWs(IN_DEC_WS) }, "in"),
        createElement(PointCoordinateField, { label: "X", value: 25.4, workspace: ws, onCommit: vi.fn() }),
      );
    }
    const pc = mount(createElement(PointHarness));
    const pInput = pc.querySelector<HTMLInputElement>('input[type="text"]')!;
    act(() => { pInput.focus(); });
    expect(pInput.value).toBe("25.40");
    act(() => { pc.querySelector<HTMLButtonElement>("#to-in")!.click(); });
    expect(pInput.value).toBe("1.00");
  });

  it("step buttons reach exact min and max in inches, cm, m, ft, and stud on newest shape fields", () => {
    const fields = [
      { id: "panelScaleDiameter", min: 10, max: 120, typedMax: 300, step: 0.5 },
      { id: "panelScaleLength", min: 15, max: 200, typedMax: 400, step: 1 },
      { id: "panelScaleTextSize", min: 2.5, max: 15, typedMax: 40, step: 0.5 },
      { id: "pipeFittingWall", min: 0.8, max: 15, typedMax: 15, step: 0.01 },
      { id: "pipeFittingClearance", min: 0, max: 2, typedMax: 2, step: 0.01 },
      { id: "bellDepth", min: 2, max: 200, typedMax: 200, step: 0.5 },
      { id: "bellClearance", min: 0, max: 2, typedMax: 2, step: 0.05 },
      { id: "eggOpenWallCell", min: 4, max: 30, typedMax: 30, step: 0.5 },
      { id: "towerPlay", min: 0, max: 1, typedMax: 1, step: 0.05 },
      { id: "linearClearance", min: 0, max: 1, typedMax: 1, step: 0.05 },
      { id: "linearSlotGap", min: 0.1, max: 1, typedMax: 1, step: 0.05 },
    ];

    for (const ws of [MM_WS, CM_WS, M_WS, IN_FRAC_WS, IN_DEC_WS, FT_WS, STUD_WS]) {
      for (const f of fields) {
        let val = f.min;
        function Harness() {
          const [v, setV] = useState(f.min);
          val = v;
          return createElement(RangeProperty, {
            id: f.id,
            label: f.id,
            value: v,
            min: f.min,
            max: f.max,
            typedMax: f.typedMax,
            step: f.step,
            workspace: ws,
            onChange: setV,
          });
        }
        const c = mount(createElement(Harness));
        const input = c.querySelector<HTMLInputElement>('input[type="text"]')!;
        const dec = c.querySelector<HTMLButtonElement>(".range-step-decrease")!;
        const inc = c.querySelector<HTMLButtonElement>(".range-step-increase")!;

        // At min -> + then - must land on exact min
        expect(dec.disabled, `${f.id} ${ws.scale} dec at min`).toBe(true);
        clickStep(inc);
        expect(val, `${f.id} ${ws.scale} after + from min`).toBeGreaterThan(f.min);
        clickStep(dec);
        expect(val, `${f.id} ${ws.scale} back to exact min`).toBe(f.min);
        expect(dec.disabled, `${f.id} ${ws.scale} dec disabled after returning to min`).toBe(true);

        // At max -> - then + must land on exact typedMax
        act(() => { input.focus(); setInputValue(input, "99999"); input.blur(); });
        expect(val, `${f.id} ${ws.scale} clamped to max`).toBe(f.typedMax);
        expect(inc.disabled, `${f.id} ${ws.scale} inc at max`).toBe(true);
        clickStep(dec);
        expect(val, `${f.id} ${ws.scale} after - from max`).toBeLessThan(f.typedMax);
        clickStep(inc);
        expect(val, `${f.id} ${ws.scale} back to exact max`).toBe(f.typedMax);
        expect(inc.disabled, `${f.id} ${ws.scale} inc disabled after returning to max`).toBe(true);

        unmount();
      }
    }
  });

  it("EdgeModifierSlider and SketchImageRange step buttons reach exact min and max in inches", () => {
    let eVal = 10;
    function SliderHarness() {
      const [v, setV] = useState(10);
      eVal = v;
      return createElement(EdgeModifierSlider, {
        label: "Perimeter",
        value: v,
        min: 10,
        max: 400,
        step: 0.5,
        length: true,
        workspace: IN_DEC_WS,
        onChange: setV,
      });
    }
    const ec = mount(createElement(SliderHarness));
    const eInput = ec.querySelector<HTMLInputElement>('input[type="text"]')!;
    const eDec = ec.querySelector<HTMLButtonElement>(".range-step-decrease")!;
    const eInc = ec.querySelector<HTMLButtonElement>(".range-step-increase")!;
    clickStep(eInc);
    clickStep(eDec);
    expect(eVal).toBe(10);
    act(() => { eInput.focus(); setInputValue(eInput, "9999"); eInput.blur(); });
    expect(eVal).toBe(400);
    clickStep(eDec);
    clickStep(eInc);
    expect(eVal).toBe(400);
    unmount();

    setLengthUnit(IN_FRAC_WS);
    let sVal = 10;
    function SketchHarness() {
      const [v, setV] = useState(10);
      sVal = v;
      return createElement(SketchImageRange, {
        label: "Width",
        value: v,
        min: 10,
        max: 400,
        accuracy: 2,
        suffix: "mm",
        showStepButtons: true,
        onChange: setV,
      });
    }
    const sc = mount(createElement(SketchHarness));
    const sDec = sc.querySelector<HTMLButtonElement>(".range-step-decrease")!;
    const sInc = sc.querySelector<HTMLButtonElement>(".range-step-increase")!;
    clickStep(sInc);
    clickStep(sDec);
    expect(sVal).toBe(10);
  });
});
