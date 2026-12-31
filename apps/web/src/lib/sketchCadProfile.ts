import { isConstructionSegment } from "@/lib/sketchConstruction";
import { NESTING_SAGITTA, nestOutlines, outlineContainers, polygonInside, reachesOut, type PlanePoint } from "@/lib/sketchContainment";
import { walkClosesRing } from "@/lib/sketchRingClosed";
import type { SketchPoint, SketchProfile, SketchSegment } from "@/types/layerling";

export type OrderedCadSketchStep = { segment: SketchSegment; from: SketchPoint; to: SketchPoint };
export type OrderedCadSketchPath = { id: string; points: SketchPoint[]; steps: OrderedCadSketchStep[]; closed: boolean };
export type CadSketchRegion = { outer: OrderedCadSketchPath; holes: OrderedCadSketchPath[] };

/** A straight side shorter than this has no length: the kernel refuses to make an edge of it, in mm. */
const EMPTY_SIDE = 1e-4;

/**
 * The sketch without sides of no length - a point dragged onto its neighbour, a curve drawn together to a spot - whose two ends become one point, so
 * the outline stays closed and the kernel is never asked for an edge it cannot make (it answered
 * "makeLineEdge: construction failed").
 */
function withoutEmptySides(profile: SketchProfile, pointById = sketchPointsById(profile)): SketchProfile {
  const mergedInto = new Map<string, string>();
  const kept = (id: string) => {
    let at = id;
    while (mergedInto.has(at)) at = mergedInto.get(at)!;
    return at;
  };
  const dropped = new Set<string>();
  const near = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z) <= EMPTY_SIDE;
  for (const segment of profile.segments) {
    if (isConstructionSegment(segment)) continue;
    const from = kept(segment.startId);
    const to = kept(segment.endId);
    const a = pointById.get(from);
    const b = pointById.get(to);
    if (!a || !b || !near(a, b)) continue;
    // A curve drawn together to nothing - its ends and both its handles on one spot - is no edge either (round 31);
    // one whose handles reach out is a loop and stays. A curve without both handles is built as a line.
    if ((segment.kind ?? "line") !== "line") {
      const first = pointById.get(segment.startId)?.handleOut;
      const second = pointById.get(segment.endId)?.handleIn;
      if (first && second && !(near(first, a) && near(second, a))) continue;
    }
    dropped.add(segment.id);
    if (from !== to) mergedInto.set(to, from);
  }
  if (!dropped.size) return profile;
  const segments = profile.segments.filter((segment) => !dropped.has(segment.id)).map((segment) => ({ ...segment, startId: kept(segment.startId), endId: kept(segment.endId) }));
  // A curve reads the handle out of the point it starts at and the handle in of the point it ends at, and a point
  // has one of each. A curve at a point that went reads them from the point that stayed now, so they are handed over.
  type Slot = "handleIn" | "handleOut";
  const curved = (segment: SketchSegment) => (segment.kind ?? "line") !== "line";
  const handles = new Map<string, Partial<Record<Slot, SketchPoint["handleIn"]>>>();
  const taken = new Set<string>();
  const give = (id: string, slot: Slot, handle: SketchPoint["handleIn"]) => {
    taken.add(`${slot}/${id}`);
    handles.set(id, { ...handles.get(id), [slot]: handle });
  };
  const handleOf = (id: string, slot: Slot) => {
    const given = handles.get(id);
    return given && slot in given ? given[slot] : pointById.get(id)?.[slot];
  };
  const moved: Array<{ segment: SketchSegment; end: "startId" | "endId"; handle: SketchPoint["handleIn"] }> = [];
  profile.segments.forEach((drawn) => {
    if (dropped.has(drawn.id) || !curved(drawn)) return;
    if (mergedInto.has(drawn.startId)) moved.push({ segment: drawn, end: "startId", handle: pointById.get(drawn.startId)?.handleOut });
    else taken.add(`handleOut/${drawn.startId}`);
    if (mergedInto.has(drawn.endId)) moved.push({ segment: drawn, end: "endId", handle: pointById.get(drawn.endId)?.handleIn });
    else taken.add(`handleIn/${drawn.endId}`);
  });
  const turnedRound: typeof moved = [];
  for (const entry of moved) {
    const slot: Slot = entry.end === "startId" ? "handleOut" : "handleIn";
    const id = kept(entry.segment[entry.end]);
    if (taken.has(`${slot}/${id}`)) turnedRound.push(entry);
    else give(id, slot, entry.handle);
  }
  // Two curves drawn away from the two points, or towards them, both want the same handle of the one point left.
  // The second is turned round where that is free: it then reads the point's other handle, and the other of its far end.
  for (const entry of turnedRound) {
    const segment = segments.find((candidate) => candidate.id === entry.segment.id);
    const farEnd = entry.end === "startId" ? "endId" : "startId";
    if (!segment || mergedInto.has(entry.segment[farEnd]) || segment.startId === segment.endId) continue;
    const slot: Slot = entry.end === "startId" ? "handleIn" : "handleOut";
    const farSlot: Slot = entry.end === "startId" ? "handleOut" : "handleIn";
    const here = segment[entry.end];
    const far = segment[farEnd];
    if (taken.has(`${slot}/${here}`) || taken.has(`${farSlot}/${far}`)) continue;
    give(far, farSlot, handleOf(far, entry.end === "startId" ? "handleIn" : "handleOut"));
    give(here, slot, entry.handle);
    segment.startId = entry.end === "startId" ? far : here;
    segment.endId = entry.end === "startId" ? here : far;
  }
  return {
    ...profile,
    points: profile.points.filter((point) => !mergedInto.has(point.id)).map((point) => (handles.has(point.id) ? { ...point, ...handles.get(point.id) } : point)),
    segments,
  };
}

/** What the sides of a sketch with junctions are: closed loops, loose lines, and junctions no loop can be told from. */
export type SketchJunctions = {
  /** Loops that are plainly outlines: every point on them has two of their sides. Each a list of segment ids. */
  loops: string[][];
  /** Sides on no loop: ends that stick out, and lines between two loops. */
  loose: Set<string>;
  /** Points where three or more sides meet in a way that leaves it open which of them are the outline. */
  ambiguous: string[];
};

/**
 * Sorts the sides of a sketch where three or more meet somewhere (reported by Making Layers): the sketch is cut into
 * the parts that hang together by more than one point. Such a part that is a plain ring is an outline, also where it
 * shares one point with another, like a figure eight. A part of one side is a loose line. Any other part - two corners
 * of a rectangle joined by a second way round, say - could be read as several outlines, so its junctions are
 * ambiguous.
 */
export function sketchJunctions(sides: ReadonlyArray<Pick<SketchSegment, "id" | "startId" | "endId">>): SketchJunctions {
  const at = new Map<string, number[]>();
  sides.forEach((side, index) => {
    for (const end of [side.startId, side.endId]) {
      const list = at.get(end);
      if (list) list.push(index);
      else at.set(end, [index]);
    }
  });
  const found: SketchJunctions = { loops: [], loose: new Set(), ambiguous: [] };
  const ambiguous = new Set<string>();
  const order = new Map<string, number>();
  const low = new Map<string, number>();
  const stack: number[] = [];
  const used = new Array<boolean>(sides.length).fill(false);
  const take = (block: number[]) => {
    if (block.length === 1) {
      found.loose.add(sides[block[0]].id);
      return;
    }
    const degree = new Map<string, number>();
    for (const index of block) {
      for (const end of [sides[index].startId, sides[index].endId]) degree.set(end, (degree.get(end) ?? 0) + 1);
    }
    const junctions = [...degree].filter(([, count]) => count > 2).map(([point]) => point);
    if (junctions.length) junctions.forEach((point) => ambiguous.add(point));
    else found.loops.push(block.map((index) => sides[index].id));
  };
  // Tarjan's search for the parts held together by more than one point, without recursion: a traced drawing is long.
  for (const root of at.keys()) {
    if (order.has(root)) continue;
    order.set(root, order.size);
    low.set(root, order.get(root)!);
    const walk: Array<{ point: string; via: number; next: number }> = [{ point: root, via: -1, next: 0 }];
    while (walk.length) {
      const here = walk[walk.length - 1];
      const index = at.get(here.point)![here.next];
      if (index !== undefined) {
        here.next += 1;
        if (used[index]) continue;
        used[index] = true;
        const side = sides[index];
        const there = side.startId === here.point ? side.endId : side.startId;
        stack.push(index);
        if (!order.has(there)) {
          order.set(there, order.size);
          low.set(there, order.get(there)!);
          walk.push({ point: there, via: index, next: 0 });
        } else {
          low.set(here.point, Math.min(low.get(here.point)!, order.get(there)!));
        }
        continue;
      }
      walk.pop();
      const parent = walk[walk.length - 1];
      if (!parent) continue;
      low.set(parent.point, Math.min(low.get(parent.point)!, low.get(here.point)!));
      if (low.get(here.point)! >= order.get(parent.point)!) take(stack.splice(stack.lastIndexOf(here.via)));
    }
  }
  found.ambiguous = [...ambiguous];
  return found;
}

/** The sides an outline can be made of: not construction lines, with two ends that are points of the sketch. */
function outlineSides(profile: SketchProfile) {
  const ids = new Set(profile.points.map((point) => point.id));
  return profile.segments.filter((segment) => !isConstructionSegment(segment) && segment.startId !== segment.endId && ids.has(segment.startId) && ids.has(segment.endId));
}

type Cubic2D = {
  p0: { x: number; z: number };
  p1: { x: number; z: number };
  p2: { x: number; z: number };
  p3: { x: number; z: number };
};

function evalCubicAndDeriv(curve: Cubic2D, t: number) {
  const u = 1 - t;
  const x = u ** 3 * curve.p0.x + 3 * u ** 2 * t * curve.p1.x + 3 * u * t ** 2 * curve.p2.x + t ** 3 * curve.p3.x;
  const z = u ** 3 * curve.p0.z + 3 * u ** 2 * t * curve.p1.z + 3 * u * t ** 2 * curve.p2.z + t ** 3 * curve.p3.z;
  const dx = 3 * u ** 2 * (curve.p1.x - curve.p0.x) + 6 * u * t * (curve.p2.x - curve.p1.x) + 3 * t ** 2 * (curve.p3.x - curve.p2.x);
  const dz = 3 * u ** 2 * (curve.p1.z - curve.p0.z) + 6 * u * t * (curve.p2.z - curve.p1.z) + 3 * t ** 2 * (curve.p3.z - curve.p2.z);
  return { x, z, dx, dz };
}

type CrossingSubEdge = {
  stepIndex: number;
  t0: number;
  t1: number;
  ax: number;
  az: number;
  bx: number;
  bz: number;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  curve: Cubic2D | null;
  lineStart: { x: number; z: number };
  lineEnd: { x: number; z: number };
};

function evalSubEdgeHost(edge: CrossingSubEdge, t: number) {
  if (edge.curve) return evalCubicAndDeriv(edge.curve, t);
  const dx = edge.lineEnd.x - edge.lineStart.x;
  const dz = edge.lineEnd.z - edge.lineStart.z;
  return { x: edge.lineStart.x + t * dx, z: edge.lineStart.z + t * dz, dx, dz };
}

function verifyCurveCrossing(
  e1: CrossingSubEdge,
  e2: CrossingSubEdge,
  uInit: number,
  vInit: number,
  stepCount: number,
): { x: number; z: number } | null {
  let s = e1.t0 + uInit * (e1.t1 - e1.t0);
  let t = e2.t0 + vInit * (e2.t1 - e2.t0);
  for (let iter = 0; iter < 12; iter += 1) {
    const p1 = evalSubEdgeHost(e1, s);
    const p2 = evalSubEdgeHost(e2, t);
    const fx = p1.x - p2.x;
    const fz = p1.z - p2.z;
    if (Math.hypot(fx, fz) < 1e-7) break;
    // Jacobian of F(s, t) = C1(s) - C2(t): [[p1.dx, -p2.dx], [p1.dz, -p2.dz]]
    const det = -p1.dx * p2.dz + p1.dz * p2.dx;
    if (Math.abs(det) < 1e-12) return null;
    const ds = (-p2.dz * fx + p2.dx * fz) / det;
    const dt = (-p1.dz * fx + p1.dx * fz) / det;
    s = Math.max(0, Math.min(1, s - ds));
    t = Math.max(0, Math.min(1, t - dt));
  }
  const p1 = evalSubEdgeHost(e1, s);
  const p2 = evalSubEdgeHost(e2, t);
  if (Math.hypot(p1.x - p2.x, p1.z - p2.z) > 1e-5) return null;
  // Require strict transverse intersection (ignore tangent touches and shared endpoints).
  const len1 = Math.hypot(p1.dx, p1.dz);
  const len2 = Math.hypot(p2.dx, p2.dz);
  if (len1 < 1e-9 || len2 < 1e-9) return null;
  if (Math.abs(p1.dx * p2.dz - p1.dz * p2.dx) <= 1e-5 * len1 * len2) return null;
  if (e1.stepIndex === e2.stepIndex) {
    if (Math.abs(s - t) <= 1e-3) return null;
  } else {
    const eps = 1e-4;
    if (s <= eps || s >= 1 - eps || t <= eps || t >= 1 - eps) {
      // Check whether this is merely a shared vertex between steps (e.g. pinched corner-touching hole).
      const d1 = Math.min(Math.hypot(p1.x - e1.lineStart.x, p1.z - e1.lineStart.z), Math.hypot(p1.x - e1.lineEnd.x, p1.z - e1.lineEnd.z));
      const d2 = Math.min(Math.hypot(p2.x - e2.lineStart.x, p2.z - e2.lineStart.z), Math.hypot(p2.x - e2.lineEnd.x, p2.z - e2.lineEnd.z));
      if (d1 < 1e-4 || d2 < 1e-4) return null;
      const diff = Math.abs(e1.stepIndex - e2.stepIndex);
      if (diff === 1 || diff === stepCount - 1) return null;
    }
  }
  return { x: (p1.x + p2.x) / 2, z: (p1.z + p2.z) / 2 };
}

/**
 * Finds strict transverse self-crossings within a single closed outline (pentagram, bowtie, looped
 * or crossing Bezier). Shared vertices (such as a hole touching its outline at a corner) and
 * tangent touches are never reported.
 */
export function pathSelfCrossings(path: OrderedCadSketchPath): Array<{ x: number; z: number }> {
  if (!path.closed || path.steps.length === 0) return [];
  const edges: CrossingSubEdge[] = [];
  const stepCount = path.steps.length;
  for (let stepIndex = 0; stepIndex < stepCount; stepIndex += 1) {
    const { segment, from, to } = path.steps[stepIndex];
    const forward = segment.startId === from.id;
    const first = forward ? from.handleOut : from.handleIn;
    const second = forward ? to.handleIn : to.handleOut;
    if ((segment.kind ?? "line") === "line" || !first || !second) {
      edges.push({
        stepIndex,
        t0: 0,
        t1: 1,
        ax: from.x,
        az: from.z,
        bx: to.x,
        bz: to.z,
        minX: Math.min(from.x, to.x),
        maxX: Math.max(from.x, to.x),
        minZ: Math.min(from.z, to.z),
        maxZ: Math.max(from.z, to.z),
        curve: null,
        lineStart: from,
        lineEnd: to,
      });
      continue;
    }
    const curve: Cubic2D = { p0: from, p1: first, p2: second, p3: to };
    const sagitta = 0.75 * Math.max(
      Math.hypot(from.x - 2 * first.x + second.x, from.z - 2 * first.z + second.z),
      Math.hypot(first.x - 2 * second.x + to.x, first.z - 2 * second.z + to.z),
    );
    const count = Math.min(128, Math.max(24, Math.ceil(Math.sqrt(sagitta / NESTING_SAGITTA)) || 24));
    let prev = { x: from.x, z: from.z };
    for (let k = 1; k <= count; k += 1) {
      const t0 = (k - 1) / count;
      const t1 = k / count;
      const next = k === count ? { x: to.x, z: to.z } : evalCubicAndDeriv(curve, t1);
      edges.push({
        stepIndex,
        t0,
        t1,
        ax: prev.x,
        az: prev.z,
        bx: next.x,
        bz: next.z,
        minX: Math.min(prev.x, next.x),
        maxX: Math.max(prev.x, next.x),
        minZ: Math.min(prev.z, next.z),
        maxZ: Math.max(prev.z, next.z),
        curve,
        lineStart: from,
        lineEnd: to,
      });
      prev = next;
    }
  }
  const m = edges.length;
  if (m < 4) return [];
  const order = Array.from({ length: m }, (_, i) => i).sort((a, b) => edges[a].minX - edges[b].minX);
  const found: Array<{ x: number; z: number }> = [];
  const pushPoint = (point: { x: number; z: number }) => {
    if (found.length >= 24) return;
    if (found.some((existing) => Math.hypot(existing.x - point.x, existing.z - point.z) < 0.05)) return;
    found.push(point);
  };
  for (let p = 0; p < m && found.length < 24; p += 1) {
    const i = order[p];
    const e1 = edges[i];
    for (let q = p + 1; q < m && found.length < 24; q += 1) {
      const j = order[q];
      const e2 = edges[j];
      if (e2.minX > e1.maxX) break;
      const diff = Math.abs(i - j);
      if (diff <= 1 || diff === m - 1) continue;
      if (e2.minZ > e1.maxZ || e1.minZ > e2.maxZ) continue;
      const dx1 = e1.bx - e1.ax;
      const dz1 = e1.bz - e1.az;
      const dx2 = e2.bx - e2.ax;
      const dz2 = e2.bz - e2.az;
      const len1 = Math.hypot(dx1, dz1);
      const len2 = Math.hypot(dx2, dz2);
      if (len1 < 1e-9 || len2 < 1e-9) continue;
      const det = dx1 * dz2 - dz1 * dx2;
      if (Math.abs(det) <= 1e-8 * len1 * len2) continue;
      const rx = e2.ax - e1.ax;
      const rz = e2.az - e1.az;
      const u = (rx * dz2 - rz * dx2) / det;
      const v = (rx * dz1 - rz * dx1) / det;
      if (!(u > 0 && u < 1 && v > 0 && v < 1)) continue;
      if (e1.curve || e2.curve) {
        const verified = verifyCurveCrossing(e1, e2, u, v, stepCount);
        if (verified) pushPoint(verified);
      } else {
        const x = e1.ax + u * dx1;
        const z = e1.az + u * dz1;
        // Strict interior crossing away from all four vertices (so pinched corner-touching wires stay allowed).
        const clearance = 1e-4;
        if (Math.hypot(x - e1.ax, z - e1.az) > clearance
          && Math.hypot(x - e1.bx, z - e1.bz) > clearance
          && Math.hypot(x - e2.ax, z - e2.az) > clearance
          && Math.hypot(x - e2.bx, z - e2.bz) > clearance) {
          pushPoint({ x, z });
        }
      }
    }
  }
  return found;
}

/**
 * What finishing a sketch would not take as drawn: the points where it cannot tell the outline (the sketch is not
 * built then), any spot where a single closed outline crosses itself, and how many lines lie on no closed outline and
 * would be left out of the body.
 */
export function sketchFinishProblems(
  profile: SketchProfile,
  options?: { checkCrossings?: boolean },
): { ambiguous: SketchPoint[]; leftOut: number; crossings?: Array<{ x: number; z: number }> } {
  const checkCrossings = options?.checkCrossings ?? true;
  const clean = withoutEmptySides(profile);
  const plain = walkSketchPaths(clean, clean.segments);
  const collectCrossings = (paths: readonly OrderedCadSketchPath[]) => {
    if (!checkCrossings) return [];
    const spots: Array<{ x: number; z: number }> = [];
    for (const path of paths) {
      if (!path.closed) continue;
      for (const spot of pathSelfCrossings(path)) {
        if (spots.length >= 24) break;
        if (!spots.some((existing) => Math.hypot(existing.x - spot.x, existing.z - spot.z) < 0.05)) spots.push(spot);
      }
    }
    return spots;
  };
  if (takesEverySide(plain)) {
    const crossings = checkCrossings ? collectCrossings(splitNonNestedPinchedPaths(clean, plain)) : [];
    return crossings.length ? { ambiguous: [], leftOut: 0, crossings } : { ambiguous: [], leftOut: 0 };
  }
  const junctions = sketchJunctions(outlineSides(clean));
  if (junctions.ambiguous.length) {
    const marked = new Set(junctions.ambiguous);
    return { ambiguous: clean.points.filter((point) => marked.has(point.id)), leftOut: 0 };
  }
  const paths = orderedCadSketchPaths(clean);
  const crossings = collectCrossings(paths);
  // Only lines beside a closed outline count as left out; a sketch with none says so by itself.
  const leftOut = paths.some((path) => path.closed) ? paths.filter((path) => !path.closed).reduce((sum, path) => sum + path.steps.length, 0) : 0;
  return crossings.length ? { ambiguous: [], leftOut, crossings } : { ambiguous: [], leftOut };
}

/** Whether a walked path visits every point at most once (no figure-8 pinch). */
function isSimplePath(path: OrderedCadSketchPath) {
  const seen = new Set<string>();
  for (const point of path.points) {
    if (seen.has(point.id)) return false;
    seen.add(point.id);
  }
  return true;
}

/** Whether the plain walk put every line on a closed outline, so nothing goes missing. */
function takesEverySide(paths: OrderedCadSketchPath[]) {
  return paths.every((path) => path.closed);
}

type PathPoly = { path: OrderedCadSketchPath; polygon: Array<{ x: number; z: number }>; area: number; box: OutlineBox };

function pathPoly(path: OrderedCadSketchPath): PathPoly {
  const polygon = sampledPath(path);
  return { path, polygon, area: Math.abs(signedArea(polygon)), box: outlineBox(polygon) };
}

function polyContains(outer: PathPoly, inner: PathPoly) {
  return outer.area > inner.area && boxWithin(inner.box, outer.box) && polygonInside(inner.polygon, outer.polygon);
}

const TOUCH_DIST_SQ = 1e-8;

function distanceToSegmentSquared(point: { x: number; z: number }, a: { x: number; z: number }, b: { x: number; z: number }) {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const lengthSquared = dx * dx + dz * dz;
  const amount = lengthSquared > 0 ? Math.max(0, Math.min(1, ((point.x - a.x) * dx + (point.z - a.z) * dz) / lengthSquared)) : 0;
  return (point.x - (a.x + dx * amount)) ** 2 + (point.z - (a.z + dz * amount)) ** 2;
}

function segmentsTouchOrCross(
  a1: { x: number; z: number },
  a2: { x: number; z: number },
  b1: { x: number; z: number },
  b2: { x: number; z: number },
) {
  if (distanceToSegmentSquared(a1, b1, b2) < TOUCH_DIST_SQ
    || distanceToSegmentSquared(a2, b1, b2) < TOUCH_DIST_SQ
    || distanceToSegmentSquared(b1, a1, a2) < TOUCH_DIST_SQ
    || distanceToSegmentSquared(b2, a1, a2) < TOUCH_DIST_SQ) {
    return true;
  }
  const cross = (p: { x: number; z: number }, q: { x: number; z: number }, r: { x: number; z: number }) => (q.x - p.x) * (r.z - p.z) - (q.z - p.z) * (r.x - p.x);
  const o1 = cross(a1, a2, b1);
  const o2 = cross(a1, a2, b2);
  const o3 = cross(b1, b2, a1);
  const o4 = cross(b1, b2, a2);
  return ((o1 > 0 && o2 < 0) || (o1 < 0 && o2 > 0)) && ((o3 > 0 && o4 < 0) || (o3 < 0 && o4 > 0));
}

export function polygonsTouchOrCross(
  a: { polygon: ReadonlyArray<{ x: number; z: number }>; box: OutlineBox },
  b: { polygon: ReadonlyArray<{ x: number; z: number }>; box: OutlineBox },
) {
  const slack = 1e-4;
  if (a.box.maxX < b.box.minX - slack || b.box.maxX < a.box.minX - slack
    || a.box.maxZ < b.box.minZ - slack || b.box.maxZ < a.box.minZ - slack) return false;
  for (let i = 0, pi = a.polygon.length - 1; i < a.polygon.length; pi = i, i += 1) {
    const a1 = a.polygon[pi];
    const a2 = a.polygon[i];
    const aMinX = Math.min(a1.x, a2.x) - slack;
    const aMaxX = Math.max(a1.x, a2.x) + slack;
    const aMinZ = Math.min(a1.z, a2.z) - slack;
    const aMaxZ = Math.max(a1.z, a2.z) + slack;
    for (let j = 0, pj = b.polygon.length - 1; j < b.polygon.length; pj = j, j += 1) {
      const b1 = b.polygon[pj];
      const b2 = b.polygon[j];
      if (Math.max(b1.x, b2.x) < aMinX || Math.min(b1.x, b2.x) > aMaxX
        || Math.max(b1.z, b2.z) < aMinZ || Math.min(b1.z, b2.z) > aMaxZ) continue;
      if (segmentsTouchOrCross(a1, a2, b1, b2)) return true;
    }
  }
  return false;
}

function pathsShareVertex(a: { points: ReadonlyArray<{ id: string }> }, b: { points: ReadonlyArray<{ id: string }> }) {
  const ids = new Set(a.points.map((point) => point.id));
  return b.points.some((point) => ids.has(point.id));
}

/**
 * Splits a closed walk that pinches at a shared vertex (figure-8, bow-tie) only when its loops are plain,
 * non-nested rings at even nesting depth and no other closed path shares a vertex with it or forms a
 * touching, crossing, or pinched hole inside one of its rings. A hole touching its outline or a figure-8
 * hole inside another outline stays one wire (matching main), since OCCT rejects coincident vertices across
 * separate hole wires.
 */
function splitNonNestedPinchedPaths(profile: SketchProfile, plain: OrderedCadSketchPath[]): OrderedCadSketchPath[] {
  if (plain.every(isSimplePath)) return plain;
  const pointById = sketchPointsById(profile);
  let otherPolys: PathPoly[] | null = null;
  const polysOfPlain = () => (otherPolys ??= plain.map(pathPoly).filter((entry) => entry.polygon.length >= 3));
  return plain.flatMap((path) => {
    if (isSimplePath(path)) return [path];
    if (plain.length > 1) {
      const pathPointIds = new Set(path.points.map((point) => point.id));
      if (plain.some((other) => other !== path && other.points.some((point) => pathPointIds.has(point.id)))) return [path];
    }
    const sides = path.steps.map((step) => step.segment);
    const { loops, ambiguous } = sketchJunctions(sides);
    if (ambiguous.length > 0 || loops.length < 2) return [path];
    const rings = loops.flatMap((loop) => {
      const own = new Set(loop);
      return walkSketchPaths(profile, sides.filter((segment) => own.has(segment.id)), pointById);
    });
    if (rings.length < 2 || !rings.every((ring) => ring.closed)) return [path];
    const ringPolys = rings.map(pathPoly);
    if (ringPolys.some((entry) => entry.polygon.length < 3 || entry.area <= 1e-8)) return [path];
    // Keep nested touching loops (e.g. a hole touching its outline at a vertex) as one pinched wire; a bar across a U that
    // shares a corner with it is no hole and splits off.
    for (let outerIndex = 0; outerIndex < ringPolys.length; outerIndex += 1) {
      for (let innerIndex = 0; innerIndex < ringPolys.length; innerIndex += 1) {
        if (outerIndex !== innerIndex && polyContains(ringPolys[outerIndex], ringPolys[innerIndex])
          && !reachesOut(finelySampledPath(rings[innerIndex]), finelySampledPath(rings[outerIndex]))) return [path];
      }
    }
    // Keep a pinched walk intact when it lies inside another outline (hole) or another path forms a
    // touching, crossing, or pinched hole (or touching/crossing sibling holes) inside one of its rings.
    if (plain.length > 1) {
      const others = polysOfPlain().filter((entry) => entry.path !== path);
      if (others.some((other) => other.area > 1e-8) && ringPolys.some((ring) => {
        let depth = 0;
        for (const other of others) if (other.area > 1e-8 && polyContains(other, ring)) depth += 1;
        return depth % 2 === 1;
      })) return [path];
      for (const ring of ringPolys) {
        const inside = others.filter((other) => (other.area > 1e-8 || !isSimplePath(other.path))
          && boxWithin(other.box, ring.box)
          && (other.area <= 1e-8 || ring.area > other.area)
          && polygonInside(other.polygon, ring.polygon));
        for (let i = 0; i < inside.length; i += 1) {
          const inner = inside[i];
          if (!isSimplePath(inner.path) || polygonsTouchOrCross(ring, inner)) return [path];
          for (let j = i + 1; j < inside.length; j += 1) {
            const sibling = inside[j];
            if (!isSimplePath(sibling.path)) return [path];
            if (polyContains(inner, sibling) || polyContains(sibling, inner)) continue;
            if (pathsShareVertex(inner.path, sibling.path) || polygonsTouchOrCross(inner, sibling)) return [path];
          }
        }
      }
    }
    return rings;
  });
}

export function orderedCadSketchPaths(drawn: SketchProfile): OrderedCadSketchPath[] {
  const drawnPoints = sketchPointsById(drawn);
  const profile = withoutEmptySides(drawn, drawnPoints);
  const pointById = profile === drawn ? drawnPoints : sketchPointsById(profile);
  // Where the plain walk loses nothing - outlines pushed over each other, say - it stays as it always was,
  // splitting only non-nested pinched walks (figure-8, bow-tie) at even depth.
  const plain = walkSketchPaths(profile, profile.segments, pointById);
  if (takesEverySide(plain)) return splitNonNestedPinchedPaths(profile, plain);
  const sides = profile.segments.filter((segment) => !isConstructionSegment(segment) && segment.startId !== segment.endId && pointById.has(segment.startId) && pointById.has(segment.endId));
  const degree = new Map<string, number>();
  let hasJunction = false;
  for (const side of sides) {
    const startCount = (degree.get(side.startId) ?? 0) + 1;
    degree.set(side.startId, startCount);
    const endCount = (degree.get(side.endId) ?? 0) + 1;
    degree.set(side.endId, endCount);
    if (startCount > 2 || endCount > 2) hasJunction = true;
  }
  if (!hasJunction) return plain;
  // With junctions each plain ring is walked on its own, so an end that sticks out or a second ring at a shared point
  // does not lead the walk astray; whatever is left is walked as before.
  const { loops } = sketchJunctions(sides);
  // Partition segments into each loop's bucket in one pass (preserving profile.segments order), falling back to
  // per-loop filtering only if two distinct loops ever share a duplicate segment id.
  const loopIndex = new Map<string, number>();
  let duplicateIdAcrossLoops = false;
  for (let index = 0; index < loops.length; index += 1) {
    for (const id of loops[index]) {
      if (loopIndex.has(id) && loopIndex.get(id) !== index) duplicateIdAcrossLoops = true;
      else loopIndex.set(id, index);
    }
  }
  if (duplicateIdAcrossLoops) {
    const inLoop = new Set(loops.flat());
    const rings = loops.flatMap((loop) => {
      const own = new Set(loop);
      return walkSketchPaths(profile, profile.segments.filter((segment) => own.has(segment.id)), pointById);
    });
    return [...rings, ...walkSketchPaths(profile, profile.segments.filter((segment) => !inLoop.has(segment.id)), pointById)];
  }
  const buckets: SketchSegment[][] = loops.map(() => []);
  const rest: SketchSegment[] = [];
  for (const segment of profile.segments) {
    const index = loopIndex.get(segment.id);
    if (index !== undefined) buckets[index].push(segment);
    else rest.push(segment);
  }
  const rings = buckets.flatMap((bucket) => walkSketchPaths(profile, bucket, pointById));
  return [...rings, ...walkSketchPaths(profile, rest, pointById)];
}

function sketchPointsById(profile: SketchProfile) {
  return new Map(profile.points.map((point) => [point.id, point]));
}

function walkSketchPaths(profile: SketchProfile, segments: readonly SketchSegment[], pointById = sketchPointsById(profile)): OrderedCadSketchPath[] {
  // Only the points the segments meet get a list of neighbours; a point no segment reaches is never walked to.
  const adjacency = new Map<string, Array<{ pointId: string; segment: SketchSegment }>>();
  const neighbours = (id: string) => {
    let list = adjacency.get(id);
    if (!list) adjacency.set(id, (list = []));
    return list;
  };
  const valid = segments.filter((segment) => {
    if (isConstructionSegment(segment) || segment.startId === segment.endId || !pointById.has(segment.startId) || !pointById.has(segment.endId)) return false;
    neighbours(segment.startId).push({ pointId: segment.endId, segment });
    neighbours(segment.endId).push({ pointId: segment.startId, segment });
    return true;
  });
  const unvisited = new Set(valid.map((segment) => segment.id));
  // The first segment of each id, as valid.find gave it, without walking the list for every path.
  const validById = new Map<string, SketchSegment>();
  valid.forEach((segment) => { if (!validById.has(segment.id)) validById.set(segment.id, segment); });
  const paths: OrderedCadSketchPath[] = [];

  while (unvisited.size > 0) {
    const seedId = unvisited.values().next().value as string;
    const seed = validById.get(seedId);
    if (!seed) break;
    const component = new Set<string>();
    const queue = [seed.startId, seed.endId];
    while (queue.length > 0) {
      const id = queue.pop();
      if (!id || component.has(id)) continue;
      component.add(id);
      adjacency.get(id)?.forEach((edge) => queue.push(edge.pointId));
    }
    const startId = [...component].find((id) => (adjacency.get(id)?.filter((edge) => unvisited.has(edge.segment.id)).length ?? 0) === 1) ?? seed.startId;
    const first = pointById.get(startId);
    if (!first) {
      unvisited.delete(seed.id);
      continue;
    }
    const points = [first];
    const steps: OrderedCadSketchStep[] = [];
    let currentId = startId;
    for (let guard = 0; guard <= valid.length; guard += 1) {
      const edge = adjacency.get(currentId)?.find((candidate) => unvisited.has(candidate.segment.id));
      if (!edge) break;
      const from = pointById.get(currentId);
      const to = pointById.get(edge.pointId);
      if (!from || !to) break;
      unvisited.delete(edge.segment.id);
      steps.push({ segment: edge.segment, from, to });
      currentId = to.id;
      if (currentId === startId) break;
      points.push(to);
    }
    paths.push({ id: seed.id, points, steps, closed: currentId === startId && walkClosesRing(steps) });
  }
  return paths;
}

/** Whether the ring of `inner` lies inside that of `outer`, asked as cadSketchRegions asks it. */
export function stepsInside(inner: readonly OrderedCadSketchStep[], outer: readonly OrderedCadSketchStep[]) {
  return polygonInside(sampledPath({ steps: inner }), sampledPath({ steps: outer }));
}

/** A ring of a walk that passes corners twice, and how many of its other rings it lies in: 0 the outline, 1 a hole in it, 2 an island in that. */
export type CornerRing = { steps: OrderedCadSketchStep[]; depth: number };

/**
 * A closed walk that passes corners twice, as the rings that meet in them: the largest one first, the outline, and every
 * other one inside it. Null for a plain ring, and where a ring lies outside the largest (a figure eight).
 */
export function ringsInCorners(steps: readonly OrderedCadSketchStep[]): CornerRing[] | null {
  const rings: OrderedCadSketchStep[][] = [];
  const open: OrderedCadSketchStep[] = [];
  const at = new Map<string, number>();
  for (const step of steps) {
    at.set(step.from.id, open.length);
    open.push(step);
    const from = at.get(step.to.id);
    if (from === undefined) continue;
    const ring = open.splice(from);
    ring.forEach((own) => at.delete(own.from.id));
    rings.push(ring);
  }
  if (open.length > 0 || rings.length < 2) return null;
  const areas = new Map(rings.map((ring) => [ring, Math.abs(signedArea(sampledPath({ steps: ring })))]));
  rings.sort((a, b) => areas.get(b)! - areas.get(a)!);
  if (!rings.slice(1).every((ring) => stepsInside(ring, rings[0]))) return null;
  return rings.map((ring, index) => ({ steps: ring, depth: index === 0 ? 0 : 1 + rings.slice(1, index).filter((larger) => stepsInside(ring, larger)).length }));
}

/**
 * The rings of an outline's walk that the kernel takes for the opposite of what they are: a hole that runs the same way
 * round as the outline is added to the body instead of cut out of it, an island that runs the other way is left out.
 */
export function ringsTheWrongWay(region: CadSketchRegion): CornerRing[] {
  const rings = ringsInCorners(region.outer.steps) ?? [];
  const area = ({ steps }: CornerRing) => signedArea(sampledPath({ steps }));
  return rings.filter((ring) => (area(ring) * area(rings[0]) > 0) !== (ring.depth % 2 === 0));
}

/**
 * The outline of a closed path read within NESTING_SAGITTA of its curves, to tell whether it reaches out of another. In 16
 * steps, as sampledPath reads it, a large circle lies almost half a millimetre inside itself.
 */
export function finelySampledPath(path: { steps: readonly OrderedCadSketchStep[] }): PlanePoint[] {
  return path.steps.flatMap(({ segment, from, to }) => {
    const forward = segment.startId === from.id;
    const first = forward ? from.handleOut : from.handleIn;
    const second = forward ? to.handleIn : to.handleOut;
    if ((segment.kind ?? "line") === "line" || !first || !second) return [{ x: from.x, z: from.z }];
    const sagitta = 0.75 * Math.max(Math.hypot(from.x - 2 * first.x + second.x, from.z - 2 * first.z + second.z), Math.hypot(first.x - 2 * second.x + to.x, first.z - 2 * second.z + to.z));
    const count = Math.min(128, Math.max(16, Math.ceil(Math.sqrt(sagitta / NESTING_SAGITTA)) || 16));
    return Array.from({ length: count }, (_, index) => {
      const t = index / count;
      const u = 1 - t;
      return {
        x: u ** 3 * from.x + 3 * u ** 2 * t * first.x + 3 * u * t ** 2 * second.x + t ** 3 * to.x,
        z: u ** 3 * from.z + 3 * u ** 2 * t * first.z + 3 * u * t ** 2 * second.z + t ** 3 * to.z,
      };
    });
  });
}

export function sampledPath(path: { steps: readonly OrderedCadSketchStep[] }) {
  const samples: Array<{ x: number; z: number }> = [];
  path.steps.forEach(({ segment, from, to }, stepIndex) => {
    if (stepIndex === 0) samples.push({ x: from.x, z: from.z });
    const forward = segment.startId === from.id;
    const first = forward ? from.handleOut : from.handleIn;
    const second = forward ? to.handleIn : to.handleOut;
    if ((segment.kind ?? "line") === "line" || !first || !second) {
      samples.push({ x: to.x, z: to.z });
      return;
    }
    for (let index = 1; index <= 16; index += 1) {
      const amount = index / 16;
      const inverse = 1 - amount;
      samples.push({
        x: inverse ** 3 * from.x + 3 * inverse ** 2 * amount * first.x + 3 * inverse * amount ** 2 * second.x + amount ** 3 * to.x,
        z: inverse ** 3 * from.z + 3 * inverse ** 2 * amount * first.z + 3 * inverse * amount ** 2 * second.z + amount ** 3 * to.z,
      });
    }
  });
  return samples;
}

function signedArea(points: Array<{ x: number; z: number }>) {
  return points.reduce((area, point, index) => {
    const next = points[(index + 1) % points.length];
    return area + point.x * next.z - next.x * point.z;
  }, 0) / 2;
}

type OutlineBox = { minX: number; maxX: number; minZ: number; maxZ: number };

function outlineBox(polygon: ReadonlyArray<{ x: number; z: number }>): OutlineBox {
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const point of polygon) {
    if (point.x < minX) minX = point.x;
    if (point.x > maxX) maxX = point.x;
    if (point.z < minZ) minZ = point.z;
    if (point.z > maxZ) maxZ = point.z;
  }
  return { minX, maxX, minZ, maxZ };
}

/** Can the outline in `inner` lie inside `outer` at all, by their boxes (with the slack of nestOutlines)? */
function boxWithin(inner: OutlineBox, outer: OutlineBox) {
  const slack = 1e-4;
  return inner.minX >= outer.minX - slack && inner.maxX <= outer.maxX + slack && inner.minZ >= outer.minZ - slack && inner.maxZ <= outer.maxZ + slack;
}

/**
 * The sketch without its holes (#197, the usual Silhouette): only the closed outlines no larger
 * one holds stay, with the open lines; every outline inside them - holes and islands in holes -
 * is left out.
 */
export function silhouetteSketchProfile(profile: SketchProfile): SketchProfile {
  const closed = orderedCadSketchPaths(profile)
    .filter((path) => path.closed)
    .map((path) => {
      const polygon = sampledPath(path);
      return { path, polygon, area: Math.abs(signedArea(polygon)), fine: () => finelySampledPath(path) };
    })
    .filter((record) => record.polygon.length >= 3 && record.area > 1e-8);
  const dropped = new Set<string>();
  const containers = outlineContainers(closed);
  closed.forEach((record, index) => {
    if (containers[index].length > 0) record.path.steps.forEach((step) => dropped.add(step.segment.id));
    // A hole that shares a corner with its outline is walked with it, by the order of the lines.
    else ringsInCorners(record.path.steps)?.slice(1).forEach((ring) => ring.steps.forEach((step) => dropped.add(step.segment.id)));
  });
  if (!dropped.size) return profile;
  const segments = profile.segments.filter((segment) => !dropped.has(segment.id));
  const used = new Set(segments.flatMap((segment) => [segment.startId, segment.endId]));
  return { ...profile, points: profile.points.filter((point) => used.has(point.id)), segments };
}

/** The bodies of a sketch with their holes. `across` gets an entry for every outline that lies across another, as a bar over a U. */
export function cadSketchRegions(profile: SketchProfile, across?: Array<{ inner: number; outer: number }>): CadSketchRegion[] {
  const allPaths = orderedCadSketchPaths(profile);
  // A ring of two sides, left where a third had no length, is no outline, but it has no open end either.
  const openCount = allPaths.filter((path) => !path.closed && path.steps[path.steps.length - 1]?.to.id !== path.points[0]?.id).length;
  const records = allPaths
    .filter((path) => path.closed)
    .map((path) => {
      const polygon = sampledPath(path);
      return { item: path, polygon, area: Math.abs(signedArea(polygon)), fine: () => finelySampledPath(path) };
    })
    .filter((record) => record.polygon.length >= 3 && record.area > 1e-8);

  // Even depth = solid (outer boundary), odd depth = hole; outlines that only overlap are all solids.
  const regions: CadSketchRegion[] = nestOutlines(records, across);

  if (regions.length === 0 && openCount > 0 && allPaths.length > 0) {
    throw new Error("All profile paths are open. Close at least one loop before finishing the sketch. Or switch on \"Build as a stroke\" to build the open line itself with a width.");
  }
  return regions;
}

/**
 * Orients an open path in the direction of the segment that comes first in `segments` (the first drawn, #3115).
 * When `segments` is omitted, uses the path's first step as the anchor.
 */
export function orientedOpenPath(path: OrderedCadSketchPath, segments?: readonly SketchSegment[]): OrderedCadSketchPath {
  if (path.closed || path.steps.length === 0) return path;
  let anchor = path.steps[0];
  if (segments) {
    const order = new Map<string, number>();
    segments.forEach((segment, index) => order.set(segment.id, index));
    let bestIndex = order.get(anchor.segment.id) ?? Number.POSITIVE_INFINITY;
    for (let i = 1; i < path.steps.length; i += 1) {
      const step = path.steps[i];
      const idx = order.get(step.segment.id) ?? Number.POSITIVE_INFINITY;
      if (idx < bestIndex) {
        bestIndex = idx;
        anchor = step;
      }
    }
  }
  const reverse = anchor.segment.startId !== anchor.from.id;
  if (!reverse) return path;
  return {
    ...path,
    points: [...path.points].reverse(),
    steps: [...path.steps].reverse().map((step) => ({ segment: step.segment, from: step.to, to: step.from })),
  };
}

/**
 * Keeps the orientation of remaining open lines unchanged when an edit removes or replaces the first-drawn segment
 * (#3115). If a remaining open path's new first segment was drawn opposite to the path's previous direction, either
 * swaps it with another segment of that path that already runs the right way, or turns a straight segment (or an
 * unlocked free-handled curve) around, changing as little as possible.
 */
export function preserveOpenPathDirections(before: SketchProfile, after: SketchProfile): SketchProfile {
  if (before.segments.length === 0 || after.segments.length === 0) return after;
  const beforeOpen = orderedCadSketchPaths(before).filter((path) => !path.closed);
  if (beforeOpen.length === 0) return after;

  const beforeDir = new Map<string, { fromId: string; toId: string }>();
  for (const path of beforeOpen) {
    const oriented = orientedOpenPath(path, before.segments);
    for (const step of oriented.steps) {
      beforeDir.set(step.segment.id, { fromId: step.from.id, toId: step.to.id });
    }
  }

  const afterOpen = orderedCadSketchPaths(after).filter((path) => !path.closed);
  if (afterOpen.length === 0) return after;

  const afterOrder = new Map<string, number>();
  after.segments.forEach((segment, index) => afterOrder.set(segment.id, index));

  let nextSegments: SketchSegment[] | null = null;
  let nextPoints: SketchPoint[] | null = null;
  const ensureSegments = () => (nextSegments ??= after.segments.map((segment) => ({ ...segment })));
  const ensurePoints = () => (nextPoints ??= after.points.map((point) => ({ ...point })));

  for (const path of afterOpen) {
    if (path.steps.length === 0) continue;
    let anchorStep = path.steps[0];
    let anchorIdx = afterOrder.get(anchorStep.segment.id) ?? Number.POSITIVE_INFINITY;
    for (let i = 1; i < path.steps.length; i += 1) {
      const idx = afterOrder.get(path.steps[i].segment.id) ?? Number.POSITIVE_INFINITY;
      if (idx < anchorIdx) {
        anchorIdx = idx;
        anchorStep = path.steps[i];
      }
    }
    if (!Number.isFinite(anchorIdx)) continue;
    const expected = beforeDir.get(anchorStep.segment.id);
    if (!expected) continue;
    const seg = (nextSegments ?? after.segments)[anchorIdx];
    // Already running in the same direction as before.
    if (seg.startId === expected.fromId && seg.endId === expected.toId) continue;
    if (seg.startId !== expected.toId || seg.endId !== expected.fromId) continue;

    // 1. Prefer swapping with another segment in this path that already runs in the old path direction (zero geometry/handle edits).
    let matchingIdx = -1;
    for (const step of path.steps) {
      if (step.segment.id === seg.id) continue;
      const dir = beforeDir.get(step.segment.id);
      const idx = afterOrder.get(step.segment.id);
      if (dir && idx !== undefined && step.segment.startId === dir.fromId && step.segment.endId === dir.toId) {
        matchingIdx = idx;
        break;
      }
    }
    if (matchingIdx >= 0) {
      const segs = ensureSegments();
      const tmp = segs[anchorIdx];
      segs[anchorIdx] = segs[matchingIdx];
      segs[matchingIdx] = tmp;
      afterOrder.set(segs[anchorIdx].id, anchorIdx);
      afterOrder.set(segs[matchingIdx].id, matchingIdx);
      continue;
    }

    // 2. Otherwise flip a straight line (anchor itself if straight, or another straight line swapped into anchor position).
    let lineIdx = (seg.kind ?? "line") === "line" ? anchorIdx : -1;
    if (lineIdx < 0) {
      for (const step of path.steps) {
        const idx = afterOrder.get(step.segment.id);
        const dir = beforeDir.get(step.segment.id);
        if (idx !== undefined && dir && (step.segment.kind ?? "line") === "line" && step.segment.startId === dir.toId && step.segment.endId === dir.fromId) {
          lineIdx = idx;
          break;
        }
      }
    }
    if (lineIdx >= 0) {
      const segs = ensureSegments();
      segs[lineIdx] = { ...segs[lineIdx], startId: segs[lineIdx].endId, endId: segs[lineIdx].startId };
      if (lineIdx !== anchorIdx) {
        const tmp = segs[anchorIdx];
        segs[anchorIdx] = segs[lineIdx];
        segs[lineIdx] = tmp;
        afterOrder.set(segs[anchorIdx].id, anchorIdx);
        afterOrder.set(segs[lineIdx].id, lineIdx);
      }
      continue;
    }

    // 3. All remaining segments in this path are curves: turn the anchor curve if its endpoints are unlocked and neither
    // source nor target handle slots are used by another curve; otherwise, if the whole open curve chain is unlocked
    // with no outside curves attached, reverse every curve in the chain together (swapping handleIn/handleOut on each
    // point) so every cubic keeps its exact geometry while preserving the path's original direction.
    const currentSegs = nextSegments ?? after.segments;
    const currentPoints = nextPoints ?? after.points;
    const startPt = currentPoints.find((point) => point.id === seg.startId);
    const endPt = currentPoints.find((point) => point.id === seg.endId);
    const slotUsed = (pointId: string, slot: "handleOut" | "handleIn") => currentSegs.some((entry) =>
      entry.id !== seg.id && (entry.kind ?? "line") !== "line" && (slot === "handleOut" ? entry.startId === pointId : entry.endId === pointId));
    const canFlipSingle = Boolean(
      startPt && endPt && startPt.id !== endPt.id && !startPt.locked && !endPt.locked
      && !slotUsed(startPt.id, "handleIn")
      && !slotUsed(endPt.id, "handleOut")
      && !slotUsed(startPt.id, "handleOut")
      && !slotUsed(endPt.id, "handleIn"),
    );
    if (canFlipSingle) {
      const segs = ensureSegments();
      const pts = ensurePoints();
      const sPt = pts.find((point) => point.id === seg.startId)!;
      const ePt = pts.find((point) => point.id === seg.endId)!;
      const oldStartOut = sPt.handleOut;
      const oldEndIn = ePt.handleIn;
      delete sPt.handleOut;
      if (oldStartOut) sPt.handleIn = oldStartOut;
      else delete sPt.handleIn;
      delete ePt.handleIn;
      if (oldEndIn) ePt.handleOut = oldEndIn;
      else delete ePt.handleOut;
      segs[anchorIdx] = { ...segs[anchorIdx], startId: seg.endId, endId: seg.startId };
      continue;
    }

    const chainIds = new Set(path.steps.map((step) => step.segment.id));
    const chainPointIds = new Set(path.points.map((point) => point.id));
    const usedStarts = new Set<string>();
    const usedEnds = new Set<string>();
    let canReverseChain = path.steps.length > 1;
    for (const step of path.steps) {
      if (!canReverseChain) break;
      const idx = afterOrder.get(step.segment.id);
      const entry = idx !== undefined ? currentSegs[idx] : undefined;
      if (!entry || (entry.kind ?? "line") === "line" || entry.startId === entry.endId || usedStarts.has(entry.startId) || usedEnds.has(entry.endId)) {
        canReverseChain = false;
        break;
      }
      usedStarts.add(entry.startId);
      usedEnds.add(entry.endId);
    }
    if (canReverseChain) {
      for (const id of chainPointIds) {
        const pt = currentPoints.find((point) => point.id === id);
        if (!pt || pt.locked) {
          canReverseChain = false;
          break;
        }
      }
    }
    if (canReverseChain && currentSegs.some((entry) => !chainIds.has(entry.id) && (entry.kind ?? "line") !== "line" && (chainPointIds.has(entry.startId) || chainPointIds.has(entry.endId)))) {
      canReverseChain = false;
    }
    if (!canReverseChain) continue;
    const segs = ensureSegments();
    const pts = ensurePoints();
    for (const pt of pts) {
      if (!chainPointIds.has(pt.id)) continue;
      const oldIn = pt.handleIn;
      const oldOut = pt.handleOut;
      if (oldOut) pt.handleIn = oldOut;
      else delete pt.handleIn;
      if (oldIn) pt.handleOut = oldIn;
      else delete pt.handleOut;
    }
    for (const step of path.steps) {
      const idx = afterOrder.get(step.segment.id)!;
      segs[idx] = { ...segs[idx], startId: segs[idx].endId, endId: segs[idx].startId };
    }
  }

  if (!nextSegments && !nextPoints) return after;
  return {
    ...after,
    ...(nextPoints ? { points: nextPoints } : {}),
    ...(nextSegments ? { segments: nextSegments } : {}),
  };
}
