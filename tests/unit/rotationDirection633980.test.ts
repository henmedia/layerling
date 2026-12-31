// @vitest-environment jsdom
import { act, createElement } from "react";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { clockwiseTurnSign } from "@/components/workplane/transformOverlayTypes";
import type { WorkplaneShape } from "@/types/layerling";
import { setupRotationTickHarness, VIEW } from "./helpers/rotationTickClick3070Harness";

/*
 * Forum 633980: beside the angle field at a turn arrow stand two direction buttons. With one picked, a plain number turns the
 * body on from where it stands, clockwise or not as it is seen on the screen; without one the field works as before.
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
const button = (way: "clockwise" | "counterclockwise") => h.container().querySelector<HTMLButtonElement>(`.rotation-direction[data-turn="${way}"]`)!;
const pick = async (way: "clockwise" | "counterclockwise") => {
  for (const type of ["pointerdown", "mousedown", "pointerup", "mouseup", "click"]) await h.fire(button(way), type);
  await h.wait();
};
const typeOnly = (text: string) => act(async () => {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(h.input()!, text);
  h.input()!.dispatchEvent(new Event("input", { bubbles: true }));
});
const enter = async () => {
  await act(async () => { h.input()!.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true })); });
  await h.wait();
};

describe("which way is clockwise on the screen (forum 633980)", () => {
  it("follows the wheel as it is drawn, also seen from its back", () => {
    // From above: x to the right, z down the screen; the turn about up runs against that.
    expect(clockwiseTurnSign({ a: 1, b: 0, c: 0, d: 1, directionSign: -1 } as never)).toBe(-1);
    // The same wheel from below is drawn mirrored.
    expect(clockwiseTurnSign({ a: 1, b: 0, c: 0, d: -1, directionSign: -1 } as never)).toBe(1);
    expect(clockwiseTurnSign({ a: 1, b: 0, c: 0, d: 1, directionSign: 1 } as never)).toBe(1);
    // Exactly from its side it counts as seen from above.
    expect(clockwiseTurnSign({ a: 1, b: 0, c: 0.5, d: 0, directionSign: 1 } as never)).toBe(-1);
  });
});

describe("the direction buttons beside the angle field (forum 633980)", () => {
  beforeAll(async () => { await h.openEditor([{ rotation: 22.5 } as Partial<WorkplaneShape>]); }, 60000);
  afterAll(async () => { await h.close(); });
  // Between -180 and 180, however the turn was counted.
  const turned = () => { const angle = ((h.bodies()[0].rotation % 360) + 360) % 360; return angle > 180 ? angle - 360 : angle; };

  it("turns on by a plain number, clockwise and back", async () => {
    await h.openBox("Z");
    expect(h.input()!.value).toBe("22.5");
    await pick("clockwise");
    expect(button("clockwise").getAttribute("aria-pressed")).toBe("true");
    expect(h.input()!.value).toBe("");
    expect(document.activeElement).toBe(h.input());
    await h.typeAngle(90);
    expect(turned()).toBeCloseTo(-67.5, 3);
    await h.openBox("Z");
    await pick("counterclockwise");
    await h.typeAngle(90);
    expect(turned()).toBeCloseTo(22.5, 3);
  });

  it("keeps a number typed before the direction", async () => {
    await h.openBox("Z");
    await typeOnly("30");
    await pick("clockwise");
    expect(h.input()!.value).toBe("30");
    await enter();
    expect(turned()).toBeCloseTo(-7.5, 3);
    await h.undo();
    expect(turned()).toBeCloseTo(22.5, 3);
  });

  it("turns nothing with a direction alone, and a second click gives the direction up", async () => {
    await h.openBox("Z");
    await pick("clockwise");
    await enter();
    expect(h.input()).toBeNull();
    expect(turned()).toBeCloseTo(22.5, 3);
    await h.openBox("Z");
    await pick("clockwise");
    await pick("clockwise");
    expect(button("clockwise").getAttribute("aria-pressed")).toBe("false");
    expect(h.input()!.value).toBe("22.5");
    await h.typeAngle(45);
    expect(turned()).toBeCloseTo(45, 3);
    await h.undo();
  });

  it("leaves the area round the field to the number", async () => {
    await h.openBox("Z");
    expect(h.container().querySelector<HTMLLabelElement>("label.rotation-edit")!.control).toBe(h.input());
    await act(async () => { h.container().querySelector<HTMLElement>(".rotation-edit > span")!.click(); });
    expect(h.container().querySelectorAll('.rotation-direction[aria-pressed="true"]')).toHaveLength(0);
    await act(async () => { h.input()!.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true })); });
  });

  it("starts without a direction each time the field opens", async () => {
    await h.openBox("Z");
    await pick("counterclockwise");
    await act(async () => { h.input()!.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true })); });
    await h.openBox("Z");
    expect(h.container().querySelectorAll('.rotation-direction[aria-pressed="true"]')).toHaveLength(0);
    expect(h.input()!.value).toBe("22.5");
  });
});
