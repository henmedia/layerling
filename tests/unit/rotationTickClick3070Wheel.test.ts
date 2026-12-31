// @vitest-environment jsdom
import { act, createElement } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { rotationTicksReachable } from "@/components/workplane/transformOverlayTypes";
import { quaternionForShape } from "@/lib/geometryRotation";
import { setupRotationTickHarness, VIEW } from "./helpers/rotationTickClick3070Harness";

/*
 * Discussion #3070: wheel pointer/keyboard/touch interaction edge cases.
 * Split from rotationTickClick3070.test.ts so CI runs them in parallel.
 */
vi.mock("three", async (original) => {
  const three = await original<typeof import("three")>();
  class WebGLRenderer {
    domElement = document.createElement("canvas");
    constructor() {
      const own: Record<string, unknown> = {
        domElement: this.domElement, shadowMap: {}, info: { render: {}, memory: {}, programs: [] }, capabilities: { getMaxAnisotropy: () => 1, maxTextureSize: 4096 },
        getPixelRatio: () => 1, getSize: (at: { set: (x: number, y: number) => unknown }) => at.set(VIEW.width, VIEW.height), getDrawingBufferSize: (at: { set: (x: number, y: number) => unknown }) => at.set(VIEW.width, VIEW.height),
        getRenderTarget: () => null, getContext: () => ({ getExtension: () => null, isContextLost: () => false, getParameter: () => 0, getContextAttributes: () => ({}) }),
      };
      return new Proxy(this, { get: (_target, key) => (key in own ? own[key as string] : () => undefined), set: (_target, key, value) => { own[key as string] = value; return true; } });
    }
  }
  return { ...three, WebGLRenderer };
});

const seen = vi.hoisted(() => ({ view: null as unknown }));
vi.mock("@/components/WorkplaneViewport", async (original) => {
  const real = await original<typeof import("@/components/WorkplaneViewport")>();
  return { ...real, WorkplaneViewport: (props: Parameters<typeof real.WorkplaneViewport>[0]) => { seen.view = props; return createElement(real.WorkplaneViewport, props); } };
});

const h = setupRotationTickHarness(seen);
const key = (type: string, shiftKey: boolean) => act(async () => { window.dispatchEvent(new KeyboardEvent(type, { key: "Shift", shiftKey })); });

describe("a click on a tick of the turn wheel (Discussion #3070) - wheel interactions", () => {
  afterEach(async () => { await h.close(); });

  it("puts the needle on the tick pointed at, and is one step to undo", async () => {
    await h.openEditor([{ x: -40 }, { x: 40 }]);
    const before = h.bodies().map(h.place);
    await h.openBox("Z");
    await h.fire(h.target(90), "pointerover");
    const aimed = h.container().querySelector(".rotation-tick.aimed")!;
    const needle = h.container().querySelector(".rotation-current-line")!;
    const angle = (line: Element) => Math.atan2(Number(line.getAttribute("y2")), Number(line.getAttribute("x2")));
    expect(angle(needle)).toBeCloseTo(angle(aimed), 6);
    await h.clickTick(90);
    expect(h.bodies().map(h.place)).not.toEqual(before);
    await h.undo();
    h.bodies().map(h.place).forEach((now, body) => now.forEach((value, at) => expect(value).toBeCloseTo(before[body][at], 6)));
  });

  it("drops a number begun in the field, and turns nothing at the zero", async () => {
    await h.openEditor([{ rotation: 33.37 }]);
    const before = h.bodies().map(h.place);
    await h.openBox("Z");
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(h.input()!, "70");
      h.input()!.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await h.clickTick(0);
    expect(h.input()).toBeNull();
    expect(h.bodies().map(h.place)).toEqual(before);
  });

  it("turns to the tick that was pressed when Shift is let go before the click", async () => {
    await h.openEditor([{}]);
    await h.openBox("Z");
    await key("keydown", true);
    const pressed = h.target(11.25);
    await h.fire(pressed, "pointerdown");
    await h.fire(pressed, "mousedown");
    await key("keyup", false);
    expect(pressed.isConnected).toBe(true);
    expect(pressed.dataset.tick).toBe("11.25");
    for (const type of ["pointerup", "mouseup", "click"]) await h.fire(pressed, type);
    await h.wait();
    const { x, y, z, w } = quaternionForShape(h.bodies()[0]);
    expect(2 * Math.acos(Math.abs(w)) * 180 / Math.PI).toBeCloseTo(11.25, 2);
    expect(Math.hypot(x, z)).toBeCloseTo(0, 6);
    expect(Math.abs(y)).toBeGreaterThan(0);
  });

  it("turns at a finger's tap that takes the cursor from the field first, and drops the number begun", async () => {
    await h.openEditor([{}]);
    await h.openBox("Z");
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(h.input()!, "70");
      h.input()!.dispatchEvent(new Event("input", { bubbles: true }));
    });
    const tapped = h.target(90);
    await h.fire(tapped, "pointerdown", { pointerType: "touch" });
    await act(async () => h.input()!.blur());
    await h.fire(tapped, "pointerup", { pointerType: "touch" });
    await h.fire(tapped, "click");
    await h.wait();
    expect(2 * Math.acos(Math.abs(quaternionForShape(h.bodies()[0]).w)) * 180 / Math.PI).toBeCloseTo(90, 2);
  });

  it("goes on with the field when a pressed tick is let go elsewhere", async () => {
    await h.openEditor([{}]);
    const before = h.bodies().map(h.place);
    await h.openBox("Z");
    await h.fire(h.target(90), "pointerdown");
    await act(async () => h.input()!.blur());
    await h.fire(h.target(180), "pointerup");
    expect(h.bodies().map(h.place)).toEqual(before);
    expect(document.activeElement).toBe(h.input());
    await h.typeAngle(30);
    expect(2 * Math.acos(Math.abs(quaternionForShape(h.bodies()[0]).w)) * 180 / Math.PI).toBeCloseTo(30, 2);
  });

  it("holds no press once the window was left, and hears no other finger", async () => {
    await h.openEditor([{}]);
    const count = () => h.container().querySelectorAll(".rotation-tick-target").length;
    await h.openBox("Z");
    await h.fire(h.target(90), "pointerdown", { pointerId: 1 });
    await act(async () => { window.dispatchEvent(new Event("blur")); });
    await key("keydown", true);
    expect(count()).toBe(32);
    const pressed = h.target(11.25);
    await h.fire(pressed, "pointerdown", { pointerId: 1 });
    await h.fire(h.target(90), "pointerup", { pointerId: 2, isPrimary: false });
    await key("keyup", false);
    expect(pressed.isConnected).toBe(true);
    await h.fire(pressed, "pointerup", { pointerId: 1 });
    await h.wait(600);
    // No click came: the finer ticks go, and the field is still there.
    expect(count()).toBe(16);
    expect(h.input()).not.toBeNull();
  });

  it("applies the number when the cursor went to another field after a press without a click", async () => {
    await h.openEditor([{}]);
    await h.openBox("Z");
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(h.input()!, "30");
      h.input()!.dispatchEvent(new Event("input", { bubbles: true }));
    });
    const other = document.body.appendChild(document.createElement("input"));
    await h.fire(h.target(90), "pointerdown", { pointerId: 1 });
    await act(async () => other.focus());
    await h.fire(h.target(90), "pointerup", { pointerId: 1 });
    await h.wait(600);
    expect(document.activeElement).toBe(other);
    other.remove();
    expect(h.input()).toBeNull();
    expect(2 * Math.acos(Math.abs(quaternionForShape(h.bodies()[0]).w)) * 180 / Math.PI).toBeCloseTo(30, 2);
  });

  it("takes no clicks on a wheel seen from its side", () => {
    expect(rotationTicksReachable({ a: 1.5, b: 0, c: 0, d: 0.05 })).toBe(false);
    expect(rotationTicksReachable({ a: 1.5, b: 0, c: 0, d: 0.75 })).toBe(true);
    expect(rotationTicksReachable({ a: 1, b: 0.5, c: 1, d: 0.52 })).toBe(false);
    expect(rotationTicksReachable({ a: 0, b: 0, c: 0, d: 0 })).toBe(false);
  });

  it("offers the finer ticks while Shift is held, and none without the field", async () => {
    await h.openEditor([{}]);
    const count = () => h.container().querySelectorAll(".rotation-tick-target").length;
    expect(count()).toBe(0);
    await h.openBox("Z");
    expect(count()).toBe(16);
    await act(async () => { window.dispatchEvent(new KeyboardEvent("keydown", { key: "Shift", shiftKey: true })); });
    expect(count()).toBe(32);
    expect(Math.abs(await h.clickTick(11.25))).toBe(11.25);
    expect(count()).toBe(0);
  });
});
