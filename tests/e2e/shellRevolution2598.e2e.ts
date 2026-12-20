import { beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { OcctKernel, type ShapeHandle } from "occt-wasm";
import { shellSolid, TOO_THICK_MESSAGE } from "@/lib/cadShell";
import { profileArcPoint, profileExtrusionSolid } from "@/lib/cadProfileSolid";

// Issue #2598: a sphere pressed to 2 mm would not hollow - the kernel's inward offset failed at the rim, which bends
// tighter than the wall is thick, after up to a minute.
describe("hollowing a closed body of revolution (#2598)", () => {
  let kernel: OcctKernel;
  beforeAll(async () => {
    const wasm = join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm");
    kernel = await OcctKernel.init({ wasm });
  });

  function ellipsoid(rx: number, height: number): ShapeHandle {
    const ry = height / 2;
    const profile: any = {
      kind: "revolution",
      loops: [{ x: 0, z: 0, segments: [{ kind: "arc", ...profileArcPoint({ cx: 0, cz: ry, rx, rz: ry }, Math.PI / 2), cx: 0, cz: ry, rx, rz: ry, start: -Math.PI / 2, end: Math.PI / 2 }, { kind: "line", x: 0, z: 0 }] }],
      height,
    };
    // Layerling is Y-up; the profile solid stands along Z.
    const along = profileExtrusionSolid(kernel, profile);
    const upright = kernel.transform(along, [1, 0, 0, 0, 0, 0, 1, 0, 0, -1, 0, 0]);
    kernel.release(along);
    return upright;
  }

  it("hollows a sphere pressed flat to 2 mm, quickly", () => {
    const solid = ellipsoid(11, 2);
    const volume = kernel.getVolume(solid);
    const started = Date.now();
    const result = shellSolid(kernel, solid, 0.4, []);
    expect(Date.now() - started).toBeLessThan(10_000);
    expect(kernel.isValid(result)).toBe(true);
    const after = kernel.getVolume(result);
    expect(after).toBeGreaterThan(0);
    expect(after).toBeLessThan(volume * 0.9);
    // The outside does not move.
    const box = kernel.getBoundingBox(result, false);
    expect(box.ymax - box.ymin).toBeCloseTo(2, 3);
    expect(box.xmax - box.xmin).toBeCloseTo(22, 3);
    // Cavity: the ellipsoid shrunk by 0.4 all round has at most the half axes 10.6 x 0.6.
    const cavity = volume - after;
    expect(cavity).toBeGreaterThan(0);
    expect(cavity).toBeLessThan((4 / 3) * Math.PI * 10.6 * 10.6 * 0.6 + 1e-6);
    expect(kernel.subShapeCount(result, "shell")).toBe(2);
  }, 60000);

  it("says too thick at once when the walls leave no room", () => {
    const solid = ellipsoid(11, 2);
    const started = Date.now();
    expect(() => shellSolid(kernel, solid, 0.95, [])).not.toThrow(/cannot be hollowed/);
    try {
      shellSolid(kernel, solid, 1.2, []);
      throw new Error("expected too thick");
    } catch (error) {
      expect((error as Error).message).toBe(TOO_THICK_MESSAGE);
    }
    expect(Date.now() - started).toBeLessThan(20000);
  }, 60000);

  it("still hollows a round ball", () => {
    const ball = ellipsoid(10, 20);
    const result = shellSolid(kernel, ball, 2, []);
    expect(kernel.isValid(result)).toBe(true);
    expect(kernel.getVolume(result)).toBeCloseTo((4 / 3) * Math.PI * (1000 - 512), 0);
  }, 60000);
  // Antigravity round 1: the volume of the turned section alone took a cylinder lying on its side for a body of revolution.
  it("leaves a cylinder lying on its side to the kernel", () => {
    const along = kernel.makeCylinder(10, 20);
    const side = kernel.transform(along, [0, 0, 1, 0, 0, 1, 0, 0, -1, 0, 0, 0]);
    kernel.release(along);
    const box = kernel.getBoundingBox(side, false);
    const centred = kernel.translate(side, -(box.xmin + box.xmax) / 2, -(box.ymin + box.ymax) / 2, -(box.zmin + box.zmax) / 2);
    const wall = 1;
    const result = shellSolid(kernel, centred, wall, []);
    expect(kernel.subShapeCount(result, "shell")).toBe(2);
    const bounds = kernel.getBoundingBox(result, false);
    expect(bounds.ymax - bounds.ymin).toBeCloseTo(box.ymax - box.ymin, 3);
    expect(kernel.getVolume(result)).toBeCloseTo(kernel.getVolume(centred) - Math.PI * 81 * 18, 0);
  }, 60000);

  it("hollows both rooms of two balls joined by a thin waist", () => {
    const top = kernel.translate(kernel.makeSphere(10), 0, 19.2, 0);
    const both = kernel.fuse(kernel.makeSphere(10), top);
    const result = shellSolid(kernel, both, 3, []);
    expect(kernel.isValid(result)).toBe(true);
    expect(kernel.subShapeCount(result, "shell")).toBe(3);
  }, 60000);
});
