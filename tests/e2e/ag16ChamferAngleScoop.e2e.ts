import { beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { OcctKernel, type ShapeHandle } from "occt-wasm";
import { chamferDistAngleFromSharedFaces } from "@/lib/cadChamferReference";
import { chamfilletSolid } from "@/lib/cadChamfillet";
import { concaveFilletSolid } from "@/lib/cadConcaveFillet";

// Antigravity round 16, point 2: a chamfer at an angle measured from the same face all round, and a concave fillet that
// leaves no block standing in a corner the body wraps round. The kernel's Y is up, as in the editor.
describe("chamfer angle from one face, scoops round inner corners (real OCCT kernel)", () => {
  let kernel: OcctKernel;

  beforeAll(async () => {
    const wasm = join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm");
    kernel = await OcctKernel.init({ wasm });
  });

  const box = (solid: ShapeHandle) => kernel.getBoundingBox(solid, false);
  const edgesWhere = (solid: ShapeHandle, test: (b: ReturnType<OcctKernel["getBoundingBox"]>) => boolean) =>
    kernel.getSubShapes(solid, "edge").filter((edge) => test(kernel.getBoundingBox(edge, false)));
  const facesWhere = (solid: ShapeHandle, test: (b: ReturnType<OcctKernel["getBoundingBox"]>) => boolean) =>
    kernel.getSubShapes(solid, "face").filter((face) => test(kernel.getBoundingBox(face, false)));
  /** The flat face at height `y`, as [x span, z span]. */
  const levelFaceSpan = (solid: ShapeHandle, y: number) => {
    const [face] = facesWhere(solid, (b) => Math.abs(b.ymin - y) < 1e-6 && Math.abs(b.ymax - y) < 1e-6);
    const b = kernel.getBoundingBox(face, false);
    return [b.xmax - b.xmin, b.zmax - b.zmin];
  };

  it("chamfers a box's four top edges alike at 30, 60 and 70 degrees", () => {
    for (const angle of [30, 60, 70]) {
      const solid = kernel.makeBox(20, 20, 20);
      const top = edgesWhere(solid, (b) => b.ymin > 19.99);
      expect(top).toHaveLength(4);
      // The kernel left to itself measures two of them from the sides (measured: 13.072 against 16 mm at 60 degrees).
      const before = levelFaceSpan(kernel.chamferDistAngle(solid, top, 2, angle), 20);
      expect(Math.abs(before[0] - before[1])).toBeGreaterThan(1);
      const after = kernel.chamferDistAngle(solid, top, 2, angle);
      const result = chamferDistAngleFromSharedFaces(kernel, solid, top, 2, angle);
      kernel.release(after);
      const [x, z] = levelFaceSpan(result, 20);
      expect(x).toBeCloseTo(16, 6);
      expect(z).toBeCloseTo(16, 6);
      // The angle is the steepness from the top: the sides now start 2 tan(angle) below it.
      const side = facesWhere(result, (b) => b.xmax - b.xmin < 1e-6 && b.xmin < 1e-6)[0];
      expect(20 - kernel.getBoundingBox(side, false).ymax).toBeCloseTo(2 * Math.tan((angle * Math.PI) / 180), 6);
    }
  });

  it("measures a single top edge from the top as well", () => {
    const solid = kernel.makeBox(20, 20, 20);
    const edge = edgesWhere(solid, (b) => b.ymin > 19.99 && b.xmax - b.xmin > 19)[0];
    const [, z] = levelFaceSpan(chamferDistAngleFromSharedFaces(kernel, solid, [edge], 2, 60), 20);
    expect(z).toBeCloseTo(18, 6);
  });

  it("chamfers a rounded box's bottom round its corners from the bottom", () => {
    const plain = kernel.makeBox(20, 20, 20);
    const solid = kernel.fillet(plain, edgesWhere(plain, (b) => b.ymax - b.ymin > 19), 3);
    const bottom = edgesWhere(solid, (b) => b.ymax < 1e-6);
    expect(bottom).toHaveLength(8);
    const result = chamferDistAngleFromSharedFaces(kernel, solid, bottom, 1, 60);
    expect(kernel.isValid(result)).toBe(true);
    const [x, z] = levelFaceSpan(result, 0);
    expect(x).toBeCloseTo(18, 6);
    expect(z).toBeCloseTo(18, 6);
    // Measured: 1.000 mm up the walls before, tan(60) = 1.732 now, on every wall.
    const walls = facesWhere(result, (b) => b.ymax > 19.99 && (b.xmax - b.xmin < 1e-6 || b.zmax - b.zmin < 1e-6));
    expect(walls).toHaveLength(4);
    for (const wall of walls) {
      expect(kernel.getBoundingBox(wall, false).ymin).toBeCloseTo(Math.sqrt(3), 6);
    }
  });

  it("gives a chamfillet the same steepness on all four bottom edges", () => {
    const solid = kernel.makeBox(20, 20, 20);
    const bottom = edgesWhere(solid, (b) => b.ymax < 1e-6);
    const result = chamfilletSolid(kernel, solid, bottom, 2, 60);
    expect(kernel.isValid(result)).toBe(true);
    const [x, z] = levelFaceSpan(result, 0);
    expect(x).toBeCloseTo(z, 6);
    expect(x).toBeCloseTo(18, 6);
  });

  /** The kernel, counting its calls to `filletConcave`. */
  function counting() {
    let calls = 0;
    const proxy = new Proxy(kernel, {
      get(target, key) {
        const value = Reflect.get(target, key, target);
        if (typeof value !== "function") return value;
        if (key === "filletConcave") return (...args: unknown[]) => { calls += 1; return (value as (...a: unknown[]) => unknown).apply(target, args); };
        return value.bind(target);
      },
    }) as OcctKernel;
    return { proxy, calls: () => calls };
  }

  /** The kernel without `filletConcave`, as before occt-wasm 5.23: every straight scoop is cut with cylinders. */
  function cylindersOnly() {
    return new Proxy(kernel, {
      get(target, key) {
        if (key === "filletConcave") return undefined;
        const value = Reflect.get(target, key, target);
        return typeof value === "function" ? value.bind(target) : value;
      },
    }) as OcctKernel;
  }

  it("scoops a pocket's rim round its corners with no block left in them", () => {
    const outer = kernel.makeBox(40, 20, 40);
    const hole = kernel.translate(kernel.makeBox(20, 10, 20), 10, 10, 10);
    const solid = kernel.cut(outer, hole);
    const rim = edgesWhere(solid, (b) => b.ymin > 19.99 && b.xmin > 9.99 && b.xmax < 30.01 && b.zmin > 9.99 && b.zmax < 30.01);
    expect(rim).toHaveLength(4);
    const corner = { x: 9.5, y: 19.5, z: 9.5 };
    // Measured before: the cylinders left the corner standing.
    const cylinders = concaveFilletSolid(cylindersOnly(), solid, rim, 3);
    expect(kernel.containsPoint(cylinders, corner)).toBe(true);
    const { proxy, calls } = counting();
    const result = concaveFilletSolid(proxy, solid, rim, 3);
    expect(calls()).toBe(1);
    expect(kernel.isValid(result)).toBe(true);
    expect(kernel.containsPoint(result, corner)).toBe(false);
    expect(kernel.getVolume(result)).toBeLessThan(kernel.getVolume(cylinders) - 1);
  });

  it("scoops an L's top round its inner corner", () => {
    const corners: Array<[number, number]> = [[0, 0], [20, 0], [20, 10], [10, 10], [10, 20], [0, 20]];
    const outline = corners.map(([x, z], i) => {
      const [nx, nz] = corners[(i + 1) % corners.length];
      return kernel.makeLineEdge({ x, y: 0, z }, { x: nx, y: 0, z: nz });
    });
    const solid = kernel.extrude(kernel.makeFace(kernel.makeWire(outline)), 0, 20, 0);
    const top = edgesWhere(solid, (b) => b.ymin > 19.99);
    expect(top).toHaveLength(6);
    const corner = { x: 9.5, y: 19.5, z: 9.5 };
    expect(kernel.containsPoint(concaveFilletSolid(cylindersOnly(), solid, top, 3), corner)).toBe(true);
    const { proxy, calls } = counting();
    const result = concaveFilletSolid(proxy, solid, top, 3);
    expect(calls()).toBe(1);
    expect(kernel.isValid(result)).toBe(true);
    expect(kernel.containsPoint(result, corner)).toBe(false);
  });

  it("keeps the cylinders where every corner is an outer one, so saved scoops come out the same", () => {
    for (const pick of [
      (b: ReturnType<OcctKernel["getBoundingBox"]>) => b.ymin > 19.99,
      (b: ReturnType<OcctKernel["getBoundingBox"]>) => b.ymin > 19.99 || b.ymax < 1e-6 || b.xmin > 39.99,
    ]) {
      const solid = kernel.makeBox(40, 20, 30);
      const { proxy, calls } = counting();
      const result = concaveFilletSolid(proxy, solid, edgesWhere(solid, pick), 3);
      expect(calls()).toBe(0);
      expect(kernel.isValid(result)).toBe(true);
    }
    // The four top edges of a 40 x 20 x 30 box with r = 3: the volume and faces the cylinders made before (1.189.0).
    const solid = kernel.makeBox(40, 20, 30);
    const result = concaveFilletSolid(kernel, solid, edgesWhere(solid, (b) => b.ymin > 19.99), 3);
    expect(kernel.getSubShapes(result, "face")).toHaveLength(10);
    expect(box(result).ymax).toBeCloseTo(20, 6);
  });
});
