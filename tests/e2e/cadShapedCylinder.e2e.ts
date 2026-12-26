import * as THREE from "three";
import { beforeAll, describe, expect, it } from "vitest";
import { OcctKernel } from "occt-wasm";
import { CANNOT_OFFSET_MESSAGE } from "@/lib/cadShell";
import { createShapedCylinderGeometry, shapedHeightForEdge } from "@/lib/shapedCylinder";
import { movedShapedCylinderPart, movedShapedCylinderSolid, shapedCylinderSolid } from "@/lib/shapedCylinderSolid";
import { SHAPED_CASES } from "../unit/shapedCylinderCases";

let cad: OcctKernel;
beforeAll(async () => { cad = await OcctKernel.init(); }, 120_000);

function meshVolume(geometry: THREE.BufferGeometry) {
  const at = geometry.getAttribute("position");
  let sum = 0;
  const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  for (let i = 0; i < at.count; i += 3) {
    a.fromBufferAttribute(at, i); b.fromBufferAttribute(at, i + 1); c.fromBufferAttribute(at, i + 2);
    sum += a.dot(b.cross(c));
  }
  return sum / 6;
}

describe("the shaped cylinder's exact body", () => {
  for (const [name, size, edge, fields] of SHAPED_CASES) {
    it(`${name}: valid, one piece, the same as its mesh`, () => {
      const height = shapedHeightForEdge(size, fields, edge);
      const solid = shapedCylinderSolid(cad, { ...fields, ...size, height });
      expect(cad.isValid(solid)).toBe(true);
      expect(cad.getSubShapes(solid, "solid").length).toBe(1);
      const drawn = createShapedCylinderGeometry(size.width, height, size.depth, fields);
      expect(cad.getVolume(solid) / meshVolume(drawn)).toBeCloseTo(1, 2);
      const box = cad.getBoundingBox(solid);
      expect(box.ymin).toBeCloseTo(0, 1);
      expect(box.ymax).toBeCloseTo(height, 1);
      // The edge tool rounds the sharp edges that are left.
      const faces = cad.getSubShapes(solid, "face").length;
      expect(faces).toBeLessThan(40);
      cad.release(solid);
    }, 120_000);
  }
});

describe("the shaped cylinder's exact body beside a sudden bend", () => {
  // The widest place near the front or the back: a gentle curve runs into a tight one there, and the splines swung past it.
  it.each([
    ["widest far back", { width: 164.38, depth: 31.59 }, 21, { shapedTop: 2.32, shapedBottomMode: "mirror", shapedBottomRim: 1.04, shapedWall: 8.12, shapedSide: 49, shapedWidest: 16 }],
    ["widest near the front, with an opening", { width: 60.21, depth: 60.21 }, 10, { shapedTop: 11.99, shapedTopRim: 6.93, shapedWall: 13.91, shapedSide: 3, shapedWidest: 78 }],
    ["small and full", { width: 18.74, depth: 13.44 }, 6.6, { shapedTop: 2.79, shapedBottom: 2.07, shapedTopRim: 0.48, shapedBottomRim: 1.2, shapedSide: 88, shapedWidest: 86, shapedFullness: 97 }],
  ] as const)("is as wide as it is drawn: %s", (_, size, edge, fields) => {
    const height = shapedHeightForEdge(size, fields, edge);
    const solid = shapedCylinderSolid(cad, { ...fields, ...size, height });
    expect(cad.isValid(solid)).toBe(true);
    const { positions } = cad.tessellate(solid, { linearDeflection: 0.01, angularDeflection: 0.1 });
    let widest = 0;
    for (let i = 0; i < positions.length; i += 3) widest = Math.max(widest, Math.abs(positions[i]));
    expect(Math.abs(2 * widest - size.width)).toBeLessThan(0.025);
    cad.release(solid);
  }, 120_000);
});

describe("the shaped cylinder moved in or out along its own normals", () => {
  for (const [name, size, edge, fields] of SHAPED_CASES) {
    it(`${name}: closed, and as far from the body as asked`, () => {
      const height = shapedHeightForEdge(size, fields, edge);
      const solid = shapedCylinderSolid(cad, { ...fields, ...size, height });
      const box = cad.getBoundingBox(solid);
      for (const grow of [-1.5, -0.8, 0.3]) {
        const next = movedShapedCylinderSolid(cad, { ...fields, ...size, height }, grow);
        if (next === null) continue;
        expect(cad.isValid(next)).toBe(true);
        const now = cad.getBoundingBox(next);
        expect(now.xmax - now.xmin).toBeCloseTo(box.xmax - box.xmin + 2 * grow, 1);
        expect(now.zmax - now.zmin).toBeCloseTo(box.zmax - box.zmin + 2 * grow, 1);
        if (grow < 0) {
          const hollow = cad.cut(solid, next);
          expect(cad.getVolume(hollow) / (cad.getVolume(solid) - cad.getVolume(next))).toBeCloseTo(1, 4);
          cad.release(hollow);
        }
        cad.release(next);
      }
      cad.release(solid);
    }, 120_000);
  }

  // The first two are the kernel's own offset. The third, a wall wider than the rims, is measured point by point from the
  // mesh (6428 +- 7): the kernel leaves 6379 there.
  it("has the volume it should have", () => {
    const [, size, edge, fields] = SHAPED_CASES.find(([name]) => name === "oval")!;
    const height = shapedHeightForEdge(size, fields, edge);
    const solid = shapedCylinderSolid(cad, { ...fields, ...size, height });
    for (const [grow, volume] of [[-0.8, 11765], [-1.2, 10377], [-2.5, 6432]] as const) {
      const next = movedShapedCylinderSolid(cad, { ...fields, ...size, height }, grow)!;
      expect(cad.getVolume(next) / volume).toBeCloseTo(1, 3);
      cad.release(next);
    }
    cad.release(solid);
  }, 120_000);
});

describe("the shaped cylinder grown further than its own shape lets it", () => {
  /** The least a point of the grown body is away from the body. */
  const nearest = (fields: Parameters<typeof shapedCylinderSolid>[1], grow: number) => {
    const next = movedShapedCylinderSolid(cad, fields, grow);
    if (next === null) return null;
    const solid = shapedCylinderSolid(cad, fields);
    const [shell] = cad.getSubShapes(solid, "shell");
    const { positions } = cad.tessellate(next, { linearDeflection: 0.5, angularDeflection: 0.3 });
    const step = 3 * Math.max(1, Math.floor(positions.length / 3 / 60));
    let least = Infinity;
    for (let i = 0; i + 2 < positions.length; i += step) {
      const point = cad.makeVertex(positions[i], positions[i + 1], positions[i + 2]);
      least = Math.min(least, cad.distanceBetween(point, shell));
      cad.release(point);
    }
    for (const shape of [next, shell, solid]) cad.release(shape);
    return least;
  };

  // Before, the surfaces ran through each other there: "valid", but a hole of 1 mm stayed in the opening that had closed.
  it.each([
    ["the pushed in side fills", { width: 60, depth: 40, height: 14, shapedTop: 2, shapedSide: -100, shapedTopRim: 1.5, shapedBottomRim: 1 }, 3, 14],
    ["the opening closes", { width: 40, depth: 40, height: 14, shapedWall: 17, shapedTopRim: 1 }, 2, 4],
    ["the dish folds beside its humps", { width: 89.67, depth: 47.52, height: 33.49, shapedTop: -6.99, shapedBottomMode: "follow", shapedTopRim: 5.4, shapedSide: -60, shapedWidest: 86 }, 1, 5.7],
  ] as const)("is made as far as it goes, and not beyond: %s", (_, fields, fits, tooFar) => {
    expect(nearest(fields, fits)!).toBeGreaterThan(fits - 0.05);
    expect(nearest(fields, tooFar)).toBeNull();
  }, 120_000);

  it("says so at once where the kernel would leave the hole or take minutes", () => {
    const fields = { width: 40, depth: 40, height: 14, shapedWall: 17, shapedTopRim: 1 };
    expect(() => movedShapedCylinderPart(cad, { kind: "shapedCylinder", fields }, 4)).toThrow(CANNOT_OFFSET_MESSAGE);
    // The kernel folded this dish as well: 4.87 mm from the body instead of 5.7.
    const dish = { width: 89.67, depth: 47.52, height: 33.49, shapedTop: -6.99, shapedBottomMode: "follow" as const, shapedTopRim: 5.4, shapedSide: -60, shapedWidest: 86 };
    expect(() => movedShapedCylinderPart(cad, { kind: "shapedCylinder", fields: dish }, 5.7)).toThrow(CANNOT_OFFSET_MESSAGE);
    const grown = movedShapedCylinderPart(cad, { kind: "shapedCylinder", fields }, 2);
    expect(grown).not.toBeNull();
    cad.release(grown!);
  }, 120_000);
});
