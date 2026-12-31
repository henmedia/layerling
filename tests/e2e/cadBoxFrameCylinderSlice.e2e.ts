import { beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import * as THREE from "three";
import { OcctKernel } from "occt-wasm";
import type { WorkplaneShape } from "@/types/layerling";
import { shapeBoxFrame } from "@/lib/boxFrame";
import { boxFrameSolid } from "@/lib/cadBoxFrame";
import { cadModifierProfileForShape, cadProfileExpectation } from "@/lib/cadProfileExtrusion";
import { cadProfileSolidMismatch, profileExtrusionSolid } from "@/lib/cadProfileSolid";
import { createSectorGeometry } from "@/lib/sectorGeometry";

// The open box frame and the cylinder slice as exact bodies, built by the real kernel.
describe("box frame and cylinder slice with the real OCCT kernel", () => {
  let kernel: OcctKernel;

  beforeAll(async () => {
    const wasm = join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm");
    kernel = await OcctKernel.init({ wasm });
  });

  it("cuts the opening through the box in all three directions", () => {
    const [w, d, h, x, y, z] = [30, 40, 20, 26, 34, 16];
    const solid = boxFrameSolid(kernel, w, d, h, { x, y, z });
    expect(kernel.isSolid(solid)).toBe(true);
    expect(kernel.isValid(solid)).toBe(true);
    expect(kernel.getVolume(solid)).toBeCloseTo(w * d * h - (x * y * h + x * z * d + y * z * w - 2 * x * y * z), 3);
    const bounds = kernel.getBoundingBox(solid, false);
    expect(bounds.ymin).toBeCloseTo(0, 4);
    expect(bounds.ymax).toBeCloseTo(h, 4);
    expect(bounds.xmax).toBeCloseTo(w / 2, 4);
    expect(bounds.zmax).toBeCloseTo(d / 2, 4);
    kernel.release(solid);
  });

  it("rounds the upright outer edges of a Rounded box's frame with true arcs", () => {
    const [w, d, h, x, y, z, r] = [30, 40, 20, 24, 34, 16, 3];
    const solid = boxFrameSolid(kernel, w, d, h, { x, y, z, radii: [r, r, r, r] });
    expect(kernel.isSolid(solid)).toBe(true);
    expect(kernel.isValid(solid)).toBe(true);
    expect(kernel.getVolume(solid)).toBeCloseTo(w * d * h - (x * y * h + x * z * d + y * z * w - 2 * x * y * z) - 4 * r * r * (1 - Math.PI / 4) * h, 2);
    const own = boxFrameSolid(kernel, w, d, h, { x, y, z, radii: [0, 2, 0, 3] });
    expect(kernel.isValid(own)).toBe(true);
    expect(kernel.getVolume(own)).toBeCloseTo(w * d * h - (x * y * h + x * z * d + y * z * w - 2 * x * y * z) - (4 + 9) * (1 - Math.PI / 4) * h, 2);
    kernel.release(solid);
    kernel.release(own);
  });

  it("rounds the upright corners of the opening from above with true arcs", () => {
    const [w, d, h, x, y, z, r, ri] = [30, 40, 20, 24, 34, 16, 3, 5];
    const solid = boxFrameSolid(kernel, w, d, h, { x, y, z, radii: [r, r, r, r], innerRadii: [ri, ri, ri, ri] });
    expect(kernel.isSolid(solid)).toBe(true);
    expect(kernel.isValid(solid)).toBe(true);
    const corner = (radius: number) => radius * radius * (1 - Math.PI / 4);
    expect(kernel.getVolume(solid)).toBeCloseTo(w * d * h - (x * y * h + x * z * d + y * z * w - 2 * x * y * z) - 4 * corner(r) * h + 4 * corner(ri) * (h - z), 2);
    kernel.release(solid);
  });

  it("builds a square tube whose wall is thinner than its corners' rounding (even wall, Discussion #3240)", () => {
    const [w, d, h] = [30, 40, 20];
    const corner = (radius: number) => radius * radius * (1 - Math.PI / 4);
    for (const [radius, wall] of [[10, 2], [10, 0.4], [15, 2], [3, 5]]) {
      const shape = {
        id: "tube", kind: "roundedBox", name: "Tube", color: "#ffffff", position: [0, h / 2, 0], rotation: [0, 0, 0],
        width: w, depth: d, height: h, cornerFillet: radius, topBottomFillet: 0,
        boxFrame: true, boxFrameEven: true, boxFrameX: w - 2 * wall, boxFrameY: d - 2 * wall, boxFrameZ: 0,
      } as unknown as WorkplaneShape;
      const frame = shapeBoxFrame(shape)!;
      const inner = Math.max(0, radius - wall);
      expect(frame.x).toBeCloseTo(w - 2 * wall, 6);
      const solid = boxFrameSolid(kernel, w, d, h, frame);
      expect(kernel.isSolid(solid)).toBe(true);
      expect(kernel.isValid(solid)).toBe(true);
      const area = w * d - 4 * corner(radius) - ((w - 2 * wall) * (d - 2 * wall) - 4 * corner(inner));
      expect(kernel.getVolume(solid)).toBeCloseTo(area * h, 2);
      kernel.release(solid);
    }
  });

  it("rounds the top and bottom edges of a Rounded box's frame before the openings", () => {
    // The openings as the panel leaves them: bars at least as thick as every rounding (3 mm).
    const [w, d, h, x, y, z, r] = [30, 40, 20, 24, 34, 14, 3];
    const removed = x * y * h + x * z * d + y * z * w - 2 * x * y * z;
    for (const ends of [[2, 2], [1, 3]]) {
      const whole = boxFrameSolid(kernel, w, d, h, { x: 0, y: 0, z: 0, radii: [r, r, r, r], ends });
      const frame = boxFrameSolid(kernel, w, d, h, { x, y, z, radii: [r, r, r, r], ends, innerRadii: [3, 3, 3, 3] });
      expect(kernel.isValid(whole)).toBe(true);
      expect(kernel.isSolid(frame)).toBe(true);
      expect(kernel.isValid(frame)).toBe(true);
      // Less than the box with rounded corners only, by the rounding of its ends.
      expect(kernel.getVolume(whole)).toBeLessThan(w * d * h - 4 * r * r * (1 - Math.PI / 4) * h);
      expect(kernel.getVolume(frame)).toBeCloseTo(kernel.getVolume(whole) - removed + 4 * 9 * (1 - Math.PI / 4) * (h - z), 2);
      kernel.release(whole);
      kernel.release(frame);
    }
  });

  it("rounds the corners of the openings from the front and the side with true arcs", () => {
    const [w, d, h, x, y, z, r] = [30, 40, 20, 24, 34, 14, 3];
    const removed = x * y * h + x * z * d + y * z * w - 2 * x * y * z;
    const corner = r * r * (1 - Math.PI / 4);
    const square = boxFrameSolid(kernel, w, d, h, { x, y, z });
    const sides = boxFrameSolid(kernel, w, d, h, { x, y, z, sideRadii: [r, r] });
    expect(kernel.isSolid(sides)).toBe(true);
    expect(kernel.isValid(sides)).toBe(true);
    expect(kernel.getVolume(square)).toBeCloseTo(w * d * h - removed, 3);
    // From the front the slivers run the depth less the opening from above, from the side the width less it.
    expect(kernel.getVolume(sides)).toBeCloseTo(w * d * h - removed + 4 * corner * (d - y) + 4 * corner * (w - x), 2);
    // All six faces at once, with a rounded outside, top and bottom: one valid solid.
    const all = boxFrameSolid(kernel, w, d, h, { x, y, z, radii: [r, r, r, r], innerRadii: [r, r, r, r], sideRadii: [r, r], ends: [2, 2] });
    expect(kernel.isSolid(all)).toBe(true);
    expect(kernel.isValid(all)).toBe(true);
    for (const solid of [square, sides, all]) kernel.release(solid);
  });

  it("leaves out a cut whose opening is 0: a square tube, or the whole box", () => {
    const [w, d, h] = [30, 40, 20];
    const tube = boxFrameSolid(kernel, w, d, h, { x: 26, y: 34, z: 0 });
    expect(kernel.isSolid(tube)).toBe(true);
    expect(kernel.isValid(tube)).toBe(true);
    expect(kernel.getVolume(tube)).toBeCloseTo(w * d * h - 26 * 34 * h, 3);
    kernel.release(tube);
    const whole = boxFrameSolid(kernel, w, d, h, { x: 0, y: 0, z: 0 });
    expect(kernel.getVolume(whole)).toBeCloseTo(w * d * h, 3);
    kernel.release(whole);
  });

  it.each([1, 90, 200, 359])("builds a %s degree cylinder slice that matches its display mesh", (angle) => {
    const shape = { id: "slice", name: "slice", kind: "cylinder", x: 0, z: 0, elevation: 0, size: 30, width: 30, depth: 30, height: 20, rotation: 0, color: "#ff8800", cylinderAngle: angle } as WorkplaneShape;
    const profile = cadModifierProfileForShape(shape)!;
    expect(profile).not.toBeNull();
    // The display mesh in the shape's own frame, as the worker gets it.
    const geometry = createSectorGeometry({ width: 30, depth: 30, height: 20, sectorAngle: angle });
    const indexed = geometry.index ? geometry : (() => {
      const indices = Array.from({ length: geometry.getAttribute("position").count }, (_, index) => index);
      geometry.setIndex(indices);
      return geometry;
    })();
    const position = indexed.getAttribute("position");
    const vertices = Array.from({ length: position.count }, (_, index) => [position.getX(index), position.getY(index), position.getZ(index)] as [number, number, number]);
    const index = indexed.index!;
    const faces = Array.from({ length: index.count / 3 }, (_, face) => [index.getX(face * 3), index.getX(face * 3 + 1), index.getX(face * 3 + 2)] as [number, number, number]);
    const solid = profileExtrusionSolid(kernel, profile);
    expect(kernel.isSolid(solid)).toBe(true);
    expect(kernel.isValid(solid)).toBe(true);
    expect(kernel.getVolume(solid) / ((Math.PI * 225 * 20 * angle) / 360)).toBeCloseTo(1, 4);
    expect(cadProfileSolidMismatch(kernel, solid, cadProfileExpectation(vertices, faces))).toBeNull();
    kernel.release(solid);
    void THREE;
  });

  // Review of PR #2410: a slice that is tapered or twisted stays a slice, not a whole cylinder (a sloped one keeps its mesh).
  it.each([
    ["tapered", { taperTopWidth: 15, taperTopDepth: 15 }],
    ["twisted", { extrudeTwist: 45 }],
  ])("keeps a %s 90 degree slice a quarter of the whole cylinder", (_name, extra) => {
    const base = { id: "slice", name: "slice", kind: "cylinder", x: 0, z: 0, elevation: 0, size: 30, width: 30, depth: 30, height: 20, rotation: 0, color: "#ff8800", ...extra } as WorkplaneShape;
    const volumes = [90, 360].map((angle) => {
      const profile = cadModifierProfileForShape({ ...base, cylinderAngle: angle } as WorkplaneShape);
      if (!profile) return null;
      const solid = profileExtrusionSolid(kernel, profile);
      const volume = kernel.getVolume(solid);
      kernel.release(solid);
      return volume;
    });
    expect(volumes[0]).not.toBeNull();
    expect(volumes[1]).not.toBeNull();
    expect(volumes[0]! / volumes[1]!).toBeCloseTo(0.25, 1);
  });

  it("rounds both ends to exactly half the narrower side of a box with square corners (review of PR #2443)", () => {
    // 10 x 30 x 20 with 5 mm on top and bottom: the two rounds meet across the 10 mm side with no flat cap, which the kernel refuses
    // until the radii are trimmed 0.01 mm short of it.
    const solid = boxFrameSolid(kernel, 10, 30, 20, { x: 4, y: 20, z: 12, ends: [5, 5] });
    expect(kernel.isSolid(solid)).toBe(true);
    expect(kernel.isValid(solid)).toBe(true);
    expect(kernel.getVolume(solid)).toBeGreaterThan(0);
  });
});
