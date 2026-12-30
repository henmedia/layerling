// @vitest-environment jsdom
import { act, createElement, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PenHoverTips } from "@/components/PenHoverTips";
import { SketchImageRange } from "@/components/SketchWorkspace";
import { EdgeModifierSlider } from "@/components/workplane/EdgeModifierPanel";
import { LidPanel } from "@/components/workplane/LidPanel";
import { MeshSimplifyPanel } from "@/components/workplane/MeshSimplifyPanel";
import { SplitPanel } from "@/components/workplane/SplitPanel";
import { escapeWasHandled } from "@/lib/escapeHandled";
import { setLanguage } from "@/lib/i18n";
import { LID_DEFAULTS, MIN_BAYONET_TURN, MIN_LID_LABEL_SIZE, normalizeLidOptions, type LidOptions } from "@/lib/lidTool";
import { setLengthUnit } from "@/lib/measurementUnits";
import { settingHintProps } from "@/lib/settingHelpCard";
import { setSimpleMode } from "@/lib/simpleMode";
import { MIN_DOVETAIL_STOP, MIN_LIP_WIDTH, normalizeSplitConnectorOptions, SPLIT_CONNECTOR_DEFAULTS, type SplitConnectorOptions } from "@/lib/splitConnectors";
import { clampSplitFitBedHeight, SPLIT_FIT_BED_MIN, type SplitFitBed } from "@/lib/splitFit";
import { PATTERN_PERIOD_MIN } from "@/lib/stretchPattern";
import { useStepHold } from "@/lib/useStepHold";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneWorkspaceSettings } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let host: HTMLElement | null = null;

const WITH_BUTTONS: WorkplaneWorkspaceSettings = {
  ...DEFAULT_WORKPLANE_WORKSPACE,
  showFieldStepButtons: true,
};

const FRAC_INCH_WITH_BUTTONS: WorkplaneWorkspaceSettings = {
  ...WITH_BUTTONS,
  units: "Imperial",
  scale: "1:1 (inches)",
  inchFormat: "fraction",
};

beforeEach(() => {
  setLanguage("en");
  setSimpleMode(false);
  setLengthUnit(DEFAULT_WORKPLANE_WORKSPACE);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  act(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
  setSimpleMode(false);
  setLengthUnit(DEFAULT_WORKPLANE_WORKSPACE);
  document.body.innerHTML = "";
});

function mount(element: ReturnType<typeof createElement>) {
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => root!.render(element));
  return host;
}

function ptr(type: string, init: Record<string, unknown> = {}) {
  const EventCtor = typeof PointerEvent !== "undefined" ? PointerEvent : MouseEvent;
  const event = new EventCtor(type, { bubbles: true, cancelable: true, button: 0, ...init });
  if (typeof (event as { pointerId?: number }).pointerId !== "number") {
    Object.defineProperty(event, "pointerId", { value: init.pointerId ?? 1 });
  }
  if (typeof (event as { pointerType?: string }).pointerType !== "string") {
    Object.defineProperty(event, "pointerType", { value: init.pointerType ?? "mouse" });
  }
  if ("buttons" in init && (event as { buttons?: number }).buttons !== init.buttons) {
    Object.defineProperty(event, "buttons", { value: init.buttons });
  }
  return event;
}

function clickStep(button: HTMLButtonElement, init: Record<string, unknown> = {}) {
  act(() => { button.dispatchEvent(ptr("pointerdown", init)); });
  act(() => { button.dispatchEvent(ptr("pointerup", init)); });
}

function findSliderRow(container: HTMLElement, textPattern: RegExp) {
  const row = Array.from(container.querySelectorAll<HTMLElement>(".edge-modifier-slider")).find((el) =>
    textPattern.test(el.querySelector(".range-property-name")?.textContent ?? ""),
  );
  if (!row) throw new Error(`Slider row not found for ${textPattern}`);
  return {
    row,
    input: row.querySelector<HTMLInputElement>('input[type="text"]')!,
    range: row.querySelector<HTMLInputElement>('input[type="range"]')!,
    dec: row.querySelector<HTMLButtonElement>(".range-step-decrease")!,
    inc: row.querySelector<HTMLButtonElement>(".range-step-increase")!,
  };
}

describe("GP48-03: tool-window step buttons and hover help", () => {
  it("keeps whole-number sliders with decimals={0} stepping by whole integers under Ctrl/Alt", () => {
    const onChange = vi.fn();
    const c = mount(createElement(EdgeModifierSlider, {
      label: "Pieces",
      value: 2,
      min: 2,
      max: 20,
      step: 1,
      decimals: 0,
      workspace: WITH_BUTTONS,
      onChange,
    }));
    const { inc } = findSliderRow(c, /Pieces/);
    clickStep(inc, { ctrlKey: true });
    expect(onChange).toHaveBeenLastCalledWith(3);
    clickStep(inc, { altKey: true });
    expect(onChange).toHaveBeenLastCalledWith(3);
  });

  it("steps whole-mm length sliders (step >= 1) by 1 mm so every click visibly changes the shown value", () => {
    function ControlledWidth() {
      const [val, setVal] = useState(200);
      return createElement(EdgeModifierSlider, {
        label: "Width",
        value: val,
        min: 10,
        max: 1000,
        step: 1,
        length: true,
        workspace: WITH_BUTTONS,
        onChange: setVal,
      });
    }
    const c = mount(createElement(ControlledWidth));
    const { input, inc, dec } = findSliderRow(c, /Width/);
    expect(input.value).toBe("200");
    clickStep(inc);
    expect(input.value).toBe("201");
    clickStep(dec);
    expect(input.value).toBe("200");
  });

  it("steps LidPanel hingeKnuckles cleanly across 0 <-> 3 <-> 5 <-> 7 and bayonetTurn across 0 <-> 15", () => {
    function ControlledLid({ initial }: { initial: Partial<LidOptions> }) {
      const [settings, setSettings] = useState<LidOptions>(() => normalizeLidOptions({ ...LID_DEFAULTS, ...initial }));
      return createElement(LidPanel, {
        targetName: "Box",
        settings,
        workspace: WITH_BUTTONS,
        busy: false,
        error: null,
        onChange: (patch: Partial<LidOptions>) => setSettings((cur) => normalizeLidOptions({ ...cur, ...patch })),
        onApply: vi.fn(),
        onCancel: vi.fn(),
      });
    }

    // 1. Hinge knuckles: 0 -> 3 -> 5 -> 3 -> 0 (previously - was completely dead at every odd value!)
    const c = mount(createElement(ControlledLid, { initial: { type: "plug", hinge: true, hingeStyle: "outside", hingeKnuckles: 0 } }));
    let row = findSliderRow(c, /knuckle/i);
    expect(row.input.value).toBe("0");
    clickStep(row.inc);
    row = findSliderRow(c, /knuckle/i);
    expect(row.input.value).toBe("3");
    clickStep(row.inc);
    row = findSliderRow(c, /knuckle/i);
    expect(row.input.value).toBe("5");
    clickStep(row.dec);
    row = findSliderRow(c, /knuckle/i);
    expect(row.input.value).toBe("3");
    clickStep(row.dec);
    row = findSliderRow(c, /knuckle/i);
    expect(row.input.value).toBe("0");
    expect(row.dec.disabled).toBe(true);

    // 2. Bayonet turn: 0 -> 15 -> 20 -> 15 -> 0 (previously - at 15 clamped back to 15!)
    act(() => root!.unmount());
    const c2 = mount(createElement(ControlledLid, { initial: { type: "bayonet", bayonetTurn: 0 } }));
    let turn = findSliderRow(c2, /turn/i);
    expect(turn.input.value).toBe("0");
    clickStep(turn.inc);
    turn = findSliderRow(c2, /turn/i);
    expect(turn.input.value).toBe(String(MIN_BAYONET_TURN));
    clickStep(turn.inc);
    turn = findSliderRow(c2, /turn/i);
    expect(turn.input.value).toBe(String(MIN_BAYONET_TURN + 5));
    clickStep(turn.dec);
    turn = findSliderRow(c2, /turn/i);
    expect(turn.input.value).toBe(String(MIN_BAYONET_TURN));
    clickStep(turn.dec);
    turn = findSliderRow(c2, /turn/i);
    expect(turn.input.value).toBe("0");
  });

  it("steps and holds gap-from-zero sliders in SplitPanel and LidPanel without bouncing back to 0 or floor", () => {
    vi.useFakeTimers();
    const values: number[] = [];
    function ControlledSplit() {
      const [connectors, setConnectors] = useState<SplitConnectorOptions>(() =>
        normalizeSplitConnectorOptions({ ...SPLIT_CONNECTOR_DEFAULTS, kind: "teeth", teethEdge: 0 }),
      );
      const [bed, setBed] = useState<SplitFitBed>({ width: 200, depth: 200, height: 0, round: false });
      const [mode, setMode] = useState<"split" | "fit" | "stretch">("split");
      const [stretchPeriod, setStretchPeriod] = useState(0);
      return createElement("div", null,
        createElement("button", { type: "button", id: "to-dovetail", onClick: () => setConnectors((cur) => normalizeSplitConnectorOptions({ ...cur, kind: "dovetail", dovetailStop: 0 })) }),
        createElement("button", { type: "button", id: "to-lip", onClick: () => setConnectors((cur) => normalizeSplitConnectorOptions({ ...cur, kind: "lip", lipWidth: 0 })) }),
        createElement("button", { type: "button", id: "to-fit", onClick: () => setMode("fit") }),
        createElement("button", { type: "button", id: "to-stretch", onClick: () => setMode("stretch") }),
        createElement(SplitPanel, {
          axis: "x",
          rotation: [0, 0],
          position: 0,
          min: -50,
          max: 50,
          targetCount: 1,
          mode,
          pieces: 2,
          stretch: 10,
          stretchFill: "pattern",
          stretchPeriod,
          fitBed: bed,
          fitMargin: 5,
          fitPlan: null,
          fitOverhang: 0,
          fitRefusal: null,
          fitSource: "Workplane",
          picking: false,
          facePicked: false,
          facePosition: null,
          busy: false,
          error: null,
          connectors,
          connectorPreview: { state: "idle" },
          workspace: WITH_BUTTONS,
          onModeChange: setMode as (m: "split" | "stretch" | "fit" | "colors") => void,
          onStretchPeriodChange: (v: number) => { values.push(v); setStretchPeriod(v); },
          onFitBedChange: (patch: Partial<SplitFitBed>) => setBed((cur) => ({ ...cur, ...patch, height: patch.height !== undefined ? clampSplitFitBedHeight(patch.height, cur.height) : cur.height })),
          onPickToggle: vi.fn(),
          onAxisChange: vi.fn(),
          onAlignToWorkplane: vi.fn(),
          onRotationChange: vi.fn(),
          onPositionChange: vi.fn(),
          onConnectorsChange: (patch: Partial<SplitConnectorOptions>) => setConnectors((cur) => {
            const next = normalizeSplitConnectorOptions({ ...cur, ...patch });
            values.push(next.dovetailStop || next.lipWidth || next.teethEdge);
            return next;
          }),
          onApply: vi.fn(),
          onCancel: vi.fn(),
        }),
      );
    }

    const c = mount(createElement(ControlledSplit));
    // 1. split.teethEdge: 0 -> 0.5 -> 0 (previously - at 0.5 clamped back to 0.5!)
    let teeth = findSliderRow(c, /straight ends/i);
    expect(teeth.input.value).toBe("0.00");
    clickStep(teeth.inc);
    teeth = findSliderRow(c, /straight ends/i);
    expect(Number(teeth.input.value)).toBeCloseTo(0.5, 4);
    clickStep(teeth.dec);
    teeth = findSliderRow(c, /straight ends/i);
    expect(Number(teeth.input.value)).toBeCloseTo(0, 4);

    // 2. split.dovetailStop: hold + from 0 must cross MIN_DOVETAIL_STOP and keep climbing (no bounce back to 0!)
    act(() => { c.querySelector<HTMLButtonElement>("#to-dovetail")!.click(); });
    let stopRow = findSliderRow(c, /closed end/i);
    expect(Number(stopRow.input.value)).toBe(0);
    act(() => { stopRow.inc.dispatchEvent(ptr("pointerdown")); });
    act(() => { vi.advanceTimersByTime(700); });
    act(() => { stopRow.inc.dispatchEvent(ptr("pointerup")); });
    stopRow = findSliderRow(c, /closed end/i);
    expect(Number(stopRow.input.value)).toBeGreaterThan(MIN_DOVETAIL_STOP);
    // Hold - back down through MIN_DOVETAIL_STOP to 0 (no bounce back up!)
    act(() => { stopRow.dec.dispatchEvent(ptr("pointerdown")); });
    act(() => { vi.advanceTimersByTime(1500); });
    act(() => { stopRow.dec.dispatchEvent(ptr("pointerup")); });
    stopRow = findSliderRow(c, /closed end/i);
    expect(Number(stopRow.input.value)).toBe(0);

    // 3. split.lipWidth: hold + from 0 crosses MIN_LIP_WIDTH and climbs; hold - returns cleanly to 0
    act(() => { c.querySelector<HTMLButtonElement>("#to-lip")!.click(); });
    let lipRow = findSliderRow(c, /width/i);
    act(() => { lipRow.inc.dispatchEvent(ptr("pointerdown")); });
    act(() => { vi.advanceTimersByTime(700); });
    act(() => { lipRow.inc.dispatchEvent(ptr("pointerup")); });
    lipRow = findSliderRow(c, /width/i);
    expect(Number(lipRow.input.value)).toBeGreaterThan(MIN_LIP_WIDTH);
    act(() => { lipRow.dec.dispatchEvent(ptr("pointerdown")); });
    act(() => { vi.advanceTimersByTime(1500); });
    act(() => { lipRow.dec.dispatchEvent(ptr("pointerup")); });
    lipRow = findSliderRow(c, /width/i);
    expect(Number(lipRow.input.value)).toBe(0);

    // 4. split.fitHeight: hold + from 0 crosses SPLIT_FIT_BED_MIN (10 mm) and climbs; hold - returns cleanly to 0
    act(() => { c.querySelector<HTMLButtonElement>("#to-fit")!.click(); });
    let heightRow = findSliderRow(c, /height/i);
    act(() => { heightRow.inc.dispatchEvent(ptr("pointerdown")); });
    act(() => { vi.advanceTimersByTime(700); });
    act(() => { heightRow.inc.dispatchEvent(ptr("pointerup")); });
    heightRow = findSliderRow(c, /height/i);
    expect(Number(heightRow.input.value)).toBeGreaterThan(SPLIT_FIT_BED_MIN);
    act(() => { heightRow.dec.dispatchEvent(ptr("pointerdown")); });
    act(() => { vi.advanceTimersByTime(1500); });
    act(() => { heightRow.dec.dispatchEvent(ptr("pointerup")); });
    heightRow = findSliderRow(c, /height/i);
    expect(Number(heightRow.input.value)).toBe(0);

    // 5. split.patternPeriod: hold + from 0 crosses PATTERN_PERIOD_MIN and climbs; hold - returns to 0
    act(() => { c.querySelector<HTMLButtonElement>("#to-stretch")!.click(); });
    let periodRow = findSliderRow(c, /spacing|period/i);
    act(() => { periodRow.inc.dispatchEvent(ptr("pointerdown")); });
    act(() => { vi.advanceTimersByTime(700); });
    act(() => { periodRow.inc.dispatchEvent(ptr("pointerup")); });
    periodRow = findSliderRow(c, /spacing|period/i);
    expect(Number(periodRow.input.value)).toBeGreaterThan(PATTERN_PERIOD_MIN);
    act(() => { periodRow.dec.dispatchEvent(ptr("pointerdown")); });
    act(() => { vi.advanceTimersByTime(1500); });
    act(() => { periodRow.dec.dispatchEvent(ptr("pointerup")); });
    periodRow = findSliderRow(c, /spacing|period/i);
    expect(Number(periodRow.input.value)).toBe(0);
  });

  it("steps SketchImageRange by 1/64 in when fractional inches are active so every click changes the shown fraction", () => {
    setLengthUnit(FRAC_INCH_WITH_BUTTONS);
    function ControlledImageWidth() {
      const [val, setVal] = useState(25.4); // exactly 1 in
      return createElement(SketchImageRange, {
        label: "Width",
        value: val,
        min: 0.5,
        max: 250,
        accuracy: 2,
        suffix: "mm",
        showStepButtons: true,
        onChange: setVal,
      });
    }
    const c = mount(createElement(ControlledImageWidth));
    const input = c.querySelector<HTMLInputElement>("input.sketch-image-number-input")!;
    const inc = c.querySelector<HTMLButtonElement>(".range-step-increase")!;
    const seen = [input.value];
    for (let i = 0; i < 4; i++) {
      clickStep(inc);
      seen.push(input.value);
    }
    // Every click must produce a distinct fractional inch string (1 -> 1 1/64 -> 1 1/32 -> 1 3/64 -> 1 1/16)
    expect(new Set(seen).size).toBe(5);
  });

  it("stops useStepHold requestAnimationFrame loop when mouse button is released outside (pointermove with buttons=0) or button becomes disabled", () => {
    vi.useFakeTimers();
    let ticks = 0;
    let rafActive = 0;
    const origRaf = window.requestAnimationFrame;
    const origCancel = window.cancelAnimationFrame;
    let nextId = 1;
    const callbacks = new Map<number, FrameRequestCallback>();
    vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) => {
      rafActive += 1;
      const id = nextId++;
      callbacks.set(id, cb);
      return id;
    });
    vi.stubGlobal("cancelAnimationFrame", (id: number) => {
      if (callbacks.delete(id)) rafActive -= 1;
    });

    function HoldHarness() {
      const [val, setVal] = useState(5);
      const hold = useStepHold({
        enabled: true,
        value: val,
        readStart: () => ({ ok: true, value: val, canDecrease: true, canIncrease: true }),
        perform: (dir, _m, from) => {
          ticks += 1;
          const next = from + dir;
          setVal(next);
          return { nextDisplay: next, nextModel: next, atLimit: false };
        },
      });
      return createElement("button", { type: "button", id: "step-btn", ...hold.buttonHandlers(1) }, "+");
    }

    const c = mount(createElement(HoldHarness));
    const btn = c.querySelector<HTMLButtonElement>("#step-btn")!;
    // Real mouse press carries buttons: 1
    act(() => { btn.dispatchEvent(ptr("pointerdown", { pointerId: 1, pointerType: "mouse", buttons: 1 })); });
    expect(ticks).toBe(1);
    // Simulate mouse moved back into window after being released outside (buttons === 0, no pointerup received)
    act(() => { window.dispatchEvent(ptr("pointermove", { pointerId: 1, pointerType: "mouse", buttons: 0 })); });
    act(() => { vi.advanceTimersByTime(1000); });
    act(() => {
      for (const [id, cb] of [...callbacks]) { callbacks.delete(id); rafActive -= 1; cb(0); }
    });
    expect(ticks).toBe(1);
    expect(rafActive).toBe(0);

    // Also test dynamically disabled button via <fieldset disabled> mid-hold
    let disableFieldset!: (off: boolean) => void;
    function FieldsetHarness() {
      const [val, setVal] = useState(5);
      const [off, setOff] = useState(false);
      disableFieldset = setOff;
      const hold = useStepHold({
        enabled: true,
        value: val,
        readStart: () => ({ ok: true, value: val, canDecrease: true, canIncrease: true }),
        perform: (dir, _m, from) => {
          ticks += 1;
          const next = from + dir;
          setVal(next);
          return { nextDisplay: next, nextModel: next, atLimit: false };
        },
      });
      return createElement("fieldset", { disabled: off },
        createElement("button", { type: "button", id: "fs-step-btn", ...hold.buttonHandlers(1) }, "+"),
      );
    }
    ticks = 0;
    act(() => root!.render(createElement(FieldsetHarness)));
    const fsBtn = c.querySelector<HTMLButtonElement>("#fs-step-btn")!;
    act(() => { fsBtn.dispatchEvent(ptr("pointerdown", { pointerId: 2, pointerType: "mouse", buttons: 1 })); });
    expect(ticks).toBe(1);
    act(() => { disableFieldset(true); });
    act(() => { vi.advanceTimersByTime(500); });
    act(() => {
      for (const [id, cb] of [...callbacks]) { callbacks.delete(id); rafActive -= 1; cb(0); }
    });
    expect(ticks).toBe(1);
    expect(rafActive).toBe(0);

    vi.stubGlobal("requestAnimationFrame", origRaf);
    vi.stubGlobal("cancelAnimationFrame", origCancel);
  });

  it("advances MeshSimplifyPanel step buttons by at least one triangle on small meshes (< 100 triangles)", () => {
    vi.stubGlobal("ResizeObserver", class { observe() {} disconnect() {} unobserve() {} });
    // 12-triangle box importedMesh positions (36 vertices * 3 floats = 108 floats)
    const positions = Array.from({ length: 12 * 9 }, () => 0);
    const shape = {
      id: "mesh-1",
      kind: "importedMesh",
      name: "SmallMesh",
      position: { x: 0, y: 10, z: 0 },
      rotation: { x: 0, y: 0, z: 0 },
      width: 20,
      depth: 20,
      height: 20,
      color: "#d97706",
      importedMesh: { positions },
    } as unknown as Parameters<typeof MeshSimplifyPanel>[0]["shape"];
    const c = mount(createElement(MeshSimplifyPanel, {
      shape,
      showFieldStepButtons: true,
      mouseScheme: "default",
      onApply: vi.fn().mockResolvedValue(undefined),
      onCancel: vi.fn(),
    }));
    const triInput = c.querySelector<HTMLInputElement>('.mesh-compare-field.triangles input')!;
    const inc = c.querySelector<HTMLButtonElement>('.mesh-compare-field.percent .range-step-increase')!;
    const dec = c.querySelector<HTMLButtonElement>('.mesh-compare-field.percent .range-step-decrease')!;
    expect(triInput.value).toBe("6");
    clickStep(inc);
    expect(Number(triInput.value)).toBeGreaterThan(6);
    const raised = Number(triInput.value);
    clickStep(dec);
    expect(Number(triInput.value)).toBeLessThan(raised);
  });

  it("exposes EdgeModifierSlider hint via aria-describedby for screen readers and opens/dismisses PenHoverTips on keyboard Tab and Escape, and Escape still reaches the tool window", async () => {
    vi.useFakeTimers();
    vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener: () => undefined, removeEventListener: () => undefined }));
    const c = mount(createElement("div", null,
      createElement("aside", { className: "edge-modifier-panel" },
        createElement(EdgeModifierSlider, {
          label: "Radius",
          hint: "Radius of the rounded edge.",
          value: 2,
          min: 0.1,
          max: 20,
          step: 0.1,
          length: true,
          workspace: WITH_BUTTONS,
          onChange: vi.fn(),
        }),
      ),
      createElement(PenHoverTips, { cards: true }),
    ));

    // 1. Screen reader linkage via aria-description (without injecting extra DOM text into panel textContent)
    const { input, range } = findSliderRow(c, /Radius/);
    expect(input.getAttribute("aria-description")).toBe("Radius of the rounded edge.");
    expect(range.getAttribute("aria-description")).toBe("Radius of the rounded edge.");

    // 2. Keyboard Tab navigation opens the help card
    act(() => { window.dispatchEvent(new KeyboardEvent("keydown", { key: "Tab", bubbles: true })); });
    act(() => { input.focus(); });
    expect(document.querySelector(".tool-help-card")?.textContent).toContain("Radius of the rounded edge.");
    expect(input.getAttribute("aria-describedby")).toContain("pen-hover-tip");

    // 3. Escape takes the card away and goes on to the tool window: one press closes both, as before.
    const esc = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
    act(() => { window.dispatchEvent(esc); });
    expect(document.querySelector(".tool-help-card")).toBeNull();
    expect(escapeWasHandled(esc)).toBe(false);
    expect(esc.defaultPrevented).toBe(false);
  });

  it("steps a size that can run out below 0 in round figures across 0", () => {
    // As the fillet and chamfer panel does: 0 is kept as 0.001 mm, below it the edge runs out.
    const seen: number[] = [];
    function ControlledRadius() {
      const [val, setVal] = useState(0.1);
      return createElement(EdgeModifierSlider, {
        label: "Radius",
        value: val,
        min: -20,
        max: 20,
        step: 0.01,
        coarse: { step: 0.1, max: 20 },
        length: true,
        workspace: WITH_BUTTONS,
        onChange: (next: number) => {
          const kept = next < 0 ? Math.min(-0.001, next) : Math.max(0.001, next);
          seen.push(Math.round(kept * 1000) / 1000);
          setVal(kept);
        },
      });
    }
    const { dec, inc } = findSliderRow(mount(createElement(ControlledRadius)), /Radius/);
    for (let click = 0; click < 3; click += 1) clickStep(dec);
    for (let click = 0; click < 3; click += 1) clickStep(inc);
    expect(seen).toEqual([0.001, -0.1, -0.2, -0.1, 0.001, 0.1]);
  });
});
