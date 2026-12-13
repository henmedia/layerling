// @vitest-environment jsdom
import { act, createElement, useState } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { MagnetPocketPanel } from "@/components/workplane/MagnetPocketPanel";
import { ThreadInsertPanel } from "@/components/workplane/ThreadInsertPanel";
import { MAGNET_POCKET_DEFAULTS, type MagnetPocketSpec } from "@/lib/magnetPocket";
import { THREAD_INSERT_SIZES } from "@/lib/threadInsert";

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

describe("MagnetPocketPanel and ThreadInsertPanel decimal input stability", () => {
  it("MagnetPocketPanel does not overwrite height mid-typing when typing '0.8' and restores clamped/empty values on blur", () => {
    let latestSpec: MagnetPocketSpec = { ...MAGNET_POCKET_DEFAULTS };
    function Harness() {
      const [spec, setSpec] = useState<MagnetPocketSpec>(MAGNET_POCKET_DEFAULTS);
      latestSpec = spec;
      return createElement(MagnetPocketPanel, {
        targetName: "Box",
        spec,
        both: false,
        partner: { state: "none" },
        partnerResult: null,
        result: null,
        ready: true,
        busy: false,
        made: 0,
        coordinates: { x: 10, y: 12 },
        corner: "bl",
        allCorners: false,
        cornersProblem: null,
        centerAvailable: true,
        onSpec: setSpec,
        onBoth: () => {},
        onCoordinates: () => {},
        onCorner: () => {},
        onAllCorners: () => {},
        onCenter: () => {},
        onRepick: () => {},
        onApply: () => {},
        onCancel: () => {},
      });
    }
    const host = mount(createElement(Harness));
    const inputs = host.querySelectorAll<HTMLInputElement>('input[type="text"]');
    // Order: diameter (0), height (1), gap (2), x (3), y (4)
    const heightInput = inputs[1]!;
    act(() => heightInput.focus());
    // Typing "0" clamps spec.height to 0.5, but must not clobber the draft "0" to "0.5".
    setInput(heightInput, "0");
    expect(heightInput.value).toBe("0");
    setInput(heightInput, "0.");
    expect(heightInput.value).toBe("0.");
    setInput(heightInput, "0.8");
    expect(heightInput.value).toBe("0.8");
    expect(latestSpec.height).toBeCloseTo(0.8);

    // Clearing the field and blurring restores the model value instead of staying blank.
    setInput(heightInput, "");
    expect(heightInput.value).toBe("");
    act(() => heightInput.blur());
    expect(heightInput.value).toBe("0.8");
  });

  it("ThreadInsertPanel keeps draft while focused and restores coordinate on blur when cleared", () => {
    function Harness() {
      const [coords, setCoords] = useState({ x: 10, y: 12 });
      return createElement(ThreadInsertPanel, {
        targetName: "Box",
        preset: THREAD_INSERT_SIZES[0]!.name,
        customDiameter: "",
        customLength: "",
        spec: THREAD_INSERT_SIZES[0]!,
        result: null,
        ready: true,
        busy: false,
        made: 0,
        coordinates: coords,
        corner: "bl",
        allCorners: false,
        cornersProblem: null,
        centerAvailable: true,
        onPreset: () => {},
        onCustomDiameter: () => {},
        onCustomLength: () => {},
        onCoordinates: (x, y) => setCoords({ x, y }),
        onCorner: () => {},
        onAllCorners: () => {},
        onCenter: () => {},
        onRepick: () => {},
        onApply: () => {},
        onCancel: () => {},
      });
    }
    const host = mount(createElement(Harness));
    const xInput = host.querySelectorAll<HTMLInputElement>('input[type="text"]')[0]!;
    act(() => xInput.focus());
    setInput(xInput, "");
    expect(xInput.value).toBe("");
    act(() => xInput.blur());
    expect(xInput.value).toBe("10");
  });
});
