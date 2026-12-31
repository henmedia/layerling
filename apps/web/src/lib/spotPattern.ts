import { convexHull, edgeSpots, outerLoop, outlineBox, roundOutline, type Point2 } from "@/lib/holePattern";
import { isRoundWallFace, readHolePatternFace, type PerforableFace } from "@/lib/holePatternShapes";
import { loadedManifoldRuntime, requestManifoldRuntime } from "@/lib/manifoldHandle";
import type { PlacementWorkplane } from "@/lib/placementWorkplane";
import { rayTriangleDistance } from "@/lib/rayTriangle";
import { wallWanted, type ThreadInsertResult, type ThreadInsertSpec } from "@/lib/threadInsert";
import {
  faceSpotsInCorners,
  faceWithSpotAt,
  faceWithSpotFromCorner,
  flatFaceExtent,
  insideLoops,
  measureThreadInsert,
  placeOnWall,
  roundWallRimSag,
  spotFromCorner,
  spotWorkplane,
  trianglesBehind,
  type FacePlace,
  type SpotCorner,
  type ThreadInsertFace,
} from "@/lib/threadInsertGeometry";

/*
 * Several spots in one go for the tools that pick a spot on a part - the thread insert, the magnet pocket and the
 * drilling jig (Discussion #3241): in a row, in a circle, along the edge of the face, one in each corner (Discussion
 * #2520), and the same again on the opposite side or on other faces. The picked spot stays what everything is laid out
 * from; each place is then checked for itself as the single spot is, and against the others.
 *
 * Places are in mm from the picked spot in the face's frame (FacePlace). As the face is looked at, right is +u on a flat
 * face and on a round wall alike; up is -v on a flat face and +v, along the axis, on a wall. Angles count from the right,
 * against the clock.
 */

export const SPOT_ARRANGEMENTS = ["single", "corners", "row", "circle", "edge"] as const;
export type SpotArrangement = (typeof SPOT_ARRANGEMENTS)[number];

/** Where the middle of a circle of spots lies: on the picked spot, in the middle of the face, or in the middle of its round edge. */
export const SPOT_CIRCLE_CENTERS = ["spot", "face", "round"] as const;
export type SpotCircleCenter = (typeof SPOT_CIRCLE_CENTERS)[number];

export type SpotPattern = {
  arrangement: SpotArrangement;
  /**
   * Row: how many, and which way it runs in degrees, counted from the face's own sides, so 0 runs along its lower side
   * however the part is turned (a wall: 0 round it, 90 along its axis); null takes the longer way.
   */
  rowCount: number;
  rowAngle: number | null;
  /** Row: spread evenly between the edges of the face, `rowMargin` in from them, or `rowSpacing` apart. */
  rowBy: "edges" | "spacing";
  /** Null picks a distance that suits the face and the hole. */
  rowMargin: number | null;
  rowSpacing: number | null;
  /** Row by spacing: about the picked spot, or from it on. */
  rowFrom: "middle" | "start";
  /** Circle: how many, how wide through the spots' middles (null: suggested), where the first lies and how far round they go. */
  circleCount: number;
  circleDiameter: number | null;
  circleStart: number;
  circleSpan: number;
  /** Null: the middle of the round edge on a ring or a disc, else the picked spot. */
  circleCenter: SpotCircleCenter | null;
  /** Along the edge: how many or how far apart, how far in from the edge to the spots' middles (null: suggested). */
  edgeBy: "count" | "spacing";
  edgeCount: number;
  edgeSpacing: number;
  edgeDistance: number | null;
  /** Along the edge: one on every corner of the edge, where it has corners. */
  edgeCorners: boolean;
  /** Along the edge without spots on the corners: how far the first one lies from the middle of the upper side, in mm. */
  edgeStart: number;
  /** The same again: on the side opposite, straight through the part, or on other faces that are clicked. */
  side: "none" | "opposite" | "faces";
  /** Spots without enough material are left out; otherwise one of them stops all. */
  leaveOut: boolean;
};

export const DEFAULT_SPOT_PATTERN: SpotPattern = {
  arrangement: "single",
  rowCount: 3,
  rowAngle: null,
  rowBy: "edges",
  rowMargin: null,
  rowSpacing: null,
  rowFrom: "middle",
  circleCount: 4,
  circleDiameter: null,
  circleStart: 0,
  circleSpan: 360,
  circleCenter: null,
  edgeBy: "count",
  edgeCount: 8,
  edgeSpacing: 30,
  edgeDistance: null,
  edgeCorners: true,
  edgeStart: 0,
  side: "none",
  leaveOut: false,
};

export const SPOT_PATTERN_LIMITS = {
  rowCount: { min: 2, max: 50 },
  rowAngle: { min: -180, max: 180 },
  rowMargin: { min: 0, max: 1000 },
  rowSpacing: { min: 1, max: 1000 },
  circleCount: { min: 2, max: 72 },
  circleDiameter: { min: 1, max: 2000 },
  circleStart: { min: -360, max: 360 },
  circleSpan: { min: 1, max: 360 },
  edgeCount: { min: 2, max: 100 },
  edgeSpacing: { min: 2, max: 1000 },
  edgeDistance: { min: 0.5, max: 1000 },
  edgeStart: { min: -1000, max: 1000 },
} as const;
/** The most spots along the edge of one face, however close they are to stand. */
export const MAX_EDGE_SPOTS = 100;
/** The most other faces the spots are made on too. */
export const MAX_OTHER_FACES = 12;

type Limited = keyof typeof SPOT_PATTERN_LIMITS;
const COUNTS: ReadonlySet<Limited> = new Set(["rowCount", "circleCount", "edgeCount"]);

function limited(field: Limited, value: unknown, fallback: number): number {
  const { min, max } = SPOT_PATTERN_LIMITS[field];
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, COUNTS.has(field) ? Math.round(value) : value));
}
const oneOf = <T extends string>(value: unknown, among: readonly T[], fallback: T): T => (among.includes(value as T) ? value as T : fallback);

/** The settings held within what the tools take; a field that is missing or no number keeps its default. */
export function normalizeSpotPattern(input: Partial<SpotPattern>): SpotPattern {
  const d = DEFAULT_SPOT_PATTERN;
  const own = (field: "rowAngle" | "rowMargin" | "rowSpacing" | "circleDiameter" | "edgeDistance") => (typeof input[field] === "number" && Number.isFinite(input[field]) ? limited(field, input[field], 0) : null);
  return {
    arrangement: oneOf(input.arrangement, SPOT_ARRANGEMENTS, d.arrangement),
    rowCount: limited("rowCount", input.rowCount, d.rowCount),
    rowAngle: own("rowAngle"),
    rowBy: oneOf(input.rowBy, ["edges", "spacing"], d.rowBy),
    rowMargin: own("rowMargin"),
    rowSpacing: own("rowSpacing"),
    rowFrom: oneOf(input.rowFrom, ["middle", "start"], d.rowFrom),
    circleCount: limited("circleCount", input.circleCount, d.circleCount),
    circleDiameter: own("circleDiameter"),
    circleStart: limited("circleStart", input.circleStart, d.circleStart),
    circleSpan: limited("circleSpan", input.circleSpan, d.circleSpan),
    circleCenter: SPOT_CIRCLE_CENTERS.includes(input.circleCenter as SpotCircleCenter) ? input.circleCenter as SpotCircleCenter : null,
    edgeBy: oneOf(input.edgeBy, ["count", "spacing"], d.edgeBy),
    edgeCount: limited("edgeCount", input.edgeCount, d.edgeCount),
    edgeSpacing: limited("edgeSpacing", input.edgeSpacing, d.edgeSpacing),
    edgeDistance: own("edgeDistance"),
    edgeCorners: input.edgeCorners !== false,
    edgeStart: limited("edgeStart", input.edgeStart, d.edgeStart),
    side: oneOf(input.side, ["none", "opposite", "faces"], d.side),
    leaveOut: input.leaveOut === true,
  };
}

/** The arrangements a face takes: along an edge or in corners there is only something to follow on a flat one. */
export function spotArrangementsOn(face: ThreadInsertFace): SpotArrangement[] {
  return SPOT_ARRANGEMENTS.filter((name) => !isRoundWallFace(face) || (name !== "corners" && name !== "edge"));
}

/** A round edge of a flat face, its outer one or the rim of an opening, in the face's frame. */
export type RoundEdge = { u: number; v: number; radius: number; outer: boolean };

export function roundEdgesOf(face: ThreadInsertFace): RoundEdge[] {
  if (isRoundWallFace(face)) return [];
  const loops = face.outline.loops.filter((loop) => loop.length >= 3);
  if (!loops.length) return [];
  const outer = outerLoop(loops);
  return loops.flatMap((loop) => {
    const circle = roundOutline(loop);
    return circle ? [{ ...circle, outer: loop === outer }] : [];
  });
}

/** The round edge a circle of spots is laid about: the one nearest to the picked spot, and with it the ring it bounds. */
export function roundEdgeNear(face: ThreadInsertFace): RoundRing | null {
  if (isRoundWallFace(face)) return null;
  const edges = roundEdgesOf(face);
  if (!edges.length) return null;
  return ringOf(face, edges, edges.reduce((best, edge) => (Math.abs(Math.hypot(edge.u, edge.v) - edge.radius) < Math.abs(Math.hypot(best.u, best.v) - best.radius) ? edge : best)));
}

/** A ring about a round edge: from `inner`, the edge of the opening in its middle (0 for none), to `outer`, how far the face reaches from there. */
export type RoundRing = { u: number; v: number; inner: number; outer: number; isOuter: boolean };

/** The ring one of the face's round edges bounds. */
export function ringOf(face: PerforableFace, edges: readonly RoundEdge[], near: RoundEdge): RoundRing {
  const { u, v } = near;
  const same = (edge: RoundEdge) => Math.hypot(edge.u - u, edge.v - v) < 0.05 + edge.radius * 0.005;
  const inner = Math.max(0, ...edges.filter((edge) => !edge.outer && same(edge)).map((edge) => edge.radius));
  const outer = edges.find((edge) => edge.outer && same(edge))?.radius ?? reachToLoop(outerLoop(face.outline.loops.filter((loop) => loop.length >= 3)), { u, v });
  return { u, v, inner, outer, isOuter: near.outer };
}

/** The distance from a point to the nearest place on a closed line. */
function reachToLoop(loop: readonly Point2[], from: FacePlace) {
  return loop.reduce((nearest, a, index) => {
    const b = loop[(index + 1) % loop.length];
    const du = b.u - a.u;
    const dv = b.v - a.v;
    const along = Math.max(0, Math.min(1, ((from.u - a.u) * du + (from.v - a.v) * dv) / (du * du + dv * dv || 1)));
    return Math.min(nearest, Math.hypot(a.u + along * du - from.u, a.v + along * dv - from.v));
  }, Infinity);
}

/** Whether the middle of a circle lies in a round edge unless told otherwise: on a ring, whose middle is an opening, and on a round disc. */
function circleCenterOn(face: ThreadInsertFace, pattern: SpotPattern): SpotCircleCenter {
  const near = roundEdgeNear(face);
  // The ring has to be the one that was clicked, not a hole somewhere else in the face.
  const wanted = pattern.circleCenter ?? (near && (near.isOuter || (near.inner > 0 && isRing(near) && Math.hypot(near.u, near.v) <= near.outer * 1.5)) ? "round" : "spot");
  return wanted === "round" && !near ? "spot" : wanted;
}

/** A round opening counts as the middle of a ring where the face reaches all round it no further than three times as far out. */
const isRing = (near: { inner: number; outer: number }) => near.outer < near.inner * 3;

const roundTo = (value: number, step: number) => Math.round(Math.round(value / step) * step * 1000) / 1000;

/** How far from an edge a hole's middle has to stay for its wall, rounded up to half a millimetre. */
function neededDistance(spec: ThreadInsertSpec) {
  return Math.ceil((spec.d3 / 2 + wallWanted(spec)) * 2 - 1e-6) / 2;
}

/**
 * How a pattern comes out on a face: the numbers it leaves open, filled in. `null` fields do not apply there. The panel
 * shows them, and a number typed takes their place.
 */
export type ResolvedSpotPattern = {
  rowAngle: number;
  /** The way the row runs in the face's frame: its angle and the turn of the face's sides together. */
  rowTurn: number;
  rowMargin: number;
  rowSpacing: number;
  circleCenter: SpotCircleCenter;
  circleDiameter: number;
  edgeDistance: number;
  /** The face has a round edge a circle can be laid about, and a middle. */
  roundAvailable: boolean;
};

export function resolveSpotPattern(face: ThreadInsertFace, pattern: SpotPattern, spec: ThreadInsertSpec): ResolvedSpotPattern {
  const need = neededDistance(spec);
  const wall = isRoundWallFace(face);
  const box = faceBox(face);
  const rowAngle = pattern.rowAngle ?? (wall || box.height > box.width * 1.001 ? 90 : 0);
  const line = rowLine(face, box.turn + rowAngle);
  const length = line ? line.to - line.from : 0;
  const rowMargin = pattern.rowMargin ?? Math.max(need, Math.min(10, roundTo(length / 8, 0.5)));
  // Spread as it would be between the edges, in whole millimetres: a distance to go on from.
  const even = pattern.rowCount > 1 ? (length - 2 * rowMargin) / (pattern.rowCount - 1) : 0;
  const rowSpacing = pattern.rowSpacing ?? Math.max(Math.ceil(apartWanted(spec)), Math.min(100, Math.floor(even + 1e-6)));
  const circleCenter = circleCenterOn(face, pattern);
  return {
    rowAngle,
    rowTurn: box.turn + rowAngle,
    rowMargin,
    rowSpacing,
    circleCenter,
    circleDiameter: pattern.circleDiameter ?? suggestedCircle(face, circleCenter, need),
    edgeDistance: pattern.edgeDistance ?? suggestedEdgeDistance(face, need),
    roundAvailable: roundEdgeNear(face) !== null,
  };
}

/** The pattern with the numbers its arrangement left to the tool written down as they came out: on another face, or for another drill, it stays as it is. */
export function settledPattern(pattern: SpotPattern, resolved: ResolvedSpotPattern): SpotPattern {
  const { rowAngle, rowMargin, rowSpacing, circleCenter, circleDiameter, edgeDistance } = resolved;
  if (pattern.arrangement === "row") return { ...pattern, rowAngle, rowMargin, rowSpacing };
  if (pattern.arrangement === "circle") return { ...pattern, circleCenter, circleDiameter };
  return pattern.arrangement === "edge" ? { ...pattern, edgeDistance } : pattern;
}

/** A settled pattern left to the tool again where it was before, but for what was set since. */
export function reopenedPattern(pattern: SpotPattern, open: SpotPattern, settled: SpotPattern): SpotPattern {
  const fields = ["rowAngle", "rowMargin", "rowSpacing", "circleCenter", "circleDiameter", "edgeDistance"] as const;
  return fields.reduce((now, field) => (open[field] === null && now[field] === settled[field] ? { ...now, [field]: null } : now), pattern);
}

/**
 * How a flat face lies in its frame: the smallest rectangle round it, how far that is turned against the clock (degrees,
 * -45 to 45; 0 for a round face and a wall) and how wide and high it is.
 */
export function faceBox(face: ThreadInsertFace): { turn: number; width: number; height: number } {
  const hull = isRoundWallFace(face) ? [] : convexHull(face.outline.loops.flat());
  const box = hull.length >= 3 && !roundOutline(hull) ? outlineBox(hull) : null;
  if (!box) {
    const extent = flatFaceExtent(face);
    return { turn: 0, width: extent ? extent.maxU - extent.minU : 0, height: extent ? extent.maxV - extent.minV : 0 };
  }
  return { turn: -(box.angle * 180) / Math.PI + 0, width: box.maxA - box.minA, height: box.maxB - box.minB };
}

/** How far apart two holes of a pattern want to be: beside each other with one hole's wall between them, their widened openings included. */
export function apartWanted(spec: ThreadInsertSpec) {
  return spec.d3 + (spec.mouth ? 2 * spec.mouth.chamfer * spec.mouth.spread : 0) + spec.W;
}

/** The middle of a circle of spots, from the picked spot. */
function circleMiddle(face: ThreadInsertFace, center: SpotCircleCenter): FacePlace | null {
  if (center === "round") {
    const near = roundEdgeNear(face);
    return near ? { u: near.u, v: near.v } : null;
  }
  if (center === "face") {
    const extent = flatFaceExtent(face);
    return extent ? { u: (extent.minU + extent.maxU) / 2, v: (extent.minV + extent.maxV) / 2 } : null;
  }
  return { u: 0, v: 0 };
}

/** A circle that suits the face: down the middle of a ring's wall, and four fifths of the way out where nothing is in the middle. */
function suggestedCircle(face: ThreadInsertFace, center: SpotCircleCenter, need: number) {
  if (isRoundWallFace(face)) return roundTo(2 * face.round.radius, 0.01);
  const near = center === "round" ? roundEdgeNear(face) : null;
  const middle = circleMiddle(face, center);
  const loops = face.outline.loops.filter((loop) => loop.length >= 3);
  if (!middle || !loops.length) return 2 * need;
  const outer = near?.outer ?? reachToLoop(outerLoop(loops), middle);
  // Another opening round the middle counts as the ring's inner edge as well, whichever way the middle was chosen.
  const inner = near?.inner || Math.max(0, ...roundEdgesOf(face).filter((edge) => !edge.outer && Math.hypot(edge.u - middle.u, edge.v - middle.v) < 0.05 + edge.radius * 0.005).map((edge) => edge.radius));
  if (inner > 0) return roundTo(outer < inner * 3 ? inner + outer : 2 * (inner + Math.max(need, Math.min((outer - inner) / 2, inner))), 0.1);
  const out = Math.min(outer * 0.8, outer - need);
  return Math.max(2, roundTo(2 * (out > 0 ? out : outer / 2), 1));
}

/** Along the edge: in the middle of a rim, else as near to the edge as the hole's wall lets it, and a little more. */
function suggestedEdgeDistance(face: ThreadInsertFace, need: number) {
  if (isRoundWallFace(face)) return need;
  const loops = face.outline.loops.filter((loop) => loop.length >= 3);
  if (!loops.length) return need;
  const outer = outerLoop(loops);
  // The opening nearest the edge: a rim is as wide as that, if the opening follows the edge all round.
  const rims = loops.filter((loop) => loop !== outer).map((loop) => {
    const reach = loop.map((point) => reachToLoop(outer, point));
    return { near: Math.min(...reach), far: Math.max(...reach), long: loopLength(loop) };
  }).filter((rim) => rim.long > loopLength(outer) * 0.5 && rim.far < rim.near * 1.6);
  const rim = rims.length ? Math.min(...rims.map((entry) => entry.near)) : 0;
  return rim > 0 ? roundTo(rim / 2, 0.05) : need + 1;
}

const loopLength = (loop: readonly Point2[]) => loop.reduce((sum, a, index) => {
  const b = loop[(index + 1) % loop.length];
  return sum + Math.hypot(b.u - a.u, b.v - a.v);
}, 0);

/** One step along a row in the face's frame: up is -v on a flat face, +v on a wall. */
function rowStep(face: ThreadInsertFace, angle: number): FacePlace {
  const radians = (angle * Math.PI) / 180;
  const cos = Math.cos(radians);
  const sin = Math.sin(radians);
  // A quarter turn is a quarter turn: 6e-17 would lay a row a hair off its line.
  const clean = (value: number) => (Math.abs(value) < 1e-12 ? 0 : value);
  return { u: clean(cos), v: clean(isRoundWallFace(face) ? sin : -sin) };
}

/**
 * Where the line through the picked spot leaves the material's outer edge on both sides, along it from the spot; null
 * where it has no ends: off the face, or round a wall that closes.
 */
function rowLine(face: ThreadInsertFace, angle: number): { from: number; to: number } | null {
  const step = rowStep(face, angle);
  if (isRoundWallFace(face)) {
    const { round } = face;
    const points = round.outline.edges.flat();
    if (!points.length) return null;
    const spot = placeOnWall(round, face.workplane.origin);
    let from = -Infinity;
    let to = Infinity;
    const within = (low: number, high: number, at: number, along: number) => {
      if (Math.abs(along) < 1e-9) return;
      const ends = [(low - at) / along, (high - at) / along];
      from = Math.max(from, Math.min(...ends));
      to = Math.min(to, Math.max(...ends));
    };
    const vs = points.map((point) => point.v);
    within(Math.min(...vs), Math.max(...vs), spot.v, step.v);
    if (!round.outline.closed) {
      const us = points.map((point) => point.u);
      const low = Math.min(...us);
      // The wall is laid flat from its gap on: the spot's own way round is counted from there too.
      const turn = round.outline.circumference;
      const u = low + ((((spot.u - low) % turn) + turn) % turn);
      within(low, Math.max(...us), u, step.u);
    }
    return Number.isFinite(from) && Number.isFinite(to) && to > from ? { from, to } : null;
  }
  const loops = face.outline.loops.filter((loop) => loop.length >= 3);
  if (!loops.length) return null;
  const outer = outerLoop(loops);
  const cuts: number[] = [];
  outer.forEach((a, index) => {
    const b = outer[(index + 1) % outer.length];
    const du = b.u - a.u;
    const dv = b.v - a.v;
    const cross = step.u * dv - step.v * du;
    if (Math.abs(cross) < 1e-12) return;
    const share = (a.u * step.v - a.v * step.u) / cross;
    if (share < -1e-9 || share > 1 + 1e-9) return;
    cuts.push((a.u * dv - a.v * du) / cross);
  });
  cuts.sort((a, b) => a - b);
  // The stretches of the line that lie on the face; of several (a face with a bay in it) the one the spot is on, or the
  // nearest: the spot itself may lie past the end of a face it was carried onto.
  const stretches: { from: number; to: number }[] = [];
  for (let i = 0; i + 1 < cuts.length; i += 1) {
    const [from, to] = [cuts[i], cuts[i + 1]];
    if (to - from < 1e-9 || !insideLoops([outer], step.u * (from + to) / 2, step.v * (from + to) / 2)) continue;
    const last = stretches[stretches.length - 1];
    if (last && from - last.to < 1e-9) last.to = to;
    else stretches.push({ from, to });
  }
  const away = ({ from, to }: { from: number; to: number }) => Math.max(0, from, -to);
  return stretches.length ? stretches.reduce((best, stretch) => (away(stretch) < away(best) ? stretch : best)) : null;
}

/** Why a pattern has no places on a face at all. */
export type SpotLayoutProblem = "noEnds" | "noRoom" | "tooMany" | "waiting";
export type SpotLayout = {
  places: FacePlace[];
  problem?: SpotLayoutProblem;
  /** The circle's middle, where it is not one of the spots. */
  middle?: FacePlace;
  /** Along the edge: how many corners the line has, and whether spots lie on them. */
  corners?: number;
  onCorners?: boolean;
};

/** The places of a pattern on one face, from its picked spot; none is left out for lack of material here. */
export function layOutSpots(face: ThreadInsertFace, corner: SpotCorner, pattern: SpotPattern, spec: ThreadInsertSpec): SpotLayout {
  const single: SpotLayout = { places: [{ u: 0, v: 0 }] };
  if (!spotArrangementsOn(face).includes(pattern.arrangement)) return single;
  if (pattern.arrangement === "single") return single;
  if (pattern.arrangement === "corners") {
    const w = face.workplane;
    const places = faceSpotsInCorners(face, corner).map((spot) => {
      const o = spot.workplane.origin;
      const from = { x: o.x - w.origin.x, y: o.y - w.origin.y, z: o.z - w.origin.z };
      return { u: from.x * w.xAxis.x + from.y * w.xAxis.y + from.z * w.xAxis.z, v: from.x * w.zAxis.x + from.y * w.zAxis.y + from.z * w.zAxis.z };
    });
    return places.length ? { places } : single;
  }
  const open = resolveSpotPattern(face, pattern, spec);
  if (pattern.arrangement === "row") {
    const step = rowStep(face, open.rowTurn);
    const at = (along: number): FacePlace => ({ u: step.u * along, v: step.v * along });
    const count = pattern.rowCount;
    if (pattern.rowBy === "spacing") {
      const first = pattern.rowFrom === "start" ? 0 : -((count - 1) / 2) * open.rowSpacing;
      return { places: Array.from({ length: count }, (_, index) => at(first + index * open.rowSpacing)) };
    }
    const line = rowLine(face, open.rowTurn);
    if (!line) return { places: [], problem: isRoundWallFace(face) ? "noEnds" : "noRoom" };
    const first = line.from + open.rowMargin;
    const last = line.to - open.rowMargin;
    if (last - first < 1e-9) return { places: [], problem: "noRoom" };
    return { places: Array.from({ length: count }, (_, index) => at(first + ((last - first) * index) / (count - 1))) };
  }
  if (pattern.arrangement === "circle") {
    const count = pattern.circleCount;
    // All the way round the last one would fall on the first; part of the way both ends get one.
    const between = pattern.circleSpan >= 360 - 1e-9 ? 360 / count : pattern.circleSpan / (count - 1);
    const angles = Array.from({ length: count }, (_, index) => ((pattern.circleStart + index * between) * Math.PI) / 180);
    if (isRoundWallFace(face)) return { places: angles.map((angle) => ({ u: angle * face.round.radius, v: 0 })) };
    const middle = circleMiddle(face, open.circleCenter) ?? { u: 0, v: 0 };
    const radius = open.circleDiameter / 2;
    return { places: angles.map((angle) => ({ u: middle.u + radius * Math.cos(angle), v: middle.v - radius * Math.sin(angle) })), middle };
  }
  if (isRoundWallFace(face)) return single;
  const runtime = loadedManifoldRuntime();
  if (!runtime) {
    // The line along the edge is set in by the kernel; the editor has it long before a face is picked.
    requestManifoldRuntime();
    return { places: [], problem: "waiting" };
  }
  const spots = edgeSpots(runtime, face.outline.loops, {
    distance: open.edgeDistance,
    count: pattern.edgeBy === "count" ? pattern.edgeCount : undefined,
    spacing: pattern.edgeSpacing,
    corners: pattern.edgeCorners,
    start: pattern.edgeStart,
    most: MAX_EDGE_SPOTS,
  });
  if (spots === "tooMany") return { places: [], problem: "tooMany" };
  if (!spots) return { places: [], problem: "noRoom" };
  return { places: spots.centers, corners: spots.corners, onCorners: spots.onCorners };
}

/** A spot of a pattern: the place on its face, the frame a hole stands in there, and which side it is on (0: the face picked). */
export type PatternSpot = { face: ThreadInsertFace; at: FacePlace; workplane: PlacementWorkplane; side: number };

const spotOn = (face: ThreadInsertFace, at: FacePlace, side: number): PatternSpot => ({ face, at, workplane: spotWorkplane(face, at), side });

/** The spot as a face of its own, picked there: what the tools' hole shapes are made on. */
export function faceOfSpot(spot: PatternSpot): ThreadInsertFace {
  return faceWithSpotAt(spot.face, spot.at);
}

/** How far straight behind a place of a flat face the body ends, where it ends in a face that looks the other way; else null. */
function farSideBehind(face: Exclude<ThreadInsertFace, { round: unknown }>, body: Float64Array, at: FacePlace): number | null {
  const { origin, normal: n } = spotWorkplane(face, at);
  let far = -Infinity;
  let square = false;
  for (const i of trianglesBehind({ ...face, body }, at, 0)) {
    const met = rayTriangleDistance(body, i, origin.x, origin.y, origin.z, -n.x, -n.y, -n.z);
    if (!Number.isFinite(met) || met < 1e-3 || met < far - 1e-6) continue;
    const ax = body[i + 3] - body[i], ay = body[i + 4] - body[i + 1], az = body[i + 5] - body[i + 2];
    const bx = body[i + 6] - body[i], by = body[i + 7] - body[i + 1], bz = body[i + 8] - body[i + 2];
    const cx = ay * bz - az * by, cy = az * bx - ax * bz, cz = ax * by - ay * bx;
    const against = (cx * n.x + cy * n.y + cz * n.z) / (Math.hypot(cx, cy, cz) || 1) < -0.9999;
    square = met > far + 1e-6 ? against : square || against;
    far = Math.max(far, met);
  }
  return far > 0 && square ? far : null;
}

/** So many faces of the far side are looked at for one arrangement. */
const MAX_FAR_FACES = 24;

/** The same spots straight through the part on the side opposite, one behind each; a wall's spots half a turn on. Null where the part has no flat face there. */
export function spotsOpposite(face: ThreadInsertFace, places: readonly FacePlace[], side: number): PatternSpot[] | null {
  if (isRoundWallFace(face)) return places.map((at) => spotOn(face, { u: at.u + Math.PI * face.round.radius, v: at.v }, side));
  if (!face.body) return null;
  const { body } = face;
  const depths = places.map((at) => farSideBehind(face, body, at));
  const known = depths.find((depth) => depth !== null);
  if (known === undefined || known === null) return null;
  // The far side may have several faces, at one depth as well: legs, feet, the land beside a groove. Each is read once.
  const read: ThreadInsertFace[] = [];
  let reads = 0;
  const { normal: n } = face.workplane;
  const back = { x: -n.x, y: -n.y, z: -n.z };
  return places.map((at, index) => {
    const depth = depths[index] ?? known;
    const { origin } = spotWorkplane(face, at);
    const point = { x: origin.x - n.x * depth, y: origin.y - n.y * depth, z: origin.z - n.z * depth };
    const pick = { point, normal: back };
    let there = read.find((known) => pickOnFace(known, pick)) ?? null;
    if (!there && reads < MAX_FAR_FACES) {
      reads += 1;
      const found = readHolePatternFace(body, point, back);
      if (found.ok && !isRoundWallFace(found.face)) read.push(there = found.face);
    }
    // Beside every face: measured on the one at that depth, whose edge it lies past.
    there ??= read.find((known) => onPlaneOf(known, pick)) ?? null;
    if (!there) {
      // Nothing flat to read there: the spot is shown where it would be, and is blocked.
      return spotOn({ workplane: { ...face.workplane, origin: point, normal: back, xAxis: { x: -face.workplane.xAxis.x, y: -face.workplane.xAxis.y, z: -face.workplane.xAxis.z } }, outline: { loops: [] }, thickness: 0 }, { u: 0, v: 0 }, side);
    }
    const w = there.workplane;
    const from = { x: point.x - w.origin.x, y: point.y - w.origin.y, z: point.z - w.origin.z };
    return spotOn(there, { u: from.x * w.xAxis.x + from.y * w.xAxis.y + from.z * w.xAxis.z, v: from.x * w.zAxis.x + from.y * w.zAxis.y + from.z * w.zAxis.z }, side);
  });
}

type FacePick = { point: { x: number; y: number; z: number }; normal: { x: number; y: number; z: number } };

/** Whether a pick faces the same way as a flat face and lies in its plane. */
function onPlaneOf(face: ThreadInsertFace, { point, normal }: FacePick) {
  if (isRoundWallFace(face)) return false;
  const { origin, normal: n } = face.workplane;
  return n.x * normal.x + n.y * normal.y + n.z * normal.z >= 0.995
    && Math.abs((point.x - origin.x) * n.x + (point.y - origin.y) * n.y + (point.z - origin.z) * n.z) < 0.05;
}

/** Whether a pick lies in the flat face already chosen, within its own edges: the next of four posts of one height is another face. */
export function pickOnFace(face: ThreadInsertFace, pick: FacePick) {
  if (isRoundWallFace(face) || !onPlaneOf(face, pick)) return false;
  const { origin, xAxis: x, zAxis: z } = face.workplane;
  const from = { x: pick.point.x - origin.x, y: pick.point.y - origin.y, z: pick.point.z - origin.z };
  const at = { u: from.x * x.x + from.y * x.y + from.z * x.z, v: from.x * z.x + from.y * z.y + from.z * z.z };
  return insideLoops(face.outline.loops, at.u, at.v) || face.outline.loops.some((loop) => reachToLoop(loop, at) < 0.05);
}

/** A face of the body found again after the body changed, from where it was; null where another face, looking the other way, lies nearest now. */
export function faceAgain(triangles: ArrayLike<number>, frame: PlacementWorkplane): ThreadInsertFace | null {
  const read = readHolePatternFace(triangles, frame.origin, frame.normal);
  if (!read.ok || isRoundWallFace(read.face)) return null;
  const o = (read.face.hit ?? 0) * 9;
  const [ax, ay, az] = [0, 1, 2].map((i) => triangles[o + 3 + i] - triangles[o + i]);
  const [bx, by, bz] = [0, 1, 2].map((i) => triangles[o + 6 + i] - triangles[o + i]);
  const { x, y, z } = frame.normal;
  return (ay * bz - az * by) * x + (az * bx - ax * bz) * y + (ax * by - ay * bx) * z > 0 ? read.face : null;
}

export type SpotPlan = {
  spots: PatternSpot[];
  layout: SpotLayout;
  /** The other side was asked for and the part has none that faces straight back. */
  noOpposite?: boolean;
  /** Why one of the other faces gets no spots at all. */
  otherProblem?: SpotLayoutProblem;
};

/**
 * All spots of a pattern, the picked face's first: with "opposite" the same ones straight through the part, with "faces"
 * the same pattern laid out on each of `others`, its spot as far from the chosen corner as the picked one is.
 */
export function planSpots(face: ThreadInsertFace, corner: SpotCorner, pattern: SpotPattern, spec: ThreadInsertSpec, others: readonly ThreadInsertFace[] = []): SpotPlan {
  const layout = layOutSpots(face, corner, pattern, spec);
  const spots = layout.places.map((at) => spotOn(face, at, 0));
  if (!spots.length) return { spots, layout };
  if (pattern.side === "opposite") {
    const behind = spotsOpposite(face, layout.places, 1);
    return behind ? { spots: [...spots, ...behind], layout } : { spots, layout, noOpposite: true };
  }
  if (pattern.side === "faces") {
    const from = spotFromCorner(face, corner);
    if (!from) return { spots, layout };
    // What was left to the tool is taken over as it came out here: the same direction and the same distances there.
    const same = settledPattern(pattern, resolveSpotPattern(face, pattern, spec));
    const carried = others.map((other) => {
      const placed = faceWithSpotFromCorner(other, corner, from.x, from.y);
      return { placed, own: layOutSpots(placed, corner, same, spec) };
    });
    const otherProblem = carried.find(({ own }) => own.problem)?.own.problem;
    return {
      spots: [...spots, ...carried.flatMap(({ placed, own }, index) => own.places.map((at) => spotOn(placed, at, index + 1)))],
      layout,
      ...(otherProblem ? { otherProblem } : {}),
    };
  }
  return { spots, layout };
}

/** Why a spot cannot be made: beside the part or in an opening, too thin a wall, too little depth, too near another spot, or its hole runs into one from another side. */
export type SpotTrouble = "off" | "wall" | "depth" | "close" | "meets" | "unread";
export type CheckedSpot = PatternSpot & { result: ThreadInsertResult; trouble: SpotTrouble | null };

/** Between the floors of two holes from opposite sides at least this much stays, in mm. */
const FLOOR_BETWEEN = 0.4;

/** Whether the holes of two spots on different sides would run into each other inside the part. */
function holesMeet(a: PatternSpot, b: PatternSpot, spec: ThreadInsertSpec) {
  const wide = spec.d3;
  const length = spec.L + roundWallRimSag(a.face, spec.d3 / 2);
  const p = a.workplane.origin;
  const q = b.workplane.origin;
  const m = a.workplane.normal;
  const n = b.workplane.normal;
  const facing = m.x * n.x + m.y * n.y + m.z * n.z;
  const between = { x: q.x - p.x, y: q.y - p.y, z: q.z - p.z };
  if (facing < -0.999) {
    const through = -(between.x * m.x + between.y * m.y + between.z * m.z);
    const beside = Math.hypot(between.x + m.x * through, between.y + m.y * through, between.z + m.z * through);
    // Not above nothing: two faces that look at each other across a gap have their holes run away from each other.
    return beside < wide && through > 0 && through < 2 * length + FLOOR_BETWEEN;
  }
  return segmentsApart(p, m, q, n, length) < wide;
}

/** The distance between two holes' axes, each `length` long from its spot into the part. */
function segmentsApart(p: Vec, m: Vec, q: Vec, n: Vec, length: number) {
  // Both run against their normals; found by stepping to and fro between the nearest points, which settles in a few steps.
  const at = (from: Vec, normal: Vec, t: number) => ({ x: from.x - normal.x * t, y: from.y - normal.y * t, z: from.z - normal.z * t });
  const nearest = (from: Vec, normal: Vec, to: Vec) => Math.max(0, Math.min(length, -((to.x - from.x) * normal.x + (to.y - from.y) * normal.y + (to.z - from.z) * normal.z)));
  let a = at(p, m, 0);
  let b = at(q, n, 0);
  for (let step = 0; step < 24; step += 1) {
    b = at(q, n, nearest(q, n, a));
    a = at(p, m, nearest(p, m, b));
  }
  return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
}
type Vec = { x: number; y: number; z: number };

/**
 * Every spot checked for itself and against the others. Of spots too near to one another all are marked, unless they are to
 * be left out: then the first of them stays. The four corners keep the rule they had: only running into each other counts.
 */
export function checkSpots(plan: SpotPlan, spec: ThreadInsertSpec, pattern: Pick<SpotPattern, "arrangement" | "leaveOut">): CheckedSpot[] {
  const corners = pattern.arrangement === "corners";
  const apart = corners ? apartWanted(spec) - spec.W : apartWanted(spec);
  const checked = plan.spots.map((spot): CheckedSpot => {
    const result = measureThreadInsert(spot.face, spec, spot.at);
    const trouble = result.edgeDistance < 0 ? "off" : result.invalid ? "unread" : result.wallShort ? "wall" : result.depthShort ? "depth" : null;
    return { ...spot, result, trouble };
  });
  for (let i = 0; i < checked.length; i += 1) {
    for (let j = 0; j < i; j += 1) {
      const a = checked[j];
      const b = checked[i];
      const p = a.workplane.origin;
      const q = b.workplane.origin;
      // Beside each other on one face; on a wall the holes run together towards its axis as well.
      const beside = a.side === b.side || a.face === b.face;
      const trouble: SpotTrouble | null = beside && Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z) < apart - 1e-6
        ? "close"
        : (!beside || isRoundWallFace(a.face)) && holesMeet(a, b, spec) ? "meets" : null;
      if (!trouble) continue;
      // What is left out anyway for lack of material is in nobody's way.
      if (pattern.leaveOut) {
        if (!a.trouble && !b.trouble) b.trouble = trouble;
      } else {
        a.trouble ??= trouble;
        b.trouble ??= trouble;
      }
    }
  }
  return checked;
}

/** The spots a hole is made at, or null while one that does not fit stops them all. */
export function spotsToMake(checked: readonly CheckedSpot[], leaveOut: boolean): CheckedSpot[] | null {
  const fit = checked.filter((spot) => !spot.trouble);
  return fit.length > 0 && (leaveOut || fit.length === checked.length) ? fit : null;
}
