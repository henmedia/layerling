// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { captureLostMidDrag, useHeldPointers } from "@/components/workplane/TransformOverlay";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

// Audit gp14-c11 (mutation check of #2825 / #2838): which held button keeps a drag through a lost capture, and that a
// page the person leaves lets every held pointer go.

function pointerDown(pointerId: number) {
  const event = new MouseEvent("pointerdown", { bubbles: true, buttons: 1 });
  Object.defineProperty(event, "pointerId", { value: pointerId });
  window.dispatchEvent(event);
}

let root: Root | null = null;
let host: HTMLDivElement | null = null;
function mountHeld() {
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => { root!.render(createElement(function Probe() { useHeldPointers({ current: new Set<number>() }); return null; })); });
}
afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
  Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "visible" });
});

const lost = (buttons: number, pointerId = 41) => captureLostMidDrag({ type: "lostpointercapture", buttons, pointerId, pointerType: "mouse" });

describe("a capture lost mid-drag (audit gp14-c11)", () => {
  it("goes on only while the primary button is held: a right button held on its own ends the drag", () => {
    expect(lost(1)).toBe(true);
    expect(lost(3)).toBe(true);
    // The right (2) or middle (4) button alone never held a drag, and the pointer 41 is not down.
    expect(lost(2)).toBe(false);
    expect(lost(4)).toBe(false);
  });

  it("lets the held pointers go when the page is hidden, so a later lost capture ends the drag", () => {
    mountHeld();
    act(() => pointerDown(42));
    expect(lost(0, 42)).toBe(true);
    Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "hidden" });
    act(() => { document.dispatchEvent(new Event("visibilitychange")); });
    expect(lost(0, 42)).toBe(false);
  });

  it("keeps the held pointers while the page stays visible", () => {
    mountHeld();
    act(() => pointerDown(43));
    act(() => { document.dispatchEvent(new Event("visibilitychange")); });
    expect(lost(0, 43)).toBe(true);
    act(() => { window.dispatchEvent(new Event("pagehide")); });
    expect(lost(0, 43)).toBe(false);
  });
});
