export type PlanePoint = { x: number; z: number };

export function pointInPolygon(point: PlanePoint, polygon: readonly PlanePoint[]) {
  let inside = false;
  for (let index = 0, previous = polygon.length - 1; index < polygon.length; previous = index, index += 1) {
    const current = polygon[index];
    const before = polygon[previous];
    if ((current.z > point.z) !== (before.z > point.z)
      && point.x < ((before.x - current.x) * (point.z - current.z)) / (before.z - current.z) + current.x) inside = !inside;
  }
  return inside;
}

function distanceToEdgeSquared(point: PlanePoint, a: PlanePoint, b: PlanePoint) {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const lengthSquared = dx * dx + dz * dz;
  const amount = lengthSquared > 0 ? Math.max(0, Math.min(1, ((point.x - a.x) * dx + (point.z - a.z) * dz) / lengthSquared)) : 0;
  return (point.x - (a.x + dx * amount)) ** 2 + (point.z - (a.z + dz * amount)) ** 2;
}

function onOutline(point: PlanePoint, polygon: readonly PlanePoint[]) {
  for (let index = 0, previous = polygon.length - 1; index < polygon.length; previous = index, index += 1) {
    if (distanceToEdgeSquared(point, polygon[previous], polygon[index]) < 1e-10) return true;
  }
  return false;
}

/** How far a side must run outside to count, in mm: a traced outline that crosses its hole by a hair keeps the hole. */
const OUTSIDE_DEPTH = 0.05;
/** And at least this share of the stretch outside: the straight steps a curve is read in cut far less deep than that. */
const OUTSIDE_SHARE = 0.2;

/**
 * Does a side of `inner`, whose corners all lie in `outer`, run clearly outside it on its way? A bar laid across the
 * opening of a U has its corners in the two arms and its middle in the open.
 */
function sideRunsOutside(inner: readonly PlanePoint[], outer: readonly PlanePoint[]) {
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const point of inner) {
    if (point.x < minX) minX = point.x;
    if (point.x > maxX) maxX = point.x;
    if (point.z < minZ) minZ = point.z;
    if (point.z > maxZ) maxZ = point.z;
  }
  // Only the sides of the outer outline that reach into the inner one's box can part one of its sides.
  const near: Array<readonly [PlanePoint, PlanePoint]> = [];
  for (let index = 0, previous = outer.length - 1; index < outer.length; previous = index, index += 1) {
    const from = outer[previous];
    const to = outer[index];
    if (Math.max(from.x, to.x) >= minX && Math.min(from.x, to.x) <= maxX && Math.max(from.z, to.z) >= minZ && Math.min(from.z, to.z) <= maxZ) near.push([from, to]);
  }
  if (!near.length) return false;
  for (let index = 0, previous = inner.length - 1; index < inner.length; previous = index, index += 1) {
    const a = inner[previous];
    const b = inner[index];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const length = Math.hypot(dx, dz);
    if (length < 2 * OUTSIDE_DEPTH) continue;
    const parts = [0, 1];
    for (const [from, to] of near) {
      const ex = to.x - from.x;
      const ez = to.z - from.z;
      const cross = dx * ez - dz * ex;
      if (cross === 0) continue;
      const t = ((from.x - a.x) * ez - (from.z - a.z) * ex) / cross;
      const s = ((from.x - a.x) * dz - (from.z - a.z) * dx) / cross;
      if (t > 0 && t < 1 && s >= 0 && s <= 1) parts.push(t);
    }
    parts.sort((one, other) => one - other);
    for (let part = 0; part + 1 < parts.length; part += 1) {
      const stretch = (parts[part + 1] - parts[part]) * length;
      if (stretch < 2 * OUTSIDE_DEPTH) continue;
      const amount = (parts[part] + parts[part + 1]) / 2;
      const middle = { x: a.x + dx * amount, z: a.z + dz * amount };
      if (pointInPolygon(middle, outer)) continue;
      const depth = Math.max(OUTSIDE_DEPTH, OUTSIDE_SHARE * stretch) ** 2;
      if (outer.every((to, at) => distanceToEdgeSquared(middle, outer[(at + outer.length - 1) % outer.length], to) >= depth)) return true;
    }
  }
  return false;
}

/**
 * Does the closed outline `inner` lie inside `outer`? One corner is not enough to say: where two
 * outlines cross, a corner of one can sit exactly on the other, and two squares pushed over each
 * other have corners in each other. So every corner counts, and the ones that touch the outline
 * (a point the two share) are left out; the outline is inside when none is outside and at least
 * one is clearly in.
 */
export function polygonInside(inner: readonly PlanePoint[], outer: readonly PlanePoint[]) {
  let inside = 0;
  for (const point of inner) {
    if (onOutline(point, outer)) continue;
    if (!pointInPolygon(point, outer)) return false;
    inside += 1;
  }
  return inside > 0;
}

/**
 * Is `inner` a hole of `outer`, or an outline in one? As {@link polygonInside}, but not where one of its sides runs
 * clearly outside between two corners: a bar across the opening of a U is a body of its own. The silhouette goes on by
 * the corners alone, as sketches saved with it were built.
 */
export function outlineWithin(inner: readonly PlanePoint[], outer: readonly PlanePoint[]) {
  return polygonInside(inner, outer) && !sideRunsOutside(inner, outer);
}

export type NestedRecord<T> = { item: T; polygon: readonly PlanePoint[]; area: number };

/**
 * Closed outlines as bodies and holes, the way the sketch becomes a 3D body: an outline that lies
 * inside an odd number of larger ones is a hole of the nearest solid around it, every other
 * outline is a solid. Outlines that only overlap are all solids - the body is their union.
 */
export function nestOutlines<T>(records: ReadonlyArray<NestedRecord<T>>): Array<{ outer: T; holes: T[] }> {
  const sorted = [...records].sort((a, b) => b.area - a.area);
  // An outline reaching past another's box by more than the touching tolerance has a corner that is neither on it nor
  // in it, which polygonInside would find point by point: the boxes tell it at once. Each pair is asked twice (depth,
  // then the nearest solid around a hole), so the answer is kept (Antigravity, 04.12.2026).
  const boxes = sorted.map(({ polygon }) => {
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const point of polygon) {
      if (point.x < minX) minX = point.x;
      if (point.x > maxX) maxX = point.x;
      if (point.z < minZ) minZ = point.z;
      if (point.z > maxZ) maxZ = point.z;
    }
    return { minX, maxX, minZ, maxZ };
  });
  const BOX_SLACK = 1e-4;
  const known = new Map<number, boolean>();
  const contains = (outerIndex: number, innerIndex: number) => {
    if (!(sorted[outerIndex].area > sorted[innerIndex].area)) return false;
    const key = outerIndex * sorted.length + innerIndex;
    const kept = known.get(key);
    if (kept !== undefined) return kept;
    const outer = boxes[outerIndex];
    const inner = boxes[innerIndex];
    const answer = inner.minX >= outer.minX - BOX_SLACK && inner.maxX <= outer.maxX + BOX_SLACK
      && inner.minZ >= outer.minZ - BOX_SLACK && inner.maxZ <= outer.maxZ + BOX_SLACK
      && outlineWithin(sorted[innerIndex].polygon, sorted[outerIndex].polygon);
    known.set(key, answer);
    return answer;
  };
  const depths = sorted.map((_record, index) => {
    let depth = 0;
    for (let other = 0; other < sorted.length; other += 1) {
      if (other !== index && contains(other, index)) depth += 1;
    }
    return depth;
  });

  const regions: Array<{ outer: T; holes: T[] }> = [];
  sorted.forEach((record, index) => {
    if (depths[index] % 2 === 0) {
      regions.push({ outer: record.item, holes: [] });
      return;
    }
    let parent: number | null = null;
    for (let other = 0; other < sorted.length; other += 1) {
      if (other === index || depths[other] % 2 !== 0 || depths[other] >= depths[index] || !contains(other, index)) continue;
      if (parent === null || sorted[other].area < sorted[parent].area) parent = other;
    }
    if (parent !== null) regions.find((region) => region.outer === sorted[parent!].item)?.holes.push(record.item);
  });
  return regions;
}
