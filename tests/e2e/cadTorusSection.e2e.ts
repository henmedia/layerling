import { beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { OcctKernel } from "occt-wasm";
import { torusSolid } from "@/lib/cadTorus";

const wholeVolume = (R: number, r: number) => 2 * Math.PI * Math.PI * R * r * r;

const sectionVolume = (R: number, tube: number, angle: number) => {
  const sweep = (angle * Math.PI) / 180;
  const area = (tube * tube * (sweep - Math.sin(sweep))) / 2;
  const reach = (4 * tube * Math.sin(sweep / 2) ** 3) / (3 * (sweep - Math.sin(sweep)));
  return 2 * Math.PI * (R + reach * Math.cos(-Math.PI / 2)) * area;
};
const bandVolume = (R: number, outer: number, inner: number, angle: number) => {
  const sweep = (angle * Math.PI) / 180;
  const area = ((outer * outer - inner * inner) * sweep) / 2;
  const reach = (4 * Math.sin(sweep / 2) * (outer ** 3 - inner ** 3)) / (3 * sweep * (outer * outer - inner * inner));
  return 2 * Math.PI * (R + reach * Math.cos(-Math.PI / 2)) * area;
};

// The torus as a swim ring: part of the tube's cut and a hollow tube, built as exact bodies by the real kernel.
describe("torus tube angle and hollow with the real OCCT kernel", () => {
  let kernel: OcctKernel;

  beforeAll(async () => {
    const wasm = join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm");
    kernel = await OcctKernel.init({ wasm });
  });

  const check = (solid: ReturnType<OcctKernel["makeBox"]>, volume: number) => {
    expect(kernel.isSolid(solid)).toBe(true);
    expect(kernel.isValid(solid)).toBe(true);
    expect(kernel.getVolume(solid) / volume).toBeCloseTo(1, 4);
  };

  it("builds the lower half, flat on top, on the floor of the frame", () => {
    const solid = torusSolid(kernel, 20, 10, 180);
    check(solid, sectionVolume(20, 10, 180));
    const bounds = kernel.getBoundingBox(solid, false);
    expect(bounds.ymin).toBeCloseTo(-10, 3);
    expect(bounds.ymax).toBeCloseTo(0, 3);
    expect(bounds.xmax).toBeCloseTo(30, 3);
    kernel.release(solid);
  });

  it("opens the gap at the top: a quarter stays at the bottom, evenly under the ring", () => {
    const solid = torusSolid(kernel, 20, 10, 90);
    const bounds = kernel.getBoundingBox(solid, false);
    const side = 10 * Math.SQRT1_2;
    expect(bounds.ymin).toBeCloseTo(-10, 3);
    expect(bounds.ymax).toBeCloseTo(-side, 3);
    expect(bounds.xmax).toBeCloseTo(20 + side, 3);
    kernel.release(solid);
  });

  it.each([1, 90, 270, 359])("builds a %s degree cut closed by a chord", (angle) => {
    const solid = torusSolid(kernel, 20, 10, angle);
    check(solid, sectionVolume(20, 10, angle));
    kernel.release(solid);
  });

  it("hollows a whole tube like a swim ring", () => {
    const solid = torusSolid(kernel, 20, 10, 360, 8);
    check(solid, 2 * Math.PI * Math.PI * 20 * (100 - 64));
    kernel.release(solid);
  });

  it("hollows the lower half into a curved band", () => {
    const solid = torusSolid(kernel, 20, 10, 180, 8);
    check(solid, bandVolume(20, 10, 8, 180));
    kernel.release(solid);
  });

  it("builds part of a spindle torus, solid and hollow", () => {
    for (const [angle, cavity] of [[200, 0], [120, 30], [360, 30]]) {
      const solid = torusSolid(kernel, 15, 35, angle, cavity);
      expect(kernel.isSolid(solid)).toBe(true);
      expect(kernel.isValid(solid)).toBe(true);
      kernel.release(solid);
    }
  });

  it("runs a piece of the ring from twelve o'clock clockwise seen from above", () => {
    const solid = torusSolid(kernel, 20, 10, 360, 0, 90);
    check(solid, (2 * Math.PI * Math.PI * 20 * 100) / 4);
    const bounds = kernel.getBoundingBox(solid, false);
    expect(bounds.xmin).toBeCloseTo(0, 3);
    expect(bounds.xmax).toBeCloseTo(30, 3);
    expect(bounds.zmin).toBeCloseTo(-30, 3);
    expect(bounds.zmax).toBeCloseTo(0, 3);
    kernel.release(solid);
  });

  it("combines the tube angle, the ring angle and the hollow", () => {
    const half = torusSolid(kernel, 20, 10, 180, 8, 90);
    check(half, bandVolume(20, 10, 8, 180) / 4);
    kernel.release(half);
    const whole = torusSolid(kernel, 20, 10, 360, 8, 120);
    check(whole, (2 * Math.PI * Math.PI * 20 * (100 - 64)) / 3);
    kernel.release(whole);
    const solid = torusSolid(kernel, 20, 10, 90, 0, 200);
    check(solid, (sectionVolume(20, 10, 90) * 200) / 360);
    kernel.release(solid);
  });

  it("builds a piece of a spindle ring, hollow too", () => {
    for (const [angle, cavity] of [[360, 0], [360, 30], [200, 30]]) {
      const solid = torusSolid(kernel, 15, 35, angle, cavity, 100);
      expect(kernel.isSolid(solid)).toBe(true);
      expect(kernel.isValid(solid)).toBe(true);
      kernel.release(solid);
    }
  });
});
