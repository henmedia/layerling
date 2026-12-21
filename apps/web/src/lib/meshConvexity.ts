/** Above this many triangles a mesh is not checked and counts as not convex: the check compares every plane with every point. */
export const CONVEXITY_TRIANGLE_LIMIT = 5000;
/** How far, in mm, a point may stand on the wrong side of a face; a fillet's facets are not exactly on one curve. */
const CONVEXITY_TOLERANCE = 0.01;

type ConvexityResult = { convex: boolean; containsBoxCenter: boolean };

const convexityByPositions = new WeakMap<readonly number[], ConvexityResult>();

function cachedConvexity(positions: readonly number[]): ConvexityResult {
  const known = convexityByPositions.get(positions);
  if (known !== undefined) return known;
  const result = computeConvexity(positions);
  convexityByPositions.set(positions, result);
  return result;
}

/**
 * Whether a triangle soup (nine numbers a triangle) bulges nowhere inwards: every point lies on one side of
 * every face's plane. A box with a fillet or chamfer, a cylinder or a cone does; an L, a ring or a cup does not.
 * The answer is kept per positions array, which a shape keeps while it is moved.
 */
export function meshIsConvex(positions: readonly number[]): boolean {
  return cachedConvexity(positions).convex;
}

/**
 * Whether a convex triangle soup also strictly contains its own AABB centre: scaling a convex body round the
 * middle of its box only moves every face outwards when that centre lies strictly on the solid's side of every
 * face plane (#928, GP27-03). A corner tetrahedron or right-triangular prism whose box centre lies outside or
 * on a slanted face moves that face inwards or zero when box-scaled, and must be wall-widened instead.
 */
export function meshConvexContainsBoxCenter(positions: readonly number[]): boolean {
  const result = cachedConvexity(positions);
  return result.convex && result.containsBoxCenter;
}

function computeConvexity(positions: readonly number[]): ConvexityResult {
  const triangleCount = Math.floor(positions.length / 9);
  if (triangleCount < 4 || triangleCount > CONVEXITY_TRIANGLE_LIMIT) {
    return { convex: false, containsBoxCenter: false };
  }
  const points: Array<[number, number, number]> = [];
  const seen = new Set<string>();
  const limit = triangleCount * 9;
  let minX = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  let minZ = Number.POSITIVE_INFINITY;
  let maxZ = Number.NEGATIVE_INFINITY;
  for (let index = 0; index < limit; index += 3) {
    const x = positions[index], y = positions[index + 1], z = positions[index + 2];
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) {
      return { convex: false, containsBoxCenter: false };
    }
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
    if (z < minZ) minZ = z;
    if (z > maxZ) maxZ = z;
    const key = `${x.toFixed(4)},${y.toFixed(4)},${z.toFixed(4)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    points.push([x, y, z]);
  }
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  const cz = (minZ + maxZ) / 2;
  let containsBoxCenter = true;
  const planes = new Set<string>();
  const quantize = (value: number, scale: number) => Math.round(value * scale) + 0;
  for (let triangle = 0; triangle < triangleCount; triangle += 1) {
    const at = triangle * 9;
    const ux = positions[at + 3] - positions[at], uy = positions[at + 4] - positions[at + 1], uz = positions[at + 5] - positions[at + 2];
    const vx = positions[at + 6] - positions[at], vy = positions[at + 7] - positions[at + 1], vz = positions[at + 8] - positions[at + 2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const length = Math.hypot(nx, ny, nz);
    if (length < 1e-9) continue;
    nx /= length; ny /= length; nz /= length;
    const offset = nx * positions[at] + ny * positions[at + 1] + nz * positions[at + 2];
    let qx = quantize(nx, 1e5), qy = quantize(ny, 1e5), qz = quantize(nz, 1e5), qo = quantize(offset, 1e3);
    if (qx < 0 || (qx === 0 && (qy < 0 || (qy === 0 && qz < 0)))) {
      qx = -qx + 0; qy = -qy + 0; qz = -qz + 0; qo = -qo + 0;
    }
    const planeKey = `${qx},${qy},${qz},${qo}`;
    if (planes.has(planeKey)) continue;
    planes.add(planeKey);
    let above = false;
    let below = false;
    let minDist = 0;
    let maxDist = 0;
    for (const [x, y, z] of points) {
      const distance = nx * x + ny * y + nz * z - offset;
      if (distance > maxDist) maxDist = distance;
      if (distance < minDist) minDist = distance;
      if (distance > CONVEXITY_TOLERANCE) above = true;
      else if (distance < -CONVEXITY_TOLERANCE) below = true;
      if (above && below) return { convex: false, containsBoxCenter: false };
    }
    if (containsBoxCenter) {
      const span = maxDist - minDist;
      const centerDist = nx * cx + ny * cy + nz * cz - offset;
      const margin = Math.max(1e-6, span * 1e-6);
      if (span <= 1e-9 || (maxDist >= -minDist ? centerDist <= margin : centerDist >= -margin)) {
        containsBoxCenter = false;
      }
    }
  }
  const convex = planes.size >= 4;
  return { convex, containsBoxCenter: convex && containsBoxCenter };
}
