import { closedMeshFaceOrientation, closedMeshFaceOrientationFlat } from "@/lib/cadProfileExtrusion";
import { DEFAULT_OVERHANG_ANGLE, OVERHANG_PLATE_TOLERANCE, overhangDownwardLimit } from "@/lib/overhangLimits";

export * from "@/lib/overhangLimits";

type Vec3 = readonly [number, number, number];

/** A corner no further below the plate than this (mm) stands on it: rounding, not a slope that goes through it. */
const ON_PLATE_MM = 1e-6;

function lerpVec3(a: Vec3, b: Vec3, t: number): Vec3 {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

/**
 * Area share of triangle (a, b, c) lying on or above `plateY` (and the share exposed to air when `visibleShare` is
 * given). Only called when the triangle crosses the build plate (`minY < plateY` and `maxY > plateY`).
 */
function abovePlateContribution(
  a: Vec3,
  b: Vec3,
  c: Vec3,
  plateY: number,
  outward: Vec3,
  faceIndex: number,
  visibleShare?: (corners: readonly [Vec3, Vec3, Vec3], outward: Vec3, face: number) => number,
): { areaFraction: number; visibleFraction: number } {
  let v0 = a, v1 = b, v2 = c;
  if (v0[1] > v1[1]) { const tmp = v0; v0 = v1; v1 = tmp; }
  if (v1[1] > v2[1]) { const tmp = v1; v1 = v2; v2 = tmp; }
  if (v0[1] > v1[1]) { const tmp = v0; v0 = v1; v1 = tmp; }

  if (v1[1] <= plateY) {
    const t0 = (v2[1] - plateY) / (v2[1] - v0[1]);
    const t1 = (v2[1] - plateY) / (v2[1] - v1[1]);
    const areaFraction = t0 * t1;
    if (!visibleShare) return { areaFraction, visibleFraction: areaFraction };
    const p0 = lerpVec3(v2, v0, t0);
    const p1 = lerpVec3(v2, v1, t1);
    const share = visibleShare([v2, p0, p1], outward, faceIndex);
    return { areaFraction, visibleFraction: share > 0 ? areaFraction * share : 0 };
  }

  const s1 = (plateY - v0[1]) / (v1[1] - v0[1]);
  const s2 = (plateY - v0[1]) / (v2[1] - v0[1]);
  const areaFraction = 1 - s1 * s2;
  if (!visibleShare) return { areaFraction, visibleFraction: areaFraction };
  const q1 = lerpVec3(v0, v1, s1);
  const q2 = lerpVec3(v0, v2, s2);
  const frac1 = 1 - s2;
  const frac2 = s2 * (1 - s1);
  const share1 = frac1 > 0 ? visibleShare([v1, v2, q2], outward, faceIndex) : 0;
  const share2 = frac2 > 0 ? visibleShare([v1, q2, q1], outward, faceIndex) : 0;
  const visibleFraction = (share1 > 0 ? frac1 * share1 : 0) + (share2 > 0 ? frac2 * share2 : 0);
  return { areaFraction, visibleFraction };
}

/**
 * Area of a closed mesh (world millimetres, y up) that overhangs more than
 * `angle`, and the steepest overhang of any face, in degrees from the vertical
 * (null when no face leans towards the plate at all). Faces lying on the plate
 * do not count. The triangles may be wound either way; they are turned
 * outwards first. `footMm` leaves out the faces that lie no higher than this above the mesh's own lowest point: the
 * foot of a pin on a breakaway base, which hangs over its socket on purpose (#1633). `startsWithinMm` reads only the
 * faces that begin no higher than this above the plate: what hangs over right where the body lies on it.
 * `visibleShare` tells, for a face that leans towards the plate, how much of it (0 to 1) is open to the air: a face
 * that lies in another body, or rests on one, is never printed as a surface and needs no supports (#2139).
 */
export function overhangArea(
  vertices: ReadonlyArray<readonly [number, number, number]>,
  faces: ReadonlyArray<readonly [number, number, number]>,
  angle = DEFAULT_OVERHANG_ANGLE,
  plateY = 0,
  footMm = 0,
  startsWithinMm = Infinity,
  visibleShare?: (corners: readonly [Vec3, Vec3, Vec3], outward: Vec3, face: number) => number,
) {
  const limit = overhangDownwardLimit(angle);
  let hasNonFinite = false;
  for (let i = 0; i < vertices.length; i += 1) {
    const v = vertices[i];
    if (!Number.isFinite(v[0]) || !Number.isFinite(v[1]) || !Number.isFinite(v[2])) {
      hasNonFinite = true;
      break;
    }
  }
  const finiteVertices = hasNonFinite
    ? vertices.map((v): readonly [number, number, number] => (Number.isFinite(v[0]) && Number.isFinite(v[1]) && Number.isFinite(v[2]) ? v : [0, 0, 0]))
    : vertices;
  const { flip } = closedMeshFaceOrientation(finiteVertices, faces);
  let footY = -Infinity;
  if (footMm > 0) {
    let bottom = Infinity;
    for (const vertex of vertices) {
      if (Number.isFinite(vertex[1])) bottom = Math.min(bottom, vertex[1]);
    }
    footY = Number.isFinite(bottom) ? bottom + footMm : -Infinity;
  }
  let area = 0;
  let lowest = Infinity;
  let steepest = 0;
  faces.forEach((face, index) => {
    const [ax, ay, az] = vertices[face[0]];
    const [bx, by, bz] = vertices[face[1]];
    const [cx, cy, cz] = vertices[face[2]];
    const top = Math.max(ay, by, cy);
    if (top <= plateY + OVERHANG_PLATE_TOLERANCE || top <= footY) return;
    const bottom = Math.min(ay, by, cy);
    if (bottom > plateY + startsWithinMm) return;
    const ux = bx - ax, uy = by - ay, uz = bz - az;
    const vx = cx - ax, vy = cy - ay, vz = cz - az;
    const nx = (uy * vz - uz * vy) * flip[index];
    const ny = (uz * vx - ux * vz) * flip[index];
    const nz = (ux * vy - uy * vx) * flip[index];
    const length = Math.hypot(nx, ny, nz);
    if (!Number.isFinite(length) || length < 1e-12) return;
    const downward = -ny / length;
    const triArea = length / 2;
    const countsForSteepest = triArea >= 1e-4 && downward > steepest;
    if (downward <= limit && !countsForSteepest) return;
    if (bottom < plateY - ON_PLATE_MM) {
      const { areaFraction, visibleFraction } = abovePlateContribution(
        vertices[face[0]],
        vertices[face[1]],
        vertices[face[2]],
        plateY,
        [nx / length, ny / length, nz / length],
        index,
        visibleShare && downward > 1e-3 ? visibleShare : undefined,
      );
      if (visibleFraction <= 0) return;
      if (triArea * areaFraction >= 1e-4 && downward > steepest) steepest = downward;
      if (downward <= limit) return;
      area += triArea * visibleFraction;
      lowest = Math.min(lowest, plateY);
      return;
    }
    let share = 1;
    if (visibleShare && downward > 1e-3) {
      share = visibleShare([vertices[face[0]], vertices[face[1]], vertices[face[2]]], [nx / length, ny / length, nz / length], index);
      if (share <= 0) return;
    }
    // A sliver a boolean leaves (a ten-thousandth of a square millimetre) may face anywhere; it is not what prints.
    if (countsForSteepest) steepest = downward;
    if (downward <= limit) return;
    area += triArea * share;
    lowest = Math.min(lowest, bottom);
  });
  return {
    areaMm2: area,
    lowestY: Number.isFinite(lowest) ? lowest : null,
    // A wall's normal has a share of float noise downwards; from a thousandth on it leans.
    steepestDegrees: steepest > 1e-3 ? (Math.asin(Math.min(1, steepest)) * 180) / Math.PI : null,
  };
}

/**
 * Same calculation as `overhangArea`, directly over a non-indexed world-space triangle soup (9 numbers per face).
 * Avoids allocating per-vertex and per-face JS arrays for large imported meshes.
 */
export function overhangAreaFlat(
  positions: ArrayLike<number>,
  angle = DEFAULT_OVERHANG_ANGLE,
  plateY = 0,
  footMm = 0,
  startsWithinMm = Infinity,
  visibleShare?: (corners: readonly [Vec3, Vec3, Vec3], outward: Vec3, face: number) => number,
) {
  const limit = overhangDownwardLimit(angle);
  const faceCount = Math.floor(positions.length / 9);
  const coordCount = faceCount * 9;
  let hasNonFinite = false;
  for (let i = 0; i < coordCount; i += 1) {
    if (!Number.isFinite(positions[i])) {
      hasNonFinite = true;
      break;
    }
  }
  let finitePositions: ArrayLike<number> = positions;
  if (hasNonFinite) {
    const copy = new Float64Array(coordCount);
    for (let i = 0; i < coordCount; i += 3) {
      const x = positions[i], y = positions[i + 1], z = positions[i + 2];
      if (Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z)) {
        copy[i] = x;
        copy[i + 1] = y;
        copy[i + 2] = z;
      }
    }
    finitePositions = copy;
  }
  const { flip } = closedMeshFaceOrientationFlat(finitePositions);
  let footY = -Infinity;
  if (footMm > 0) {
    let bottom = Infinity;
    for (let i = 1; i < coordCount; i += 3) {
      const y = positions[i];
      if (Number.isFinite(y) && y < bottom) bottom = y;
    }
    footY = Number.isFinite(bottom) ? bottom + footMm : -Infinity;
  }
  let area = 0;
  let lowest = Infinity;
  let steepest = 0;
  for (let index = 0; index < faceCount; index += 1) {
    const o = index * 9;
    const ax = positions[o], ay = positions[o + 1], az = positions[o + 2];
    const bx = positions[o + 3], by = positions[o + 4], bz = positions[o + 5];
    const cx = positions[o + 6], cy = positions[o + 7], cz = positions[o + 8];
    const top = Math.max(ay, by, cy);
    if (top <= plateY + OVERHANG_PLATE_TOLERANCE || top <= footY) continue;
    const bottom = Math.min(ay, by, cy);
    if (bottom > plateY + startsWithinMm) continue;
    const ux = bx - ax, uy = by - ay, uz = bz - az;
    const vx = cx - ax, vy = cy - ay, vz = cz - az;
    const f = flip[index];
    const nx = (uy * vz - uz * vy) * f;
    const ny = (uz * vx - ux * vz) * f;
    const nz = (ux * vy - uy * vx) * f;
    const length = Math.hypot(nx, ny, nz);
    if (!Number.isFinite(length) || length < 1e-12) continue;
    const downward = -ny / length;
    const triArea = length / 2;
    const countsForSteepest = triArea >= 1e-4 && downward > steepest;
    if (downward <= limit && !countsForSteepest) continue;
    if (bottom < plateY - ON_PLATE_MM) {
      const { areaFraction, visibleFraction } = abovePlateContribution(
        [ax, ay, az],
        [bx, by, bz],
        [cx, cy, cz],
        plateY,
        [nx / length, ny / length, nz / length],
        index,
        visibleShare && downward > 1e-3 ? visibleShare : undefined,
      );
      if (visibleFraction <= 0) continue;
      if (triArea * areaFraction >= 1e-4 && downward > steepest) steepest = downward;
      if (downward <= limit) continue;
      area += triArea * visibleFraction;
      lowest = Math.min(lowest, plateY);
      continue;
    }
    let share = 1;
    if (visibleShare && downward > 1e-3) {
      share = visibleShare([[ax, ay, az], [bx, by, bz], [cx, cy, cz]], [nx / length, ny / length, nz / length], index);
      if (share <= 0) continue;
    }
    // A sliver a boolean leaves (a ten-thousandth of a square millimetre) may face anywhere; it is not what prints.
    if (countsForSteepest) steepest = downward;
    if (downward <= limit) continue;
    area += triArea * share;
    lowest = Math.min(lowest, bottom);
  }
  return {
    areaMm2: area,
    lowestY: Number.isFinite(lowest) ? lowest : null,
    // A wall's normal has a share of float noise downwards; from a thousandth on it leans.
    steepestDegrees: steepest > 1e-3 ? (Math.asin(Math.min(1, steepest)) * 180) / Math.PI : null,
  };
}
