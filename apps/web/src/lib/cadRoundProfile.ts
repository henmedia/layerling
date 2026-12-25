import type { OcctKernel, ShapeHandle, SurfaceData, Vec3 } from "occt-wasm";

// What a body of revolution about an upright axis looks like in its section, read from its faces instead of from the
// section the kernel cuts (cadShell.ts, shellByRevolution).

/** How far the axes of the faces may lie apart, in mm, over the height of the body. A mesh made exact is off by a millionth. */
const AXIS_REACH = 1e-5;
/** How far a piece of the section may lie off the face it was cut from, and two of its ends off each other. */
const SECTION_REACH = 1e-4;
/** The same where one of the faces is a spline: the kernel lays such a rounding up to 0.0007 mm out of round. */
const SPLINE_REACH = 1e-3;
/** Below this the section is as clean as the faces are, and is taken as it was cut. */
const CLEAN = 1e-9;

type Point = { x: number; y: number };
/** A face of revolution cut along its axis, x counted from the axis: a line (`normal` of length 1) or a circle. `fitted`: laid through points of a spline. */
type Curve =
  | { kind: "line"; point: Point; normal: Point }
  | { kind: "circle"; center: Point; radius: number; fitted?: true };

/** A piece of the section, x counted from the axis. */
export type SectionPiece = { kind: "line" | "circle"; from: Point; middle: Point; to: Point };

/** `splined`: one of its faces is a spline, as the kernel lays some roundings. */
export type RoundBody = { axis: { x: number; z: number }; curves: Curve[]; reach: number; splined: boolean };

/** Points looked at on a face of another kind: round the axis, and along the profile. */
const ROUND_STEPS = 24;
const PROFILE_STEPS = 8;

/** The line or circle through a row of profile points, or null when they lie on neither. */
function curveThrough(points: readonly Point[]): Curve | null {
  const [a, b, c] = [points[0], points[Math.floor(points.length / 2)], points[points.length - 1]];
  const span = Math.hypot(c.x - a.x, c.y - a.y);
  if (span <= SECTION_REACH) return null;
  const cross = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
  let curve: Curve;
  if (Math.abs(cross) <= SECTION_REACH * span) curve = { kind: "line", point: a, normal: { x: (c.y - a.y) / span, y: (a.x - c.x) / span } };
  else {
    const square = (p: Point) => (p.x - a.x) ** 2 + (p.y - a.y) ** 2;
    const x = (square(b) * (c.y - a.y) - square(c) * (b.y - a.y)) / (2 * cross);
    const y = (square(c) * (b.x - a.x) - square(b) * (c.x - a.x)) / (2 * cross);
    curve = { kind: "circle", center: { x: a.x + x, y: a.y + y }, radius: Math.hypot(x, y), fitted: true };
  }
  return points.every((point) => Math.abs(distance(curve, point)) <= SECTION_REACH) ? curve : null;
}

/**
 * The profile of a face of another kind that runs round the axis, or null when it does not: along one of its two
 * directions every point keeps its distance from the axis and its height. The kernel rounds the rim of a cylinder that
 * leans by a billionth with such a face, a spline instead of a torus.
 */
function sampledProfile(cad: OcctKernel, face: ShapeHandle, axis: { x: number; z: number }): Point[] | null {
  const { uMin, uMax, vMin, vMax } = cad.uvBounds(face);
  if (![uMin, uMax, vMin, vMax].every(Number.isFinite)) return null;
  const at = (u: number, v: number): Point => {
    const p = cad.pointOnSurface(face, uMin + (uMax - uMin) * u, vMin + (vMax - vMin) * v);
    return { x: Math.hypot(p.x - axis.x, p.z - axis.z), y: p.y };
  };
  for (const point of [(round: number, along: number) => at(round, along), (round: number, along: number) => at(along, round)]) {
    const profile: Point[] = [];
    for (let along = 0; along <= PROFILE_STEPS; along += 1) {
      const first = point(0, along / PROFILE_STEPS);
      const mean = { ...first };
      let same = true;
      for (let round = 1; same && round < ROUND_STEPS; round += 1) {
        // Uneven steps, so that nothing that repeats round the face slips through between them.
        const p = point((round + 0.31 * Math.sin(round)) / ROUND_STEPS, along / PROFILE_STEPS);
        same = Math.hypot(p.x - first.x, p.y - first.y) <= SPLINE_REACH;
        mean.x += p.x;
        mean.y += p.y;
      }
      if (!same) break;
      profile.push({ x: mean.x / ROUND_STEPS, y: mean.y / ROUND_STEPS });
    }
    if (profile.length === PROFILE_STEPS + 1) return profile;
  }
  return null;
}

/**
 * The axis and the outlines of the faces of a body of revolution about an upright axis near `middle`, or null when it is
 * not proven to be one. The proof: every face is a plane across one common axis, or a cylinder, cone, sphere or torus
 * round it, or runs round it at every point looked at (`sampledProfile`). Any two such faces meet in circles round that
 * axis only, so the body is the same all round. `span`: the larger of its height and width, over which nothing may lean.
 */
export function roundBody(cad: OcctKernel, solid: ShapeHandle, middle: { x: number; y: number; z: number }, span: number): RoundBody | null {
  const faces = cad.getSubShapes(solid, "face");
  try {
    const surfaces: SurfaceData[] = [];
    const others: ShapeHandle[] = [];
    for (const face of faces) {
      const kind = cad.surfaceType(face);
      if (kind === "plane" || kind === "cylinder" || kind === "cone" || kind === "sphere" || kind === "torus") surfaces.push(cad.surfaceData(face));
      else others.push(face);
    }
    let axis: { x: number; z: number } | null = null;
    const upright = (direction: Vec3) => Math.hypot(direction.x, direction.z) * span <= AXIS_REACH;
    const onAxis = (point: { x: number; z: number }) => {
      axis ??= { x: point.x, z: point.z };
      return Math.hypot(point.x - axis.x, point.z - axis.z) <= AXIS_REACH;
    };
    const curves: Curve[] = [];
    for (const data of surfaces) {
      if (data.kind === "plane") {
        if (!upright(data.normal)) return null;
        curves.push({ kind: "line", point: { x: 0, y: data.location.y }, normal: { x: 0, y: 1 } });
      } else if (data.kind === "cylinder" || data.kind === "cone") {
        if (!upright(data.axis)) return null;
        // Where the axis passes the middle of the body: its own point may lie far off.
        const along = (middle.y - data.location.y) / data.axis.y;
        if (!onAxis({ x: data.location.x + data.axis.x * along, z: data.location.z + data.axis.z * along })) return null;
        const lean = data.kind === "cone" ? data.semiAngle * Math.sign(data.axis.y) : 0;
        const radius = data.kind === "cone" ? data.refRadius : data.radius;
        for (const side of [1, -1]) curves.push({ kind: "line", point: { x: side * radius, y: data.location.y }, normal: { x: side * Math.cos(lean), y: -Math.sin(lean) } });
      } else if (data.kind === "sphere") {
        if (!onAxis(data.location)) return null;
        curves.push({ kind: "circle", center: { x: 0, y: data.location.y }, radius: data.radius });
      } else if (data.kind === "torus") {
        if (!upright(data.axis) || !onAxis(data.location)) return null;
        for (const side of [1, -1]) curves.push({ kind: "circle", center: { x: side * data.majorRadius, y: data.location.y }, radius: data.minorRadius });
      }
    }
    const found = (axis as { x: number; z: number } | null) ?? { x: middle.x, z: middle.z };
    if (Math.hypot(found.x - middle.x, found.z - middle.z) > AXIS_REACH) return null;
    let splined = false;
    for (const face of others) {
      const profile = sampledProfile(cad, face, found);
      if (!profile) return null;
      // A curve of our own turned round is proof as well, but its section stays as it was cut: laid on a circle, its walls
      // would come out a little otherwise than in the designs made before.
      if (cad.surfaceType(face) !== "bspline") continue;
      splined = true;
      for (const side of [1, -1]) {
        const curve = curveThrough(profile.map((point) => ({ x: side * point.x, y: point.y })));
        if (curve) curves.push(curve);
      }
    }
    return { axis: found, curves, reach: splined ? SPLINE_REACH : SECTION_REACH, splined };
  } finally {
    for (const face of faces) cad.release(face);
  }
}

const distance = (curve: Curve, p: Point) => (curve.kind === "line"
  ? (p.x - curve.point.x) * curve.normal.x + (p.y - curve.point.y) * curve.normal.y
  : Math.hypot(p.x - curve.center.x, p.y - curve.center.y) - curve.radius);
const gradient = (curve: Curve, p: Point): Point => {
  if (curve.kind === "line") return curve.normal;
  const length = Math.hypot(p.x - curve.center.x, p.y - curve.center.y) || 1;
  return { x: (p.x - curve.center.x) / length, y: (p.y - curve.center.y) / length };
};
const onto = (curve: Curve, p: Point): Point => {
  const off = distance(curve, p);
  const way = gradient(curve, p);
  return { x: p.x - way.x * off, y: p.y - way.y * off };
};

/** Where two curves meet near p: their crossing, or where one runs into the other without a corner, the point they touch at. */
function meetingPoint(a: Curve, b: Curve, p: Point): Point {
  let at = p;
  for (let step = 0; step < 12; step += 1) {
    const ga = gradient(a, at);
    const gb = gradient(b, at);
    const cross = ga.x * gb.y - ga.y * gb.x;
    if (Math.abs(cross) < 0.02) {
      // Touching: the foot of the circle's middle on the line, or on the line through both middles.
      if (a.kind === "line" && b.kind === "line") return onto(a, p);
      const [circle, other] = a.kind === "circle" ? [a, b] : [b as Extract<Curve, { kind: "circle" }>, a];
      const towards = other.kind === "line" ? other.normal : { x: other.center.x - circle.center.x, y: other.center.y - circle.center.y };
      const length = Math.hypot(towards.x, towards.y);
      if (length < 1e-6) return onto(circle, p);
      const side = Math.sign((p.x - circle.center.x) * towards.x + (p.y - circle.center.y) * towards.y) || 1;
      return onto(other, { x: circle.center.x + (side * circle.radius * towards.x) / length, y: circle.center.y + (side * circle.radius * towards.y) / length });
    }
    const da = distance(a, at);
    const db = distance(b, at);
    if (Math.abs(da) + Math.abs(db) < 1e-13) break;
    at = { x: at.x - (da * gb.y - db * ga.y) / cross, y: at.y - (db * ga.x - da * gb.x) / cross };
  }
  return at;
}

/** A fitted circle moved until it touches both its neighbours, where it runs into both without a corner; else as it is. */
function touchingBoth(circle: Extract<Curve, { kind: "circle" }>, a: Curve, b: Curve, ends: [Point, Point]): Curve {
  const runsOn = (curve: Curve, p: Point) => {
    const [g, h] = [gradient(curve, p), gradient(circle, p)];
    return Math.abs(g.x * h.y - g.y * h.x) < 0.02;
  };
  if (!runsOn(a, ends[0]) || !runsOn(b, ends[1])) return circle;
  const [sideA, sideB] = [Math.sign(distance(a, circle.center)), Math.sign(distance(b, circle.center))];
  let at = circle.center;
  for (let step = 0; step < 12; step += 1) {
    const [ga, gb] = [gradient(a, at), gradient(b, at)];
    const cross = ga.x * gb.y - ga.y * gb.x;
    if (Math.abs(cross) < 0.02) return circle;
    const da = distance(a, at) - sideA * circle.radius;
    const db = distance(b, at) - sideB * circle.radius;
    if (Math.abs(da) + Math.abs(db) < 1e-13) break;
    at = { x: at.x - (da * gb.y - db * ga.y) / cross, y: at.y - (db * ga.x - da * gb.x) / cross };
  }
  return { ...circle, center: at };
}

/**
 * The section of such a body, cut by the plane through its axis facing z, laid exactly along the outlines of its
 * faces, in the same order and direction. On a body rebuilt from a mesh the pieces the kernel cuts miss each other by a
 * millionth, and its 2D offset gives up on them after seconds. Null when they lie clean as they are (unless `always`),
 * or do not follow the faces.
 */
export function cleanSection(cad: OcctKernel, body: RoundBody, edges: readonly ShapeHandle[], always = false): SectionPiece[] | null {
  const flat = (p: Vec3): Point => ({ x: p.x - body.axis.x, y: p.y });
  const pieces: { curve: Curve; ends: [Point, Point]; middle: Point }[] = [];
  for (const edge of edges) {
    const { first, last } = cad.curveParameters(edge);
    const [start, middle, end] = [first, (first + last) / 2, last].map((at) => flat(cad.curvePointAtParam(edge, at)));
    // A piece of no length between two others that miss each other.
    if (Math.hypot(start.x - end.x, start.y - end.y) <= SECTION_REACH && Math.hypot(start.x - middle.x, start.y - middle.y) <= SECTION_REACH) continue;
    let best: { curve: Curve; off: number } | null = null;
    for (const curve of body.curves) {
      const off = Math.max(...[start, middle, end].map((p) => Math.abs(distance(curve, p))));
      if (!best || off < best.off) best = { curve, off };
    }
    if (!best || best.off > body.reach) return null;
    pieces.push({ curve: best.curve, ends: [start, end], middle });
  }
  for (const piece of pieces) {
    if (piece.curve.kind !== "circle" || !piece.curve.fitted) continue;
    const [a, b] = piece.ends.map((end) => pieces.find((other) => other !== piece && other.ends.some((point) => Math.hypot(point.x - end.x, point.y - end.y) <= body.reach)));
    if (a && b) piece.curve = touchingBoth(piece.curve, a.curve, b.curve, piece.ends);
  }
  const ends = pieces.flatMap((piece) => piece.ends.map((point, which) => ({ piece, point, which })));
  const placed = new Map<Point, Point>();
  let moved = pieces.length === edges.length ? 0 : Infinity;
  for (const end of ends) {
    if (placed.has(end.point)) continue;
    const others = ends.filter((other) => other !== end && Math.hypot(other.point.x - end.point.x, other.point.y - end.point.y) <= body.reach);
    if (others.length !== 1 || others[0].piece === end.piece) return null;
    const [other] = others;
    const between = { x: (end.point.x + other.point.x) / 2, y: (end.point.y + other.point.y) / 2 };
    const at = end.piece.curve === other.piece.curve ? onto(end.piece.curve, between) : meetingPoint(end.piece.curve, other.piece.curve, between);
    const off = Math.max(Math.hypot(at.x - end.point.x, at.y - end.point.y), Math.hypot(at.x - other.point.x, at.y - other.point.y));
    if (!(off <= body.reach)) return null;
    moved = Math.max(moved, off);
    placed.set(end.point, at);
    placed.set(other.point, at);
  }
  if (moved <= CLEAN && !always) return null;
  return pieces.map(({ curve, ends: [start, end], middle }) => ({
    kind: curve.kind,
    from: placed.get(start)!,
    middle: onto(curve, middle),
    to: placed.get(end)!,
  }));
}

/** The edges of such pieces in the plane through the axis facing z. */
export const sectionEdges = (cad: OcctKernel, axis: { x: number; z: number }, pieces: readonly SectionPiece[], keep: (handle: ShapeHandle) => ShapeHandle) => pieces.map(({ kind, from, middle, to }) => {
  const [a, b, c] = [from, middle, to].map((p): Vec3 => ({ x: p.x + axis.x, y: p.y, z: axis.z }));
  return keep(kind === "line" ? cad.makeLineEdge(a, c) : cad.makeArcEdge(a, b, c));
});

/**
 * A closed section run on past the open planes at these heights: without its lines there, and with its own mirror image
 * beyond each. Null when that is not one closed outline.
 */
export function mirroredSection(pieces: readonly SectionPiece[], heights: readonly number[]): SectionPiece[] | null {
  const liesAt = (piece: SectionPiece, height: number) => piece.kind === "line" && [piece.from, piece.to].every((p) => Math.abs(p.y - height) <= SECTION_REACH);
  const rest = pieces.filter((piece) => !heights.some((height) => liesAt(piece, height)));
  for (const height of heights) {
    const across = (p: Point): Point => ({ x: p.x, y: 2 * height - p.y });
    rest.push(...pieces.filter((piece) => !liesAt(piece, height)).map((piece) => ({ ...piece, from: across(piece.from), middle: across(piece.middle), to: across(piece.to) })));
  }
  // One piece after the other round the outline, as the kernel's wire wants them.
  const met = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y) <= SECTION_REACH;
  const loop = rest.splice(0, 1);
  while (loop.length > 0 && rest.length > 0) {
    const { to } = loop[loop.length - 1];
    const next = rest.filter((piece) => met(piece.from, to) || met(piece.to, to));
    if (next.length !== 1) return null;
    rest.splice(rest.indexOf(next[0]), 1);
    const [piece] = next;
    loop.push(met(piece.from, to) ? { ...piece, from: to } : { ...piece, from: to, to: piece.from });
  }
  if (loop.length < 3 || !met(loop[0].from, loop[loop.length - 1].to)) return null;
  loop[loop.length - 1] = { ...loop[loop.length - 1], to: loop[0].from };
  return loop;
}
