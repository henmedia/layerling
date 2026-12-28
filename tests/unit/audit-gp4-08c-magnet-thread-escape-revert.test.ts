// @vitest-environment jsdom
import { act, createElement, useState } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { MagnetPocketPanel } from "@/components/workplane/MagnetPocketPanel";
import { ThreadInsertPanel } from "@/components/workplane/ThreadInsertPanel";
import { escapeWasHandled } from "@/lib/escapeHandled";
import { CUSTOM_THREAD_INSERT } from "@/lib/threadInsert";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";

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
  return { host, root };
}

function setNativeValue(input: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
  setter?.call(input, value);
  input.dispatchEvent(new Event("input", { bubbles: true }));
}

describe("Audit gp4-08c: Escape restores entry value in MagnetPocketPanel and ThreadInsertPanel", () => {
  it("MagnetPocketPanel restores spec and coordinate values on Escape after live-committed typing", () => {
    let latestSpec = { diameter: 6, height: 2, gap: 0.2, well: false };
    let latestCoords = { x: 10, y: 20 };

    function Harness() {
      const [spec, setSpec] = useState(latestSpec);
      const [coordinates, setCoordinates] = useState(latestCoords);
      latestSpec = spec;
      latestCoords = coordinates;
      return createElement(MagnetPocketPanel, {
        targetName: "Box",
        spec,
        both: false,
        partner: { state: "none" },
        partnerResult: null,
        result: {
          allowed: true, invalid: false, wall: 3, materialDepth: 5,
          requiredWall: 1, requiredDepth: 3, minimumOuterDiameter: 8, wallShort: false, depthShort: false,
        },
        ready: true,
        busy: false,
        made: 0,
        coordinates,
        workspace: DEFAULT_WORKPLANE_WORKSPACE,
        corner: "bottomLeft",
        allCorners: false,
        cornersProblem: null,
        centerAvailable: false,
        onSpec: (next) => setSpec(next),
        onBoth: () => {},
        onCoordinates: (x, y) => setCoordinates({ x, y }),
        onCorner: () => {},
        onAllCorners: () => {},
        onCenter: () => {},
        onRepick: () => {},
        onApply: () => {},
        onCancel: () => {},
      });
    }

    const { host } = mount(createElement(Harness));
    const inputs = host.querySelectorAll<HTMLInputElement>('input[type="text"]');
    // Order: diameter, height, gap, chamfer, x, y
    expect(inputs).toHaveLength(6);
    const [diamInput, heightInput, gapInput, , xInput, yInput] = [...inputs];

    // 1. Diameter: 6 -> type 12 (live-committed) -> Escape -> back to 6
    act(() => { diamInput.focus(); setNativeValue(diamInput, "12"); });
    expect(latestSpec.diameter).toBe(12);
    const escDiam = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
    act(() => { diamInput.dispatchEvent(escDiam); });
    expect(escapeWasHandled(escDiam)).toBe(true);
    expect(latestSpec.diameter).toBe(6);
    expect(diamInput.value).toBe("6");
    expect(document.activeElement).not.toBe(diamInput);

    // 2. Height: 2 -> type 5 -> Escape -> back to 2
    act(() => { heightInput.focus(); setNativeValue(heightInput, "5"); });
    expect(latestSpec.height).toBe(5);
    act(() => { heightInput.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true })); });
    expect(latestSpec.height).toBe(2);
    expect(heightInput.value).toBe("2");

    // 3. Gap: 0.2 -> type 0.5 -> Escape -> back to 0.2
    act(() => { gapInput.focus(); setNativeValue(gapInput, "0.5"); });
    expect(latestSpec.gap).toBe(0.5);
    act(() => { gapInput.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true })); });
    expect(latestSpec.gap).toBe(0.2);

    // 4. X coordinate: 10 -> type 25 -> Escape -> back to 10
    act(() => { xInput.focus(); setNativeValue(xInput, "25"); });
    expect(latestCoords.x).toBe(25);
    const escX = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
    act(() => { xInput.dispatchEvent(escX); });
    expect(escapeWasHandled(escX)).toBe(true);
    expect(latestCoords.x).toBe(10);
    expect(xInput.value).toBe("10");
    expect(document.activeElement).not.toBe(xInput);

    // 5. Y coordinate: 20 -> type 35 -> Escape -> back to 20
    act(() => { yInput.focus(); setNativeValue(yInput, "35"); });
    expect(latestCoords.y).toBe(35);
    act(() => { yInput.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true })); });
    expect(latestCoords.y).toBe(20);
    expect(yInput.value).toBe("20");
  });

  it("ThreadInsertPanel restores coordinate and custom size values on Escape after live-committed typing", () => {
    let latestCoords = { x: 12, y: 24 };
    let latestCustomDiameter = "4.0";
    let latestCustomLength = "5.7";

    function Harness() {
      const [coordinates, setCoordinates] = useState(latestCoords);
      const [customDiameter, setCustomDiameter] = useState(latestCustomDiameter);
      const [customLength, setCustomLength] = useState(latestCustomLength);
      latestCoords = coordinates;
      latestCustomDiameter = customDiameter;
      latestCustomLength = customLength;
      return createElement(ThreadInsertPanel, {
        targetName: "Box",
        preset: CUSTOM_THREAD_INSERT,
        customDiameter,
        customLength,
        spec: { d3: 4, L: 5.7, W: 1.6 },
        result: {
          allowed: true, invalid: false, wall: 3, materialDepth: 8,
          requiredWall: 1.6, requiredDepth: 6.7, minimumOuterDiameter: 7.2, wallShort: false, depthShort: false,
        },
        ready: true,
        busy: false,
        made: 0,
        coordinates,
        workspace: DEFAULT_WORKPLANE_WORKSPACE,
        corner: "bottomLeft",
        allCorners: false,
        cornersProblem: null,
        centerAvailable: false,
        onPreset: () => {},
        onCustomDiameter: setCustomDiameter,
        onCustomLength: setCustomLength,
        onCoordinates: (x, y) => setCoordinates({ x, y }),
        onCorner: () => {},
        onAllCorners: () => {},
        onCenter: () => {},
        onRepick: () => {},
        onApply: () => {},
        onCancel: () => {},
      });
    }

    const { host } = mount(createElement(Harness));
    const inputs = host.querySelectorAll<HTMLInputElement>('input[type="text"]');
    // Order: customDiameter, customLength, x, y
    expect(inputs).toHaveLength(4);
    const [customDiamInput, customLenInput, xInput, yInput] = [...inputs];

    // 1. Custom diameter: "4.0" -> "6.2" -> Escape -> "4.0"
    act(() => { customDiamInput.focus(); setNativeValue(customDiamInput, "6.2"); });
    expect(latestCustomDiameter).toBe("6.2");
    const escDiam = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
    act(() => { customDiamInput.dispatchEvent(escDiam); });
    expect(escapeWasHandled(escDiam)).toBe(true);
    expect(latestCustomDiameter).toBe("4.0");
    expect(customDiamInput.value).toBe("4.0");
    expect(document.activeElement).not.toBe(customDiamInput);

    // 2. Custom length: "5.7" -> "8.0" -> Escape -> "5.7"
    act(() => { customLenInput.focus(); setNativeValue(customLenInput, "8.0"); });
    expect(latestCustomLength).toBe("8.0");
    act(() => { customLenInput.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true })); });
    expect(latestCustomLength).toBe("5.7");
    expect(customLenInput.value).toBe("5.7");

    // 3. X coordinate: 12 -> 30 -> Escape -> 12
    act(() => { xInput.focus(); setNativeValue(xInput, "30"); });
    expect(latestCoords.x).toBe(30);
    const escX = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
    act(() => { xInput.dispatchEvent(escX); });
    expect(escapeWasHandled(escX)).toBe(true);
    expect(latestCoords.x).toBe(12);
    expect(xInput.value).toBe("12");
    expect(document.activeElement).not.toBe(xInput);

    // 4. Y coordinate: 24 -> 40 -> Escape -> 24
    act(() => { yInput.focus(); setNativeValue(yInput, "40"); });
    expect(latestCoords.y).toBe(40);
    act(() => { yInput.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true })); });
    expect(latestCoords.y).toBe(24);
    expect(yInput.value).toBe("24");
  });
});
