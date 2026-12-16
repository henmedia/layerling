import { beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { OcctKernel, type ShapeHandle } from "occt-wasm";
import { shellSolidOutward } from "@/lib/cadShell";
import { CANNOT_HOLLOW_OUTWARD_MESSAGE } from "@/lib/shellLimits";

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
});
