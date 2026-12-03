import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { normalizeHolePattern, type HolePatternSettings } from "@/lib/holePattern";
import { HOLE_OVERSHOOT, holePatternShapes, readPerforableFace } from "@/lib/holePatternShapes";

/*
 * Round 16: the head on the far side of the wall (Discussion #2256) measures the wall behind each hole. Picked near the
 * edge of a hollow box, the wall at the click is the side wall seen end on, 60 mm deep, and every head went 60 mm in,
 * through the box, into its back wall.
 */

/** The twelve triangles of a box from min to max, nine numbers each. */
function boxTriangles(min: [number, number, number], max: [number, number, number]): number[] {
  const geometry = new THREE.BoxGeometry(max[0] - min[0], max[1] - min[1], max[2] - min[2]).toNonIndexed();
  geometry.translate((min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2);
  return Array.from(geometry.getAttribute("position").array as Float32Array);
}

// A hollow box 60 x 60 x 40, its front the face at y = 10, walls 3 mm all round.
const hollowBox = new Float64Array([...boxTriangles([-30, -50, -20], [30, 10, 20]), ...boxTriangles([-27, -47, -17], [27, 7, 17])]);
const settings = (patch: Partial<HolePatternSettings> = {}) => normalizeHolePattern({ form: "round", size: 3.4, margin: 6, arrangement: "corners", cornerToCenter: true, holeType: "countersink", headSize: 6.5, depth: null, headOnFarSide: true, ...patch });

function heads(clickX: number) {
  const read = readPerforableFace(hollowBox, { x: clickX, y: 10, z: 0 }, { x: 0, y: 1, z: 0 });
  if (!read.ok) throw new Error("no face");
  return { wall: read.face.wall, holes: holePatternShapes(read.face, settings(), "Hole").holes };
}

describe("the head on the far side measures the wall at each hole (round 16)", () => {
  it("stays in the front wall when the box is picked near its side wall", () => {
    const { wall, holes } = heads(29);
    // The wall at the click runs down the side wall to the back.
    expect(wall).toBeCloseTo(60, 6);
    expect(holes).toHaveLength(4);
    for (const hole of holes) {
      expect(hole.height).toBeCloseTo(3 + 2 * HOLE_OVERSHOOT, 6);
      // From just past the inside of the front wall (y = 7) to just out of the face.
      expect(hole.elevation).toBeCloseTo(7 - HOLE_OVERSHOOT, 6);
    }
  });

  it("is as before when picked in the middle of the wall", () => {
    const { wall, holes } = heads(0);
    expect(wall).toBeCloseTo(3, 6);
    for (const hole of holes) expect(hole.height).toBeCloseTo(3 + 2 * HOLE_OVERSHOOT, 6);
  });

  it("keeps the wall at the click for a face given without its body", () => {
    const read = readPerforableFace(hollowBox, { x: 29, y: 10, z: 0 }, { x: 0, y: 1, z: 0 });
    if (!read.ok) throw new Error("no face");
    const { body: _body, ...face } = read.face;
    for (const hole of holePatternShapes(face, settings(), "Hole").holes) expect(hole.height).toBeCloseTo(60 + 2 * HOLE_OVERSHOOT, 6);
  });
});
