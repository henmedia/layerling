import { PATTERNS } from "@/lib/vase/vase-patterns.mjs";

export const FAMILIES = Object.keys(PATTERNS);

/** Every edge walked once each way: the body is closed and oriented. */
export function openEdges(mesh: { vertices: Float64Array; indices: Uint32Array }) {
  const v = mesh.vertices;
  const vCount = Math.floor(v.length / 3);
  const placeIds = new Map<string, number>();
  const corner = new Int32Array(vCount);
  for (let i = 0; i < vCount; i += 1) {
    const k = `${Math.round(v[i * 3] * 1e4)},${Math.round(v[i * 3 + 1] * 1e4)},${Math.round(v[i * 3 + 2] * 1e4)}`;
    let id = placeIds.get(k);
    if (id === undefined) {
      id = placeIds.size;
      placeIds.set(k, id);
    }
    corner[i] = id;
  }
  const places = Math.max(1, placeIds.size);
  const edges = new Map<number, number>();
  const idx = mesh.indices;
  for (let t = 0; t < idx.length; t += 3) {
    const a = corner[idx[t]];
    const b = corner[idx[t + 1]];
    const c = corner[idx[t + 2]];
    const k0 = a * places + b;
    const k1 = b * places + c;
    const k2 = c * places + a;
    edges.set(k0, (edges.get(k0) ?? 0) + 1);
    edges.set(k1, (edges.get(k1) ?? 0) + 1);
    edges.set(k2, (edges.get(k2) ?? 0) + 1);
  }
  let bad = 0;
  for (const [edge, count] of edges) {
    const b = edge % places;
    const a = (edge - b) / places;
    if (count !== 1 || edges.get(b * places + a) !== 1) bad += 1;
  }
  return bad;
}

/** The outer radius of a built vase at height z, the largest over its vertices near that height. */
export function radiusNear(mesh: { vertices: Float64Array }, z: number, band = 0.6) {
  let most = 0;
  let least = Infinity;
  for (let i = 0; i < mesh.vertices.length; i += 3) {
    if (Math.abs(mesh.vertices[i + 2] - z) > band) continue;
    const r = Math.hypot(mesh.vertices[i], mesh.vertices[i + 1]);
    most = Math.max(most, r);
    least = Math.min(least, r);
  }
  return { most, least };
}
