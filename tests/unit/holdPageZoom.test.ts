// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { holdPageZoom } from "@/lib/holdPageZoom";

/** Ctrl and the wheel over a measurement zoomed the whole page, ribbon and panels too (Discussion #2837). */
let stop: (() => void) | null = null;

afterEach(() => {
  stop?.();
  stop = null;
  document.body.innerHTML = "";
});

function setUp() {
  document.body.innerHTML = `<div id="ribbon"></div><section id="area"><canvas></canvas><button><span>12.00</span></button><input data-wheel-step="length" /><input type="checkbox" /></section>`;
  stop = holdPageZoom(() => document.getElementById("area"));
}

function turn(selector: string, keys: WheelEventInit = { ctrlKey: true }) {
  const event = new WheelEvent("wheel", { bubbles: true, cancelable: true, deltaY: -120, ...keys });
  document.querySelector(selector)!.dispatchEvent(event);
  return event.defaultPrevented;
}

describe("the browser's zoom over a working area", () => {
  it("is refused over what lies on the drawing, with Ctrl and with Cmd", () => {
    setUp();
    expect(turn("#area span")).toBe(true);
    expect(turn("#area button", { metaKey: true })).toBe(true);
  });

  it("is refused even where a handler on the way stops the event, as the measurements' one does", () => {
    setUp();
    document.getElementById("area")!.addEventListener("wheel", (event) => event.stopPropagation(), { capture: true });
    expect(turn("#area span")).toBe(true);
  });

  it("is refused over a measurement field that was not clicked into, and over a checkbox", () => {
    setUp();
    expect(turn('#area input[data-wheel-step]')).toBe(true);
    expect(turn('#area input[type="checkbox"]')).toBe(true);
  });

  it("leaves the wheel without Ctrl, the rest of the page, the canvas and the field clicked into alone", () => {
    setUp();
    expect(turn("#area span", {})).toBe(false);
    expect(turn("#ribbon")).toBe(false);
    expect(turn("#area canvas")).toBe(false);
    document.querySelector<HTMLInputElement>("#area input[data-wheel-step]")!.focus();
    expect(turn("#area input[data-wheel-step]")).toBe(false);
  });

  it("ends with its cleanup", () => {
    setUp();
    stop!();
    expect(turn("#area span")).toBe(false);
  });
});
