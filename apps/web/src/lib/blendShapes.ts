import type { Manifold, ManifoldToplevel } from "manifold-3d";
import * as THREE from "three";
import { MeshBVH } from "three-mesh-bvh";
import type { BlendDetail } from "@/types/layerling";

/**
 * Blend (Discussion #2166): shapes that flow smoothly into each other, the smooth union of signed distances. The distances
 * come from the parts' own meshes. A grid files every sharp edge down, so it makes only the fill between the parts: the
 * result is the exact union of the parts plus that fill.
 *
 * The grid is laid only where parts are near each other: from one cube round everything only those are divided further that
 * the fill's surface goes through. So its cells can follow the width of the blend, however large the parts are.
 */

/** Grid cells across the width of the blend, and along the longest side at least. */
const CELLS: Record<BlendDetail, { width: number; side: number }> = { coarse: { width: 5, side: 50 }, medium: { width: 8, side: 75 }, fine: { width: 12, side: 110 } };
/** With more cells than this round the fill's surface they get larger: time and memory. */
const MAX_CELLS = 100_000;
/** Cells along a side of the whole grid at most: with more the numbers of its edges are no longer exact. */
const MAX_SIDE = 65_536;

/**
 * The smooth minimum of any number of distances, over k: the same as the smallest once the others are further off by more
 * than k. For two it is Inigo Quilez' polynomial one, min(a, b) - (k - |a - b|)² / 4k; for more it does not depend on their
 * order. It is the smallest of all weighted means of them, with k / 2 times (the squared weights' sum - 1) added.
 */
export function smoothMin(distances: readonly number[], k: number) {
  const sorted = [...distances].sort((a, b) => a - b);
  let sum = 0, count = 0;
  // Those that weigh in: each nearer than the level at which the weights of the ones before it add up to one.
  while (count < sorted.length && (count === 0 || sorted[count] < (k + sum) / count)) {
    sum += sorted[count];
    count += 1;
  }
  const level = (k + sum) / count;
  let value = -k / 2;
  for (let i = 0; i < count; i += 1) {
    const weight = (level - sorted[i]) / k;
    value += weight * sorted[i] + (k / 2) * weight * weight;
  }
  return value;
}

/** A part's mesh to measure distances from, with the directions that tell inside from out at its faces, edges and corners. */
type Part = { bvh: MeshBVH; box: THREE.Box3; faces: Float64Array; edges: Float64Array; corners: Float64Array; /** The last place it was measured from, how far away that was, and its point nearest to it. */ last: { from: THREE.Vector3; distance: number; point: THREE.Vector3 } };

function measuredPart(solid: Manifold): Part {
  const { vertProperties, numProp, triVerts, mergeFromVert, mergeToVert } = solid.getMesh();
  const position = numProp === 3 ? vertProperties : vertProperties.filter((_, i) => i % numProp < 3);
  const one = Uint32Array.from({ length: position.length / 3 }, (_, i) => i);
  mergeFromVert?.forEach((from, i) => { one[from] = mergeToVert![i]; });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(position, 3));
  geometry.setIndex(new THREE.BufferAttribute(Uint32Array.from(triVerts, (v) => one[v]), 1));
  // The tree puts the triangles in an order of its own, so their directions are worked out after it.
  const bvh = new MeshBVH(geometry);
  const index = geometry.index!.array;
  const faces = new Float64Array(index.length), edges = new Float64Array(index.length * 3), corners = new Float64Array(position.length);
  const at = (i: number) => new THREE.Vector3().fromArray(position, index[i] * 3);
  const beside = new Map<number, number>();
  const count = position.length / 3;
  for (let t = 0; t < index.length; t += 3) {
    const points = [at(t), at(t + 1), at(t + 2)];
    const normal = points[1].clone().sub(points[0]).cross(points[2].clone().sub(points[0])).normalize();
    normal.toArray(faces, t);
    for (let k = 0; k < 3; k += 1) {
      const angle = points[(k + 1) % 3].clone().sub(points[k]).angleTo(points[(k + 2) % 3].clone().sub(points[k])) || 0;
      [normal.x, normal.y, normal.z].forEach((value, axis) => { corners[index[t + k] * 3 + axis] += angle * value; });
      const a = index[t + k], b = index[t + ((k + 1) % 3)];
      const key = Math.min(a, b) * count + Math.max(a, b);
      const other = beside.get(key);
      for (const [mine, theirs] of other === undefined ? [[t + k, t]] : [[t + k, t], [t + k, other], [other, t]]) {
        // `other` is an edge's number: its triangle begins at the multiple of three below it.
        const from = theirs - (theirs % 3);
        for (let axis = 0; axis < 3; axis += 1) edges[mine * 3 + axis] += faces[from + axis];
      }
      beside.set(key, t + k);
    }
  }
  return { bvh, box: bvh.getBoundingBox(new THREE.Box3()), faces, edges, corners, last: { from: new THREE.Vector3(), distance: -Infinity, point: new THREE.Vector3() } };
}

const nearest = { point: new THREE.Vector3(), distance: 0, faceIndex: 0 };
const cornersOf = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
const share = new THREE.Vector3();

/** The distance to a part, negative inside. Nearest to an edge or a corner, the faces round it say together which it is. */
function signedDistance(part: Part, p: THREE.Vector3) {
  const { bvh, faces, edges, corners, last } = part;
  // One place asked for lies close to the one before, so what was nearest there bounds the search from here.
  const near = (last.distance > -Infinity && bvh.closestPointToPoint(p, nearest, 0, last.point.distanceTo(p) * (1 + 1e-6) + 1e-9)) || bvh.closestPointToPoint(p, nearest)!;
  last.from.copy(p);
  last.point.copy(near.point);
  const index = bvh.geometry.index!.array, position = bvh.geometry.attributes.position.array;
  const t = near.faceIndex * 3;
  cornersOf.forEach((corner, k) => corner.fromArray(position, index[t + k] * 3));
  let from: Float64Array = faces, start = t;
  if (THREE.Triangle.getBarycoord(near.point, cornersOf[0], cornersOf[1], cornersOf[2], share)) {
    const weights = [share.x, share.y, share.z];
    const on = [0, 1, 2].filter((k) => weights[k] > 1e-3);
    if (on.length === 1) [from, start] = [corners, index[t + on[0]] * 3];
    else if (on.length === 2) [from, start] = [edges, (t + (on[0] === 0 && on[1] === 2 ? 2 : on[0])) * 3];
  }
  const { x, y, z } = near.point;
  const out = from[start] * (p.x - x) + from[start + 1] * (p.y - y) + from[start + 2] * (p.z - z);
  last.distance = out < 0 ? -near.distance : near.distance;
  return last.distance;
}

/** What a part is away at least, without measuring: from its box, and from the last place it was measured from. */
function leastDistance({ box, last }: Part, p: THREE.Vector3) {
  return Math.max(box.distanceToPoint(p) || -Infinity, last.distance - last.from.distanceTo(p));
}

/** How far the fill's surface is laid inside the blended one: in the blend just enough to meet the walls at an angle that joins cleanly, and where the blend ends more, so that it does not run along a curved wall and leave splinters there. */
const INSET = 0.05;
const FAR_INSET = 0.25;
/** How deep the fill reaches into the parts, in cells: enough for the grid not to miss it. */
const DEPTH = 2;
/** No value of the fill changes by more than this per mm. */
const STEEPEST = 1.4;

/**
 * The fill as one function, negative inside: what lies under the blended surface where two parts are both near, down to a
 * little below the surface of the parts. Where it ends beside the blend and below, it ends inside a part. With `blended`
 * it is the blended surface alone. Only its sign and what is close to zero are exact: `room` says up to about how many
 * cells away, the more the slower.
 */
function fillOf(parts: Part[], radius: number, cell: number, room: number) {
  const unit = Math.min(cell, radius / 10);
  const p = new THREE.Vector3();
  const distances: number[] = [];
  const others: Part[] = [];
  /** With the nearest part `least` away, a part further off than this changes nothing: neither the blend nor where the fill ends. */
  const beyond = (least: number) => Math.max(least, 0) + radius + (2 * Math.min(DEPTH, Math.max(0, -least / cell)) + room) * cell;
  // Only the parts near a place are measured from there, or every point would look at all of a hundred parts: the space is
  // divided into boxes, and each keeps the parts that count anywhere in it, the nearest first.
  const boxSide = Math.max(radius, 8 * cell);
  const boxes = new Map<number, Part[]>();
  // Counted from the first part: far from the middle of the plate the numbers of the boxes would no longer be exact.
  const start = parts[0].box.min;
  const middle = new THREE.Vector3();
  const partsNear = (x: number, y: number, z: number) => {
    const [i, j, k] = [Math.floor((x - start.x) / boxSide), Math.floor((y - start.y) / boxSide), Math.floor((z - start.z) / boxSide)];
    const key = i + BOX_ROW / 2 + BOX_ROW * (j + BOX_ROW / 2 + BOX_ROW * (k + BOX_ROW / 2));
    let near = boxes.get(key);
    if (!near) {
      middle.set(i + 0.5, j + 0.5, k + 0.5).multiplyScalar(boxSide).add(start);
      const sorted = parts.map((part) => ({ part, away: part.box.distanceToPoint(middle) })).sort((a, b) => a.away - b.away);
      let least = Infinity;
      for (const { part, away } of sorted) if (away < least) least = Math.min(least, signedDistance(part, middle));
      // From the middle to a corner the nearest part may come as much closer as another one gets further away.
      const reach = Math.max(least, 0) + radius + (2 * DEPTH + room) * cell + Math.sqrt(3) * boxSide;
      boxes.set(key, near = sorted.filter(({ away }) => away <= reach).map(({ part }) => part));
    }
    return near;
  };
  const at = (x: number, y: number, z: number, blended = false) => {
    p.set(x, y, z);
    distances.length = 0;
    let least = Infinity, second = Infinity;
    const measure = (part: Part) => {
      const distance = signedDistance(part, p);
      distances.push(distance);
      if (distance < least) [least, second] = [distance, least];
      else if (distance < second) second = distance;
    };
    // The nearest part first, then of the others only those near enough beside it.
    others.length = 0;
    for (const part of partsNear(x, y, z)) {
      if (leastDistance(part, p) >= least) others.push(part);
      else measure(part);
    }
    for (const part of others) if (leastDistance(part, p) <= beyond(least)) measure(part);
    // Whatever was left out is at least this far away. The distance to its box instead would jump from point to point.
    second = Math.min(second, beyond(least));
    const joined = second < least + radius ? smoothMin(distances, radius) : least;
    if (blended) return joined;
    const added = Math.min(1, (least - joined) / unit);
    return Math.max(
      joined + (FAR_INSET + (INSET - FAR_INSET) * added) * unit,
      (second - radius + 2 * Math.min(least, 0)) / 3,
      -least - DEPTH * cell,
    );
  };
  return at;
}

/** Boxes along each axis that have a number of their own. */
const BOX_ROW = 2 ** 17;

type Fill = ReturnType<typeof fillOf>;
type Grid = { min: THREE.Vector3; cell: number; /** Cells along a side of the whole cube, a power of two. */ side: number };

/** The grid's cubes round the fill's surface; null when they are too many. */
function cubesOnSurface(fill: Fill, { min, cell, side }: Grid) {
  let cubes = [[0, 0, 0]];
  for (let size = side; size > 1; size /= 2) {
    const half = (size * cell) / 2;
    const reach = STEEPEST * Math.sqrt(3) * half;
    cubes = cubes.filter(([i, j, k]) => Math.abs(fill(min.x + i * cell + half, min.y + j * cell + half, min.z + k * cell + half)) <= reach);
    if (cubes.length * 8 > MAX_CELLS) return null;
    const next = size / 2;
    cubes = cubes.flatMap(([i, j, k]) => [0, 1, 2, 3, 4, 5, 6, 7].map((c) => [i + (c & 1) * next, j + ((c >> 1) & 1) * next, k + (c >> 2) * next]));
  }
  return cubes;
}

/** A cube as six tetrahedra round its diagonal, by the bits of their corners (x 1, y 2, z 4), all the same way round. */
const TETRAHEDRA = [[0, 1, 3, 7], [0, 2, 6, 7], [0, 4, 5, 7], [0, 5, 1, 7], [0, 3, 2, 7], [0, 6, 4, 7]];

/**
 * The fill's surface as a closed mesh: every cube it goes through in tetrahedra, with a point where an edge between a
 * corner inside and one outside leaves the fill.
 */
function fillMesh(fill: Fill, grid: Grid, cubes: number[][]) {
  const { min, cell } = grid;
  const row = grid.side + 3;
  const numberOf = (i: number, j: number, k: number) => i + 1 + row * (j + 1 + row * (k + 1));
  const placeOf = (point: number): [number, number, number] => [min.x + ((point % row) - 1) * cell, min.y + ((Math.floor(point / row) % row) - 1) * cell, min.z + (Math.floor(point / (row * row)) - 1) * cell];
  const steps = [0, 1, 2, 3, 4, 5, 6, 7].map((c) => (c & 1) + row * (((c >> 1) & 1) + row * (c >> 2)));
  const values = new Map<number, number>();
  const valueAt = (point: number) => {
    let value = values.get(point);
    if (value === undefined) values.set(point, value = fill(...placeOf(point)));
    return value;
  };
  /** How far along the edge from a point in the fill it first comes out, 0 to 1; null when the whole edge lies in it. */
  const wayOut = (from: number, to: number) => {
    const a = placeOf(from), b = placeOf(to);
    const long = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const along = (t: number) => fill(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t);
    let inside = 0, value = valueAt(from);
    // Straight out through one wall.
    if (valueAt(to) - value > long / 2) return refined(along, 0, value, 1, valueAt(to));
    for (;;) {
      const t = inside + Math.max(-value / STEEPEST / long, 1 / 32);
      if (t >= 1) {
        if (valueAt(to) < 0) return null;
        return refined(along, inside, value, 1, valueAt(to));
      }
      const next = along(t);
      if (next >= 0) return refined(along, inside, value, t, next);
      [inside, value] = [t, next];
    }
  };

  /** Whether an edge between two points in the fill comes out of the blended body on its way. */
  const leaves = (from: number, to: number) => {
    const a = placeOf(from), b = placeOf(to);
    const long = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    for (let t = 0; t < 1;) {
      const value = fill(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, true);
      if (value > 0) return true;
      t += Math.max(-value / long, 1 / 32);
    }
    return false;
  };

  const active = new Set(cubes.map(([i, j, k]) => numberOf(i, j, k)));
  // An edge from one inside point to another that comes out in between crosses a gap the grid cannot show: both points are
  // left out of the fill, or it would close the gap here and there. That only takes from the fill, the parts stay whole.
  const left = new Set<number>();
  const depths = new Map<number, number>();
  const depthAt = (point: number) => {
    let depth = depths.get(point);
    if (depth === undefined) depths.set(point, depth = -fill(...placeOf(point), true));
    return depth;
  };
  const lengths = [0, 1, 1, Math.SQRT2, 1, Math.SQRT2, Math.SQRT2, Math.sqrt(3)].map((long) => long * cell);
  for (const low of active) for (let bits = 1; bits < 8 && valueAt(low) < 0; bits += 1) {
    const high = low + steps[bits];
    // As deep together as the edge is long, it cannot come out.
    if (valueAt(high) < 0 && depthAt(low) + depthAt(high) < lengths[bits] && leaves(low, high)) left.add(low).add(high);
  }
  left.forEach((point) => steps.forEach((step) => active.add(point - step)));

  const vertices: number[] = [], triangles: number[] = [];
  const pointOn = new Map<number, number>();
  const isIn = (point: number) => valueAt(point) < 0 && !left.has(point);
  const crossing = (from: number, to: number) => {
    const key = Math.min(from, to) * 8 + steps.indexOf(Math.abs(to - from));
    let vertex = pointOn.get(key);
    if (vertex === undefined) {
      const t = left.has(to) ? 0.5 : wayOut(from, to) ?? 0.5;
      const a = placeOf(from), b = placeOf(to);
      pointOn.set(key, vertex = vertices.length / 3);
      vertices.push(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t);
    }
    return vertex;
  };
  const sides = [[1, 0b10101010], [2, 0b11001100], [4, 0b11110000]];
  for (const cube of active) {
    const corners = steps.reduce((bits, step, c) => bits | (Number(isIn(cube + step)) << c), 0);
    if (corners === 0 || corners === 255) continue;
    // Where the surface goes on into the next cube, that one takes part too, so the mesh always closes.
    for (const [bit, high] of sides) {
      const [above, below] = [corners & high, corners & ~high & 255];
      if (above && above !== high) active.add(cube + steps[bit]);
      if (below && below !== (~high & 255)) active.add(cube - steps[bit]);
    }
    for (const tetrahedron of TETRAHEDRA) {
      const p = tetrahedron.map((bits) => cube + steps[bits]);
      const inside = tetrahedron.map((bits) => Boolean((corners >> bits) & 1));
      const count = inside.filter(Boolean).length;
      if (count === 0 || count === 4) continue;
      if (count === 2) {
        const [a, b, c, d] = [[0, 1, 2, 3], [0, 2, 3, 1], [0, 3, 1, 2], [1, 2, 0, 3], [1, 3, 2, 0], [2, 3, 0, 1]].find(([m, n]) => inside[m] && inside[n])!.map((m) => p[m]);
        const [ac, ad, bd, bc] = [crossing(a, c), crossing(a, d), crossing(b, d), crossing(b, c)];
        triangles.push(ac, ad, bd, ac, bd, bc);
      } else {
        const lone = inside.indexOf(count === 1);
        const [a, b, c, d] = [[0, 1, 2, 3], [1, 0, 3, 2], [2, 3, 0, 1], [3, 2, 1, 0]][lone].map((m) => p[m]);
        if (count === 1) triangles.push(crossing(a, b), crossing(a, c), crossing(a, d));
        else triangles.push(crossing(b, a), crossing(d, a), crossing(c, a));
      }
    }
  }
  return { vertices, triangles };
}

/** Where a value goes through zero between one below it and one above it, a few steps of the false position. */
function refined(along: (t: number) => number, low: number, below: number, high: number, above: number) {
  let t = high;
  for (let step = 0; step < 4; step += 1) {
    t = low + ((high - low) * -below) / (above - below || 1);
    const value = along(t);
    if (Math.abs(value) < 1e-4) break;
    if (value < 0) [low, below, above] = [t, value, above / 2];
    else [high, above, below] = [t, value, below / 2];
  }
  return t;
}

/** A part lies flat in a side when at least this share of its own shadow on it does. */
const FLAT_SHARE = 0.25;
/** Smallest shadow share kept as a candidate normal in `waysFacing`, so narrow coplanar feet with a sloped underside still qualify. */
const FLAT_CANDIDATE_SHARE = 0.005;
/** A connected flat patch counts as a solid foot when its triangles fill at least this share of its own 2D convex hull. */
const FOOT_FILL_SHARE = 0.75;
/** How far from a side a corner may be and still lie in it, in mm. */
const FLAT_WITHIN = 1e-3;
/** So many ways a part's faces look are tried for a side, those with the most area first: of a ball no more are flat than that. */
const FLAT_WAYS = 40;

/** Area of the 2D convex hull of `vertexIndices` projected onto the plane perpendicular to `normal`. */
function flatSpanArea(position: THREE.BufferAttribute | THREE.InterleavedBufferAttribute, vertexIndices: readonly number[], normal: THREE.Vector3): number {
  const unique = [...new Set(vertexIndices)];
  if (unique.length < 3) return 0;
  const u = (Math.abs(normal.x) < 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0)).cross(normal).normalize();
  const v = new THREE.Vector3().crossVectors(normal, u);
  const points: [number, number][] = unique.map((index) => {
    const x = position.getX(index), y = position.getY(index), z = position.getZ(index);
    return [x * u.x + y * u.y + z * u.z, x * v.x + y * v.y + z * v.z];
  });
  points.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o: [number, number], a: [number, number], b: [number, number]) =>
    (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower: [number, number][] = [];
  for (const point of points) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], point) <= 0) lower.pop();
    lower.push(point);
  }
  const upper: [number, number][] = [];
  for (let i = points.length - 1; i >= 0; i -= 1) {
    const point = points[i];
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], point) <= 0) upper.pop();
    upper.push(point);
  }
  const hull = lower.slice(0, -1).concat(upper.slice(0, -1));
  if (hull.length < 3) return 0;
  let twice = 0;
  for (let i = 0; i < hull.length; i += 1) {
    const a = hull[i], b = hull[(i + 1) % hull.length];
    twice += a[0] * b[1] - b[0] * a[1];
  }
  return Math.abs(twice) / 2;
}

/**
 * Combined 2D convex hull area of separated solid coplanar feet (such as table legs or wheels), ignoring hollow rings
 * or single curved facets: triangles on the outer plane are grouped into vertex-connected patches, only patches that
 * fill most of their own convex hull qualify, and at least two such patches are needed to span a base between them.
 */
function flatFeetSpanArea(
  position: THREE.BufferAttribute | THREE.InterleavedBufferAttribute,
  triangles: readonly (readonly [number, number, number, number])[],
  normal: THREE.Vector3,
): number {
  if (triangles.length < 2) return 0;
  const parent = new Map<number, number>();
  const find = (v: number): number => {
    let r = v;
    while (parent.get(r) !== r) r = parent.get(r)!;
    let cur = v;
    while (cur !== r) {
      const next = parent.get(cur)!;
      parent.set(cur, r);
      cur = next;
    }
    return r;
  };
  const unite = (a: number, b: number) => {
    const ra = find(a), rb = find(b);
    if (ra !== rb) parent.set(ra, rb);
  };
  for (const [a, b, c] of triangles) {
    if (!parent.has(a)) parent.set(a, a);
    if (!parent.has(b)) parent.set(b, b);
    if (!parent.has(c)) parent.set(c, c);
    unite(a, b);
    unite(b, c);
  }
  const patches = new Map<number, { area: number; vertices: number[] }>();
  for (const [a, b, c, across] of triangles) {
    const root = find(a);
    let patch = patches.get(root);
    if (!patch) patches.set(root, patch = { area: 0, vertices: [] });
    patch.area += across;
    patch.vertices.push(a, b, c);
  }
  const solidVertices: number[] = [];
  let solidPatches = 0;
  for (const patch of patches.values()) {
    const hull = flatSpanArea(position, patch.vertices, normal);
    if (hull > 0 && patch.area >= FOOT_FILL_SHARE * hull) {
      solidPatches += 1;
      for (const v of patch.vertices) solidVertices.push(v);
    }
  }
  return solidPatches >= 2 ? flatSpanArea(position, solidVertices, normal) : 0;
}

/** The ways a part's faces look that can cover enough of its shadow to be a flat side, the largest share of shadow first. */
function waysFacing(part: Part) {
  const position = part.bvh.geometry.attributes.position, index = part.bvh.geometry.index!;
  const ways = new Map<string, THREE.Vector3>();
  // Coarse direction bins bound the part's projected shadow from below in any direction (triangle inequality),
  // so curved side facets of tall cylinders and thin tubes never outrank their smaller end caps.
  const coarse = new Map<string, THREE.Vector3>();
  const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  for (let t = 0; t < index.count; t += 3) {
    [a, b, c].forEach((corner, k) => corner.fromBufferAttribute(position, index.getX(t + k)));
    const face = b.sub(a).cross(c.sub(a)).multiplyScalar(0.5);
    const area = face.length();
    if (!(area > 0)) continue;
    const [nx, ny, nz] = [face.x / area, face.y / area, face.z / area];
    const key = `${Math.round(nx * 1000)},${Math.round(ny * 1000)},${Math.round(nz * 1000)}`;
    const way = ways.get(key);
    if (way) way.add(face);
    else ways.set(key, face.clone());
    const bin = `${Math.round(nx * 3)},${Math.round(ny * 3)},${Math.round(nz * 3)}`;
    const group = coarse.get(bin);
    if (group) group.add(face);
    else coarse.set(bin, face.clone());
  }
  const bins = [...coarse.values()];
  const scored: { face: THREE.Vector3; share: number }[] = [];
  for (const face of ways.values()) {
    const area = face.length();
    if (!(area > 0)) continue;
    const [nx, ny, nz] = [face.x / area, face.y / area, face.z / area];
    let shadow = 0;
    for (let i = 0; i < bins.length; i += 1) {
      const group = bins[i];
      shadow += Math.abs(nx * group.x + ny * group.y + nz * group.z) / 2;
    }
    const share = shadow > 0 ? area / shadow : 0;
    if (share >= FLAT_CANDIDATE_SHARE) scored.push({ face, share });
  }
  return scored.sort((one, other) => other.share - one.share).slice(0, FLAT_WAYS).map(({ face }) => face);
}

/**
 * The flat sides the parts share, such as the plate they stand on, as planes facing in: no part reaches beyond one, and two
 * of them or more lie flat in it. A smooth union bulges out of such a side where the parts meet; it has to stay flat, for
 * the print. They may look any way: a blend that has been tilted is built again from its tilted parts.
 */
function sharedSides(parts: Part[]) {
  const ways: { normal: THREE.Vector3; count: number }[] = [];
  for (const part of parts) {
    const own = new Set<object>();
    for (const face of waysFacing(part)) {
      const normal = face.normalize();
      const known = ways.find((way) => way.normal.distanceToSquared(normal) < 1e-8);
      if (!known) {
        const way = { normal, count: 1 };
        ways.push(way);
        own.add(way);
      } else if (!own.has(known)) {
        known.count += 1;
        own.add(known);
      }
    }
  }
  const planes: { normal: [number, number, number]; offset: number }[] = [];
  const corners = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  for (const { normal, count } of ways) {
    if (count < 2) continue;
    const reaches = parts.map((part) => {
      const position = part.bvh.geometry.attributes.position.array;
      let reach = -Infinity;
      for (let i = 0; i < position.length; i += 3) reach = Math.max(reach, normal.x * position[i] + normal.y * position[i + 1] + normal.z * position[i + 2]);
      return reach;
    });
    const at = Math.max(...reaches);
    const touching = parts.filter((_, i) => at - reaches[i] < FLAT_WITHIN);
    if (touching.length < 2) continue;
    const flat = touching.filter((part) => {
      const position = part.bvh.geometry.attributes.position, index = part.bvh.geometry.index!;
      let area = 0, shadow = 0;
      const onPlane: [number, number, number, number][] = [];
      for (let i = 0; i < index.count; i += 3) {
        const a = index.getX(i), b = index.getX(i + 1), c = index.getX(i + 2);
        corners[0].fromBufferAttribute(position, a);
        corners[1].fromBufferAttribute(position, b);
        corners[2].fromBufferAttribute(position, c);
        const lies = corners.every((corner) => at - normal.dot(corner) < FLAT_WITHIN);
        const across = normal.dot(corners[1].sub(corners[0]).cross(corners[2].sub(corners[0]))) / 2;
        // What looks this way and what looks away from it have the same shadow.
        shadow += Math.abs(across) / 2;
        if (lies) {
          area += across;
          if (across > 0) onPlane.push([a, b, c, across]);
        }
      }
      if (area >= FLAT_SHARE * shadow) return true;
      // Separated coplanar solid feet (such as a table's legs) support the body over their convex span even when their summed area is small.
      return area > 0 && flatFeetSpanArea(position, onPlane, normal) >= FLAT_SHARE * shadow;
    });
    if (flat.length >= 2) planes.push({ normal: [-normal.x, -normal.y, -normal.z], offset: -at });
  }
  return planes;
}

/** The parts blended over `radius` mm into one body, which the caller deletes. A blend of parts out of reach is their union. */
export function blendSolids(runtime: ManifoldToplevel, solids: readonly Manifold[], radius: number, detail: BlendDetail): Manifold {
  const made: Manifold[] = [];
  const keep = (solid: Manifold) => {
    made.push(solid);
    return solid;
  };
  try {
    const parts = solids.map(measuredPart);
    const box = parts.reduce((all, part) => all.union(part.box), new THREE.Box3());
    const longest = Math.max(...box.getSize(new THREE.Vector3()).toArray());
    const around = longest + 2 * radius;
    let cell = Math.max(Math.min(radius / CELLS[detail].width, longest / CELLS[detail].side), around / MAX_SIDE);
    for (;;) {
      const side = 2 ** Math.ceil(Math.log2(around / cell));
      // A little off the middle, so that the grid's points lie on no face or edge of a part.
      const min = box.getCenter(new THREE.Vector3()).subScalar((side * cell) / 2).add(new THREE.Vector3(0.0137, 0.0271, 0.0193).multiplyScalar(cell));
      const grid = { min, cell, side };
      const cubes = cubesOnSurface(fillOf(parts, radius, cell, 12), grid);
      if (!cubes) {
        cell *= 1.5;
        continue;
      }
      const { vertices, triangles } = fillMesh(fillOf(parts, radius, cell, 1), grid, cubes);
      if (!triangles.length) return runtime.Manifold.union([...solids]);
      const union = keep(runtime.Manifold.union([...solids]));
      const raw = keep(new runtime.Manifold(new runtime.Mesh({ numProp: 3, vertProperties: Float32Array.from(vertices), triVerts: Uint32Array.from(triangles) })));
      let filling = keep(raw.simplify(cell * 0.02));
      for (const { normal, offset } of sharedSides(parts)) if (!filling.isEmpty()) filling = keep(filling.trimByPlane(normal, offset));
      return union.add(filling);
    }
  } finally {
    // Out of memory the kernel cannot delete either, and its own error is the one to hear about.
    made.forEach((solid) => {
      try {
        solid.delete();
      } catch { /* its worker starts anew */ }
    });
  }
}
