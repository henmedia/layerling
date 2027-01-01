// @vitest-environment jsdom
import { act, createElement, useState, type ComponentProps } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { EdgeModifierSlider } from "@/components/workplane/EdgeModifierPanel";
import { MovableToolPanel } from "@/components/workplane/MovableToolPanel";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import { setFieldSnapStep, setWheelSettings, wheelBaseStep } from "@/lib/wheelValueStep";
import type { WorkplaneWorkspaceSettings } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const MM: WorkplaneWorkspaceSettings = { ...DEFAULT_WORKPLANE_WORKSPACE };
const INCH: WorkplaneWorkspaceSettings = { ...MM, units: "Imperial", scale: "1:1 (inches)", inchFormat: "decimal" };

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
  setWheelSettings({ fieldStep: 0, dragStep: 0.01, turnStep: 0.1, millimetersPerUnit: 25.4 });
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  setFieldSnapStep(0);
  setWheelSettings({ fieldStep: 0, dragStep: 0.01, turnStep: 0.1, millimetersPerUnit: 1 });
});

const field = () => host.querySelector<HTMLInputElement>("input[type=text]")!;

function mountSlider(props: Partial<ComponentProps<typeof EdgeModifierSlider>>) {
  function Harness() {
    const [value, setValue] = useState(props.value ?? 0.2);
    return createElement(MovableToolPanel, { className: "x", ariaLabel: "x" }, () =>
      createElement(EdgeModifierSlider, {
        label: "Clearance",
        picture: "clearance",
        min: 0,
        max: 5,
        step: 0.1,
        workspace: INCH,
        length: true,
        ...props,
        value,
        onChange: (next: number) => {
          values.push(next);
          setValue(next);
        },
      }),
    );
  }
  act(() => root.render(createElement(Harness)));
}

describe("fine inch step on short-range fields (gp56-09)", () => {
  it("uses 0.001 in for ranges shorter than 8 mm and keeps 1/16 in for large ranges", () => {
    expect(wheelBaseStep(0, 2 / 25.4, 0.05 / 25.4, true)).toBe(0.001);
    expect(wheelBaseStep(0, 5 / 25.4, 0.1 / 25.4, true)).toBe(0.001);
    expect(wheelBaseStep(0.15 / 25.4, 0.5 / 25.4, 0.05 / 25.4, true)).toBe(0.001);
    expect(wheelBaseStep(0, 7.9 / 25.4, 0.1 / 25.4, true)).toBe(0.001);
    expect(wheelBaseStep(0, 8 / 25.4, 0.1 / 25.4, true)).toBe(1 / 16);
    expect(wheelBaseStep(0, 20 / 25.4, 0.5 / 25.4, true)).toBe(1 / 16);
    expect(wheelBaseStep(0.5 / 25.4, 500 / 25.4, 0.01 / 25.4, true)).toBe(1 / 16);
  });

  it("steps a clearance field in inches by 0.001 in with arrows and wheel, and 0.01 in with Shift", () => {
    mountSlider({ min: 0, max: 5, step: 0.1, value: 0.2 });
    const input = field();
    act(() => input.focus());
    expect(input.value).toBe("0.0079");

    // ArrowUp: 0.0079 -> 0.0089 in (not 0.0704 in)
    act(() => {
      input.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowUp", bubbles: true, cancelable: true }));
    });
    expect(input.value).toBe("0.0089");
    expect(values.at(-1)! / 25.4).toBeCloseTo(0.0089, 5);

    // Shift+ArrowUp (grid off): +0.01 in -> 0.0189 in
    act(() => {
      input.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowUp", shiftKey: true, bubbles: true, cancelable: true }));
    });
    expect(input.value).toBe("0.0189");
    expect(values.at(-1)! / 25.4).toBeCloseTo(0.0189, 5);

    // Wheel notch up: +0.001 in -> 0.0199 in
    act(() => {
      input.dispatchEvent(new WheelEvent("wheel", { deltaY: -100, bubbles: true, cancelable: true }));
    });
    expect(input.value).toBe("0.0199");
    expect(values.at(-1)! / 25.4).toBeCloseTo(0.0199, 5);

    // Shift+Wheel notch up: +0.01 in -> 0.0299 in
    act(() => {
      input.dispatchEvent(new WheelEvent("wheel", { deltaY: -100, shiftKey: true, bubbles: true, cancelable: true }));
    });
    expect(input.value).toBe("0.0299");
    expect(values.at(-1)! / 25.4).toBeCloseTo(0.0299, 5);
  });

  it("keeps 1/16 in on large-range inch sliders", () => {
    mountSlider({ label: "Width", picture: undefined, min: 0, max: 100, step: 0.1, value: 25.4 });
    const input = field();
    act(() => input.focus());
    act(() => {
      input.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowUp", bubbles: true, cancelable: true }));
    });
    expect(values.at(-1)! / 25.4).toBeCloseTo(1 + 1 / 16, 5);
  });
});
