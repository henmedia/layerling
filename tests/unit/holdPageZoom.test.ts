// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { holdPageZoom } from "@/lib/holdPageZoom";
import { installWheelForNumberFields } from "@/lib/wheelAnyField";

/** Ctrl/Cmd + wheel (and trackpad pinch) never zoom the browser page anywhere in the editor (Discussion #2837). */
let stopZoom: (() => void) | null = null;
let stopFields: (() => void) | null = null;

afterEach(() => {
  stopZoom?.();
  stopZoom = null;
  stopFields?.();
  stopFields = null;
  document.body.innerHTML = "";
});

function setUp(withNumberFields = false) {
  document.body.innerHTML = `
    <header id="ribbon"><button>File</button></header>
    <aside id="panel"><input id="num" type="text" inputmode="decimal" data-wheel-step="1" value="10" /><input id="off" type="text" inputmode="decimal" data-wheel-step="off" value="10" /></aside>
    <section id="area"><canvas></canvas><button><span>12.00</span></button><input id="area-num" data-wheel-step="length" value="20" /><input type="checkbox" /></section>
    <div id="portal-dialog" role="dialog"><p>Export</p></div>
  `;
  if (withNumberFields) stopFields = installWheelForNumberFields(window);
  stopZoom = holdPageZoom(window);
}

function turn(selector: string, keys: WheelEventInit = { ctrlKey: true }) {
  const event = new WheelEvent("wheel", { bubbles: true, cancelable: true, deltaY: -120, ...keys });
  document.querySelector(selector)!.dispatchEvent(event);
  return event.defaultPrevented;
}

describe("editor-wide page zoom guard", () => {
  it("refuses browser zoom over the working area, ribbon, right panel, canvas, and body portals with Ctrl or Cmd", () => {
    setUp();
    expect(turn("#area span")).toBe(true);
    expect(turn("#area button", { metaKey: true })).toBe(true);
    expect(turn("#ribbon button")).toBe(true);
    expect(turn("#ribbon", { metaKey: true })).toBe(true);
    expect(turn("#panel")).toBe(true);
    expect(turn("#area canvas")).toBe(true);
    expect(turn("#portal-dialog p")).toBe(true);
    expect(turn("#portal-dialog", { metaKey: true })).toBe(true);
  });

  it("refuses browser zoom even where a child handler stops propagation in capture", () => {
    setUp();
    document.getElementById("area")!.addEventListener("wheel", (event) => event.stopPropagation(), { capture: true });
    expect(turn("#area span")).toBe(true);
  });

  it("refuses browser zoom over an unfocused number field and a checkbox", () => {
    setUp();
    expect(turn("#area-num")).toBe(true);
    expect(turn('#area input[type="checkbox"]')).toBe(true);
  });

  it("lets a focused number field step in tenths with Ctrl+wheel while still preventing page zoom", () => {
    setUp(true);
    const input = document.querySelector<HTMLInputElement>("#num")!;
    input.focus();
    expect(turn("#num")).toBe(true);
    expect(input.value).toBe("10.1");
  });

  it("still prevents page zoom on a focused number field that does not step (data-wheel-step=off or non-numeric)", () => {
    setUp(true);
    const off = document.querySelector<HTMLInputElement>("#off")!;
    off.focus();
    expect(turn("#off")).toBe(true);
    expect(off.value).toBe("10");

    const num = document.querySelector<HTMLInputElement>("#num")!;
    num.value = "abc";
    num.focus();
    expect(turn("#num")).toBe(true);
    expect(num.value).toBe("abc");
  });

  it("leaves normal scrolling without Ctrl/Cmd untouched everywhere", () => {
    setUp(true);
    expect(turn("#area span", {})).toBe(false);
    expect(turn("#ribbon", {})).toBe(false);
    expect(turn("#panel", {})).toBe(false);
    expect(turn("#portal-dialog p", {})).toBe(false);
  });

  it("removes both listeners on cleanup (leaving the editor)", () => {
    setUp();
    stopZoom!();
    stopZoom = null;
    expect(turn("#area span")).toBe(false);
    expect(turn("#ribbon")).toBe(false);
    expect(turn("#portal-dialog p")).toBe(false);
  });
});
