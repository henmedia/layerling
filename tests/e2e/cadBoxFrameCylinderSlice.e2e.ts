import { beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import * as THREE from "three";
import { OcctKernel } from "occt-wasm";
import type { WorkplaneShape } from "@/types/layerling";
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
});
