import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { placeConnectorsOnPiece } from "@/lib/splitConnectors";
import { planeCrossingSegments } from "@/lib/splitCutLine";

describe("Audit gp3-13: mesh tools", () => {
  it("places a connector at the centroid when no grid sample falls inside a sparse symmetric piece", () => {
    // Central 6x6 pad at (0,0) with 4 thin arms to +-500: even grid (78x78, step ~12.82) straddles (0,0) and misses the arms,
    // so `inside` is empty while the area centroid (0,0) has depth >= margin and enters `room`.
    const pad = 3;
    const arm = 0.05;
    const reach = 500;
    const cross: [number, number][] = [
      [-pad, -pad], [-arm, -pad], [-arm, -reach], [arm, -reach], [arm, -pad],
      [pad, -pad], [pad, -arm], [reach, -arm], [reach, arm], [pad, arm],
      [pad, pad], [arm, pad], [arm, reach], [-arm, reach], [-arm, pad],
      [-pad, pad], [-pad, arm], [-reach, arm], [-reach, -arm], [-pad, -arm],
    ];
    const placed = placeConnectorsOnPiece([cross], { diameter: 2, count: 1, edgeMargin: 2 });
    expect(placed).toEqual([[0, 0]]);
  });

  it("ignores trailing partial triangle entries in non-multiple-of-3 buffers in planeCrossingSegments", () => {
    // 1 valid triangle crossing z = 0, plus 1 trailing dangling vertex (4 vertices total, not divisible by 3).
    const nonIndexed = new THREE.BufferGeometry();
    nonIndexed.setAttribute("position", new THREE.Float32BufferAttribute([
      0, 0, -5,
      10, 0, -5,
      5, 0, 5,
      99, 99, 0,
    ], 3));
    const meshNonIndexed = new THREE.Mesh(nonIndexed);
    const segs1 = planeCrossingSegments([meshNonIndexed], [0, 0, 0], [0, 0, 1]);
    expect(segs1.length).toBe(6);
    expect(segs1.every(Number.isFinite)).toBe(true);

    // Indexed geometry with 4 index entries (1 valid triangle + 1 trailing index).
    const indexed = new THREE.BufferGeometry();
    indexed.setAttribute("position", new THREE.Float32BufferAttribute([
      0, 0, -5,
      10, 0, -5,
      5, 0, 5,
    ], 3));
    indexed.setIndex([0, 1, 2, 0]);
    const meshIndexed = new THREE.Mesh(indexed);
    const segs2 = planeCrossingSegments([meshIndexed], [0, 0, 0], [0, 0, 1]);
    expect(segs2).toEqual(segs1);
    nonIndexed.dispose();
    indexed.dispose();
  });
});
