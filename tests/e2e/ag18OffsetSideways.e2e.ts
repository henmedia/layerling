import { beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { OcctKernel } from "occt-wasm";
import { offsetSolidSideways } from "@/lib/cadShell";

// Runde 18, Punkt 1: a layer whose surround (shrink) or whose own body (grow) is several solids - a hollow
// box, a tube, a plate with a hole, pillars standing apart - was handed to the kernel's offset as one
// compound, which it refuses, so the sideways offset failed on such bodies.
describe("offsetting sideways a body whose layer falls into several solids", () => {
  let kernel: OcctKernel;

  beforeAll(async () => {
    const wasm = join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm");
    kernel = await OcctKernel.init({ wasm });
  });

  const measure = (handle: number) => {
    const bounds = kernel.getBoundingBox(handle, false);
    return {
      valid: kernel.isValid(handle),
      volume: kernel.getVolume(handle),
      x: bounds.xmax - bounds.xmin,
      y: bounds.ymax - bounds.ymin,
      z: bounds.zmax - bounds.zmin,
    };
  };

  it("shrinks an open hollow box: the outside comes in and the cavity grows", () => {
    const outer = kernel.makeBox(40, 20, 40);
    const cavity = kernel.makeBoxFromCorners({ x: 3, y: 3, z: 3 }, { x: 37, y: 21, z: 37 });
    const hollow = kernel.cut(outer, cavity);
    const small = offsetSolidSideways(kernel, hollow, 1, true, "sharp");
    const result = measure(small);
    expect(result.valid).toBe(true);
    // Floor 38 x 38 x 3, wall ring 38 x 38 less the cavity 36 x 36, 17 high.
    expect(result.volume).toBeCloseTo(38 * 38 * 3 + (38 * 38 - 36 * 36) * 17, 2);
    expect(result.x).toBeCloseTo(38, 4);
    expect(result.y).toBeCloseTo(20, 4);
    expect(result.z).toBeCloseTo(38, 4);
    [small, hollow, cavity, outer].forEach((handle) => kernel.release(handle));
  });

  it("shrinks a tube: the bore grows by the distance as the outside comes in", () => {
    const disc = kernel.makeCylinder(15, 20);
    const bore = kernel.makeCylinder(5, 20);
    const flat = kernel.cut(disc, bore);
    const tube = kernel.rotate(flat, { point: { x: 0, y: 0, z: 0 }, direction: { x: 1, y: 0, z: 0 } }, -Math.PI / 2);
    const small = offsetSolidSideways(kernel, tube, 1, true, "round");
    const result = measure(small);
    expect(result.valid).toBe(true);
    expect(result.volume).toBeCloseTo(Math.PI * (14 * 14 - 6 * 6) * 20, 0);
    expect(result.y).toBeCloseTo(20, 4);
    [small, tube, flat, bore, disc].forEach((handle) => kernel.release(handle));
  });

  it("shrinks a plate with a screw hole", () => {
    const pin = kernel.makeBoxFromCorners({ x: 18, y: -1, z: 13 }, { x: 22, y: 6, z: 17 });
    const plate = kernel.cut(kernel.makeBox(40, 5, 30), pin);
    const small = offsetSolidSideways(kernel, plate, 0.5, true, "sharp");
    const result = measure(small);
    expect(result.valid).toBe(true);
    expect(result.volume).toBeCloseTo((39 * 29 - 5 * 5) * 5, 2);
    [small, plate, pin].forEach((handle) => kernel.release(handle));
  });

  it("grows a bridge whose two pillars stand apart, each pillar by the distance", () => {
    const base = kernel.makeBox(30, 5, 10);
    const left = kernel.makeBoxFromCorners({ x: 0, y: 5, z: 0 }, { x: 8, y: 20, z: 10 });
    const right = kernel.makeBoxFromCorners({ x: 22, y: 5, z: 0 }, { x: 30, y: 20, z: 10 });
    const bridge = kernel.fuseAll([base, left, right]);
    const grown = offsetSolidSideways(kernel, bridge, 1, false, "sharp");
    const result = measure(grown);
    expect(result.valid).toBe(true);
    // Base 32 x 12, 5 high; two pillars 10 x 12, 15 high.
    expect(result.volume).toBeCloseTo(32 * 12 * 5 + 2 * 10 * 12 * 15, 2);
    expect(result.x).toBeCloseTo(32, 4);
    expect(result.y).toBeCloseTo(20, 4);
    [grown, bridge, right, left, base].forEach((handle) => kernel.release(handle));
  });

  it("grows pillars that run into each other into one body", () => {
    const base = kernel.makeBox(20, 5, 10);
    const left = kernel.makeBoxFromCorners({ x: 0, y: 5, z: 0 }, { x: 9, y: 20, z: 10 });
    const right = kernel.makeBoxFromCorners({ x: 11, y: 5, z: 0 }, { x: 20, y: 20, z: 10 });
    const bridge = kernel.fuseAll([base, left, right]);
    const grown = offsetSolidSideways(kernel, bridge, 2, false, "sharp");
    const result = measure(grown);
    expect(result.valid).toBe(true);
    expect(kernel.subShapeCount(grown, "solid")).toBe(1);
    // The gap of 2 closes: 24 x 14 all the way up.
    expect(result.volume).toBeCloseTo(24 * 14 * 20, 2);
    [grown, bridge, right, left, base].forEach((handle) => kernel.release(handle));
  });

  it("leaves a plain box exactly as before", () => {
    const box = kernel.makeBox(20, 20, 20);
    const grown = offsetSolidSideways(kernel, box, 2, false, "sharp");
    expect(kernel.getVolume(grown)).toBeCloseTo(24 * 20 * 24, 3);
    const small = offsetSolidSideways(kernel, box, 2, true, "round");
    expect(kernel.getVolume(small)).toBeCloseTo(16 * 20 * 16, 3);
    [grown, small, box].forEach((handle) => kernel.release(handle));
  });
});
