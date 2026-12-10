import { facetOfCurvedSurface } from "@/lib/protractor";
import { planarFaceCentroidOf, planarFaceTriangles, type PivotPoint } from "@/lib/rotationPivot";
import { roundFaceTriangles, triangleGraph } from "@/lib/roundFaceAxis";

/** Facets of one smooth surface turn less than this against their neighbour. */
const SMOOTH_TURN = Math.cos((40 * Math.PI) / 180);
/** A corner shared by at least this many facets of one smooth surface is its tip. */
const MIN_TIP_FACETS = 6;

/**
 * Where a dragged pivot lands with Shift held (#1065): the logical centre of the face under the
 * pointer instead of the point on it. A round face (a pin, a hinge ring, a hole) gives the middle
 * of its axis, a flat face the centre of its area - the axis of a pipe end, the middle of a box
 * side - and a pointed surface such as a cone its tip. `positions` holds world-space triangles,
 * nine numbers per triangle; null when the face has no such centre.
 */
export function pivotSnapCentre(positions: ArrayLike<number>, hitTriangle: number): PivotPoint | null {
  // Round first: the side of a cylinder is made of flat strips, each of which would pass as a face.
  const round = roundFaceTriangles(positions, hitTriangle);
  if (round) return { ...round.axis.point };
  const flat = planarFaceTriangles(positions, hitTriangle);
  // The face found is used as it is: planarFaceCentroid searched the whole mesh for it a second time (Antigravity round 33).
  if (flat && flat.triangles.length >= 2) return planarFaceCentroidOf(positions, flat);
  // A face of one triangle may be the side of a pointed surface whose facets meet in a tip; else it has its middle, as
  // long as no neighbour bends gently away from it (#2173).
  const tip = surfaceTip(positions, hitTriangle);
  if (tip || !flat || facetOfCurvedSurface(positions, flat.triangles)) return tip;
  return planarFaceCentroidOf(positions, flat);
}

/**
 * The tip of the smooth surface a triangle belongs to: the corner most of its facets share, as at
 * the point of a cone. Null when no corner is shared by enough of them.
 */
function surfaceTip(positions: ArrayLike<number>, hitTriangle: number): PivotPoint | null {
  const triangleCount = Math.floor(positions.length / 9);
  if (hitTriangle < 0 || hitTriangle >= triangleCount) return null;
  // The graph kept for the same world corners (round 35, 8): normals, areas (usable = has an area), the corners.
  const graph = triangleGraph(positions);
  const { normals, areas } = graph;
  if (!(areas[hitTriangle] > 0)) return null;
  const { cornerId, start, around } = graph.corners;
  const dot = (a: number, b: number) =>
    normals[a * 3] * normals[b * 3] + normals[a * 3 + 1] * normals[b * 3 + 1] + normals[a * 3 + 2] * normals[b * 3 + 2];

  // Marks and counts in typed lists instead of a Set and a Map per hover (round 35, 8); the same order, so the same tip.
  const inSurface = new Uint8Array(triangleCount);
  const surface: number[] = [hitTriangle];
  inSurface[hitTriangle] = 1;
  const queue = [hitTriangle];
  while (queue.length) {
    const triangle = queue.pop() as number;
    for (let corner = 0; corner < 3; corner += 1) {
      const id = cornerId[triangle * 3 + corner];
      for (let at = start[id]; at < start[id + 1]; at += 1) {
        const other = around[at];
        if (inSurface[other] || dot(other, triangle) < SMOOTH_TURN) continue;
        inSurface[other] = 1;
        surface.push(other);
        queue.push(other);
      }
    }
  }

  // Each corner place counted, in the order the places are first met; the first with the highest count wins.
  const count = new Int32Array(start.length);
  const first: number[] = [];
  for (const triangle of surface) {
    for (let corner = 0; corner < 3; corner += 1) {
      const key = cornerId[triangle * 3 + corner];
      if (count[key] === 0) first.push(triangle * 3 + corner);
      count[key] += 1;
    }
  }
  let found: { count: number; triangle: number; corner: number } | null = null;
  for (const place of first) {
    const placeCount = count[cornerId[place]];
    if (!found || placeCount > found.count) found = { count: placeCount, triangle: Math.floor(place / 3), corner: place % 3 };
  }
  if (!found || found.count < MIN_TIP_FACETS) return null;
  const o = found.triangle * 9 + found.corner * 3;
  return { x: positions[o], y: positions[o + 1], z: positions[o + 2] };
}
