/** The inside faces of the holes in a body's walls, for the surface texture: a raised pattern leaves them smooth. */

import { EdgeTable, faceCross, type SurfaceBase } from "@/lib/surfaceTextureMesh";

/** An opening's edge in a wall goes round it against the wall's own way: its area seen from outside is turned over by at least this share. */
const OPENING_TURNED = 0.75;
/** A face leaning less than 30 degrees from the wall the hole is in is the hole's floor, not its side. */
const FLOOR_FACING = Math.cos(Math.PI / 6);
/** How far a hole's faces may lie beyond the box round its edge, as a share of that box. */
const HOLE_BESIDE = 0.05;

/**
 * Per input triangle whether it is on the inside of a hole: a wall (what hangs together with no edge sharper than
 * `edgeAngle` degrees) has an edge running all the way round an opening in it, and from there the faces going into the
 * body are the hole's sides, a countersink and the bore below it alike. The hole's floor and whatever wall it comes out
 * at again are not, nor is a notch open at one side (a gear's gap, a slot down to the rim): it has no such edge. Null: none.
 */
export function holeInsideFaces(base: SurfaceBase, edgeAngle: number): Uint8Array | null {
  const v = base.vertices, I = base.indices;
  const count = I.length / 3;
  const unit = new Float64Array(count * 3);
  for (let t = 0; t < count; t += 1) {
    const n = faceCross(v, I[t * 3], I[t * 3 + 1], I[t * 3 + 2]);
    const l = Math.hypot(n[0], n[1], n[2]);
    if (l > 0) for (let k = 0; k < 3; k += 1) unit[t * 3 + k] = n[k] / l;
  }
  // Across each edge of a triangle the one beside it; -1 where there is none.
  const beside = new Int32Array(count * 3).fill(-1);
  const first = new EdgeTable(count * 2);
  for (let e = 0; e < I.length; e += 1) {
    const p = I[e], q = I[e % 3 === 2 ? e - 2 : e + 1];
    const other = first.get(p, q);
    if (other >= 0) {
      beside[e] = other;
      beside[other] = e;
    }
    // Two of them are a pair; a third (a broken mesh) has none.
    first.set(p, q, other === -1 ? e : -2);
  }
  const limit = Math.cos((edgeAngle * Math.PI) / 180);
  const faceOf = (e: number) => Math.floor(e / 3);
  const dot = (f: number, g: number) => unit[f * 3] * unit[g * 3] + unit[f * 3 + 1] * unit[g * 3 + 1] + unit[f * 3 + 2] * unit[g * 3 + 2];
  const sharp: number[] = [];
  for (let e = 0; e < beside.length; e += 1) if (beside[e] >= 0 && dot(faceOf(e), faceOf(beside[e])) < limit) sharp.push(e);
  if (!sharp.length) return null;
  const isSharp = new Uint8Array(beside.length);
  for (const e of sharp) isSharp[e] = 1;
  // The walls: triangles joined over every edge that is not sharp.
  const wall = new Int32Array(count).fill(-1);
  for (const e of sharp) {
    const from = faceOf(e);
    if (wall[from] >= 0) continue;
    const stack = [from];
    wall[from] = from;
    while (stack.length) {
      const f = stack.pop()!;
      for (let k = 0; k < 3; k += 1) {
        const next = beside[f * 3 + k];
        if (next < 0 || isSharp[f * 3 + k] || wall[faceOf(next)] >= 0) continue;
        wall[faceOf(next)] = from;
        stack.push(faceOf(next));
      }
    }
  }
  // Each wall's sharp edges in rings: joined where they share a point.
  const endOf = (e: number) => I[e % 3 === 2 ? e - 2 : e + 1];
  const at = new Map<number, number[]>();
  const placeOf = (e: number, p: number) => wall[faceOf(e)] * (v.length / 3) + p;
  for (const e of sharp) {
    for (const p of [I[e], endOf(e)]) {
      const key = placeOf(e, p);
      const list = at.get(key);
      if (list) list.push(e);
      else at.set(key, [e]);
    }
  }
  const ringOf = new Int32Array(beside.length).fill(-1);
  type Opening = { edges: number[]; out: number[]; boxed: (p: number) => boolean; low: number };
  const openings: Opening[] = [];
  const opens = new Uint8Array(beside.length);
  for (const start of sharp) {
    if (ringOf[start] >= 0) continue;
    const edges = [start];
    ringOf[start] = start;
    for (let i = 0; i < edges.length; i += 1) {
      const e = edges[i];
      for (const p of [I[e], endOf(e)]) for (const next of at.get(placeOf(e, p))!) {
        if (ringOf[next] >= 0) continue;
        ringOf[next] = start;
        edges.push(next);
      }
    }
    const opening = openingAt(edges);
    if (!opening) continue;
    openings.push(opening);
    for (const e of edges) opens[e] = 1;
  }
  if (!openings.length) return null;

  /** What the ring of edges goes round: an opening in its wall with sides going in, or null (the wall's own outline, a boss on it). */
  function openingAt(edges: number[]): Opening | null {
    const middle = [0, 0, 0], area = [0, 0, 0], facing = [0, 0, 0];
    for (const e of edges) for (let k = 0; k < 3; k += 1) middle[k] += v[I[e] * 3 + k] / edges.length;
    // How far the faces beyond the ring look into the opening.
    let inward = 0, whole = 0;
    for (const e of edges) {
      const p = I[e] * 3, q = endOf(e) * 3, f = faceOf(e) * 3, g = faceOf(beside[e]) * 3;
      const a = [v[p] - middle[0], v[p + 1] - middle[1], v[p + 2] - middle[2]];
      const d = [v[q] - v[p], v[q + 1] - v[p + 1], v[q + 2] - v[p + 2]];
      const l = Math.hypot(d[0], d[1], d[2]);
      whole += l;
      for (let k = 0; k < 3; k += 1) {
        const m = (k + 1) % 3, n = (k + 2) % 3;
        area[k] += a[m] * d[n] - a[n] * d[m];
        facing[k] += l * unit[f + k];
        inward += (d[m] * unit[f + n] - d[n] * unit[f + m]) * unit[g + k];
      }
    }
    const la = Math.hypot(area[0], area[1], area[2]), lf = Math.hypot(facing[0], facing[1], facing[2]);
    if (!(la > 0) || !(lf > 0) || (area[0] * facing[0] + area[1] * facing[1] + area[2] * facing[2]) / (la * lf) > -OPENING_TURNED) return null;
    if (inward < 0.2 * whole) return null;
    const out = area.map((c) => -c / la);
    const along = (p: number) => v[p * 3] * out[0] + v[p * 3 + 1] * out[1] + v[p * 3 + 2] * out[2];
    // The box round the ring, seen from outside: only what lies within it is in the hole.
    const least = [0, 1, 2].reduce((best, k) => (Math.abs(out[k]) < Math.abs(out[best]) ? k : best), 0);
    const x = [0, 1, 2].map((k) => (k === least ? 1 : 0) - out[k] * out[least]);
    const y = [0, 1, 2].map((k) => out[(k + 1) % 3] * x[(k + 2) % 3] - out[(k + 2) % 3] * x[(k + 1) % 3]);
    const seen = (p: number, axis: number[]) => (v[p * 3] * axis[0] + v[p * 3 + 1] * axis[1] + v[p * 3 + 2] * axis[2]) / Math.hypot(axis[0], axis[1], axis[2]);
    const box = [x, y].map((axis) => {
      let lo = Infinity, hi = -Infinity;
      for (const e of edges) {
        const c = seen(I[e], axis);
        lo = Math.min(lo, c);
        hi = Math.max(hi, c);
      }
      const more = HOLE_BESIDE * (hi - lo);
      return { axis, lo: lo - more, hi: hi + more };
    });
    let low = Infinity;
    for (const e of edges) low = Math.min(low, along(I[e]));
    return { edges, out, low, boxed: (p) => box.every(({ axis, lo, hi }) => seen(p, axis) >= lo && seen(p, axis) <= hi) };
  }

  const inside = new Uint8Array(count);
  const known = new Int32Array(count).fill(-1);
  let any = false;
  openings.forEach(({ edges, out, low, boxed }, number) => {
    // From the edge into the hole, each face with the triangle of the wall it was reached from: it is a side or a floor by that.
    const faces: number[] = [], from: number[] = [];
    const reach = (f: number, origin: number) => {
      if (known[f] === number || ![0, 1, 2].every((k) => boxed(I[f * 3 + k]))) return;
      known[f] = number;
      faces.push(f);
      from.push(origin);
    };
    for (const e of edges) reach(faceOf(beside[e]), faceOf(e));
    let deep = Infinity;
    for (let i = 0; i < faces.length; i += 1) {
      const f = faces[i];
      for (let k = 0; k < 3; k += 1) {
        const p = I[f * 3 + k];
        deep = Math.min(deep, v[p * 3] * out[0] + v[p * 3 + 1] * out[1] + v[p * 3 + 2] * out[2]);
        const next = beside[f * 3 + k];
        // Not out through an opening of another wall, nor from a floor into a hole of its own.
        if (next >= 0 && !opens[f * 3 + k] && !opens[next]) reach(faceOf(next), from[i]);
      }
    }
    // Nothing goes deeper than the edge itself: a flat top on a sloping side.
    if (deep > low - 1e-4 * Math.max(1, base.size[0], base.size[1], base.size[2])) return;
    faces.forEach((f, i) => {
      const lean = dot(f, from[i]);
      if (lean >= FLOOR_FACING || lean <= -FLOOR_FACING) return;
      inside[f] = 1;
      any = true;
    });
  });
  return any ? inside : null;
}
