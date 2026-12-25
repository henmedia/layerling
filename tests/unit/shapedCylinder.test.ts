import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { createShapedCylinderGeometry, shapedBulgeDots, shapedBulgeDragPatch, shapedBulgeRange, shapedCylinderPatch, shapedCylinderPlan, shapedEdgeHeight, shapedHeightForEdge } from "@/lib/shapedCylinder";
import type { WorkplaneShape } from "@/types/layerling";
import { SHAPED_CASES } from "./shapedCylinderCases";

/** Every edge of the mesh is shared by two triangles that run along it in opposite ways. */
function openEdges(geometry: THREE.BufferGeometry) {
  const at = geometry.getAttribute("position");
  const ids = new Map<string, number>();
  const id = (i: number) => {
    const key = [at.getX(i), at.getY(i), at.getZ(i)].map((v) => Math.round(v * 2e4) + 0).join(",");
    if (!ids.has(key)) ids.set(key, ids.size);
    return ids.get(key)!;
  };
  const edges = new Map<string, number>();
  for (let i = 0; i < at.count; i += 3) {
    const t = [id(i), id(i + 1), id(i + 2)];
    if (t[0] === t[1] || t[1] === t[2] || t[2] === t[0]) continue;
    for (let k = 0; k < 3; k += 1) {
      const [a, b] = [t[k], t[(k + 1) % 3]];
      edges.set(`${a}>${b}`, (edges.get(`${a}>${b}`) ?? 0) + 1);
    }
  }
  let open = 0;
  for (const [key, count] of edges) {
    const [a, b] = key.split(">");
    if ((edges.get(`${b}>${a}`) ?? 0) !== count) open += 1;
  }
  return open;
}

function volume(geometry: THREE.BufferGeometry) {
  const at = geometry.getAttribute("position");
  let sum = 0;
  const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  for (let i = 0; i < at.count; i += 3) {
    a.fromBufferAttribute(at, i); b.fromBufferAttribute(at, i + 1); c.fromBufferAttribute(at, i + 2);
    sum += a.dot(b.cross(c));
  }
  return sum / 6;
}

function inside(geometry: THREE.BufferGeometry) {
  // Each corner's own direction points out of the triangle it belongs to.
  const at = geometry.getAttribute("position");
  const n = geometry.getAttribute("normal");
  const [a, b, c, m] = [0, 0, 0, 0].map(() => new THREE.Vector3());
  let wrong = 0;
  for (let i = 0; i < at.count; i += 3) {
    a.fromBufferAttribute(at, i); b.fromBufferAttribute(at, i + 1); c.fromBufferAttribute(at, i + 2);
    const face = b.clone().sub(a).cross(c.clone().sub(a));
    if (face.length() < 1e-5) continue;
    face.normalize();
    for (let k = 0; k < 3; k += 1) if (face.dot(m.fromBufferAttribute(n, i + k)) < 0.6) wrong += 1;
  }
  return wrong;
}

describe("shaped cylinder", () => {
  for (const [name, plan, edge, fields] of SHAPED_CASES) {
    it(`${name}: closed, facing out, and as large as its box`, () => {
      const height = shapedHeightForEdge(plan, fields, edge);
      const built = shapedCylinderPlan({ ...plan, height }, fields);
      expect(shapedEdgeHeight({ ...plan, size: plan.width, height, ...fields })).toBeCloseTo(edge, 3);
      const geometry = createShapedCylinderGeometry(plan.width, height, plan.depth, fields);
      geometry.computeBoundingBox();
      const { min, max } = geometry.boundingBox!;
      expect(min.y).toBeCloseTo(0, 2);
      expect(max.y).toBeCloseTo(height, 2);
      expect(max.x - min.x).toBeCloseTo(plan.width, 2);
      expect(min.z).toBeCloseTo(-plan.depth / 2, 2);
      expect(max.z).toBeCloseTo(plan.depth / 2, 2);
      expect(openEdges(geometry)).toBe(0);
      expect(inside(geometry)).toBe(0);
      expect(volume(geometry)).toBeGreaterThan(0);
    });
  }

  it.each([
    ["no room round the middle", { width: 100, depth: 4, height: 14 }, { shapedSide: 0, shapedWidest: 90, shapedWall: 2, shapedTopRim: 2 }],
    ["no room round the middle, full", { width: 100, depth: 2, height: 25 }, { shapedSide: 0, shapedWidest: 90, shapedFullness: 100, shapedWall: 2, shapedTopRim: 20 }],
    ["dished deep on both sides", { width: 40, depth: 40, height: 14 }, { shapedTop: -30, shapedBottom: -30, shapedTopRim: 4, shapedBottomRim: 4 }],
  ] as const)("fills its box and stays closed: %s", (_, box, fields) => {
    const { limits, topRim, bottomRim, wall } = shapedCylinderPlan(box, fields);
    for (const value of [...Object.values(limits), topRim, bottomRim, wall ?? 0]) {
      expect(Number.isFinite(value)).toBe(true);
      expect(value).toBeGreaterThanOrEqual(0);
    }
    const geometry = createShapedCylinderGeometry(box.width, box.height, box.depth, fields);
    geometry.computeBoundingBox();
    const { min, max } = geometry.boundingBox!;
    expect(min.y).toBeCloseTo(0, 2);
    expect(max.y).toBeCloseTo(box.height, 2);
    expect(Math.abs(max.x - min.x - box.width)).toBeLessThan(0.15);
    expect(openEdges(geometry)).toBe(0);
    expect(volume(geometry)).toBeGreaterThan(0);
  });

  it("measures the steepest bulge at the outline's nearest place, on a long flat side too", () => {
    const { limits } = shapedCylinderPlan({ width: 0.5, depth: 100, height: 10 }, { shapedTop: -30, shapedWidest: 10, shapedFullness: 100 });
    expect(limits.bulge).toBeLessThanOrEqual(0.376);
  });

  it("has the volume a dome on a cylinder has", () => {
    const geometry = createShapedCylinderGeometry(40, 7, 40, { shapedTop: 3 });
    const area = Math.PI * 400;
    expect(volume(geometry) / (area * 4 + (area * 3) / 2)).toBeCloseTo(1, 2);
  });

  it("keeps the same thickness all over when the bottom follows", () => {
    const geometry = createShapedCylinderGeometry(40, 7, 40, { shapedTop: 3, shapedBottomMode: "follow" });
    expect(volume(geometry) / (Math.PI * 400 * 4)).toBeCloseTo(1, 2);
  });
});

describe("the dots of a shaped cylinder", () => {
  const body = (fields: Partial<WorkplaneShape> = {}) => ({ id: "a", name: "a", kind: "shapedCylinder", x: 0, z: 0, color: "#fff", size: 40, width: 40, depth: 30, height: 14, shapedTop: 4, ...fields }) as WorkplaneShape;
  const pulled = (shape: WorkplaneShape, side: "top" | "bottom", moved: number) => ({ ...shape, ...shapedBulgeDragPatch(shape, side, moved) }) as WorkplaneShape;

  it.each(["own", "follow", "mirror"] as const)("keep the wall as high as it is while a face is pulled (%s)", (shapedBottomMode) => {
    for (const mirrorY of [false, true]) for (const side of ["top", "bottom"] as const) for (const moved of [-60, -3, 2, 5]) {
      const before = body({ shapedBottomMode, shapedBottom: 1, mirrorY });
      const after = pulled(before, side, moved);
      expect(shapedEdgeHeight(after)).toBeCloseTo(shapedEdgeHeight(before), 2);
    }
  });

  it("follow the pointer: up on the top bulges out, down on the bottom too, the other way round when turned over", () => {
    expect(pulled(body(), "top", 3).shapedTop).toBe(7);
    expect(pulled(body(), "bottom", -3).shapedBottom).toBe(3);
    expect(pulled(body({ mirrorY: true }), "top", -3).shapedTop).toBe(7);
    expect(pulled(body({ mirrorY: true }), "bottom", 3).shapedBottom).toBe(3);
    expect(pulled(body({ shapedBottomMode: "follow" }), "bottom", 2).shapedTop).toBe(6);
    expect(pulled(body({ shapedBottomMode: "mirror" }), "bottom", -2).shapedTop).toBe(6);
  });

  it("stand on the faces and on the wall's edge", () => {
    const dots = shapedBulgeDots(body());
    expect(dots.top.y).toBeCloseTo(14, 5);
    expect(dots.top.edge).toBeCloseTo(10, 5);
    expect(dots.bottom).toEqual({ y: 0, edge: 0 });
    expect((dots.rim.x / 20) ** 2 + (dots.rim.z / 15) ** 2).toBeCloseTo(1, 3);
    expect(shapedBulgeDots(body({ mirrorY: true })).bottom.y).toBeCloseTo(14, 5);
  });

  it("leave the body as high as it was when a face dishes in, and take back what they gave", () => {
    for (const shapedWall of [0, 6]) for (const shapedTopRim of [0, 1.5, 4]) {
      let shape = body({ shapedTop: 0, height: 12, shapedTopRim, shapedWall });
      for (let i = 0; i < 12; i += 1) {
        shape = pulled(shape, "top", -1);
        expect(shape.height).toBeCloseTo(12, 3);
        const { min } = shapedBulgeRange(shape, "top");
        expect(shape.shapedTop).toBeGreaterThanOrEqual(min);
      }
      shape = pulled(shape, "top", 30);
      expect(shapedEdgeHeight(shape)).toBeCloseTo(12, 2);
      shape = { ...shape, ...shapedCylinderPatch(shape, { shapedTop: 0 }) } as WorkplaneShape;
      expect(shape.height).toBeCloseTo(12, 2);
    }
  });
});
