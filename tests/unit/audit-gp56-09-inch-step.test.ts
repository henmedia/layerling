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

const press = (shiftKey = false) => act(() => { field().dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowUp", shiftKey, bubbles: true, cancelable: true })); });
const notch = () => act(() => { field().dispatchEvent(new WheelEvent("wheel", { deltaY: -100, bubbles: true, cancelable: true })); });

describe("the step in inch fields of a short range (gp56-09)", () => {
  it("steps a play by a tenth of a millimetre, with the arrows and the wheel, where it went up by a sixteenth", () => {
    mountSlider({ min: 0, max: 5, step: 0.1, value: 0.2 });
    act(() => field().focus());
    expect(field().value).toBe("0.0079");
    press();
    expect(values.at(-1)!).toBeCloseTo(0.3, 2);
    notch();
    expect(values.at(-1)!).toBeCloseTo(0.4, 2);
  });

  it.each([[0, 1.5, 0.05, 0.5], [0, 5, 0.1, 2], [0.4, 7, 0.1, 3], [1, 7.9, 0.5, 2]])("always changes what the field shows, %f to %f mm", (min, max, step, value) => {
    for (const accuracy of [2, 3]) {
      mountSlider({ picture: undefined, min, max, step, value, workspace: { ...INCH, accuracy } });
      act(() => field().focus());
      for (let times = 0; times < 4; times += 1) {
        const before = field().value;
        (times % 2 ? notch : press)();
        expect(field().value, `after ${before} at ${accuracy} places`).not.toBe(before);
      }
      act(() => root.render(null));
    }
  });

  it("keeps a sixteenth on a long range", () => {
    mountSlider({ label: "Width", picture: undefined, min: 0, max: 100, step: 0.1, value: 25.4 });
    act(() => field().focus());
    press();
    expect(values.at(-1)! / 25.4).toBeCloseTo(1 + 1 / 16, 5);
    expect(wheelBaseStep(0, 2 / 25.4, 0.05 / 25.4, true)).toBe(1 / 16);
  });
});
