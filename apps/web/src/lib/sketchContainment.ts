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
    const a = polygon[previous];
    const b = polygon[index];
    // An edge that begins and ends clearly above, below or beside the point cannot touch it: hardly any is left to measure.
    if ((a.z > point.z + 2e-5 && b.z > point.z + 2e-5) || (a.z < point.z - 2e-5 && b.z < point.z - 2e-5)
      || (a.x > point.x + 2e-5 && b.x > point.x + 2e-5) || (a.x < point.x - 2e-5 && b.x < point.x - 2e-5)) continue;
    if (distanceToEdgeSquared(point, a, b) < 1e-10) return true;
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
function polygonInsideDirect(inner: readonly PlanePoint[], outer: readonly PlanePoint[], start: number, inside: number) {
  for (let i = start; i < inner.length; i += 1) {
    const point = inner[i];
    if (onOutline(point, outer)) continue;
    if (!pointInPolygon(point, outer)) return false;
    inside += 1;
  }
  return inside > 0;
}

export function polygonInside(inner: readonly PlanePoint[], outer: readonly PlanePoint[]) {
  if (outer.length < 64 || inner.length < 28 || inner.length * outer.length <= 4096) {
    return polygonInsideDirect(inner, outer, 0, 0);
  }
  // Probe a few initial points without allocating buckets: most non-nested pairs reject on point 0.
  const probeEnd = Math.min(inner.length, 4);
  let inside = 0;
  for (let i = 0; i < probeEnd; i += 1) {
    const point = inner[i];
    if (onOutline(point, outer)) continue;
    if (!pointInPolygon(point, outer)) return false;
    inside += 1;
  }
  if (inner.length - probeEnd < 24 || (inner.length - probeEnd) * outer.length <= 4096) {
    return polygonInsideDirect(inner, outer, probeEnd, inside);
  }
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const point of outer) {
    if (!Number.isFinite(point.x) || !Number.isFinite(point.z)) {
      return polygonInsideDirect(inner, outer, probeEnd, inside);
    }
    if (point.z < minZ) minZ = point.z;
    if (point.z > maxZ) maxZ = point.z;
  }
  // Bucket outer edges into horizontal z-rows padded past the 2e-5 touch tolerance (plus ULP slack at large coordinates)
  // so every edge that can touch or cross a point's horizontal ray lies in its row, giving identical results in O(N + M).
  const bucketPad = Math.max(2e-5, Math.max(Math.abs(minZ), Math.abs(maxZ)) * 1e-12) * 1.1;
  const lo = minZ - bucketPad;
  const hi = maxZ + bucketPad;
  const span = hi - lo;
  if (!Number.isFinite(span) || !(span > 0) || !(maxZ > minZ)) {
    return polygonInsideDirect(inner, outer, probeEnd, inside);
  }
  const rowCount = Math.min(256, Math.max(16, outer.length >> 3));
  const rowOf = (z: number) => Math.min(rowCount - 1, Math.max(0, Math.floor(((z - lo) / span) * rowCount)));
  const maxEntries = outer.length * 4;
  let entries = 0;
  const rows: number[][] = Array.from({ length: rowCount }, () => []);
  for (let index = 0, previous = outer.length - 1; index < outer.length; previous = index, index += 1) {
    const a = outer[previous];
    const b = outer[index];
    const eMinZ = a.z < b.z ? a.z : b.z;
    const eMaxZ = a.z > b.z ? a.z : b.z;
    const from = rowOf(eMinZ - bucketPad);
    const to = rowOf(eMaxZ + bucketPad);
    entries += to - from + 1;
    if (entries > maxEntries) {
      return polygonInsideDirect(inner, outer, probeEnd, inside);
    }
    for (let r = from; r <= to; r += 1) rows[r].push(index);
  }
  for (let p = probeEnd; p < inner.length; p += 1) {
    const point = inner[p];
    if (!Number.isFinite(point.x) || !Number.isFinite(point.z)) {
      if (onOutline(point, outer)) continue;
      if (!pointInPolygon(point, outer)) return false;
      inside += 1;
      continue;
    }
    if (point.z < lo || point.z > hi) return false;
    const bucket = rows[rowOf(point.z)];
    let touching = false;
    let hit = false;
    for (let i = 0; i < bucket.length; i += 1) {
      const index = bucket[i];
      const before = outer[index === 0 ? outer.length - 1 : index - 1];
      const current = outer[index];
      if (!((before.z > point.z + 2e-5 && current.z > point.z + 2e-5) || (before.z < point.z - 2e-5 && current.z < point.z - 2e-5)
        || (before.x > point.x + 2e-5 && current.x > point.x + 2e-5) || (before.x < point.x - 2e-5 && current.x < point.x - 2e-5))
        && distanceToEdgeSquared(point, before, current) < 1e-10) {
        touching = true;
        break;
      }
      if ((current.z > point.z) !== (before.z > point.z)
        && point.x < ((before.x - current.x) * (point.z - current.z)) / (before.z - current.z) + current.x) {
        hit = !hit;
      }
    }
    if (touching) continue;
    if (!hit) return false;
    inside += 1;
  }
  return inside > 0;
}

/** How far the finer steps may lie off a curve, in mm, that tell whether an outline reaches out of another. */
export const NESTING_SAGITTA = 0.01;
/** Rows the look at what reaches out is taken in. */
export const REACH_ROWS = 128;
/** From this share of its area outside the other on, an outline is no hole of it but lies across it. */
const REACH_SHARE = 0.02;
/** How many sides over all rows that look may cost in a drawing; past it every pair keeps the answer of its corners. */
export const REACH_BUDGET = 8_000_000;

/**
 * Whether a good part of `inner` lies outside `outer`, though all its corners lie in it: a bar laid across the opening of a
 * U. Asked by the area, row by row: a sound hole whose curve runs close over a corner of its outline crosses it in
 * straight steps too, but only by a hair. Both read finely, within NESTING_SAGITTA of their curves.
 */
export function reachesOut(inner: readonly PlanePoint[], outer: readonly PlanePoint[]) {
  let minZ = Infinity, maxZ = -Infinity, round = 0;
  inner.forEach((point, index) => {
    const next = inner[(index + 1) % inner.length];
    minZ = Math.min(minZ, point.z);
    maxZ = Math.max(maxZ, point.z);
    round += Math.hypot(next.x - point.x, next.z - point.z);
  });
  const row = (maxZ - minZ) / REACH_ROWS;
  const crossings = (polygon: readonly PlanePoint[], z: number) => {
    const at: number[] = [];
    for (let index = 0, last = polygon.length - 1; index < polygon.length; last = index, index += 1) {
      const [a, b] = [polygon[last], polygon[index]];
      if ((a.z > z) !== (b.z > z)) at.push(a.x + ((z - a.z) / (b.z - a.z)) * (b.x - a.x));
    }
    return at.sort((one, other) => one - other);
  };
  let whole = 0;
  let within = 0;
  for (let index = 0; index < REACH_ROWS; index += 1) {
    const z = minZ + (index + 0.5) * row;
    const mine = crossings(inner, z);
    const theirs = crossings(outer, z);
    for (let at = 0; at + 1 < mine.length; at += 2) {
      whole += mine[at + 1] - mine[at];
      for (let other = 0; other + 1 < theirs.length; other += 2) within += Math.max(0, Math.min(mine[at + 1], theirs[other + 1]) - Math.max(mine[at], theirs[other]));
    }
  }
  const outside = (whole - within) * row;
  return outside > REACH_SHARE * whole * row && outside > 2 * NESTING_SAGITTA * round;
}

/**
 * Whether a side of `outer` touches a side of `inner` or crosses it. Where none does, an outline with a corner in the other
 * lies in it whole, and the look at its area can be saved: that is every ordinary hole. The sides of `inner` are listed by
 * rows, so that two detailed outlines close to each other are not asked side by side.
 */
function sidesTouch(inner: readonly PlanePoint[], outer: readonly PlanePoint[], box: { minX: number; maxX: number; minZ: number; maxZ: number }) {
  const turn = (a: PlanePoint, b: PlanePoint, point: PlanePoint) => (b.x - a.x) * (point.z - a.z) - (b.z - a.z) * (point.x - a.x);
  const rowCount = Math.min(1024, inner.length);
  const row = (z: number) => Math.min(rowCount - 1, Math.max(0, Math.floor(((z - box.minZ) / (box.maxZ - box.minZ)) * rowCount) || 0));
  let rows: number[][] | null = null;
  for (let index = 0, last = outer.length - 1; index < outer.length; last = index, index += 1) {
    const [a, b] = [outer[last], outer[index]];
    const [minX, maxX, minZ, maxZ] = [Math.min(a.x, b.x), Math.max(a.x, b.x), Math.min(a.z, b.z), Math.max(a.z, b.z)];
    if (maxX < box.minX || minX > box.maxX || maxZ < box.minZ || minZ > box.maxZ) continue;
    if (!rows) {
      rows = Array.from({ length: rowCount }, () => []);
      for (let at = 0, before = inner.length - 1; at < inner.length; before = at, at += 1) {
        const to = row(Math.max(inner[before].z, inner[at].z));
        for (let r = row(Math.min(inner[before].z, inner[at].z)); r <= to; r += 1) rows[r].push(at);
      }
    }
    const to = row(maxZ);
    for (let r = row(minZ); r <= to; r += 1) {
      for (const at of rows[r]) {
        const [c, d] = [inner[at === 0 ? inner.length - 1 : at - 1], inner[at]];
        if (Math.max(c.x, d.x) < minX || Math.min(c.x, d.x) > maxX || Math.max(c.z, d.z) < minZ || Math.min(c.z, d.z) > maxZ) continue;
        if (turn(a, b, c) * turn(a, b, d) <= 0 && turn(c, d, a) * turn(c, d, b) <= 0) return true;
      }
    }
  }
  return false;
}

function outlineBox(polygon: readonly PlanePoint[]) {
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const point of polygon) {
    if (point.x < minX) minX = point.x;
    if (point.x > maxX) maxX = point.x;
    if (point.z < minZ) minZ = point.z;
    if (point.z > maxZ) maxZ = point.z;
  }
  return { minX, maxX, minZ, maxZ };
}

/** `fine`: the outline read within NESTING_SAGITTA of its curves; without it the polygon is taken as it is. */
export type NestedRecord<T> = { item: T; polygon: readonly PlanePoint[]; area: number; fine?: () => readonly PlanePoint[] };

/**
 * For every outline the larger ones it lies in, as indices into `records`. An outline whose corners lie in another but that
 * reaches out of it between them - a bar across a U - does not lie in it, no more than one pushed over its rim.
 * `across` gets such pairs.
 */
export function outlineContainers(records: ReadonlyArray<Omit<NestedRecord<unknown>, "item">>, across?: Array<{ inner: number; outer: number }>): number[][] {
  // An outline reaching past another's box by more than the touching tolerance has a corner that is neither on it nor
  // in it, which polygonInside would find point by point: the boxes tell it at once (Antigravity, 04.12.2026).
  const boxes = records.map(({ polygon }) => outlineBox(polygon));
  const BOX_SLACK = 1e-4;
  const read = new Map<number, readonly PlanePoint[]>();
  const fine = (index: number) => {
    let polygon = read.get(index);
    if (!polygon) read.set(index, polygon = records[index].fine?.() ?? records[index].polygon);
    return polygon;
  };
  const containers: number[][] = records.map(() => []);
  const near: Array<{ inner: number; outer: number }> = [];
  let cost = 0;
  for (let inner = 0; inner < records.length; inner += 1) {
    for (let outer = 0; outer < records.length; outer += 1) {
      if (!(records[outer].area > records[inner].area)) continue;
      const [a, b] = [boxes[inner], boxes[outer]];
      if (!(a.minX >= b.minX - BOX_SLACK && a.maxX <= b.maxX + BOX_SLACK && a.minZ >= b.minZ - BOX_SLACK && a.maxZ <= b.maxZ + BOX_SLACK
        && polygonInside(records[inner].polygon, records[outer].polygon))) continue;
      containers[inner].push(outer);
      if (cost <= REACH_BUDGET && sidesTouch(fine(inner), fine(outer), outlineBox(fine(inner)))) {
        cost += (fine(inner).length + fine(outer).length) * REACH_ROWS;
        near.push({ inner, outer });
      }
    }
  }
  // All of them or none, so that the answer does not hang on the order the outlines are drawn in.
  if (cost <= REACH_BUDGET) {
    for (const { inner, outer } of near) {
      if (!reachesOut(fine(inner), fine(outer))) continue;
      containers[inner] = containers[inner].filter((other) => other !== outer);
      across?.push({ inner, outer });
    }
  }
  return containers;
}

/**
 * Closed outlines as bodies and holes, the way the sketch becomes a 3D body: an outline that lies
 * inside an odd number of larger ones is a hole of the nearest solid around it, every other
 * outline is a solid. Outlines that only overlap are all solids - the body is their union. `across` gets those
 * told by more than their corners (outlineContainers).
 */
export function nestOutlines<T>(records: ReadonlyArray<NestedRecord<T>>, across: Array<{ inner: number; outer: number }> = []): Array<{ outer: T; holes: T[] }> {
  const sorted = [...records].sort((a, b) => b.area - a.area);
  const containers = outlineContainers(sorted, across);
  const depths = containers.map((list) => list.length);

  const regions: Array<{ outer: T; holes: T[] }> = [];
  sorted.forEach((record, index) => {
    if (depths[index] % 2 === 0) {
      regions.push({ outer: record.item, holes: [] });
      return;
    }
    let parent: number | null = null;
    for (const other of containers[index]) {
      if (depths[other] % 2 !== 0 || depths[other] >= depths[index]) continue;
      if (parent === null || sorted[other].area < sorted[parent].area) parent = other;
    }
    if (parent !== null) regions.find((region) => region.outer === sorted[parent!].item)?.holes.push(record.item);
    // No solid left round it once it was told to lie across one: a body of its own, never left out.
    else if (across.some(({ inner }) => inner === index)) regions.push({ outer: record.item, holes: [] });
  });
  return regions;
}
