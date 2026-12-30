import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { transformDragItem, turnedPatches } from "@/components/workplane/transformPatches";
import { rotatedGeometryShapePatch } from "@/lib/geometryRotation";
import { meshForShape } from "@/lib/editorMeshCore";
import { pointMotion, pointTurnAboutAxis, pointTurnAboutPivot } from "@/lib/mateFaces";
import { shapePivotFromWorld, shapePivotWorld } from "@/lib/rotationPivot";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

function tiltedBox(overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return canonicalizeShape({
    id: "box-1",
    name: "Box",
    kind: "box",
    color: "#3b82f6",
    x: 18.5,
    z: -12.25,
    elevation: 7.5,
    width: 34,
    depth: 22,
    height: 16,
    size: 34,
    rotation: 41.37,
    rotationX: 28.64,
    rotationZ: 19.12,
    mirrorX: true,
    mirrorZ: true,
    ...overrides,
  });
}

describe("Audit gp46-07: pinned pivot stays exact across rotatedGeometryShapePatch and turnedPatches", () => {
  it("keeps own rotationPivot pinned to < 1e-6 mm across 51x7+3 and 360x7 degree turns about Y and slanted axes", () => {
    const base = tiltedBox();
    const startPivot = { x: 42.1, y: 19.4, z: -29.8 };
    const s0: WorkplaneShape = { ...base, rotationPivot: shapePivotFromWorld(base, startPivot) };
    const axes = [
      new THREE.Vector3(0, 1, 0),
      new THREE.Vector3(0.3, 0.8, 0.519615).normalize(),
    ];
    for (const axis of axes) {
      const q7 = new THREE.Quaternion().setFromAxisAngle(axis, THREE.MathUtils.degToRad(7));
      const q3 = new THREE.Quaternion().setFromAxisAngle(axis, THREE.MathUtils.degToRad(3));

      let cur = s0;
      for (let i = 0; i < 52; i += 1) {
        const p = shapePivotWorld(cur)!;
        cur = canonicalizeShape({ ...cur, ...rotatedGeometryShapePatch(cur, i < 51 ? q7 : q3, new THREE.Vector3(p.x, p.y, p.z)) });
      }
      const p52 = shapePivotWorld(cur)!;
      expect(Math.hypot(p52.x - startPivot.x, p52.y - startPivot.y, p52.z - startPivot.z)).toBeLessThan(1e-6);

      let cur360 = s0;
      for (let i = 0; i < 360; i += 1) {
        const p = shapePivotWorld(cur360)!;
        cur360 = canonicalizeShape({ ...cur360, ...rotatedGeometryShapePatch(cur360, q7, new THREE.Vector3(p.x, p.y, p.z)) });
      }
      const p360 = shapePivotWorld(cur360)!;
      expect(Math.hypot(p360.x - startPivot.x, p360.y - startPivot.y, p360.z - startPivot.z)).toBeLessThan(1e-6);
    }
  });

  it("keeps customPivot pinned to < 1e-9 mm in turnedPatches for a lone tilted body", () => {
    const base = tiltedBox();
    const pivot = { x: 48.2, y: 23.7, z: -31.4 };
    const shape: WorkplaneShape = { ...base, rotationPivot: shapePivotFromWorld(base, pivot) };
    const axis = new THREE.Vector3(0.4, 0.7, -0.5916).normalize();
    const drag = { items: [transformDragItem(shape)], customPivot: true };
    for (const deg of [7, 23.4, 48, 137.25, -71]) {
      const q = new THREE.Quaternion().setFromAxisAngle(axis, THREE.MathUtils.degToRad(deg));
      const [change] = turnedPatches(drag, q, new THREE.Vector3(pivot.x, pivot.y, pivot.z));
      const after = canonicalizeShape({ ...shape, ...change.patch });
      const landed = shapePivotWorld(after)!;
      expect(Math.hypot(landed.x - pivot.x, landed.y - pivot.y, landed.z - pivot.z)).toBeLessThan(1e-9);
    }
  });

  it("keeps the 1st mated vertex pinned in 2nd and 3rd pair point-to-point turns when pinPivot is true", () => {
    // Choose a tilted box whose rotation crosses near 0° during pair 2/3 turns.
    const src = tiltedBox({ rotationX: 12.34, rotation: 56.78, rotationZ: 34.56 });
    const dst = tiltedBox({ id: "dst", x: -10, z: 25, elevation: 14, rotationX: 0.03, rotation: 112.4, rotationZ: -17.2 });
    const mSrc = meshForShape(src);
    const mDst = meshForShape(dst);
    const p1 = mSrc.vertices[0];
    const t1 = mDst.vertices[0];
    const t2 = mDst.vertices[1];
    const t3 = mDst.vertices[4];

    const move = pointMotion({ x: p1[0], y: p1[1], z: p1[2] }, { x: t1[0], y: t1[1], z: t1[2] }, { x: true, y: true, z: true });
    const s1 = canonicalizeShape({ ...src, x: src.x + move.x, z: src.z + move.z, elevation: (src.elevation ?? 0) + move.y });
    const v1 = meshForShape(s1).vertices;
    const pivot = new THREE.Vector3(t1[0], t1[1], t1[2]);
    const q2 = pointTurnAboutPivot(pivot, { x: v1[1][0], y: v1[1][1], z: v1[1][2] }, { x: t2[0], y: t2[1], z: t2[2] })!;
    const s2 = canonicalizeShape({ ...s1, ...rotatedGeometryShapePatch(s1, q2, pivot, true) });
    const v2 = meshForShape(s2).vertices;
    expect(Math.hypot(v2[0][0] - t1[0], v2[0][1] - t1[1], v2[0][2] - t1[2])).toBeLessThan(1e-6);

    const q3 = pointTurnAboutAxis(pivot, { x: t2[0], y: t2[1], z: t2[2] }, { x: v2[4][0], y: v2[4][1], z: v2[4][2] }, { x: t3[0], y: t3[1], z: t3[2] })!;
    const s3 = canonicalizeShape({ ...s2, ...rotatedGeometryShapePatch(s2, q3, pivot, true) });
    const v3 = meshForShape(s3).vertices;
    expect(Math.hypot(v3[0][0] - t1[0], v3[0][1] - t1[1], v3[0][2] - t1[2])).toBeLessThan(1e-6);
  });

  it("keeps distant circular-array orbits on their exact horizontal plane when pinPivot is false", () => {
    const src = tiltedBox({ x: 200, z: 0, elevation: 10, rotationX: 15, rotation: 0, rotationZ: 0 });
    const delta = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), THREE.MathUtils.degToRad(7));
    const circleCenter = new THREE.Vector3(0, (src.elevation ?? 0) + src.height / 2, 0);
    const patch = rotatedGeometryShapePatch(src, delta, circleCenter);
    expect(patch.elevation).toBeCloseTo(10, 9);
    expect(Math.hypot(patch.x!, patch.z!)).toBeCloseTo(200, 9);
  });
});
