/** The inside faces of the holes in a body's walls, for the surface texture: a raised pattern leaves them smooth. */

import { EdgeTable, faceCross, type SurfaceBase } from "@/lib/surfaceTextureMesh";

/** An opening's edge in a wall goes round it against the wall's own way: its area seen from outside is turned over by at least this share. */
const OPENING_TURNED = 0.75;
/** A face leaning less than 30 degrees from the wall the hole is in is the hole's floor, not its side. */
const FLOOR_FACING = Math.cos(Math.PI / 6);
/** How far a hole's faces may lie beyond the box round its edge, as a share of that box. */
const HOLE_BESIDE = 0.05;
/** Faces whose normals lean from the plane across a direction by less than this run straight along it. */
const RUNS_STRAIGHT = 0.02;
/** They make up at least this share of the mouth's edge: a splinter there leans anyhow. */
const STRAIGHT_SHARE = 0.95;
/** Two faces side by side that differ by less than 2 degrees (its cosine) do not turn. */
const TURNS = Math.cos(Math.PI / 90);
/** Two faces side by side folded back on each other (the cosine between them): a lip as thin as paper, whichever way it seems to turn. */
const FOLDED = -0.9;
/** A hole slanted further than this (the cosine to the wall's normal) is only seen from straight outside. */
const SLANT_MOST = 0.2;

/**
 * Per input triangle whether it is on the inside of a hole: a wall (what hangs together with no edge sharper than
 * `edgeAngle` degrees) has an edge running all the way round an opening in it, and from there the faces going into the
 * body are the hole's sides, a countersink and the bore below it alike. They lie in the box behind the opening, seen from
 * straight outside; where the sides run straight in at a slant, what runs on along them is in the hole as well, up to
 * an edge turning outward (there the bore breaks out through a wall). The hole's floor and whatever wall it comes out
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
  type Opening = { edges: number[]; out: number[]; boxed: (p: number) => boolean; low: number; way: number[] | null; behind: (p: number) => boolean };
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
    let low = Infinity;
    for (const e of edges) low = Math.min(low, along(I[e]));
    const way = slantOf(edges, out);
    return { edges, out, low, boxed: boxAlong(edges, out), way, behind: way ? boxAlong(edges, way) : () => false };
  }

  /** Whether a point lies in the box round the ring, seen along `out`. */
  function boxAlong(edges: number[], out: number[]) {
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
    return (p: number) => box.every(({ axis, lo, hi }) => seen(p, axis) >= lo && seen(p, axis) <= hi);
  }

  /** The direction the faces beyond the ring run along (a bore's, a slot's), or null: also where the ring goes round a boss in part. */
  function slantOf(edges: number[], out: number[]): number[] | null {
    const long = edges.map((e) => Math.hypot(...[0, 1, 2].map((k) => v[endOf(e) * 3 + k] - v[I[e] * 3 + k])));
    const sides = edges.map((e) => faceOf(beside[e])), a = sides[long.indexOf(long.reduce((most, l) => Math.max(most, l), 0))] * 3;
    let way: number[] | null = null, most = 0;
    for (let i = 0; i < sides.length; i += 1) {
      const b = sides[i] * 3;
      const c = [0, 1, 2].map((k) => unit[a + ((k + 1) % 3)] * unit[b + ((k + 2) % 3)] - unit[a + ((k + 2) % 3)] * unit[b + ((k + 1) % 3)]);
      const l = Math.hypot(c[0], c[1], c[2]);
      if (l >= 0.5 && l * long[i] > most) [way, most] = [c.map((x) => x / l), l * long[i]];
    }
    if (!way || Math.abs(way[0] * out[0] + way[1] * out[1] + way[2] * out[2]) < SLANT_MOST) return null;
    let straight = 0, whole = 0;
    for (let i = 0; i < sides.length; i += 1) {
      whole += long[i];
      if (runsAlong(sides[i], way) && turnsOut(edges[i])) straight += long[i];
    }
    return straight >= STRAIGHT_SHARE * whole ? way : null;
  }

  function runsAlong(f: number, way: number[]) {
    return Math.abs(unit[f * 3] * way[0] + unit[f * 3 + 1] * way[1] + unit[f * 3 + 2] * way[2]) < RUNS_STRAIGHT;
  }

  const inside = new Uint8Array(count);
  const known = new Int32Array(count).fill(-1);
  let any = false, round = 0;
  for (const { edges, out, low, boxed, way, behind } of openings) {
    fill(edges, out, low, (f) => [0, 1, 2].every((k) => boxed(I[f * 3 + k])), (f, origin) => Math.abs(dot(f, origin)) < FLOOR_FACING);
    // Slanted: only what runs along the hole, so no face outside comes in with it.
    if (way) fill(edges.filter(turnsOut), out, low, (f) => runsAlong(f, way) && [0, 1, 2].every((k) => behind(I[f * 3 + k])), () => true, (e) => turnsOut(e) || dot(faceOf(e), faceOf(beside[e])) < FOLDED);
  }
  return any ? inside : null;

  /** Whether the two faces at an edge turn outward there. */
  function turnsOut(e: number) {
    const f = faceOf(e), g = faceOf(beside[e]), p = I[e] * 3, q = I[g * 3 + ((beside[e] + 2) % 3)] * 3;
    return dot(f, g) < TURNS && [0, 1, 2].reduce((sum, k) => sum + (v[q + k] - v[p + k]) * unit[f * 3 + k], 0) <= 0;
  }

  /** From the edge into the hole over the faces that `takes` lets in: those that are its sides (`isSide`: the face, the triangle of the wall it was reached from), not over an edge where it `stops`. */
  function fill(edges: number[], out: number[], low: number, takes: (f: number) => boolean, isSide: (f: number, origin: number) => boolean, stops: (e: number) => boolean = () => false) {
    round += 1;
    const faces: number[] = [], from: number[] = [];
    const reach = (f: number, origin: number) => {
      if (known[f] === round || !takes(f)) return;
      known[f] = round;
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
        if (next >= 0 && !opens[f * 3 + k] && !opens[next] && !stops(f * 3 + k)) reach(faceOf(next), from[i]);
      }
    }
    // Nothing goes deeper than the edge itself: a flat top on a sloping side.
    if (deep > low - 1e-4 * Math.max(1, base.size[0], base.size[1], base.size[2])) return;
    faces.forEach((f, i) => {
      if (!isSide(f, from[i])) return;
      inside[f] = 1;
      any = true;
    });
  }
}
