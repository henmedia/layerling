import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { selectionFrameForShapes } from "@/components/workplane/viewportShapeObjects";
import { resizeAnchorPointForFrame, resizeShapeAlongFrameNormal, resizeShapeFromFrameHandle, resizeSignsForHandle, type TransformDragState } from "@/components/workplane/viewportResize";
import { shapeCenter } from "@/components/workplane/ViewportOverlays";
import { quaternionForShape } from "@/lib/geometryRotation";
import { horizontalPlacementWorkplane, placementWorkplaneFromSurface, type PlacementWorkplane } from "@/lib/placementWorkplane";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Audit gp34-62: on a raised workplane, or one on a side face, the handles took the workplane's axes for a body turned
 * by up to 2.5 degrees against it. The box round it is then larger than the body: a 100 x 10 mm box turned by 2 degrees
 * showed 13.48 mm, and a pull on its length made it that wide. Since Discussion #3012 small turns are common.
 */
const raised = horizontalPlacementWorkplane(20);
const sideFace = placementWorkplaneFromSurface(new THREE.Vector3(0, 20, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0), false, true);

const box = (rotation: number) => canonicalizeShape({
  id: "body", name: "Body", kind: "box", color: "#d11", x: 0, z: 0, elevation: 20, size: 100, width: 100, depth: 10, height: 6, rotation,
} as WorkplaneShape);
const measures = (shape: WorkplaneShape) => [shape.width!, shape.depth!, shape.height];

function pulled(shape: WorkplaneShape, plane: PlacementWorkplane, key: string) {
  const frame = selectionFrameForShapes([shape], ["body"], plane)!;
  const signs = resizeSignsForHandle(key);
  const start = frame.center.clone().addScaledVector(frame.xAxis, (signs.x * frame.width) / 2).addScaledVector(frame.zAxis, (signs.z * frame.depth) / 2);
  const by = signs.x ? frame.xAxis.clone().multiplyScalar(5 * signs.x) : frame.zAxis.clone().multiplyScalar(5 * signs.z);
  const transform = {
    startShape: shape, selectionFrame: frame, scaleStartPoint: start, scaleSigns: signs, scaleAnchorPoint: resizeAnchorPointForFrame(frame, signs),
    items: [{ id: "body", startShape: shape, startCenter: shapeCenter(shape), startQuaternion: quaternionForShape(shape) }],
  } as unknown as TransformDragState;
  return canonicalizeShape({ ...shape, ...resizeShapeFromFrameHandle(transform, start.clone().add(by), key, false, false, 0, 1000) } as WorkplaneShape);
}

describe("the handles of a body turned a little against the workplane it stands on", () => {
  for (const [name, plane] of [["raised", raised], ["on a side face", sideFace]] as const) {
    it(`show its own sizes on a workplane ${name}`, () => {
      for (const turn of [0, 0.1, 0.3, 1, 2, 2.5, 3, 88, 89.7, 359.7]) {
        const frame = selectionFrameForShapes([box(turn)], ["body"], plane)!;
        const shown = [frame.width, frame.depth, frame.height].sort((a, b) => a - b);
        [6, 10, 100].forEach((size, index) => expect(shown[index], `${turn}`).toBeCloseTo(size, 3));
      }
    });

    it(`change only the size they pull on a workplane ${name}`, () => {
      for (const turn of [0, 0.1, 0.3, 1, 2, 3, 89.7]) for (const key of ["right-mid", "near-mid"]) {
        const before = measures(box(turn));
        const after = measures(pulled(box(turn), plane, key));
        const changed = after.map((size, index) => size - before[index]).filter((by) => Math.abs(by) > 1e-3);
        expect(changed, `${turn} ${key}`).toHaveLength(1);
        expect(changed[0], `${turn} ${key}`).toBeCloseTo(5, 3);
      }
    });
  }

  it("pull the height, or the size that points out of the side face, and leave the body a box", () => {
    for (const plane of [raised, sideFace]) for (const turn of [0, 0.1, 0.3, 1, 2, 89.7]) {
      const shape = box(turn);
      const frame = selectionFrameForShapes([shape], ["body"], plane)!;
      const next = canonicalizeShape({ ...shape, ...resizeShapeAlongFrameNormal(shape, frame, frame.height + 5, false) } as WorkplaneShape);
      expect(next.kind, `${turn}`).toBe("box");
      expect(next.importedMesh, `${turn}`).toBeUndefined();
      const changed = measures(next).map((size, index) => size - measures(shape)[index]).filter((by) => Math.abs(by) > 1e-3);
      expect(changed, `${turn}`).toHaveLength(1);
      expect(changed[0], `${turn}`).toBeCloseTo(5, 3);
      expect(next.rotation, `${turn}`).toBeCloseTo(shape.rotation, 6);
    }
  });

  it("keep to a side face whatever its angle, as the turn is stored to hundredths", () => {
    // Every plane from the box's own side, with the turn as exact as the design had it before it was rounded.
    for (let step = 0; step < 400; step += 1) {
      const exact = (step * 47.31717) % 360;
      const angle = THREE.MathUtils.degToRad(exact);
      const plane = placementWorkplaneFromSurface(new THREE.Vector3(), new THREE.Vector3(Math.sin(angle), 0, Math.cos(angle)), new THREE.Vector3(Math.cos(angle), 0, -Math.sin(angle)), false, true);
      const frame = selectionFrameForShapes([box(exact)], ["body"], plane)!;
      const out = frame.yAxis.x * plane.normal.x + frame.yAxis.y * plane.normal.y + frame.yAxis.z * plane.normal.z;
      // 0.05 degrees and less count as straight, so right beside 0 the body stands further off its plane than a hundredth.
      if (box(exact).rotation === 0 && step > 0) continue;
      expect(out, `${exact}`).toBeCloseTo(1, 6);
    }
  });

  it("do not stand along a plane that is turned by two hundredths of a degree against the body", () => {
    const angle = THREE.MathUtils.degToRad(30.02);
    const plane = placementWorkplaneFromSurface(new THREE.Vector3(), new THREE.Vector3(Math.sin(angle), 0, Math.cos(angle)), new THREE.Vector3(Math.cos(angle), 0, -Math.sin(angle)), false, true);
    const frame = selectionFrameForShapes([box(30)], ["body"], plane)!;
    expect(Math.abs(frame.yAxis.y)).toBeCloseTo(1, 6);
  });

  it("keep to a small side face of a mesh, whose corners are only as exact as a file holds them", () => {
    // The normal of a triangle of 0.1 x 0.2 mm far from the middle is off by up to 0.01 degrees, and the turn of the box
    // on it is stored to hundredths: 0.015 together (Antigravity, round 1).
    for (let step = 0; step < 1000; step += 1) {
      const turn = (step * 47.31717) % 360;
      if (box(turn).rotation === 0) continue;
      const angle = THREE.MathUtils.degToRad(turn);
      const along = new THREE.Vector3(Math.cos(angle), 0, -Math.sin(angle));
      const start = new THREE.Vector3(200, 49.9, -180).addScaledVector(along, -0.05);
      const [a, b, c] = [start, start.clone().addScaledVector(along, 0.1), start.clone().add(new THREE.Vector3(0, 0.2, 0))].map((corner) => new THREE.Vector3(...new Float32Array(corner.toArray())));
      const normal = b.clone().sub(a).cross(c.clone().sub(a)).normalize();
      const plane = placementWorkplaneFromSurface(a, normal, b.clone().sub(a).normalize(), false, true);
      const frame = selectionFrameForShapes([box(turn)], ["body"], plane)!;
      expect(Math.abs(frame.yAxis.dot(new THREE.Vector3(plane.normal.x, plane.normal.y, plane.normal.z))), `${turn}`).toBeGreaterThan(0.999);
    }
  });

  it("still stand along the workplane for a body that stands along it", () => {
    // Discussion #1351: the plane on a side face gives a box its axes, so the height handle pulls out of the face.
    const frame = selectionFrameForShapes([box(0)], ["body"], sideFace)!;
    expect(Math.abs(frame.yAxis.z)).toBeCloseTo(1, 6);
    // A face at an angle that no field holds exactly: the body stands on it to a hundredth of a degree.
    const slanted = THREE.MathUtils.degToRad(33.3333);
    const plane = placementWorkplaneFromSurface(new THREE.Vector3(), new THREE.Vector3(Math.sin(slanted), 0, Math.cos(slanted)), new THREE.Vector3(Math.cos(slanted), 0, -Math.sin(slanted)), false, true);
    const turned = selectionFrameForShapes([box(33.3333)], ["body"], plane)!;
    expect(turned.yAxis.dot(new THREE.Vector3(plane.normal.x, plane.normal.y, plane.normal.z))).toBeCloseTo(1, 6);
    expect(turned.height).toBeCloseTo(10, 1);
  });
});
