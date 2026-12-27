/**
 * The tape measure's "distance between two elements": the shortest distance between two points, edges or flat faces,
 * as the measure tools of Bambu Studio, OrcaSlicer and CAD programs give it (mail from Jürgen Keller). All in room
 * coordinates, plain numbers, no three.js.
 */
export type Vec3 = [number, number, number];
export type Triangle = [Vec3, Vec3, Vec3];
export type Segment = [Vec3, Vec3];

export type TapeElement =
  /** A corner, a centre or a free point. `outline`: what to highlight with it, the rim of a circle's centre. */
  | { kind: "point"; at: Vec3; outline?: Vec3[] }
  /** An edge. `at`: where the pointer is on it. */
  | { kind: "line"; at: Vec3; path: Vec3[] }
  /** A flat face. `at`: where the pointer is on it; `boundary`: its rim. */
  | { kind: "face"; at: Vec3; normal: Vec3; triangles: Triangle[]; boundary: Segment[] };

export type ElementDistance = { from: Vec3; to: Vec3; distance: number };

const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const scale = (a: Vec3, s: number): Vec3 => [a[0] * s, a[1] * s, a[2] * s];
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const length = (a: Vec3) => Math.hypot(a[0], a[1], a[2]);
const unit = (a: Vec3): Vec3 => {
  const l = length(a);
  return l > 1e-12 ? scale(a, 1 / l) : [0, 0, 0];
};
/** The sine of the angle under which two directions count as parallel: a little under a degree. */
const PARALLEL = 0.01;
/** Pairs of edges looked at for two faces or an edge and a face; above it the pointer's own point is measured. */
const MAX_PAIRS = 100_000;

type Pair = { from: Vec3; to: Vec3 };
const shorter = (best: Pair | null, from: Vec3, to: Vec3): Pair =>
  best && length(sub(best.to, best.from)) <= length(sub(to, from)) + 1e-9 ? best : { from, to };
const swapped = (pair: Pair): Pair => ({ from: pair.to, to: pair.from });

function closestOnSegment(p: Vec3, a: Vec3, b: Vec3): Vec3 {
  const ab = sub(b, a);
  const l = dot(ab, ab);
  return l > 1e-18 ? add(a, scale(ab, Math.max(0, Math.min(1, dot(sub(p, a), ab) / l)))) : a;
}

/** The closest points of two segments (Ericson, Real-Time Collision Detection 5.1.9). */
function segmentPair(p1: Vec3, q1: Vec3, p2: Vec3, q2: Vec3): Pair {
  const d1 = sub(q1, p1);
  const d2 = sub(q2, p2);
  const r = sub(p1, p2);
  const a = dot(d1, d1);
  const e = dot(d2, d2);
  const f = dot(d2, r);
  const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
  let s = 0;
  let t = 0;
  if (a <= 1e-18) t = e <= 1e-18 ? 0 : clamp01(f / e);
  else {
    const c = dot(d1, r);
    if (e <= 1e-18) s = clamp01(-c / a);
    else {
      const b = dot(d1, d2);
      const denom = a * e - b * b;
      s = denom > 1e-18 ? clamp01((b * f - c * e) / denom) : 0;
      t = (b * s + f) / e;
      if (t < 0) {
        t = 0;
        s = clamp01(-c / a);
      } else if (t > 1) {
        t = 1;
        s = clamp01((b - c) / a);
      }
    }
  }
  return { from: add(p1, scale(d1, s)), to: add(p2, scale(d2, t)) };
}

/** Where a point's foot on the plane of a triangle lies, when it is within the triangle. */
function footInTriangle(p: Vec3, [a, b, c]: Triangle): Vec3 | null {
  const n = unit(cross(sub(b, a), sub(c, a)));
  if (length(n) === 0) return null;
  const foot = sub(p, scale(n, dot(sub(p, a), n)));
  const inside = [[a, b], [b, c], [c, a]].every(([s, e]) => dot(cross(sub(e, s), sub(foot, s)), n) >= -1e-9);
  return inside ? foot : null;
}

/** Where a segment passes through a triangle. */
function segmentThrough(a: Vec3, b: Vec3, triangle: Triangle): Vec3 | null {
  const n = unit(cross(sub(triangle[1], triangle[0]), sub(triangle[2], triangle[0])));
  const da = dot(sub(a, triangle[0]), n);
  const db = dot(sub(b, triangle[0]), n);
  if (da * db > 0 || Math.abs(da - db) < 1e-12) return null;
  const hit = add(a, scale(sub(b, a), da / (da - db)));
  return footInTriangle(hit, triangle) ? hit : null;
}

/** The pieces of a path, the same array each time: what is found for them against a face is kept by it. */
const pathSegments = new WeakMap<Vec3[], Segment[]>();
const segmentsOf = (path: Vec3[]): Segment[] => {
  let segments = pathSegments.get(path);
  if (!segments) pathSegments.set(path, (segments = path.slice(1).map((end, index): Segment => [path[index], end])));
  return segments;
};

function pointToPath(p: Vec3, path: Vec3[]): Vec3 {
  let best: Pair | null = null;
  for (const [a, b] of segmentsOf(path)) best = shorter(best, p, closestOnSegment(p, a, b));
  return best?.to ?? path[0] ?? p;
}

/** The direction of a path that runs straight, else null. */
function straight(path: Vec3[]): Vec3 | null {
  if (path.length < 2) return null;
  const direction = unit(sub(path[path.length - 1], path[0]));
  if (length(direction) === 0) return null;
  return path.every((p) => length(cross(sub(p, path[0]), direction)) <= 1e-3) ? direction : null;
}

const ontoPlane = (p: Vec3, at: Vec3, normal: Vec3): Vec3 => sub(p, scale(normal, dot(sub(p, at), normal)));

/** Found once for the same edges against the same face: the overlay asks again with every frame the view turns. */
const facePairs = new WeakMap<Segment[], WeakMap<Triangle[], Pair | null>>();

function edgesToFace(edges: Segment[], face: Extract<TapeElement, { kind: "face" }>): Pair | null {
  let byFace = facePairs.get(edges);
  if (!byFace) facePairs.set(edges, (byFace = new WeakMap()));
  let found = byFace.get(face.triangles);
  if (found === undefined) byFace.set(face.triangles, (found = findEdgesToFace(edges, face)));
  return found;
}

/** The shortest way from a set of edges to a face: their ends and crossings against its triangles, and edge to rim. */
function findEdgesToFace(edges: Segment[], face: Extract<TapeElement, { kind: "face" }>): Pair | null {
  if (edges.length * (face.triangles.length + face.boundary.length) > MAX_PAIRS) return null;
  let best: Pair | null = null;
  for (const [a, b] of edges) {
    for (const triangle of face.triangles) {
      const through = segmentThrough(a, b, triangle);
      if (through) return { from: through, to: through };
      for (const end of [a, b]) {
        const foot = footInTriangle(end, triangle);
        if (foot) best = shorter(best, end, foot);
      }
    }
    for (const [c, d] of face.boundary) {
      const pair = segmentPair(a, b, c, d);
      best = shorter(best, pair.from, pair.to);
    }
  }
  return best;
}

/**
 * The shortest distance from the first element to the second. Two parallel edges, two parallel faces and an edge
 * parallel to a face have that distance everywhere along them: it is drawn square from where the pointer is on the
 * second. A point against a face is measured to the face's plane, as CAD programs do.
 */
export function distanceBetweenElements(first: TapeElement, second: TapeElement): ElementDistance {
  const pair = pairOf(first, second);
  return { ...pair, distance: length(sub(pair.to, pair.from)) };
}

function pairOf(first: TapeElement, second: TapeElement): Pair {
  if (second.kind === "point") {
    const p = second.at;
    if (first.kind === "point") return { from: first.at, to: p };
    if (first.kind === "line") return { from: pointToPath(p, first.path), to: p };
    return { from: ontoPlane(p, first.at, unit(first.normal)), to: p };
  }
  if (first.kind === "point") return swapped(pairOf(second, first));

  if (first.kind === "line" && second.kind === "line") {
    const a = straight(first.path);
    const b = straight(second.path);
    if (a && b && length(cross(a, b)) <= PARALLEL) {
      return { from: add(first.path[0], scale(a, dot(sub(second.at, first.path[0]), a))), to: second.at };
    }
    let best: Pair | null = null;
    if ((first.path.length - 1) * (second.path.length - 1) <= MAX_PAIRS) {
      for (const [p1, q1] of segmentsOf(first.path)) {
        for (const [p2, q2] of segmentsOf(second.path)) {
          const found = segmentPair(p1, q1, p2, q2);
          best = shorter(best, found.from, found.to);
        }
      }
    }
    return best ?? { from: pointToPath(second.at, first.path), to: second.at };
  }

  if (first.kind === "face" && second.kind === "face") {
    const n1 = unit(first.normal);
    if (length(cross(n1, unit(second.normal))) <= PARALLEL) return { from: ontoPlane(second.at, first.at, n1), to: second.at };
    const there = edgesToFace(first.boundary, second);
    const back = edgesToFace(second.boundary, first);
    if (there && back) return shorter(there, back.to, back.from);
    return { from: ontoPlane(second.at, first.at, n1), to: second.at };
  }

  if (first.kind === "line") return swapped(pairOf(second, first));
  // A face first, an edge second.
  const face = first as Extract<TapeElement, { kind: "face" }>;
  const line = second as Extract<TapeElement, { kind: "line" }>;
  const normal = unit(face.normal);
  const direction = straight(line.path);
  if (direction && Math.abs(dot(direction, normal)) <= PARALLEL) return { from: ontoPlane(line.at, face.at, normal), to: line.at };
  const found = edgesToFace(segmentsOf(line.path), face);
  return found ? swapped(found) : { from: ontoPlane(line.at, face.at, normal), to: line.at };
}

/**
 * The rim of a flat face given as triangles: the edges only one of them uses. Corners closer than a thousandth of a
 * millimetre count as one.
 */
export function triangleRim(triangles: Triangle[]): Segment[] {
  const key = (p: Vec3) => `${Math.round(p[0] * 1000)},${Math.round(p[1] * 1000)},${Math.round(p[2] * 1000)}`;
  const edges = new Map<string, { segment: Segment; uses: number }>();
  for (const [a, b, c] of triangles) {
    for (const [s, e] of [[a, b], [b, c], [c, a]] as Segment[]) {
      const ks = key(s);
      const ke = key(e);
      if (ks === ke) continue;
      const id = ks < ke ? `${ks}|${ke}` : `${ke}|${ks}`;
      const entry = edges.get(id);
      if (entry) entry.uses += 1;
      else edges.set(id, { segment: [s, e], uses: 1 });
    }
  }
  return [...edges.values()].filter((entry) => entry.uses === 1).map((entry) => entry.segment);
}
