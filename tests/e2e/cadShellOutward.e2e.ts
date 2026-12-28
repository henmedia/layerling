import { beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { OcctKernel, type ShapeHandle } from "occt-wasm";
import { shellSolidOutward, shellSolidOutwardClear } from "@/lib/cadShell";
import { CANNOT_CLEARANCE_MESSAGE, CANNOT_HOLLOW_OUTWARD_MESSAGE, shellOpenSides, shellOutwardGrowth, shellSideHasClearance } from "@/lib/shellLimits";
import type { ShellOpenings, ShellSide } from "@/types/layerling";

// Discussion #2753: the wall grows outward, the body becomes the cavity. Layerling is Y-up; OCCT builds along Z.
const ROTATE_Z_TO_Y = [1, 0, 0, 0, 0, 0, 1, 0, 0, -1, 0, 0];

describe("a wall grown outward with the real OCCT kernel", () => {
  let kernel: OcctKernel;
  beforeAll(async () => {
    kernel = await OcctKernel.init({ wasm: join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm") });
  });
  const up = (shape: ShapeHandle) => kernel.transform(shape, ROTATE_Z_TO_Y);
  /** From x, y, z (its low corner), w wide, h high, d deep. */
  const block = (x: number, y: number, z: number, w: number, h: number, d: number) => kernel.translate(kernel.makeBox(w, h, d), x, y, z);
  const box = () => block(-20, 0, -15, 40, 20, 30);
  const size = (shape: ShapeHandle) => {
    const b = kernel.getBoundingBox(shape, false);
    return [b.xmin, b.xmax, b.ymin, b.ymax, b.zmin, b.zmax];
  };
  const expectBox = (shape: ShapeHandle, sides: number[]) => size(shape).forEach((value, index) => expect(value).toBeCloseTo(sides[index], 3));

  it("leaves the top open: the wall stands round the box, the floor lies under it", () => {
    const wall = shellSolidOutward(kernel, box(), 2, "top", "sharp");
    expect(kernel.isValid(wall)).toBe(true);
    expect(kernel.getVolume(wall)).toBeCloseTo(44 * 22 * 34 - 40 * 20 * 30, 2);
    expectBox(wall, [-22, 22, -2, 20, -17, 17]);
  });

  it("closes the box in on every side, and opens the sides asked for", () => {
    expect(kernel.getVolume(shellSolidOutward(kernel, box(), 2, "none", "sharp"))).toBeCloseTo(44 * 24 * 34 - 24000, 2);
    const slot = shellSolidOutward(kernel, box(), 2, ["front"], "sharp");
    expect(kernel.getVolume(slot)).toBeCloseTo(44 * 24 * 32 - 24000, 2);
    expectBox(slot, [-22, 22, -2, 22, -17, 15]);
    const tunnel = shellSolidOutward(kernel, box(), 2, ["left", "right"], "sharp");
    expect(kernel.getVolume(tunnel)).toBeCloseTo(40 * 24 * 34 - 24000, 2);
  });

  it("rounds the outer corners by the wall when asked", () => {
    const round = kernel.getVolume(shellSolidOutward(kernel, box(), 2, "none", "round"));
    // The six sides, a quarter round along each edge, an eighth of a ball at each corner.
    expect(round).toBeCloseTo(2 * 2 * (40 * 20 + 40 * 30 + 20 * 30) + Math.PI * 4 * (40 + 20 + 30) + (4 / 3) * Math.PI * 8, 1);
  });

  it("takes a wall thicker than the body, and a round body", () => {
    expect(kernel.getVolume(shellSolidOutward(kernel, block(0, 0, 0, 5, 5, 5), 10, "top", "sharp"))).toBeCloseTo(25 * 15 * 25 - 125, 2);
    const cup = shellSolidOutward(kernel, up(kernel.makeCylinder(15, 30)), 2, "top", "sharp");
    expect(kernel.getVolume(cup)).toBeCloseTo(Math.PI * (17 * 17 * 32 - 15 * 15 * 30), 2);
    expect(kernel.isValid(shellSolidOutward(kernel, kernel.makeSphere(15), 2, "none", "round"))).toBe(true);
  });

  it("keeps sharp corners on a step made of two blocks", () => {
    const step = kernel.fuse(box(), block(-20, 0, -15, 15, 35, 30));
    const wall = shellSolidOutward(kernel, step, 2, "top", "sharp");
    expect(kernel.isValid(wall)).toBe(true);
    // The low step is covered, the high one open.
    expect(kernel.getVolume(wall)).toBeCloseTo(44 * 24 * 34 + 19 * 13 * 34 - (40 * 20 * 30 + 15 * 15 * 30), 1);
  });

  it("follows a top cut off at an angle", () => {
    const wedge = kernel.rotate ? kernel.cut(box(), kernel.transform(block(-60, 0, -60, 120, 60, 120), [Math.cos(0.3), -Math.sin(0.3), 0, 0, Math.sin(0.3), Math.cos(0.3), 0, 13, 0, 0, 1, 0])) : box();
    const wall = shellSolidOutward(kernel, wedge, 2, "top", "sharp");
    expect(kernel.isValid(wall)).toBe(true);
    expect(size(wall)[2]).toBeCloseTo(-2, 3);
    expect(Math.abs(kernel.getVolume(kernel.common(wall, wedge)))).toBeLessThan(0.1);
  });

  it("refuses a pocket in the open side, whose lining would lie loose inside", () => {
    const pocket = kernel.cut(box(), block(-10, 10, -5, 20, 15, 10));
    expect(() => shellSolidOutward(kernel, pocket, 2, "top", "sharp")).toThrow(CANNOT_HOLLOW_OUTWARD_MESSAGE);
    expect(() => shellSolidOutward(kernel, kernel.makeSphere(15), 2, ["top"])).toThrow("no flat top face");
  });

  it("keeps the wall over a cone's tip when top and bottom are asked for (Antigravity, round 1)", () => {
    const cone = up(kernel.makeCone(15, 0, 30));
    const wall = shellSolidOutward(kernel, cone, 3, "top-bottom", "round");
    const [, , low, high] = size(wall);
    expect(low).toBeCloseTo(0, 3);
    expect(high).toBeCloseTo(33, 2);
  });

  it("opens a side of a turned box, whose neighbour then reaches less far out (Antigravity, round 1)", () => {
    for (const [degrees, side] of [[30, "front"], [45, "left"], [-20, "right"]] as const) {
      const a = (degrees * Math.PI) / 180;
      const turned = kernel.transform(box(), [Math.cos(a), 0, Math.sin(a), 0, 0, 1, 0, 0, -Math.sin(a), 0, Math.cos(a), 0]);
      const wall = shellSolidOutward(kernel, turned, 2, [side], "sharp");
      expect(kernel.isValid(wall)).toBe(true);
      // One of the two long or short upright sides is open, all else has its wall.
      const volume = kernel.getVolume(wall);
      const expected = [44 * 24 * 32 - 24000, 42 * 24 * 34 - 24000];
      expect(Math.min(...expected.map((one) => Math.abs(one - volume)))).toBeLessThan(1);
      expect(Math.abs(kernel.getVolume(kernel.common(wall, turned)))).toBeLessThan(0.1);
    }
  });

  describe("with clearance round the body (Discussion #3125)", () => {
    const OPENINGS: ShellOpenings[] = ["top", "bottom", "top-bottom", "none", ["front"], ["top", "front"], ["left", "right"], ["top", "bottom", "front"], ["top", "front", "back", "left"]];
    /** The body's box grown by what each side gets. */
    const grown = (openings: ShellOpenings, wall: number, clearance: number) => {
      const open = shellOpenSides(openings);
      const out = (side: ShellSide) => (open.includes(side) ? 0 : wall) + (shellSideHasClearance(side, open) ? clearance : 0);
      return [-20 - out("left"), 20 + out("right"), -out("bottom"), 20 + out("top"), -15 - out("back"), 15 + out("front")];
    };
    const volumeOf = ([x0, x1, y0, y1, z0, z1]: number[]) => (x1 - x0) * (y1 - y0) * (z1 - z0);

    it("leaves the room on every closed side but the bottom, whichever sides are open", () => {
      for (const openings of OPENINGS) {
        for (const [wall, clearance] of [[2, 0.2], [0.8, 0.05], [3, 5]]) {
          const holder = shellSolidOutwardClear(kernel, box(), wall, clearance, openings, "sharp");
          const label = `${JSON.stringify(openings)} ${wall} ${clearance}`;
          expect(kernel.isValid(holder), label).toBe(true);
          const outside = grown(openings, wall, clearance), inside = grown(openings, 0, clearance);
          size(holder).forEach((value, index) => expect(value, label).toBeCloseTo(outside[index], 3));
          expect(kernel.getVolume(holder), label).toBeCloseTo(volumeOf(outside) - volumeOf(inside), 2);
          // The body stands free in it, and the growth the editor reckons with is what came out.
          expect(kernel.getVolume(kernel.common(holder, box())), label).toBeCloseTo(0, 3);
          const growth = shellOutwardGrowth({ amount: wall, openings, shellOutward: true, shellClearance: clearance });
          const [x0, x1, y0, y1, z0, z1] = size(holder);
          expect([x1 - x0 - 40, y1 - y0 - 20, z1 - z0 - 30].every((value, index) => Math.abs(value - [growth.x, growth.y, growth.z][index]) < 1e-3), label).toBe(true);
        }
      }
    });

    it("keeps that room round a round, a stepped, a sloped and a ball-shaped body", () => {
      const cup = shellSolidOutwardClear(kernel, up(kernel.makeCylinder(15, 30)), 2, 0.3, "top", "sharp");
      expect(kernel.getVolume(cup)).toBeCloseTo(Math.PI * (17.3 * 17.3 * 32 - 15.3 * 15.3 * 30), 2);
      const step = kernel.fuse(box(), block(-20, 0, -15, 15, 35, 30));
      const cone = up(kernel.makeCone(15, 8, 30));
      const cases: Array<[string, ShapeHandle, ShellOpenings]> = [["step", step, "top"], ["cone", cone, "top"], ["cone closed", cone, "none"], ["ball", kernel.translate(kernel.makeSphere(15), 0, 15, 0), "none"]];
      for (const [name, body, openings] of cases) {
        for (const edges of ["sharp", "round"] as const) {
          const holder = shellSolidOutwardClear(kernel, body, 2, 0.3, openings, edges);
          const label = `${name} ${edges}`;
          expect(kernel.isValid(holder), label).toBe(true);
          expect(kernel.getVolume(kernel.common(holder, body)), label).toBeCloseTo(0, 3);
          // Moved a hair less than the clearance the body still stands free; moved further it runs into the wall.
          const loose = kernel.translate(body, 0.29, 0, 0);
          expect(kernel.getVolume(kernel.common(holder, loose)), label).toBeCloseTo(0, 3);
          expect(kernel.getVolume(kernel.common(holder, kernel.translate(body, 0.4, 0, 0))), label).toBeGreaterThan(0.01);
          // The floor lies one wall under the body, without room between them.
          expect(kernel.distanceBetween(holder, block(-50, -10, -50, 100, 1, 100)), label).toBeCloseTo(7, 3);
        }
      }
    });

    it("refuses a clearance that just closes a rounded slot instead of working on it without an end", () => {
      const slotted = kernel.cut(box(), block(-2.5, 5, -20, 5, 20, 40));
      const solid = kernel.isSolid(slotted) ? slotted : kernel.getSubShapes(slotted, "solid")[0];
      const rounded = kernel.fillet(solid, kernel.getSubShapes(solid, "edge"), 0.5);
      expect(() => shellSolidOutwardClear(kernel, rounded, 2, 2.5, "top", "round")).toThrow(CANNOT_CLEARANCE_MESSAGE);
    }, 60_000);

    it("says so when the clearance cannot be built, and never leaves it out", () => {
      // A slot the wall lines on both sides, with a gap left between them: the clearance closes that gap.
      const slotted = kernel.cut(box(), block(-2.5, 5, -20, 5, 20, 40));
      expect(kernel.isValid(shellSolidOutward(kernel, slotted, 2, "top", "sharp"))).toBe(true);
      expect(() => shellSolidOutwardClear(kernel, slotted, 2, 0.5, "top", "sharp")).toThrow(CANNOT_CLEARANCE_MESSAGE);
      // Not the clearance's doing: without it the wall cannot be built either.
      const pocket = kernel.cut(box(), block(-10, 10, -5, 20, 15, 10));
      expect(() => shellSolidOutwardClear(kernel, pocket, 2, 0.3, "top", "sharp")).toThrow(CANNOT_HOLLOW_OUTWARD_MESSAGE);
      expect(() => shellSolidOutwardClear(kernel, kernel.makeSphere(15), 2, 0.3, ["top"])).toThrow("no flat top face");
    });
  });
});
