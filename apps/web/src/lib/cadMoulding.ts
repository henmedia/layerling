import type { OcctKernel, ShapeHandle, Vec3 } from "occt-wasm";
import { withSolidHandles, type OwnShape } from "@/lib/cadSolidHandles";
import { isKernelMemoryFault } from "@/lib/kernelFault";
import { mouldingArc, mouldingProfilePoints, type CadMouldingRequest, type MouldingPoint, type MouldingProfile } from "@/lib/mouldingProfile";

export const MOULDING_CURVE_MESSAGE = "A moulding goes along straight edges and arcs of a circle; one of the picked edges is another curve";
export const MOULDING_TOO_LARGE_MESSAGE = "The moulding is too large for the picked edges: its corners would run into each other";
export const GUTTER_EDGE_MESSAGE = "A roof gutter hangs along level edges where a roof ends; one of the picked edges is none";
export const MOULDING_FAILED_MESSAGE = "The moulding cannot be built along these edges";

/** Two edges bend by less than this (the cosine) where they carry on smoothly. */
const SMOOTH = Math.cos(1e-3);
/** How many times its own size a mitre may stretch the profile: in a sharper corner it would run out into a long spike. */
const LONGEST_MITRE = 6;
/** The least sine of the angle between the two faces at which the profile follows the other one; flatter it would be stretched too far. */
const FLATTEST_EDGE = 0.3;
/** A face that looks up less than this (the height of its normal) is no roof but a wall or the underside of one. */
const LEAST_ROOF = 0.15;
/** How far two profiles may miss each other in the plane of their mitre, mm. */
const MITRE_GAP = 2e-3;

const dot = (a: Vec3, b: Vec3) => a.x * b.x + a.y * b.y + a.z * b.z;
const cross = (a: Vec3, b: Vec3): Vec3 => ({ x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x });
const add = (a: Vec3, b: Vec3, scale = 1): Vec3 => ({ x: a.x + b.x * scale, y: a.y + b.y * scale, z: a.z + b.z * scale });
const scaled = (a: Vec3, scale: number): Vec3 => ({ x: a.x * scale, y: a.y * scale, z: a.z * scale });
const distance = (a: Vec3, b: Vec3) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
const unit = (a: Vec3): Vec3 => scaled(a, 1 / (Math.hypot(a.x, a.y, a.z) || 1));

/**
 * Where the profile stands at a point of the edge: a point (p, q) of it lies at point + p * out + q * away. Where the
 * two faces stand square, out of the wall and along it. Elsewhere the two lean, so that q stays the distance from the
 * other face: the top of a moulding under a sloping roof goes on in the roof's slope. That is also what makes corners
 * meet: two edges at a corner share a face, and a point as far from both walls and from that face is one point.
 */
export type Frame = { point: Vec3; out: Vec3; away: Vec3 };
/** The profile in the plane where two runs meet, as `out` and `away` of a frame, and that plane's normal, pointing into the run. */
type Mitre = { out: Vec3; away: Vec3; normal: Vec3 };
/** `along` leads from this end into the edge. */
export type End = Frame & { along: Vec3; joined: Run | null; mitre: Mitre | null };
/** `leans`: the profile does not stand square, here or in a run joined to this one. */
export type Run = { ends: [End, End]; round: { centre: Vec3; axis: Vec3; angle: number } | null; closed: boolean; leans: boolean };

/** An edge to lay the moulding along, with the faces that meet there. */
export type MouldingEdge = { edge: ShapeHandle; faces: ShapeHandle[] };
/** For each picked edge, how many of them hang together with it on each of its faces. */
type PickedEdges = Map<ShapeHandle, Map<ShapeHandle, number>>;

/** A name for a spot or a measure, the same for all within a hair. The grid is shifted, so that no round number lies on its border. */
const gridKey = (values: number[]) => values.map((x) => Math.round(x * 1e3 + 0.137)).join();

/** A name for the line or circle an edge lies on: the pieces a seam in the wall cuts an edge into share it. */
function curveKey(cad: OcctKernel, edge: ShapeHandle, start: Vec3, finish: Vec3) {
  const curve = cad.curveData(edge);
  if (curve.kind === "circle") return `circle ${gridKey([curve.center.x, curve.center.y, curve.center.z, curve.radius])}`;
  const chord = distance(start, finish);
  if (chord < 1e-6 || (curve.kind !== "line" && Math.abs(cad.curveLength(edge) - chord) > 1e-4 * Math.max(1, chord))) return `edge ${edge}`;
  const way = scaled(add(finish, start, -1), 1 / chord);
  const dir = [way.x, way.y, way.z].find((x) => Math.abs(x) > 1e-3)! < 0 ? scaled(way, -1) : way;
  const foot = add(start, dir, -dot(start, dir));
  return `line ${gridKey([dir.x, dir.y, dir.z, foot.x, foot.y, foot.z])}`;
}

/**
 * Counts the picked edges that hang together on a face. Only those can leave a corner open between them: the rims on both
 * sides of a hole do not touch, nor does a window touch the outline of its wall. Pieces of one line or circle count as one.
 */
function pickedTogether(cad: OcctKernel, edges: MouldingEdge[]): PickedEdges {
  type Entry = { edge: ShapeHandle; curve: string; ends: string[] };
  const onFace = new Map<ShapeHandle, Entry[]>();
  for (const { edge, faces } of edges) {
    const { first, last } = cad.curveParameters(edge);
    const [start, finish] = [first, last].map((param) => cad.curvePointAtParam(edge, param));
    const entry = { edge, curve: curveKey(cad, edge, start, finish), ends: [start, finish].map(({ x, y, z }) => gridKey([x, y, z])) };
    for (const face of new Set(faces)) {
      const there = onFace.get(face);
      if (there) there.push(entry);
      else onFace.set(face, [entry]);
    }
  }
  const together: PickedEdges = new Map(edges.map(({ edge }) => [edge, new Map()]));
  for (const [face, entries] of onFace) {
    const atCorner = new Map<string, Entry[]>();
    for (const entry of entries) for (const end of entry.ends) atCorner.set(end, atCorner.get(end) ?? []).get(end)!.push(entry);
    const seen = new Set<Entry>();
    for (const start of entries) {
      if (seen.has(start)) continue;
      seen.add(start);
      const chain = [start];
      for (const one of chain) {
        for (const two of one.ends.flatMap((end) => atCorner.get(end) ?? [])) {
          if (seen.has(two)) continue;
          seen.add(two);
          chain.push(two);
        }
      }
      const count = new Set(chain.map(({ curve }) => curve)).size;
      for (const { edge } of chain) together.get(edge)?.set(face, count);
    }
  }
  return together;
}

/**
 * The wall of an edge: of its two faces the more upright one, so a cornice hangs under the edge of a roof and a skirting
 * board stands on the floor. Of two alike it is the one where more picked edges hang together with this one, so that a wall
 * picked as a whole keeps its frame to itself (Discussion #3152), and then the larger one, the wall round a window and
 * not its reveal.
 */
function wallFirst(cad: OcctKernel, faces: ShapeHandle[], together: Map<ShapeHandle, number> | undefined, middle: Vec3, otherFace: boolean) {
  if (faces.length !== 2) throw new Error(MOULDING_FAILED_MESSAGE);
  const lean = faces.map((face) => Math.abs(normalAt(cad, face, middle).y));
  const [one, two] = faces.map((face) => together?.get(face) ?? 0);
  const first = Math.abs(lean[0] - lean[1]) > 0.02 ? lean[0] < lean[1]
    : one !== two ? one > two : cad.getSurfaceArea(faces[0]) >= cad.getSurfaceArea(faces[1]);
  return first === otherFace ? [faces[1], faces[0]] : faces;
}

function rawNormalAt(cad: OcctKernel, face: ShapeHandle, point: Vec3): Vec3 {
  const { u, v } = cad.uvFromPoint(face, point);
  return cad.surfaceNormal(face, u, v);
}

function normalAt(cad: OcctKernel, face: ShapeHandle, point: Vec3, fallback?: Vec3): Vec3 {
  const n = rawNormalAt(cad, face, point);
  const len = Math.hypot(n.x, n.y, n.z);
  if (len > 1e-6) return scaled(n, 1 / len);
  if (fallback) {
    const fn = rawNormalAt(cad, face, fallback);
    const flen = Math.hypot(fn.x, fn.y, fn.z);
    if (flen > 1e-6) return scaled(fn, 1 / flen);
  }
  return { x: 0, y: 0, z: 0 };
}

/**
 * How a gutter would hang at an edge (Discussion #3130): `out` leads away from the roof, level, and `uphill` tells whether
 * the roof rises from the edge, 0 on a flat one. Null where no roof ends: the edge is not level, no face beside it looks
 * up, or a wall goes on above it.
 */
export function roofEdge(cad: OcctKernel, faces: ShapeHandle[], point: Vec3, tangent: Vec3, hair: number, own: OwnShape): { out: Vec3; uphill: number; roof: Vec3 } | null {
  if (faces.length !== 2 || Math.abs(tangent.y) > 1e-5) return null;
  const normals = faces.map((face) => normalAt(cad, face, point));
  const top = normals[0].y >= normals[1].y ? 0 : 1, roof = normals[top], under = normals[1 - top];
  if (roof.y < LEAST_ROOF || under.y > LEAST_ROOF) return null;
  // Which way the roof lies, felt a hair beside the edge.
  const way = unit(cross(roof, tangent));
  const [there, back] = [hair, -hair].map((step) => {
    const spot = add(point, way, step);
    return cad.distanceBetween(faces[top], own(cad.makeVertex(spot.x, spot.y, spot.z)));
  });
  const onto = there <= back ? way : scaled(way, -1);
  if (dot(onto, under) > -1e-6) return null;
  return { out: unit({ x: -onto.x, y: 0, z: -onto.z }), uphill: onto.y, roof };
}

function runAlong(cad: OcctKernel, { edge, faces }: MouldingEdge, picked: PickedEdges, otherFace: boolean, level: boolean, own: OwnShape): Run {
  const curve = cad.curveData(edge);
  const { first, last } = cad.curveParameters(edge);
  const at = (share: number) => {
    const param = first + (last - first) * share;
    return { point: cad.curvePointAtParam(edge, param), tangent: unit(cad.curveTangent(edge, param)) };
  };
  const [start, middle, finish] = [at(0), at(0.5), at(1)];
  const length = cad.curveLength(edge);
  const chord = distance(start.point, finish.point);
  // A non-uniformly resized body turns straight edges into degree-1 splines; treat only a truly straight curve as a line.
  const straight = curve.kind === "line" || (
    curve.kind !== "circle"
    && chord > 1e-6
    && Math.abs(length - chord) < 1e-4 * Math.max(1, length)
    && (() => {
      const dir = scaled(add(finish.point, start.point, -1), 1 / chord);
      return [start, at(0.25), middle, at(0.75), finish].every(({ point, tangent }) => {
        const off = add(point, start.point, -1);
        const perp = add(off, dir, -dot(off, dir));
        return Math.hypot(perp.x, perp.y, perp.z) < 1e-5 * Math.max(1, length) && dot(tangent, dir) > SMOOTH;
      });
    })()
  );
  if (!straight && curve.kind !== "circle") throw new Error(MOULDING_CURVE_MESSAGE);
  const round = (ends: Run["ends"], leans: boolean): Run => {
    if (straight || curve.kind !== "circle") return { ends, round: null, closed: false, leans };
    const axis = unit(cross(add(start.point, curve.center, -1), start.tangent));
    const closed = distance(start.point, finish.point) < 1e-6 * Math.max(1, curve.radius);
    return { ends, round: { centre: curve.center, axis, angle: closed ? 2 * Math.PI : length / curve.radius }, closed, leans };
  };
  const hair = Math.min(1e-2, length / 100, curve.kind === "circle" ? curve.radius / 100 : Infinity);
  if (level) {
    const roof = [start, finish].every(({ tangent }) => Math.abs(tangent.y) < 1e-5) ? roofEdge(cad, faces, middle.point, middle.tangent, hair, own) : null;
    if (!roof) throw new Error(GUTTER_EDGE_MESSAGE);
    const sideOf = (tangent: Vec3) => unit(cross({ x: 0, y: 1, z: 0 }, tangent));
    const sign = Math.sign(dot(sideOf(middle.tangent), roof.out));
    const end = ({ point, tangent }: typeof start, along: 1 | -1): End => ({ point, out: scaled(sideOf(tangent), sign), away: { x: 0, y: -1, z: 0 }, along: scaled(tangent, along), joined: null, mitre: null });
    return round([end(start, 1), end(finish, -1)], false);
  }
  const [wall, other] = wallFirst(cad, faces, picked.get(edge), middle.point, otherFace);
  const frameAt = ({ point, tangent }: { point: Vec3; tangent: Vec3 }, fallback?: Vec3): Frame => {
    const out = normalAt(cad, wall, point, fallback);
    return { point, out, away: unit(cross(out, tangent)) };
  };
  // Which of the two ways along the wall leads onto it, felt a hair beside the middle of the edge.
  const sideways = frameAt(middle).away;
  const [there, back] = [hair, -hair].map((step) => {
    const spot = add(middle.point, sideways, step);
    return cad.distanceBetween(wall, own(cad.makeVertex(spot.x, spot.y, spot.z)));
  });
  let leans = false;
  const leaning = ({ point, out, away }: Frame, fallback?: Vec3): Frame => {
    const along = there <= back ? away : scaled(away, -1);
    const facing = normalAt(cad, other, point, fallback);
    const reach = Math.abs(dot(facing, along)), slope = (-Math.sign(dot(facing, along)) * dot(facing, out)) / reach;
    if (reach < FLATTEST_EDGE || Math.abs(slope) < 1e-7) return { point, out, away: along };
    leans = true;
    return { point, out: add(out, along, slope), away: scaled(along, 1 / reach) };
  };
  const end = (spot: typeof start, sign: 1 | -1, fallback: Vec3): End => ({ ...leaning(frameAt(spot, fallback), fallback), along: scaled(spot.tangent, sign), joined: null, mitre: null });
  const ends: Run["ends"] = [end(start, 1, at(0.01).point), end(finish, -1, at(0.99).point)];
  return round(ends, leans);
}

const placed = (frame: Frame, [p, q]: MouldingPoint) => add(add(frame.point, frame.out, p), frame.away, q);

/** Where the lines through `one` along `a` and through `two` along `b` meet, or null where they pass each other. */
function meeting(one: Vec3, a: Vec3, two: Vec3, b: Vec3, gap: number): Vec3 | null {
  const square = cross(a, b), size = dot(square, square), apart = add(two, one, -1);
  const [first, second] = [add(one, a, dot(cross(apart, b), square) / size), add(two, b, dot(cross(apart, a), square) / size)];
  return distance(first, second) < gap ? first : null;
}

/**
 * How two runs that end in the same spot can be joined: smoothly on (null), in the plane where their profiles meet, or
 * not at all (false), such as where an arc bends away from a straight edge.
 */
function jointOf(one: End, oneRound: boolean, two: End, twoRound: boolean, points: MouldingPoint[]): Omit<Mitre, "normal"> | null | false {
  if (-dot(one.along, two.along) > SMOOTH) return points.every((point) => distance(placed(one, point), placed(two, point)) < MITRE_GAP) ? null : false;
  if (oneRound || twoRound) return false;
  // Both profiles are laid out by two vectors each, so where those two meet, every point does.
  const reach = Math.max(...points.map(([p, q]) => Math.hypot(p, q)), 1);
  const [out, away] = [meeting(one.out, one.along, two.out, two.along, MITRE_GAP / reach), meeting(one.away, one.along, two.away, two.along, MITRE_GAP / reach)];
  if (!out || !away) return false;
  return [out, away].every((side) => Math.hypot(side.x, side.y, side.z) < LONGEST_MITRE) ? { out, away } : false;
}

/** Joins the runs' ends where they meet; answers how many corners stay open because the profiles do not meet there. */
function joinRuns(runs: Run[], points: MouldingPoint[]) {
  const near = 1e-4;
  const ends = runs.flatMap((run) => (run.closed ? [] : run.ends.map((end) => ({ end, run }))));
  const corners: (typeof ends)[] = [];
  for (const entry of ends) {
    const corner = corners.find(([other]) => distance(other.end.point, entry.end.point) < near);
    if (corner) corner.push(entry);
    else corners.push([entry]);
  }
  let open = 0;
  for (const corner of corners) {
    for (let i = 0; i < corner.length; i += 1) {
      for (let j = i + 1; j < corner.length && !corner[i].end.joined; j += 1) {
        const [one, two] = [corner[i], corner[j]];
        if (two.end.joined || one.run === two.run) continue;
        const joint = jointOf(one.end, Boolean(one.run.round), two.end, Boolean(two.run.round), points);
        if (joint === false) continue;
        if (joint) {
          const crossJoint = cross(joint.out, joint.away);
          const crossLen = Math.hypot(crossJoint.x, crossJoint.y, crossJoint.z);
          const square = scaled(crossJoint, 1 / (crossLen || 1));
          const signOne = Math.sign(dot(square, one.end.along));
          const signTwo = Math.sign(dot(square, two.end.along));
          if (!(crossLen > 1e-6) || !signOne || !signTwo) continue;
          one.end.mitre = { ...joint, normal: scaled(square, signOne) };
          two.end.mitre = { ...joint, normal: scaled(square, signTwo) };
        }
        one.end.joined = two.run;
        two.end.joined = one.run;
      }
    }
    if (corner.length > 1 && corner.some(({ end }) => !end.joined)) open += 1;
  }
  // Runs that are joined share the section between them, so they are made in the same way.
  for (let again = true; again; ) {
    again = false;
    for (const run of runs) {
      if (run.leans || !run.ends.some((end) => end.joined?.leans)) continue;
      run.leans = again = true;
    }
  }
  return open;
}

/**
 * The edges of the profile. Where it leans its circles are ellipses, which the kernel gets as the rational curves they are:
 * a leaning arc has the weights of the upright one.
 */
function profileEdges(cad: OcctKernel, frame: Frame, profile: MouldingProfile, leans: boolean, own: OwnShape, backwards = false) {
  const spot = (point: MouldingPoint) => placed(frame, point);
  const sides = profile.sides.map((side, index) => ({ side, from: index === 0 ? profile.start : profile.sides[index - 1].to }));
  return (backwards ? [...sides].reverse() : sides).flatMap(({ side, from }) => {
    const [begin, stop] = backwards ? [side.to, from] : [from, side.to];
    if (side.kind === "line") return [own(cad.makeLineEdge(spot(begin), spot(stop)))];
    if (!leans) return [own(cad.makeArcEdge(spot(begin), spot(side.via), spot(stop)))];
    const { centre, radius, begin: angle, turn } = mouldingArc(from, side.via, side.to);
    const at = (share: number, far = 1): MouldingPoint => [centre[0] + radius * far * Math.cos(angle + turn * share), centre[1] + radius * far * Math.sin(angle + turn * share)];
    const weight = Math.cos(turn / 4);
    // In two halves: the middle point of a half circle would lie endlessly far away.
    const halves = [[from, at(0.25, 1 / weight), side.via], [side.via, at(0.75, 1 / weight), side.to]];
    return (backwards ? [...halves].reverse().map((half) => [...half].reverse()) : halves).map((half) => (
      own(cad.makeBSplineEdge(half.flatMap((point) => { const { x, y, z } = spot(point as MouldingPoint); return [x, y, z]; }), [1, weight, 1], [0, 1], [3, 3], 2))
    ));
  });
}

const areaOf = (points: MouldingPoint[]) => points.reduce((sum, [p, q], index) => {
  const [p2, q2] = points[(index + 1) % points.length];
  return sum + (p * q2 - p2 * q) / 2;
}, 0);

/** Exact signed area and first moments of a profile with straight lines and circular arcs. */
function profileMoments(profile: MouldingProfile) {
  let area = 0, mp = 0, mq = 0;
  let from = profile.start;
  for (const side of profile.sides) {
    const to = side.to;
    const cross2 = from[0] * to[1] - to[0] * from[1];
    area += cross2 / 2;
    mp += ((from[0] + to[0]) * cross2) / 6;
    mq += ((from[1] + to[1]) * cross2) / 6;
    if (side.kind === "arc") {
      const { centre, radius, begin, turn } = mouldingArc(from, side.via, to);
      const seg = 0.5 * radius * radius * (turn - Math.sin(turn));
      const arm = (2 / 3) * radius ** 3 * Math.sin(turn / 2) ** 3;
      const mid = begin + turn / 2;
      area += seg;
      mp += seg * centre[0] + arm * Math.cos(mid);
      mq += seg * centre[1] + arm * Math.sin(mid);
    }
    from = to;
  }
  return { area, mp, mq };
}

/** The profile as a flat face, facing `way`: a face looking back would come out as a body turned inside out. */
function profileFace(cad: OcctKernel, frame: Frame, profile: MouldingProfile, points: MouldingPoint[], leans: boolean, way: Vec3, own: OwnShape) {
  return own(cad.makeFace(own(cad.makeWire(profileEdges(cad, frame, profile, leans, own, areaOf(points) * dot(cross(frame.out, frame.away), way) < 0)))));
}

/**
 * A leaning run straight from its one end's section to the other's, face by face. A prism cut off in the mitres would do
 * as well, but where an ellipse is cut the kernel lays a free curve through the corner, and thousands of slivers beside
 * it; and its own loft turns a section over that lies steeply to the edge, and gives back an empty body.
 */
function leaningSolid(cad: OcctKernel, run: Run, profile: MouldingProfile, points: MouldingPoint[], own: OwnShape): ShapeHandle {
  const sections = run.ends.map((end) => ({ ...end, ...end.mitre }));
  // The first section faces away from the run, and the kernel turns the other faces after it.
  const inward = areaOf(points) * dot(cross(sections[0].out, sections[0].away), sections[0].along) > 0;
  // Between two mitres that lean far apart the kernel takes the end of a side for its beginning. Interpolated sections
  // stay strictly on the straight ruling lines between both mitres so they never fold behind a steep mitre.
  const corners = [profile.start, ...profile.sides.flatMap((side) => (side.kind === "arc" ? [side.via, side.to] : [side.to]))];
  const chordsOf = (section: Frame) => corners.slice(1).map((corner, index) => unit(add(placed(section, corner), placed(section, corners[index]), -1)));
  const betweenFrames = (first: Frame, second: Frame): Frame => ({
    point: scaled(add(first.point, second.point), 0.5),
    out: scaled(add(first.out, second.out), 0.5),
    away: scaled(add(first.away, second.away), 0.5),
  });
  const span = (first: Frame, firstChords: Vec3[], second: Frame, secondChords: Vec3[], depth = 0): Frame[] => {
    if (depth >= 3 || !firstChords.some((chord, index) => dot(chord, secondChords[index]) < 0.2)) return [];
    const mid = betweenFrames(first, second);
    const midChords = chordsOf(mid);
    return [...span(first, firstChords, mid, midChords, depth + 1), mid, ...span(mid, midChords, second, secondChords, depth + 1)];
  };
  const middle = span(sections[0], chordsOf(sections[0]), sections[1], chordsOf(sections[1]));
  const rows = [sections[0], ...middle, sections[1]].map((section) => profileEdges(cad, section, profile, true, own, inward));
  const sides = rows[0].map((_, index) => own(cad.loft(rows.map((edges) => own(cad.makeWire([edges[index]]))), false, true)));
  const caps = [rows[0], rows[rows.length - 1]].map((edges) => own(cad.makeFace(own(cad.makeWire(edges)))));
  const solid = own(cad.sewAndSolidify([...caps, ...sides.flatMap((side) => cad.getSubShapes(side, "face").map(own))], 1e-5));
  // As large as the section is, times the way between the two: a side the kernel turned over would show here.
  const { area, mp, mq } = profileMoments(profile);
  const along = run.ends[0].along;
  const reach0 = dot(add(sections[1].point, sections[0].point, -1), along);
  const reachP = dot(add(sections[1].out, sections[0].out, -1), along);
  const reachQ = dot(add(sections[1].away, sections[0].away, -1), along);
  const across = dot(cross(sections[0].out, sections[0].away), along) * (area * reach0 + mp * reachP + mq * reachQ);
  if (!(Math.abs(across) > 0) || Math.abs(cad.getVolume(solid) / Math.abs(across) - 1) > 0.02) throw new Error(MOULDING_FAILED_MESSAGE);
  return solid;
}

function runSolid(cad: OcctKernel, run: Run, profile: MouldingProfile, points: MouldingPoint[], own: OwnShape): ShapeHandle {
  const [start, finish] = run.ends;
  if (run.round) {
    const { centre, axis, angle } = run.round;
    const from = add(start.point, centre, -1);
    const outward = unit(from);
    // A profile that reaches over the middle of the arc would be turned through itself.
    if (points.some((point) => dot(add(placed(start, point), centre, -1), outward) < 1e-3)) throw new Error(MOULDING_TOO_LARGE_MESSAGE);
    return own(cad.revolve(profileFace(cad, start, profile, points, run.leans, start.along, own), { point: centre, direction: axis }, angle));
  }
  const length = distance(start.point, finish.point);
  const along = start.along;
  // How far along the edge each point of the profile starts and stops; past each other the two corners overlap.
  const offset = (end: End, point: MouldingPoint) => (end.mitre ? dot(add(placed({ ...end, ...end.mitre }, point), placed(end, point), -1), end.along) : 0);
  const [from, to] = [start, finish].map((end) => points.map((point) => offset(end, point)));
  if (points.some((_, index) => from[index] + to[index] > length - 1e-4)) throw new Error(MOULDING_TOO_LARGE_MESSAGE);
  if (run.leans) return leaningSolid(cad, run, profile, points, own);
  const before = Math.max(0, -Math.min(...from)) + (start.mitre ? 1 : 0);
  const after = Math.max(0, -Math.min(...to)) + (finish.mitre ? 1 : 0);
  const foot = { ...start, point: add(start.point, along, -before) };
  const reach = scaled(along, before + length + after);
  let solid = own(cad.extrude(profileFace(cad, foot, profile, points, false, along, own), reach.x, reach.y, reach.z));
  if (start.mitre && finish.mitre) {
    // Cutting both mitres in one cutAll call avoids a second full boolean pass on the extruded prism.
    try {
      const trimmed = own(cad.cutAll(solid, [
        own(cad.halfSpace(start.point, scaled(start.mitre.normal, -1))),
        own(cad.halfSpace(finish.point, scaled(finish.mitre.normal, -1))),
      ]));
      if (cad.subShapeCount(trimmed, "solid") === 1) return trimmed;
    } catch (error) {
      if (isKernelMemoryFault(error)) throw error;
    }
  }
  for (const end of run.ends) if (end.mitre) solid = own(cad.common(solid, own(cad.halfSpace(end.point, end.mitre.normal))));
  return solid;
}

/** Exact analytical volume of a straight (mitred or square) run using profileMoments; null for curved runs. */
function straightRunVolume(run: Run, moments: ReturnType<typeof profileMoments>): number | null {
  if (run.round) return null;
  const s0 = { ...run.ends[0], ...run.ends[0].mitre };
  const s1 = { ...run.ends[1], ...run.ends[1].mitre };
  const along = run.ends[0].along;
  const reach0 = dot(add(s1.point, s0.point, -1), along);
  const reachP = dot(add(s1.out, s0.out, -1), along);
  const reachQ = dot(add(s1.away, s0.away, -1), along);
  const across = dot(cross(s0.out, s0.away), along) * (moments.area * reach0 + moments.mp * reachP + moments.mq * reachQ);
  return Math.abs(across);
}

const MAX_MOULDING_RUN_CACHE = 256;
const MAX_MOULDING_RUN_CACHE_BYTES = 16 * 1024 * 1024;
type CachedRunEntry = { brep: string; volume: number | null };
const mouldingRunCache = new Map<string, CachedRunEntry>();
let mouldingRunCacheBytes = 0;

/** Clears cached per-run moulding BREP strings (called when a modifier session closes). */
export function clearMouldingRunCache() {
  mouldingRunCache.clear();
  mouldingRunCacheBytes = 0;
}

const vecKey = (v: Vec3) => `${v.x},${v.y},${v.z}`;
const endKey = (end: End) =>
  `${vecKey(end.point)};${vecKey(end.out)};${vecKey(end.away)};${vecKey(end.along)};${end.mitre ? `${vecKey(end.mitre.out)};${vecKey(end.mitre.away)};${vecKey(end.mitre.normal)}` : ""}`;

function runCacheKey(profileKey: string, run: Run): string {
  const round = run.round ? `${vecKey(run.round.centre)};${vecKey(run.round.axis)};${run.round.angle}` : "";
  return `${profileKey}|${run.leans ? 1 : 0}|${run.closed ? 1 : 0}|${round}|${endKey(run.ends[0])}|${endKey(run.ends[1])}`;
}

function cachedRunSolid(
  cad: OcctKernel,
  run: Run,
  profile: MouldingProfile,
  profileKey: string,
  points: MouldingPoint[],
  moments: ReturnType<typeof profileMoments>,
  own: OwnShape,
): { solid: ShapeHandle; volume: number | null } {
  const key = runCacheKey(profileKey, run);
  const hit = mouldingRunCache.get(key);
  if (hit !== undefined) {
    mouldingRunCache.delete(key);
    mouldingRunCache.set(key, hit);
    try {
      return { solid: own(cad.fromBREP(hit.brep)), volume: hit.volume };
    } catch (error) {
      if (isKernelMemoryFault(error)) throw error;
      mouldingRunCache.delete(key);
      mouldingRunCacheBytes -= hit.brep.length;
    }
  }
  const built = runSolid(cad, run, profile, points, own);
  const volume = straightRunVolume(run, moments);
  try {
    const brep = cad.toBREP(built);
    if (brep.length <= MAX_MOULDING_RUN_CACHE_BYTES / 2) {
      mouldingRunCache.set(key, { brep, volume });
      mouldingRunCacheBytes += brep.length;
      while (mouldingRunCache.size > MAX_MOULDING_RUN_CACHE || (mouldingRunCache.size > 1 && mouldingRunCacheBytes > MAX_MOULDING_RUN_CACHE_BYTES)) {
        const oldest = mouldingRunCache.entries().next().value;
        if (!oldest) break;
        mouldingRunCache.delete(oldest[0]);
        mouldingRunCacheBytes -= oldest[1].brep.length;
      }
    }
  } catch (error) {
    if (isKernelMemoryFault(error)) throw error;
  }
  return { solid: built, volume };
}

type Box3 = { xmin: number; ymin: number; zmin: number; xmax: number; ymax: number; zmax: number };
const boxesOverlap = (a: Box3, b: Box3, tol = 1e-3) =>
  a.xmin <= b.xmax + tol && a.xmax >= b.xmin - tol
  && a.ymin <= b.ymax + tol && a.ymax >= b.ymin - tol
  && a.zmin <= b.zmax + tol && a.zmax >= b.zmin - tol;

/**
 * The runs as one body. The kernel now and then breaks one that is sound when they are joined another way: all at once,
 * else one after the other. Faces that go on in one plane become one, where that leaves the body sound.
 */
function fuseParts(cad: OcctKernel, parts: ShapeHandle[], own: OwnShape): ShapeHandle {
  for (const join of [() => own(cad.fuseAll(parts)), () => parts.reduce((body, part) => own(cad.fuse(body, part)))]) {
    try {
      const joined = join(), plain = own(cad.simplify(joined));
      if (cad.isValid(plain)) return plain;
      if (cad.isValid(joined)) return joined;
    } catch (error) {
      if (isKernelMemoryFault(error)) throw error;
    }
  }
  throw new Error(MOULDING_FAILED_MESSAGE);
}

/**
 * Joins a connected chain or loop of mitred/smooth runs by sewing their outer faces (dropping the matching internal joint
 * cap faces), avoiding an O(N^2) 3D boolean fuse across dozens of coplanar mitres. Falls back to null whenever non-adjacent
 * runs overlap or sewing does not preserve exact solid validity and volume.
 */
function trySewComponent(
  cad: OcctKernel,
  comp: number[],
  runs: Run[],
  parts: ShapeHandle[],
  boxes: Box3[],
  volumes: (number | null)[],
  own: OwnShape,
): ShapeHandle | null {
  for (let a = 0; a < comp.length; a += 1) {
    const i = comp[a];
    const runI = runs[i];
    for (let b = a + 1; b < comp.length; b += 1) {
      const j = comp[b];
      const runJ = runs[j];
      const adjacent = runI.ends[0].joined === runJ || runI.ends[1].joined === runJ;
      // A mitre parts two neighbours, but an arc of more than half a turn can come round into the very run it is joined to.
      if (adjacent && [runI, runJ].some((run) => run.round && run.round.angle > Math.PI + 1e-6)) return null;
      if (!adjacent && boxesOverlap(boxes[i], boxes[j]) && cad.distanceBetween(parts[i], parts[j]) < 1e-3) return null;
    }
  }
  const outerFaces: ShapeHandle[] = [];
  let expectedVolume = 0;
  for (const idx of comp) {
    const run = runs[idx];
    const vol = volumes[idx] ?? (volumes[idx] = cad.getVolume(parts[idx]));
    expectedVolume += vol;
    const jointPlanes = run.ends
      .filter((end) => end.joined !== null)
      .map((end) => ({ point: end.point, normal: end.mitre ? end.mitre.normal : end.along }));
    const faces = cad.getSubShapes(parts[idx], "face").map(own);
    let dropped = 0;
    for (const face of faces) {
      let internal = false;
      if (jointPlanes.length && cad.surfaceType(face) === "plane") {
        // A plane has constant normal everywhere, and any vertex lies on it; avoids expensive numerical surface integration.
        const rawN = cad.surfaceNormal(face, 0, 0);
        const lenN = Math.hypot(rawN.x, rawN.y, rawN.z);
        if (lenN > 1e-6) {
          const fn = scaled(rawN, 1 / lenN);
          for (const plane of jointPlanes) {
            if (Math.abs(dot(fn, plane.normal)) <= 1 - 1e-4) continue;
            const verts = cad.getSubShapes(face, "vertex").map(own);
            if (!verts.length) continue;
            const pt = cad.vertexPosition(verts[0]);
            if (Math.abs(dot(add(pt, plane.point, -1), plane.normal)) < 1e-3) {
              internal = true;
              break;
            }
          }
        }
      }
      if (internal) dropped += 1;
      else outerFaces.push(face);
    }
    if (dropped !== jointPlanes.length) return null;
  }
  if (!outerFaces.length || !(expectedVolume > 0)) return null;
  try {
    const sewn = own(cad.sewAndSolidify(outerFaces, 1e-4));
    const sewnSolids = cad.isSolid(sewn) ? [sewn] : cad.getSubShapes(sewn, "solid").map(own);
    if (sewnSolids.length !== 1) return null;
    const solid = sewnSolids[0];
    const plain = own(cad.simplify(solid));
    if (cad.isValid(plain) && Math.abs(cad.getVolume(plain) / expectedVolume - 1) <= 1e-4) return plain;
    if (cad.isValid(solid) && Math.abs(cad.getVolume(solid) / expectedVolume - 1) <= 1e-4) return solid;
    return null;
  } catch (error) {
    if (isKernelMemoryFault(error)) throw error;
    return null;
  }
}

function joinedParts(cad: OcctKernel, runs: Run[], parts: ShapeHandle[], volumes: (number | null)[], own: OwnShape): { body: ShapeHandle; validated: boolean } {
  const indexOf = new Map<Run, number>(runs.map((run, index) => [run, index]));
  const visited = new Uint8Array(runs.length);
  const components: number[][] = [];
  for (let i = 0; i < runs.length; i += 1) {
    if (visited[i]) continue;
    const comp: number[] = [];
    const stack = [i];
    visited[i] = 1;
    while (stack.length) {
      const cur = stack.pop()!;
      comp.push(cur);
      for (const end of runs[cur].ends) {
        if (!end.joined) continue;
        const next = indexOf.get(end.joined);
        if (next !== undefined && !visited[next]) {
          visited[next] = 1;
          stack.push(next);
        }
      }
    }
    // In the order they were picked: the kernel's fuse can fail in one order and not in another.
    components.push(comp.sort((a, b) => a - b));
  }
  const boxes = parts.map((part) => cad.getBoundingBox(part));
  let allSewnValidated = true;
  const compSolids = components.map((comp) => {
    if (comp.length === 1) {
      allSewnValidated = false;
      return parts[comp[0]];
    }
    const sewn = trySewComponent(cad, comp, runs, parts, boxes, volumes, own);
    if (sewn !== null) return sewn;
    allSewnValidated = false;
    return fuseParts(cad, comp.map((idx) => parts[idx]), own);
  });
  if (compSolids.length === 1) return { body: compSolids[0], validated: allSewnValidated };
  const compBoxes = compSolids.map((solid) => cad.getBoundingBox(solid));
  let anyOverlap = false;
  for (let a = 0; a < compBoxes.length && !anyOverlap; a += 1) {
    for (let b = a + 1; b < compBoxes.length; b += 1) {
      if (boxesOverlap(compBoxes[a], compBoxes[b]) && cad.distanceBetween(compSolids[a], compSolids[b]) < 1e-3) {
        anyOverlap = true;
        break;
      }
    }
  }
  return anyOverlap ? { body: fuseParts(cad, compSolids, own), validated: false } : { body: own(cad.makeCompound(compSolids)), validated: allSewnValidated };
}

const turned = (v: Vec3, axis: Vec3, angle: number): Vec3 => add(add(scaled(v, Math.cos(angle)), cross(axis, v), Math.sin(angle)), axis, dot(axis, v) * (1 - Math.cos(angle)));

/** The place `way` mm along a run from one of its ends. */
export function alongRun(run: Run, from: 0 | 1, way: number): End {
  const end = run.ends[from];
  if (!run.round) return { ...end, point: add(end.point, end.along, way) };
  const { centre, axis } = run.round;
  const arm = add(end.point, centre, -1), angle = ((from === 0 ? 1 : -1) * way) / Math.hypot(arm.x, arm.y, arm.z);
  return { ...end, point: add(centre, turned(arm, axis, angle)), out: turned(end.out, axis, angle), away: turned(end.away, axis, angle), along: turned(end.along, axis, angle) };
}
export const runLength = ({ ends: [start, finish], round }: Run) => (round ? round.angle * distance(start.point, round.centre) : distance(start.point, finish.point));

/** Takes `trim` mm off every end that no other run goes on from. */
function trimmedRuns(runs: Run[], trim: number) {
  for (const run of runs) {
    const loose = ([0, 1] as const).filter((from) => !run.closed && !run.ends[from].joined);
    const length = runLength(run);
    if (length - loose.length * trim < 1e-3) throw new Error(MOULDING_TOO_LARGE_MESSAGE);
    const moved = loose.map((from) => alongRun(run, from, trim));
    loose.forEach((from, index) => { run.ends[from] = moved[index]; });
    if (run.round && loose.length) run.round = { ...run.round, angle: (run.round.angle * (length - loose.length * trim)) / length };
  }
}

/**
 * A moulding along the picked edges (Discussion #3106): the profile drawn along each straight edge and turned round each
 * arc, mitred where two of them meet, as an exact body of its own; `openCorners` counts the corners where the profiles
 * do not meet and the runs end square instead. `level` keeps the profile upright under any roof, as a gutter hangs
 * (Discussion #3130), and `trim` shortens the loose ends.
 */
export function mouldingSolid(cad: OcctKernel, edges: MouldingEdge[], { profile, otherFace, level = false, trim = 0 }: CadMouldingRequest): { solid: ShapeHandle; openCorners: number; runs: Run[] } {
  if (edges.length === 0) throw new Error(MOULDING_FAILED_MESSAGE);
  let openCorners = 0;
  let runs: Run[] = [];
  const solid = withSolidHandles(cad, (own) => {
    const points = mouldingProfilePoints(profile);
    const moments = profileMoments(profile);
    const profileKey = JSON.stringify(profile);
    const picked = pickedTogether(cad, edges);
    runs = edges.map((edge) => runAlong(cad, edge, picked, otherFace, level, own));
    openCorners = joinRuns(runs, points);
    if (trim) trimmedRuns(runs, trim);
    const built = runs.map((run) => cachedRunSolid(cad, run, profile, profileKey, points, moments, own));
    const parts = built.map((entry) => entry.solid);
    const volumes = built.map((entry) => entry.volume);
    const joined = () => {
      try {
        return joinedParts(cad, runs, parts, volumes, own);
      } catch (error) {
        if (isKernelMemoryFault(error)) throw error;
        // Run by run it did not work out: all of them at once may still.
        return { body: fuseParts(cad, parts, own), validated: false };
      }
    };
    const { body, validated } = parts.length > 1 ? joined() : { body: parts[0], validated: false };
    const solids = cad.isSolid(body) ? [body] : cad.getSubShapes(body, "solid").map(own);
    if (solids.length === 0 || (!validated && (!cad.isValid(body) || !(cad.getVolume(body) > 0)))) throw new Error(MOULDING_FAILED_MESSAGE);
    return solids.length === 1 ? solids[0] : own(cad.makeCompound(solids));
  });
  return { solid, openCorners, runs };
}
