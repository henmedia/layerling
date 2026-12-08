import * as THREE from "three";
import { describe, expect, it } from "vitest";
import {
  placementWorkplaneCoordinates,
  placementWorkplaneFromSurface,
  placementWorkplaneHeight,
  type PlacementPoint,
  type PlacementWorkplane,
} from "@/lib/placementWorkplane";
import { planeCutsMesh, planeCutsPoints } from "@/lib/sketchSlice";

/** The coordinates as they were worked out before, through vectors. */
function coordinatesThroughVectors(workplane: PlacementWorkplane, worldPoint: PlacementPoint) {
  const vector = (point: PlacementPoint) => new THREE.Vector3(point.x, point.y, point.z);
  const relative = vector(worldPoint).sub(vector(workplane.origin));
  return {
    x: relative.dot(vector(workplane.xAxis)),
    y: relative.dot(vector(workplane.normal)),
    z: relative.dot(vector(workplane.zAxis)),
  };
}

function seeded(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

describe("workplane coordinates in plain numbers", () => {
  it("gives the very same numbers as through vectors, and the height alone is their y", () => {
    const random = seeded(7);
    const spread = () => (random() - 0.5) * 400;
    for (let round = 0; round < 300; round += 1) {
      const workplane = placementWorkplaneFromSurface(
        { x: spread(), y: spread(), z: spread() },
        { x: random() - 0.5, y: random() - 0.5, z: random() - 0.5 },
        { x: random() - 0.5, y: random() - 0.5, z: random() - 0.5 },
      );
      for (let index = 0; index < 20; index += 1) {
        const point = { x: spread(), y: spread(), z: spread() };
        const now = placementWorkplaneCoordinates(workplane, point);
        const before = coordinatesThroughVectors(workplane, point);
        expect(Object.is(now.x, before.x) && Object.is(now.y, before.y) && Object.is(now.z, before.z)).toBe(true);
        expect(Object.is(placementWorkplaneHeight(workplane, point.x, point.y, point.z), before.y)).toBe(true);
      }
    }
  });

  it("tells from the corners alone whether the plane cuts, as from their heights", () => {
    const random = seeded(11);
    const workplane = placementWorkplaneFromSurface({ x: 3, y: 12, z: -8 }, { x: 0.2, y: 1, z: 0.1 }, { x: 1, y: 0, z: 0 });
    const heightOf = (x: number, y: number, z: number) => placementWorkplaneHeight(workplane, x, y, z);
    let cut = 0;
    for (let round = 0; round < 400; round += 1) {
      const centre = (random() - 0.5) * 60;
      const size = random() * 20;
      const points: Array<[number, number, number]> = Array.from({ length: 1 + Math.floor(random() * 12) }, () => [
        (random() - 0.5) * size,
        12 + centre + (random() - 0.5) * size,
        (random() - 0.5) * size,
      ]);
      const heights = points.map(([x, y, z]) => placementWorkplaneCoordinates(workplane, { x, y, z }).y);
      const expected = planeCutsMesh(heights);
      expect(planeCutsPoints(points, heightOf)).toBe(expected);
      if (expected) cut += 1;
    }
    expect(cut).toBeGreaterThan(20);
    expect(cut).toBeLessThan(380);
    expect(planeCutsPoints([], heightOf)).toBe(false);
    expect(planeCutsPoints([[0, 20, 0], [Number.NaN, 0, 0], [0, 0, 0]], heightOf)).toBe(planeCutsMesh([8, Number.NaN, -12]));
  });
});
