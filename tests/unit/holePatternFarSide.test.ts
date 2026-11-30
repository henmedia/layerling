import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { holeHeadOnFarSide, normalizeHolePattern, rectangleOutline, type HolePatternSettings } from "@/lib/holePattern";
import { HOLE_OVERSHOOT, holePatternShapes, type PerforableFace } from "@/lib/holePatternShapes";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * The head on the far side of the wall (Discussion #2256): mounting holes through the front of a box with the
 * countersink inside it, for a box screwed up under a desk from within.
 */

// The front of a hollow box: the face at y = 10, facing up here, a 3 mm wall behind it and 60 mm of box in all.
const face: PerforableFace = {
  workplane: { origin: { x: 0, y: 10, z: 0 }, normal: { x: 0, y: 1, z: 0 }, xAxis: { x: 1, y: 0, z: 0 }, zAxis: { x: 0, y: 0, z: 1 } } as PerforableFace["workplane"],
  outline: rectangleOutline(-75, -50, 75, 50),
  thickness: 60,
  wall: 3,
};
const corners = (patch: Partial<HolePatternSettings>) => normalizeHolePattern({ form: "round", size: 4.5, margin: 12, arrangement: "corners", cornerToCenter: true, holeType: "countersink", headSize: 9, depth: null, ...patch });

/** Where the shape's top (its head) points, and the middle of the shape. */
function axis(hole: WorkplaneShape) {
  const turn = new THREE.Euler(THREE.MathUtils.degToRad(hole.rotationX ?? 0), THREE.MathUtils.degToRad(hole.rotation ?? 0), THREE.MathUtils.degToRad(hole.rotationZ ?? 0), "XYZ");
  const up = new THREE.Vector3(0, 1, 0).applyEuler(turn);
  const middle = new THREE.Vector3(hole.x, hole.elevation + hole.height / 2, hole.z);
  return { up, middle, top: middle.clone().addScaledVector(up, hole.height / 2), foot: middle.clone().addScaledVector(up, -hole.height / 2) };
}

describe("the head on the far side of the wall (Discussion #2256)", () => {
  it("is kept only for through holes with a head", () => {
    expect(holeHeadOnFarSide(corners({ headOnFarSide: true }))).toBe(true);
    expect(holeHeadOnFarSide(corners({}))).toBe(false);
    expect(holeHeadOnFarSide(corners({ headOnFarSide: true, depth: 5 }))).toBe(false);
    expect(holeHeadOnFarSide(corners({ headOnFarSide: true, holeType: "plain" }))).toBe(false);
    expect(normalizeHolePattern({ ...corners({}), headOnFarSide: "yes" as unknown as boolean }).headOnFarSide).toBeUndefined();
  });

  it("turns each countersink over, its head just past the wall's inside and its shaft out through the face", () => {
    const near = holePatternShapes(face, corners({}), "Hole").holes;
    const far = holePatternShapes(face, corners({ headOnFarSide: true }), "Hole").holes;
    expect(far).toHaveLength(4);
    far.forEach((hole, index) => {
      const turned = axis(hole);
      const plain = axis(near[index]);
      // Same places on the face.
      expect(turned.middle.x).toBeCloseTo(plain.middle.x, 6);
      expect(turned.middle.z).toBeCloseTo(plain.middle.z, 6);
      expect(plain.up.y).toBeCloseTo(1, 6);
      expect(turned.up.y).toBeCloseTo(-1, 6);
      // The head HOLE_OVERSHOOT past the inner surface (10 - 3), the foot that much out of the face: through this wall only.
      expect(turned.top.y).toBeCloseTo(10 - 3 - HOLE_OVERSHOOT, 6);
      expect(turned.foot.y).toBeCloseTo(10 + HOLE_OVERSHOOT, 6);
      expect(hole.width).toBeCloseTo(near[index].width, 6);
    });
  });

  it("turns a counterbore over as well, its pocket as deep as set from the inside", () => {
    const [hole] = holePatternShapes(face, corners({ holeType: "counterbore", headSize: 8, headDepth: 1.5, headOnFarSide: true }), "Hole").holes;
    expect(hole.kind).toBe("counterbore");
    expect(axis(hole).up.y).toBeCloseTo(-1, 6);
    expect(hole.screwHoleHeadDepth).toBeCloseTo(1.5 + HOLE_OVERSHOOT, 6);
  });
});
