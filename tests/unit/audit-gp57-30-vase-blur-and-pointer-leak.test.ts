// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { profileEditor } from "@/lib/vase/vase-editors.mjs";
import { normalizeVaseSettings } from "@/lib/vaseSettings";

(globalThis as { ResizeObserver?: unknown }).ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };
(Element.prototype as unknown as { setPointerCapture: () => void }).setPointerCapture = () => {};
(SVGElement.prototype as unknown as { getScreenCTM: () => unknown }).getScreenCTM = () => ({ inverse: () => ({}) });
(globalThis as { DOMPoint?: unknown }).DOMPoint = class {
  constructor(public x: number, public y: number) {}
  matrixTransform() { return { x: this.x, y: -this.y }; }
};

function dispatchPointer(type: string, target: EventTarget, x: number, y: number, pointerId: number) {
  const event = new MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: -y, button: 0 });
  Object.defineProperty(event, "pointerId", { value: pointerId });
  target.dispatchEvent(event);
}

let disposeBoard: (() => void) | null = null;

afterEach(() => {
  disposeBoard?.();
  disposeBoard = null;
  document.body.innerHTML = "";
});

function mountProfileBoard() {
  let value = normalizeVaseSettings({
    height: 100,
    diameter: 100,
    profile: "gezeichnet",
    profilePoints: [[0, 0.4], [0.5, 0.5], [1, 0.4]],
  });
  const b = profileEditor({
    get: () => value,
    set: (patch: Record<string, unknown>) => {
      value = { ...value, ...patch };
      b.render();
    },
    tr: (key: string) => key,
    locale: "en",
  });
  disposeBoard = () => b.dispose();
  document.body.append(b.el);
  b.fit();
  const svg = b.el.querySelector("svg")!;
  return { b, svg, value: () => value };
}

describe("audit gp57-30: vase-editors cleans up pan/pinch on blur and avoids pointerId leaks", () => {
  it("clears an active pan drag on window blur so the board does not stay stuck panning", () => {
    const { svg, value } = mountProfileBoard();

    // Start panning on SVG background with pointer 1, then switch windows (window blur).
    dispatchPointer("pointerdown", svg, 5, 5, 1);
    dispatchPointer("pointermove", svg, 20, 20, 1);
    expect(svg.classList.contains("vz-panning")).toBe(true);

    window.dispatchEvent(new Event("blur"));
    expect(svg.classList.contains("vz-panning")).toBe(false);

    // Subsequent point drag with a new pointer must work instead of being blocked by a stuck pan drag.
    const before = JSON.stringify(value().profilePoints);
    const hit = svg.querySelectorAll(".vz-hit")[1]!;
    const cx = Number(hit.getAttribute("cx"));
    const cy = Number(hit.getAttribute("cy"));
    dispatchPointer("pointerdown", hit, cx, cy, 2);
    dispatchPointer("pointermove", svg, cx - 15, cy, 2);
    dispatchPointer("pointerup", svg, cx - 15, cy, 2);
    expect(JSON.stringify(value().profilePoints)).not.toBe(before);
  });

  it("does not leak a second finger's pointerId when it touches the background during a point drag and lifts outside", () => {
    const { svg } = mountProfileBoard();
    const hit = svg.querySelectorAll(".vz-hit")[1]!;
    const cx = Number(hit.getAttribute("cx"));
    const cy = Number(hit.getAttribute("cy"));

    // Finger 1 drags a point.
    dispatchPointer("pointerdown", hit, cx, cy, 1);
    // Finger 2 touches the SVG background while point drag is active, then lifts outside the SVG (no pointerup on svg).
    dispatchPointer("pointerdown", svg, 10, 10, 2);
    // Finger 1 releases cleanly.
    dispatchPointer("pointerup", svg, cx, cy, 1);

    // A new single finger pressing the SVG background must start a pan (.vz-panning), not a phantom 2-finger pinch.
    dispatchPointer("pointerdown", svg, 15, 15, 3);
    expect(svg.classList.contains("vz-panning")).toBe(true);
    dispatchPointer("pointerup", svg, 15, 15, 3);
  });

  it("does not crash or run background click handlers when blur interrupts an unmoved pan press", () => {
    const { svg } = mountProfileBoard();
    const hit = svg.querySelectorAll(".vz-hit")[1]!;
    const cx = Number(hit.getAttribute("cx"));
    const cy = Number(hit.getAttribute("cy"));

    // Select a point first.
    dispatchPointer("pointerdown", hit, cx, cy, 1);
    dispatchPointer("pointerup", svg, cx, cy, 1);
    expect(svg.querySelector(".vz-knob.sel")).not.toBeNull();

    // Press background without moving >3px, then window blurs: must end pan without treating blur as a click.
    dispatchPointer("pointerdown", svg, 5, 5, 2);
    expect(svg.classList.contains("vz-panning")).toBe(true);
    window.dispatchEvent(new Event("blur"));
    expect(svg.classList.contains("vz-panning")).toBe(false);
    expect(svg.querySelector(".vz-knob.sel")).not.toBeNull();
  });
});
