import type { BufferGeometry } from "three";
import { MeshBVH } from "three-mesh-bvh";

/** What a ray straight down meets first: how far below its start, and the corners of the triangle. */
export type DownwardHit = { distance: number; a: number; b: number; c: number };

// How three-mesh-bvh lays a node out in its buffer: eight 32-bit places, the box first.
const NODE = 8;
const LEAF = 0xffff;

/**
 * `bvh.raycastFirst` for rays straight down (0, 0, -1) at both sides of the faces, which a drawing casts by the
 * hundred thousand: the same tree walked in the same order with the same sums, number for number, without the parts that
 * are nought for such a ray and without an object for each triangle it meets. audit-gp57-31-downward-rays.test.ts holds
 * it against the library's own. Null where there is no hit from `near` on. The answer is one object, filled anew by the
 * next call.
 */
export function downwardRays(bvh: MeshBVH, geometry: BufferGeometry) {
  const buffer = MeshBVH.serialize(bvh, { cloneBuffers: false }).roots[0]!;
  const floats = new Float32Array(buffer), words = new Uint32Array(buffer), halves = new Uint16Array(buffer);
  const positions = geometry.getAttribute("position").array, index = geometry.index!.array;
  const hit: DownwardHit = { distance: 0, a: 0, b: 0, c: 0 };
  let x = 0, y = 0, z = 0, near = 0;
  // Of the walk that came back last, when it met a triangle: how far below the start that one is, and at what height.
  let distance = 0, height = 0;
  const passes = (node: number) => x >= floats[node]! && x <= floats[node + 3]! && y >= floats[node + 1]! && y <= floats[node + 4]! && z - floats[node + 2]! >= near;
  /** The place in `index` of the nearest triangle under this node, or -1. */
  const walk = (node: number): number => {
    if (halves[node * 2 + 15] === LEAF) {
      let nearest = -1, least = Infinity, at = 0;
      const first = words[node + 6]! * 3, end = first + halves[node * 2 + 14]! * 3;
      for (let place = first; place < end; place += 3) {
        const a = index[place]! * 3, b = index[place + 1]! * 3, c = index[place + 2]! * 3;
        const ax = positions[a + 1]! - y, ay = positions[a]! - x;
        const bx = positions[b + 1]! - y, by = positions[b]! - x;
        const cx = positions[c + 1]! - y, cy = positions[c]! - x;
        const u = cx * by - cy * bx, v = ax * cy - ay * cx, w = bx * ay - by * ax;
        if ((u < 0 || v < 0 || w < 0) && (u > 0 || v > 0 || w > 0)) continue;
        const det = u + v + w;
        if (det === 0) continue;
        const scaled = -(u * (positions[a + 2]! - z) + v * (positions[b + 2]! - z) + w * (positions[c + 2]! - z));
        if (det > 0 ? scaled < 0 : scaled > 0) continue;
        const level = z - scaled / det, below = Math.abs(z - level);
        if (below < near || below >= least) continue;
        nearest = place;
        least = below;
        at = level;
      }
      distance = least;
      height = at;
      return nearest;
    }
    const left = node + NODE, right = node + words[node + 6]! * NODE, axis = words[node + 7]!;
    // Across x and y the lower side first, down z the upper one.
    const one = axis === 2 ? right : left, other = axis === 2 ? left : right;
    const first = passes(one) ? walk(one) : -1;
    if (first < 0) return passes(other) ? walk(other) : -1;
    if (axis === 2 ? height >= floats[other + 5]! : (axis === 0 ? x : y) <= floats[other + axis]!) return first;
    // A box that starts below this hit has none nearer; the margin is far more than the rounding of a hit.
    if (z - floats[other + 5]! > distance + 0.001 || !passes(other)) return first;
    const firstDistance = distance, firstHeight = height;
    const second = walk(other);
    if (second >= 0 && distance < firstDistance) return second;
    distance = firstDistance;
    height = firstHeight;
    return first;
  };
  return (fromX: number, fromY: number, fromZ: number, from = 0): DownwardHit | null => {
    x = fromX;
    y = fromY;
    z = fromZ;
    near = from;
    const place = passes(0) ? walk(0) : -1;
    if (place < 0) return null;
    hit.distance = distance;
    hit.a = index[place]!;
    hit.b = index[place + 1]!;
    hit.c = index[place + 2]!;
    return hit;
  };
}
