import type { OcctKernel, ShapeHandle, Vec3 } from "occt-wasm";
import { withSolidHandles, type OwnShape } from "@/lib/cadSolidHandles";
import { isKernelMemoryFault } from "@/lib/kernelFault";
import { mouldingArc, mouldingProfilePoints, type CadMouldingRequest, type MouldingPoint, type MouldingProfile } from "@/lib/mouldingProfile";

export const MOULDING_CURVE_MESSAGE = "A moulding goes along straight edges and arcs of a circle; one of the picked edges is another curve";
export const MOULDING_TOO_LARGE_MESSAGE = "The moulding is too large for the picked edges: its corners would run into each other";
export const MOULDING_FAILED_MESSAGE = "The moulding cannot be built along these edges";

/** Two edges bend by less than this (the cosine) where they carry on smoothly. */
const SMOOTH = Math.cos(1e-3);
/** How many times its own size a mitre may stretch the profile: in a sharper corner it would run out into a long spike. */
const LONGEST_MITRE = 6;
/** The least sine of the angle between the two faces at which the profile follows the other one; flatter it would be stretched too far. */
const FLATTEST_EDGE = 0.3;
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
type Frame = { point: Vec3; out: Vec3; away: Vec3 };
/** The profile in the plane where two runs meet, as `out` and `away` of a frame, and that plane's normal, pointing into the run. */
type Mitre = { out: Vec3; away: Vec3; normal: Vec3 };
/** `along` leads from this end into the edge. */
type End = Frame & { along: Vec3; joined: Run | null; mitre: Mitre | null };
/** `leans`: the profile does not stand square, here or in a run joined to this one. */
type Run = { ends: [End, End]; round: { centre: Vec3; axis: Vec3; angle: number } | null; closed: boolean; leans: boolean };

/** An edge to lay the moulding along, with the faces that meet there. */
export type MouldingEdge = { edge: ShapeHandle; faces: ShapeHandle[] };

/**
 * The wall of an edge: of its two faces the more upright one, so a cornice hangs under the edge of a roof and a skirting
 * board stands on the floor, and of two alike the larger one, the wall round a window and not its reveal.
 */
function wallFirst(cad: OcctKernel, faces: ShapeHandle[], middle: Vec3, otherFace: boolean) {
  if (faces.length !== 2) throw new Error(MOULDING_FAILED_MESSAGE);
  const lean = faces.map((face) => Math.abs(normalAt(cad, face, middle).y));
  const first = Math.abs(lean[0] - lean[1]) > 0.02 ? lean[0] < lean[1] : cad.getSurfaceArea(faces[0]) >= cad.getSurfaceArea(faces[1]);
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

function runAlong(cad: OcctKernel, { edge, faces }: MouldingEdge, otherFace: boolean, own: OwnShape): Run {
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
  const [wall, other] = wallFirst(cad, faces, middle.point, otherFace);
  const frameAt = ({ point, tangent }: { point: Vec3; tangent: Vec3 }, fallback?: Vec3): Frame => {
    const out = normalAt(cad, wall, point, fallback);
    return { point, out, away: unit(cross(out, tangent)) };
  };
  // Which of the two ways along the wall leads onto it, felt a hair beside the middle of the edge.
  const hair = Math.min(1e-2, length / 100, curve.kind === "circle" ? curve.radius / 100 : Infinity);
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
  if (straight || curve.kind !== "circle") return { ends, round: null, closed: false, leans };
  const axis = unit(cross(add(start.point, curve.center, -1), start.tangent));
  const closed = distance(start.point, finish.point) < 1e-6 * Math.max(1, curve.radius);
  return { ends, round: { centre: curve.center, axis, angle: closed ? 2 * Math.PI : length / curve.radius }, closed, leans };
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
  for (const end of run.ends) if (end.mitre) solid = own(cad.common(solid, own(cad.halfSpace(end.point, end.mitre.normal))));
  return solid;
}

/**
 * The runs as one body. The kernel now and then breaks one that is sound when they are joined another way: all at once,
 * else one after the other. Faces that go on in one plane become one, where that leaves the body sound.
 */
function joinedParts(cad: OcctKernel, parts: ShapeHandle[], own: OwnShape): ShapeHandle {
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
 * A moulding along the picked edges (Discussion #3106): the profile drawn along each straight edge and turned round each
 * arc, mitred where two of them meet, as an exact body of its own; `openCorners` counts the corners where the profiles
 * do not meet and the runs end square instead.
 */
export function mouldingSolid(cad: OcctKernel, edges: MouldingEdge[], { profile, otherFace }: CadMouldingRequest): { solid: ShapeHandle; openCorners: number } {
  if (edges.length === 0) throw new Error(MOULDING_FAILED_MESSAGE);
  let openCorners = 0;
  const solid = withSolidHandles(cad, (own) => {
    const points = mouldingProfilePoints(profile);
    const runs = edges.map((edge) => runAlong(cad, edge, otherFace, own));
    openCorners = joinRuns(runs, points);
    const parts = runs.map((run) => runSolid(cad, run, profile, points, own));
    const body = parts.length > 1 ? joinedParts(cad, parts, own) : parts[0];
    const solids = cad.isSolid(body) ? [body] : cad.getSubShapes(body, "solid").map(own);
    if (solids.length === 0 || !cad.isValid(body) || !(cad.getVolume(body) > 0)) throw new Error(MOULDING_FAILED_MESSAGE);
    return solids.length === 1 ? solids[0] : own(cad.makeCompound(solids));
  });
  return { solid, openCorners };
}
