import { closedMeshFaceOrientation } from "@/lib/cadProfileExtrusion";
import { DEFAULT_OVERHANG_ANGLE, OVERHANG_PLATE_TOLERANCE, overhangDownwardLimit } from "@/lib/overhangLimits";

export * from "@/lib/overhangLimits";

type Vec3 = readonly [number, number, number];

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
    if (Math.min(ay, by, cy) > plateY + startsWithinMm) return;
    const ux = bx - ax, uy = by - ay, uz = bz - az;
    const vx = cx - ax, vy = cy - ay, vz = cz - az;
    const nx = (uy * vz - uz * vy) * flip[index];
    const ny = (uz * vx - ux * vz) * flip[index];
    const nz = (ux * vy - uy * vx) * flip[index];
    const length = Math.hypot(nx, ny, nz);
    if (!Number.isFinite(length) || length < 1e-12) return;
    const downward = -ny / length;
    const countsForSteepest = length / 2 >= 1e-4 && downward > steepest;
    if (downward <= limit && !countsForSteepest) return;
    let share = 1;
    if (visibleShare && downward > 1e-3) {
      share = visibleShare([vertices[face[0]], vertices[face[1]], vertices[face[2]]], [nx / length, ny / length, nz / length], index);
      if (share <= 0) return;
    }
    // A sliver a boolean leaves (a ten-thousandth of a square millimetre) may face anywhere; it is not what prints.
    if (countsForSteepest) steepest = downward;
    if (downward <= limit) return;
    area += (length / 2) * share;
    lowest = Math.min(lowest, ay, by, cy);
  });
  return {
    areaMm2: area,
    lowestY: Number.isFinite(lowest) ? lowest : null,
    // A wall's normal has a share of float noise downwards; from a thousandth on it leans.
    steepestDegrees: steepest > 1e-3 ? (Math.asin(Math.min(1, steepest)) * 180) / Math.PI : null,
  };
}
