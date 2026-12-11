import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { readPerforableFace, type PerforableFace } from "@/lib/holePatternShapes";
import { THREAD_INSERT_SIZES } from "@/lib/threadInsert";
import { cornerSpotsApart, faceSpotsInCorners, faceWithSpotFromCorner, measureThreadInsert, spotFromCorner } from "@/lib/threadInsertGeometry";

function boxTriangles(w: number, h: number, d: number) {
  const geometry = new THREE.BoxGeometry(w, h, d).toNonIndexed();
  geometry.translate(0, h / 2, 0);
  return Array.from(geometry.getAttribute("position").array as Float32Array);
}

function topFace(positions: number[], x: number, z: number, y: number): PerforableFace {
  const read = readPerforableFace(positions, { x, y, z }, { x: 0, y: 1, z: 0 });
  if (!read.ok) throw new Error("no face");
  return read.face;
}

describe("a spot measured from any corner of the face, and one in each corner (Discussion #2520)", () => {
  const m3 = THREAD_INSERT_SIZES.find((spec) => spec.name === "M3")!;
  const box = boxTriangles(40, 20, 30);

  it("reads the same spot as its distances from the four corners", () => {
    const face = topFace(box, -10, -5, 20); // 10 from the left of 40, 10 from the bottom or top of 30 (z -5 of -15..15)
    const widths = [spotFromCorner(face, "bottomLeft")!, spotFromCorner(face, "bottomRight")!, spotFromCorner(face, "topLeft")!, spotFromCorner(face, "topRight")!];
    expect(widths[0].x + widths[1].x).toBeCloseTo(40, 3);
    expect(widths[0].x).toBeCloseTo(widths[2].x, 6);
    expect(widths[0].y + widths[2].y).toBeCloseTo(30, 3);
    expect(widths[0].y).toBeCloseTo(widths[1].y, 6);
  });

  it("moves the spot to a distance from the chosen corner and reads it back", () => {
    const face = topFace(box, 0, 0, 20);
    for (const corner of ["bottomLeft", "bottomRight", "topLeft", "topRight"] as const) {
      const moved = faceWithSpotFromCorner(face, corner, 4, 6);
      const read = spotFromCorner(moved, corner)!;
      expect(read.x).toBeCloseTo(4, 6);
      expect(read.y).toBeCloseTo(6, 6);
    }
  });

  it("puts the same distances in all four corners, 2 mm in from each side", () => {
    const face = topFace(box, 0, 0, 20);
    const spots = faceSpotsInCorners(faceWithSpotFromCorner(face, "topRight", 6, 6), "topRight");
    expect(spots).toHaveLength(4);
    const places = spots.map((spot) => [spot.workplane.origin.x, spot.workplane.origin.z].map((v) => Math.round(v * 1000) / 1000).join(","));
    expect(new Set(places)).toEqual(new Set(["-14,-9", "14,-9", "-14,9", "14,9"]));
    for (const spot of spots) expect(measureThreadInsert(spot, m3).allowed).toBe(true);
  });

  it("says how far apart the four spots stand, and blocks the ones too near the edge", () => {
    const face = topFace(box, 0, 0, 20);
    expect(cornerSpotsApart(faceWithSpotFromCorner(face, "bottomLeft", 6, 6))).toBeCloseTo(18, 3);
    expect(cornerSpotsApart(faceWithSpotFromCorner(face, "bottomLeft", 19, 6))).toBeCloseTo(2, 3);
    const near = faceSpotsInCorners(faceWithSpotFromCorner(face, "bottomLeft", 1, 6), "bottomLeft");
    expect(near.every((spot) => measureThreadInsert(spot, m3).allowed)).toBe(false);
  });
});
