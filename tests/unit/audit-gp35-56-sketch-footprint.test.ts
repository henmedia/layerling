import { describe, expect, it } from "vitest";
import { shapeMeshFootprint } from "@/components/SketchWorkspace";
import { meshForShape } from "@/lib/editorMeshCore";
import { makeShapeFromAsset } from "@/lib/shapeCatalog";
import { shapeDefaultsAsset } from "@/lib/shapeDefaults";
import type { WorkplaneShape } from "@/types/layerling";

/** Thirty-fifth whole-project check, package 56: shaped cylinder footprint under a sketch. */

const asset = shapeDefaultsAsset("shapedCylinder")!;

function makeShaped(fields: Partial<WorkplaneShape>): WorkplaneShape {
  return { ...makeShapeFromAsset(asset), id: "s", x: 0, z: 0, ...fields } as WorkplaneShape;
}

function loopPoints(d: string) {
  return d.split("M ").filter(Boolean).map((loop) => {
    const nums = (loop.match(/-?\d*\.?\d+(?:e[-+]?\d+)?/gi) ?? []).map(Number);
    const pts: Array<{ x: number; z: number }> = [];
    for (let i = 0; i + 1 < nums.length; i += 2) pts.push({ x: nums[i], z: nums[i + 1] });
    return pts;
  });
}

function signedArea(pts: ReadonlyArray<{ x: number; z: number }>) {
  let sum = 0;
  for (let i = 0; i < pts.length; i += 1) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    sum += a.x * b.z - b.x * a.z;
  }
  return sum / 2;
}

function extentAlong(pts: ReadonlyArray<{ x: number; z: number }>, dx: number, dz: number) {
  const len = Math.hypot(dx, dz);
  const [ux, uz] = [dx / len, dz / len];
  let low = Infinity;
  let high = -Infinity;
  for (const p of pts) {
    const v = p.x * ux + p.z * uz;
    if (v < low) low = v;
    if (v > high) high = v;
  }
  return high - low;
}

describe("Audit gp35-56: shaped cylinder sketch footprint", () => {
  it("gives outer and opening opposite winding so nonzero SVG fill keeps the hole hollow", () => {
    const ring = shapeMeshFootprint(makeShaped({ width: 120, depth: 120, size: 120, height: 27, shapedWall: 20 }));
    expect(ring?.fillD).toBeTruthy();
    const ringAreas = loopPoints(ring!.fillD!).map(signedArea);
    expect(ringAreas).toHaveLength(2);
    expect(ringAreas[0] * ringAreas[1]).toBeLessThan(0);

    const bean = shapeMeshFootprint(makeShaped({ width: 60, depth: 30, size: 60, height: 20, shapedWall: 5, shapedSide: -30, rotation: 90, mirrorZ: true }));
    expect(bean?.fillD).toBeTruthy();
    const beanAreas = loopPoints(bean!.fillD!).map(signedArea);
    expect(beanAreas).toHaveLength(2);
    expect(beanAreas[0] * beanAreas[1]).toBeLessThan(0);
  });

  it("uses world outline for an upside-down rotated oval instead of a mirrored ellipse fallback", () => {
    const oval = makeShaped({ width: 60, depth: 30, size: 60, height: 20, rotation: 45, rotationX: 180 });
    const fp = shapeMeshFootprint(oval);
    expect(fp?.world).toBe(true);
    expect(fp?.outlineD).toBeTruthy();
    const fpPts = loopPoints(fp!.outlineD!).flat();
    const mesh = meshForShape(oval);
    const meshPts = mesh.vertices.map(([x, , z]) => ({ x, z }));
    expect(Math.abs(extentAlong(fpPts, 1, 1) - extentAlong(meshPts, 1, 1))).toBeLessThan(0.1);
    expect(Math.abs(extentAlong(fpPts, 1, -1) - extentAlong(meshPts, 1, -1))).toBeLessThan(0.1);

    // Upright oval, upside-down circle, and Rz(180) rotated oval still use the round reference ellipse.
    expect(shapeMeshFootprint(makeShaped({ width: 60, depth: 30, size: 60, height: 20, rotation: 45 }))).toBeNull();
    expect(shapeMeshFootprint(makeShaped({ width: 60, depth: 60, size: 60, height: 20, rotation: 45, rotationX: 180 }))).toBeNull();
    expect(shapeMeshFootprint(makeShaped({ width: 60, depth: 30, size: 60, height: 20, rotation: 45, rotationZ: 180 }))).toBeNull();
  });

  it("falls back to shape.size when width and depth are omitted on an uncanonicalized shape", () => {
    const uncanon = makeShaped({ size: 60, height: 20, shapedSide: -60 });
    delete (uncanon as Partial<WorkplaneShape>).width;
    delete (uncanon as Partial<WorkplaneShape>).depth;
    const fp = shapeMeshFootprint(uncanon);
    expect(fp?.outlineD).toBeTruthy();
    const pts = loopPoints(fp!.outlineD!).flat();
    expect(extentAlong(pts, 1, 0)).toBeCloseTo(60, 0);
    expect(extentAlong(pts, 0, 1)).toBeCloseTo(60, 0);
  });
});
