// @vitest-environment jsdom
import { act, createElement, useState, type ComponentProps } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { EdgeModifierSlider } from "@/components/workplane/EdgeModifierPanel";
import { GuideLinePanel } from "@/components/workplane/GuideLinePanel";
import { MagnetPocketPanel } from "@/components/workplane/MagnetPocketPanel";
import { MovableToolPanel } from "@/components/workplane/MovableToolPanel";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import { mmFieldSteps } from "@/lib/wheelAnyField";
import { setFieldSnapStep, setWheelSettings } from "@/lib/wheelValueStep";
import { MAGNET_POCKET_DEFAULTS, type MagnetPocketSpec } from "@/lib/magnetPocket";
import type { WorkplaneWorkspaceSettings } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const MM: WorkplaneWorkspaceSettings = { ...DEFAULT_WORKPLANE_WORKSPACE };
const INCH: WorkplaneWorkspaceSettings = { ...MM, units: "Imperial", scale: "1:1 (inches)" };

let host: HTMLDivElement;
let root: Root;
let values: number[] = [];
beforeEach(() => {
  host = document.createElement("div");
  host.className = "workplane-stage";
  document.body.appendChild(host);
  root = createRoot(host);
  values = [];
  setFieldSnapStep(0);
  setWheelSettings({ fieldStep: 0, dragStep: 0.01, turnStep: 0.1, millimetersPerUnit: 1 });
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  setFieldSnapStep(0);
  setWheelSettings({ fieldStep: 0, dragStep: 0.01, turnStep: 0.1, millimetersPerUnit: 1 });
});

const field = () => host.querySelector<HTMLInputElement>("input[type=text]")!;
function press(key: string, init: KeyboardEventInit = {}, input = field()) {
  const event = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...init });
  act(() => { input.dispatchEvent(event); });
  return event.defaultPrevented;
}
const focus = (input = field()) => act(() => input.focus());

function slider(props: Partial<ComponentProps<typeof EdgeModifierSlider>>) {
  function Harness() {
    const [value, setValue] = useState(props.value ?? 10);
    return createElement(MovableToolPanel, { className: "x", ariaLabel: "x" }, () => createElement(EdgeModifierSlider, {
      label: "Width", min: 0, max: 100, step: 0.1, workspace: MM, length: true, ...props, value, onChange: (next: number) => { values.push(next); setValue(next); },
    }));
  }
  act(() => root.render(createElement(Harness)));
}

describe("Up and Down in a number field of a tool window", () => {
  it("steps a slider's field as in the properties: one step, ten with Shift, finer with Ctrl and Alt, and stays within the limits", () => {
    slider({});
    focus();
    expect(press("ArrowUp")).toBe(true);
    press("ArrowDown");
    press("ArrowUp", { shiftKey: true });
    press("ArrowUp", { ctrlKey: true });
    press("ArrowUp", { altKey: true });
    expect(values.map((value) => Math.round(value * 1e6) / 1e6)).toEqual([11, 10, 20, 20.1, 20.11]);
    for (let turn = 0; turn < 12; turn += 1) press("ArrowDown", { shiftKey: true });
    expect(values.at(-1)).toBe(0);
    act(() => field().blur());
    expect(values.at(-1)).toBe(0);
  });

  it("goes by the snap grid with Shift where the field holds a length, by ten steps where it does not", () => {
    setFieldSnapStep(5);
    slider({});
    focus();
    press("ArrowUp", { shiftKey: true });
    expect(values).toEqual([15]);
    act(() => root.unmount());
    root = createRoot(host);
    slider({ length: false, unit: "%", step: 1 });
    focus();
    press("ArrowUp", { shiftKey: true });
    expect(values).toEqual([15, 20]);
  });

  it("steps inches by a sixteenth, and the step set for number fields is taken", () => {
    setWheelSettings({ fieldStep: 0, dragStep: 0.01, turnStep: 0.1, millimetersPerUnit: 25.4 });
    slider({ workspace: INCH, value: 25.4 });
    focus();
    press("ArrowUp");
    expect(values[0]).toBeCloseTo(25.4 * 1.0625, 6);
    setWheelSettings({ fieldStep: 2.54, dragStep: 0.01, turnStep: 0.1, millimetersPerUnit: 25.4 });
    press("ArrowUp");
    expect(values[1]).toBeCloseTo(25.4 * 1.16, 1);
  });

  it("leaves the keys alone with Cmd, while letters are composed, and in text and lists of numbers", () => {
    slider({});
    focus();
    expect(press("ArrowUp", { metaKey: true })).toBe(false);
    expect(press("ArrowUp", { isComposing: true })).toBe(false);
    expect(values).toEqual([]);
    act(() => root.render(createElement(MovableToolPanel, { className: "x", ariaLabel: "x" }, () => [
      createElement("input", { key: "t", id: "t", type: "text", defaultValue: "12" }),
      createElement("input", { key: "l", id: "l", type: "text", inputMode: "numeric", "data-wheel-step": "off", defaultValue: "2, 1" }),
    ])));
    for (const id of ["t", "l"]) {
      const input = document.getElementById(id) as HTMLInputElement;
      focus(input);
      expect(press("ArrowUp", {}, input), id).toBe(false);
    }
  });

  it("steps the plain fields of a window too, as if typed: magnet pocket in millimetres with its limits, a position in the unit shown", () => {
    const specs: MagnetPocketSpec[] = [];
    const places: number[][] = [];
    function Harness() {
      const [spec, setSpec] = useState<MagnetPocketSpec>({ ...MAGNET_POCKET_DEFAULTS, diameter: 29.5, gap: 0.1 });
      const props = {
        targetName: "Box", workspace: INCH, spec, ready: true, busy: false, made: 0, coordinates: { x: 25.4, y: 0 }, partner: { state: "none" }, both: false, result: null, error: null,
        onSpec: (next: MagnetPocketSpec) => { specs.push(next); setSpec(next); }, onCoordinates: (x: number, y: number) => { places.push([x, y]); },
      } as unknown as ComponentProps<typeof MagnetPocketPanel>;
      return createElement(MagnetPocketPanel, props);
    }
    setWheelSettings({ fieldStep: 0, dragStep: 0.01, turnStep: 0.1, millimetersPerUnit: 25.4 });
    act(() => root.render(createElement(Harness)));
    const [diameter, height, gap] = Array.from(host.querySelectorAll<HTMLInputElement>("input[type=text]"));
    focus(diameter);
    press("ArrowUp", {}, diameter);
    expect(specs.at(-1)!.diameter).toBe(30);
    expect(diameter.value).toBe("30");
    focus(height);
    press("ArrowUp", {}, height);
    expect(specs.at(-1)!.height).toBe(MAGNET_POCKET_DEFAULTS.height + 1);
    focus(gap);
    press("ArrowDown", {}, gap);
    expect(specs.at(-1)!.gap).toBeCloseTo(0.09, 9);
    const x = host.querySelector<HTMLInputElement>('input[data-wheel-step="length"]')!;
    focus(x);
    press("ArrowUp", {}, x);
    expect(places.at(-1)![0]).toBeCloseTo(25.4 * 1.0625, 6);
  });

  it("steps a field that may be negative (guide line offset)", () => {
    const patches: unknown[] = [];
    act(() => root.render(createElement(GuideLinePanel, {
      targetName: "Box", settings: { edges: ["left"], offset: 0 }, workspace: MM, onChange: (patch: unknown) => { patches.push(patch); }, onApply: () => undefined, onCancel: () => undefined,
    } as unknown as ComponentProps<typeof GuideLinePanel>)));
    focus();
    press("ArrowDown");
    expect(patches).toEqual([{ offset: -1 }]);
  });

  it("names the step of a field in millimetres by how far it goes, as the properties do", () => {
    expect(mmFieldSteps(1, 30)).toEqual({ "data-wheel-step": "mm", "data-wheel-min": 1, "data-wheel-max": 30 });
    expect(mmFieldSteps(0.1, 2)["data-wheel-step"]).toBe("mm:0.01");
    expect(mmFieldSteps(0, 5)["data-wheel-step"]).toBe("mm:0.1");
  });
});
