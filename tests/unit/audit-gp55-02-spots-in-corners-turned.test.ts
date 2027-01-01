import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { readHolePatternFace } from "@/lib/holePatternShapes";
import { checkSpots, DEFAULT_SPOT_PATTERN, normalizeSpotPattern, planSpots } from "@/lib/spotPattern";
import { THREAD_INSERT_SIZES } from "@/lib/threadInsert";
import { cornerSpotsApart, faceWithSpotFromCorner, spotFromCorner, type ThreadInsertFace } from "@/lib/threadInsertGeometry";

/*
 * "One in each of the four corners" and "Measure from" count along the sides of a face. On a plate turned on the plane
 * they counted on the upright rectangle round it instead, so that a 60 x 40 mm plate turned by 30 degrees got its four
 * holes beside itself.
 */
const m3 = THREAD_INSERT_SIZES.find((size) => size.name === "M3")!;
const up = { x: 0, y: 1, z: 0 };

/** The top of a plate drawn from above, 10 mm high, turned by `degrees` round its middle; the spot where its middle is. */
function topOf(outline: THREE.Shape, degrees: number): ThreadInsertFace {
  const geometry = new THREE.ExtrudeGeometry(outline, { depth: 10, bevelEnabled: false, curveSegments: 16 }).rotateX(-Math.PI / 2).rotateY((degrees * Math.PI) / 180);
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  const read = readHolePatternFace(Float64Array.from(flat.getAttribute("position").array as Float32Array), { x: 0, y: 10, z: 0 }, up);
  if (!read.ok) throw new Error(read.reason);
  return read.face as ThreadInsertFace;
}
const outlineOf = (points: [number, number][]) => new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
const plate = outlineOf([[-30, -20], [30, -20], [30, 20], [-30, 20]]);
const corners = normalizeSpotPattern({ ...DEFAULT_SPOT_PATTERN, arrangement: "corners" });

describe("spots in the corners of a turned face", () => {
  it.each([0, 10, 30, -40, 90, 145])("lie on a plate turned by %s degrees, 6 mm from both sides", (degrees) => {
    const face = faceWithSpotFromCorner(topOf(plate, degrees), "bottomLeft", 6, 6);
    const plan = planSpots(face, "bottomLeft", corners, m3);
    expect(checkSpots(plan, m3, corners).map((spot) => spot.trouble)).toEqual([null, null, null, null]);
    const turn = (degrees * Math.PI) / 180;
    const places = plan.spots.map(({ workplane: { origin } }) => [origin.x * Math.cos(turn) - origin.z * Math.sin(turn), origin.x * Math.sin(turn) + origin.z * Math.cos(turn)].map((value) => Math.abs(value)));
    for (const [x, z] of places) {
      expect(x).toBeCloseTo(24, 3);
      expect(z).toBeCloseTo(14, 3);
    }
    expect(cornerSpotsApart(face)).toBeCloseTo(28, 3);
  });

  it.each(["topLeft", "topRight", "bottomLeft", "bottomRight"] as const)("gives back the distances set from %s", (corner) => {
    const distance = spotFromCorner(faceWithSpotFromCorner(topOf(plate, 25), corner, 9, 4), corner)!;
    expect(distance.x).toBeCloseTo(9, 3);
    expect(distance.y).toBeCloseTo(4, 3);
  });

  it("goes on by the extent where a face is no rectangle", () => {
    // The smallest rectangle round this triangle lies along its slope: it has no four corners to follow.
    const face = topOf(outlineOf([[-30, -20], [50, -20], [-30, 20]]), 0);
    expect(spotFromCorner(face, "bottomLeft")).toEqual({ x: expect.closeTo(30, 3), y: expect.closeTo(20, 3) });
  });
});
