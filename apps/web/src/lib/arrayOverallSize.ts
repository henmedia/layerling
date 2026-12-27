import { convexHull } from "@/lib/screenHull";
import { rotateAroundVertical, type ArrayPieceSize } from "@/lib/shapeArray";

/**
 * How large a whole pattern gets (#3073). The copies are the originals moved, or turned about the circle's centre, so
 * each original is measured once and its outline carried to every copy: 100 threads measured one by one took two
 * seconds at every step of a slider.
 */

/** Where a copy stands: which original it repeats, turned about the circle's centre by `degrees` and then moved. */
export type ArrayPlacement = { at: number; degrees: number; dx: number; dy: number; dz: number };

type Point = { x: number; z: number };

/** What an original takes up, in the scene: its height span and an outline that holds it seen from above. */
export type ArrayFootprint = { minY: number; maxY: number; outline: Point[]; /** Keeps the box axis-aligned around each copy's rotated centre (zero-vertex fallback). */ unrotated?: boolean };

/** The footprint of a body that is only moved: the corners of its box. */
export function boxFootprint(box: { minX: number; maxX: number; minY: number; maxY: number; minZ: number; maxZ: number }, unrotated = false): ArrayFootprint {
  return {
    minY: box.minY,
    maxY: box.maxY,
    outline: [{ x: box.minX, z: box.minZ }, { x: box.maxX, z: box.minZ }, { x: box.maxX, z: box.maxZ }, { x: box.minX, z: box.maxZ }],
    ...(unrotated ? { unrotated: true } : {}),
  };
}

/** Directions the points are first sifted by; a corner of the outline is never lost, whatever their number. */
const SIFT_DIRECTIONS = Array.from({ length: 16 }, (_value, index) => ({ x: Math.cos(index * Math.PI / 8), z: Math.sin(index * Math.PI / 8) }));

/** The footprint of a body that is turned: the convex outline of its points. `visit` runs over them, twice. Null without any. */
export function turnedFootprint(visit: (point: (x: number, y: number, z: number) => void) => void): ArrayFootprint | null {
  let minY = Number.POSITIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  const reach = SIFT_DIRECTIONS.map(() => Number.NEGATIVE_INFINITY);
  const furthest: Point[] = SIFT_DIRECTIONS.map(() => ({ x: 0, z: 0 }));
  visit((x, y, z) => {
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
    for (let index = 0; index < SIFT_DIRECTIONS.length; index += 1) {
      const along = x * SIFT_DIRECTIONS[index]!.x + z * SIFT_DIRECTIONS[index]!.z;
      if (along <= reach[index]!) continue;
      reach[index] = along;
      furthest[index] = { x, z };
    }
  });
  if (![minY, maxY, ...reach].every(Number.isFinite)) return null;
  // Inside the outline of the furthest points, a point is no corner: of a million, few are left to sort.
  const rough = hullOf(furthest);
  const edges = rough.map((from, index) => {
    const to = rough[(index + 1) % rough.length]!;
    return { x: from.x, z: from.z, runX: to.x - from.x, runZ: to.z - from.z };
  });
  const kept: Point[] = [...furthest];
  visit((x, _y, z) => {
    if (edges.length >= 3 && edges.every((edge) => edge.runX * (z - edge.z) - edge.runZ * (x - edge.x) > 0)) return;
    kept.push({ x, z });
  });
  return { minY, maxY, outline: hullOf(kept) };
}

function hullOf(points: readonly Point[]): Point[] {
  return convexHull(points.map(({ x, z }) => ({ x, y: z }))).map(({ x, y }) => ({ x, z: y }));
}

/** The size of the originals (`footprints`, null for one that does not count) and their copies together, along X, Y (to the back) and Z (up). */
export function arrayOverallSize(footprints: readonly (ArrayFootprint | null)[], placements: readonly ArrayPlacement[], center: { x: number; y: number }): ArrayPieceSize | null {
  let minX = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  let minZ = Number.POSITIVE_INFINITY;
  let maxZ = Number.NEGATIVE_INFINITY;
  const cx = center.x;
  const cy = center.y;

  // Originals sit at their own position (degrees = 0, offset = 0).
  for (let at = 0; at < footprints.length; at += 1) {
    const footprint = footprints[at];
    if (!footprint) continue;
    minY = Math.min(minY, footprint.minY);
    maxY = Math.max(maxY, footprint.maxY);
    const outline = footprint.outline;
    for (let i = 0; i < outline.length; i += 1) {
      const point = outline[i]!;
      minX = Math.min(minX, point.x);
      maxX = Math.max(maxX, point.x);
      minZ = Math.min(minZ, point.z);
      maxZ = Math.max(maxZ, point.z);
    }
  }

  for (let p = 0; p < placements.length; p += 1) {
    const { at, degrees, dx, dy, dz } = placements[p]!;
    const footprint = footprints[at];
    if (!footprint) continue;
    const y0 = footprint.minY + dy;
    const y1 = footprint.maxY + dy;
    minY = Math.min(minY, y0);
    maxY = Math.max(maxY, y1);
    const outline = footprint.outline;
    if (degrees) {
      if (footprint.unrotated && outline.length > 0) {
        let fMinX = Number.POSITIVE_INFINITY;
        let fMaxX = Number.NEGATIVE_INFINITY;
        let fMinZ = Number.POSITIVE_INFINITY;
        let fMaxZ = Number.NEGATIVE_INFINITY;
        for (let i = 0; i < outline.length; i += 1) {
          const point = outline[i]!;
          if (point.x < fMinX) fMinX = point.x;
          if (point.x > fMaxX) fMaxX = point.x;
          if (point.z < fMinZ) fMinZ = point.z;
          if (point.z > fMaxZ) fMaxZ = point.z;
        }
        const mid = { x: (fMinX + fMaxX) / 2, z: (fMinZ + fMaxZ) / 2 };
        const turned = rotateAroundVertical(mid, center, degrees);
        const shiftX = turned.x - mid.x + dx;
        const shiftZ = turned.z - mid.z + dz;
        minX = Math.min(minX, fMinX + shiftX);
        maxX = Math.max(maxX, fMaxX + shiftX);
        minZ = Math.min(minZ, fMinZ + shiftZ);
        maxZ = Math.max(maxZ, fMaxZ + shiftZ);
        continue;
      }
      // Hoist sin/cos once per placement (exact match to rotateAroundVertical).
      const radians = (degrees * Math.PI) / 180;
      const cos = Math.cos(radians);
      const sin = Math.sin(radians);
      for (let i = 0; i < outline.length; i += 1) {
        const point = outline[i]!;
        const relX = point.x - cx;
        const relY = -point.z - cy;
        const x = cx + (relX * cos - relY * sin) + dx;
        const z = -(cy + (relX * sin + relY * cos)) + dz;
        minX = Math.min(minX, x);
        maxX = Math.max(maxX, x);
        minZ = Math.min(minZ, z);
        maxZ = Math.max(maxZ, z);
      }
      continue;
    }
    for (let i = 0; i < outline.length; i += 1) {
      const point = outline[i]!;
      const x = point.x + dx;
      const z = point.z + dz;
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
      minZ = Math.min(minZ, z);
      maxZ = Math.max(maxZ, z);
    }
  }
  const size = { x: maxX - minX, y: maxZ - minZ, z: maxY - minY };
  return Number.isFinite(size.x) && Number.isFinite(size.y) && Number.isFinite(size.z) ? size : null;
}
