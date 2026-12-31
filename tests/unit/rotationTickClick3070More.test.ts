// @vitest-environment jsdom
import { createElement } from "react";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { WorkplaneShape } from "@/types/layerling";
import { setupRotationTickHarness, VIEW } from "./helpers/rotationTickClick3070Harness";

/*
 * Discussion #3070: turned bodies, multi-body selection, and plate-axis arrows.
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

const CASES: [string, Partial<WorkplaneShape>[], Parameters<typeof h.openEditor>[1]?][] = [
  ["a body turned about two axes", [{ rotation: 20, rotationX: 35 }]],
  ["two bodies", [{ x: -40 }, { x: 40, rotation: 15 }]],
  ["arrows on the plate's axes", [{ rotation: 20, rotationX: 35 }], { workspace: { rotationArrowsOnPlate: true } }],
];

describe("a click on a tick of the turn wheel (Discussion #3070) - turned and multi-body", () => {
  for (const [what, parts, options] of CASES) {
    describe(what, () => {
      beforeAll(async () => { await h.openEditor(parts, options); }, 60000);
      afterAll(async () => { await h.close(); });
      for (const name of ["X", "Y", "Z"] as const) {
        it(`turns ${what} as the typed number does, arrow ${name}`, async () => {
          for (const tick of [45, 292.5]) {
            const before = h.bodies().map(h.place);
            await h.openBox(name);
            const base = Number(h.input()!.value);
            const turn = await h.clickTick(tick);
            expect(Math.abs(turn)).toBe(tick === 45 ? 45 : 67.5);
            expect(h.input()).toBeNull();
            const clicked = h.bodies().map(h.place);
            expect(clicked).not.toEqual(before);
            await h.undo();
            h.bodies().map(h.place).forEach((now, body) => now.forEach((value, at) => expect(value).toBeCloseTo(before[body][at], 5)));
            await h.openBox(name);
            await h.typeAngle(base + turn);
            h.bodies().map(h.place).forEach((typed, body) => typed.forEach((value, at) => expect(clicked[body][at]).toBeCloseTo(value, 3)));
            await h.undo();
            h.bodies().map(h.place).forEach((now, body) => now.forEach((value, at) => expect(value).toBeCloseTo(before[body][at], 5)));
          }
        });
      }
    });
  }
});
