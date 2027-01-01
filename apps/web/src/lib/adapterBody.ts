import type { ManifoldToplevel } from "manifold-3d";
import * as THREE from "three";
import { ADAPTER_SIDE_AXES, ADAPTER_SIDES, adapterTargets, normalizeAdapterOptions, type AdapterJoin, type AdapterOptions, type AdapterSide } from "@/lib/adapterOptions";
import { manifoldMeshToPositions, targetsToManifoldSolid } from "@/lib/editorBooleans";
import { getManifoldRuntime, type ManifoldSolid } from "@/lib/editorMeshCore";
import { quaternionForShape } from "@/lib/geometryRotation";
import { t } from "@/lib/i18n";
import { createLocalId } from "@/lib/localIds";
import { splitShapeFromWorldPositions } from "@/lib/modelSplit";
import { displayShapeName } from "@/lib/shapeCatalog";
import { isProgramLoadErrorMessage } from "@/lib/programLoadError";
import { localizedErrorDetail } from "@/lib/userErrors";
import { canonicalizeShape, withHoleMode } from "@/lib/workplaneShapes";
import { freeManifold, noteManifoldFault } from "@/lib/manifoldHandle";
import type { WorkplaneShape } from "@/types/layerling";

/**
 * Adapter: a body of its own that fills the space between two bodies, from the outline of the end of one to the outline of
 * the end of the other - a round port onto a square duct, a gear onto a tube, a bent piece from a side to a top. The two
 * bodies stay as they are; the hull (Hull) wraps them and swallows their shape, and Loft sketches only takes sketches.
 *
 * Each end is one side of its body, along the body's own axes, so the end of a tilted tube is square to the tube. The
 * outline there is read from the body itself, whatever it is made of. Every point of the one outline is paired with a point
 * of the other, by the angle round the middle where both outlines can be seen whole from it, and by the way along the
 * outline where not. The walls run from point to point: straight, or on curves that leave both ends square to them.
 *
 * Walls from point to point come closer together wherever the way runs at a slant to the ends, so a bent tube gets thinner
 * on its way. With "Keep diameter" (Discussion #3057) the outline is carried along one curve from middle to middle instead
 * and always stands square to it: a tube between two tubes of one size has that size all the way.
 *
 * An end can push on to its body instead of only lying against it (asked in the drucktipps3d.de forum): with a plug into its
 * opening, or a sleeve over its outside. Both are read from the body itself all the way they reach, so they fit an end of
 * any outline, and the body stays as it is.
 */

export type AdapterErrorCode = "needsTwo" | "notClosed" | "noRoom" | "notFlat" | "reachTooDeep" | "wallTooThick" | "folds" | "tooTight" | "passage" | "joinNoOpening" | "joinTooDeep" | "joinNotStraight" | "kernel";
export type AdapterResult =
  | {
    adapter: WorkplaneShape;
    /** The sides the adapter goes to, found where they were left to it. */
    sides: [AdapterSide, AdapterSide];
    /** Whether each end has an opening the passage could go on from. */
    openings: [boolean, boolean];
  }
  | { adapter: null; error: string; code: AdapterErrorCode };

export type Vec2 = [number, number];
type End = {
  side: AdapterSide;
  /** Out of the body. */
  normal: THREE.Vector3;
  outline: THREE.Vector3[];
  opening: THREE.Vector3[] | null;
  middle: THREE.Vector3;
  /** How well the end carries an adapter: 1 for a flat side, near 0 where only a sliver of a curved one is cut. */
  flat: number;
  /** The reach goes through the whole body: the end is read at its surface, so it is still found and named. */
  tooDeep: boolean;
};
/** What pushes an end on to its body: a plug or a sleeve as a body of its own, and the outlines the adapter begins with there. */
type Join = {
  kind: Exclude<AdapterJoin, "none">;
  /** Solid plug to union before cutting the passage, or inner sleeve pocket to subtract from the extended outer loft. */
  solid: ManifoldSolid;
  depth: number;
  /** The adapter's outline at this end: the body's own there, or as wide as the sleeve round it. */
  outline: THREE.Vector3[];
  /** The passage's outline through a plug; null where the passage begins as without one. */
  bore: THREE.Vector3[] | null;
};

/** The outline is read this far below the end, where a mesh's rounding no longer matters. */
const READ_DEPTH = 0.02;
/** Two ends nearer than this leave no room for a body between them. */
const MIN_ROOM = 0.1;
/** How far a plug or sleeve reaches into the adapter, so that the two are one body. */
const JOIN_OVERLAP = 0.02;
/** How much a body may change its outline along a plug or sleeve, per side: a printed taper, a mesh's rounding. */
const JOIN_STRAIGHT = 0.25;
/** An outline narrower than this is a sliver, not an end. */
const MIN_ACROSS = 0.3;
const MAX_OUTLINE_POINTS = 3000;
/** How far the passage's cutter goes past both ends, so no skin is left in them. */
const PASSAGE_PAST = 1;
/** The share of the way along the outline in a pairing by angle: keeps points on a wall that points at the middle apart. */
const ALONG_SHARE = 0.15;

class AdapterError extends Error {
  constructor(readonly code: AdapterErrorCode, readonly body?: string) {
    super(code);
  }
}

export function signedArea(loop: readonly Vec2[]) {
  let sum = 0;
  for (let i = 0; i < loop.length; i += 1) {
    const a = loop[i];
    const b = loop[(i + 1) % loop.length];
    sum += a[0] * b[1] - b[0] * a[1];
  }
  return sum / 2;
}

function centroid(loop: readonly Vec2[]): Vec2 {
  let x = 0;
  let y = 0;
  let twice = 0;
  // From the first point, so an outline far from the origin keeps its digits.
  const [ox, oy] = loop[0];
  for (let i = 0; i < loop.length; i += 1) {
    const ax = loop[i][0] - ox;
    const ay = loop[i][1] - oy;
    const bx = loop[(i + 1) % loop.length][0] - ox;
    const by = loop[(i + 1) % loop.length][1] - oy;
    const cross = ax * by - bx * ay;
    twice += cross;
    x += (ax + bx) * cross;
    y += (ay + by) * cross;
  }
  return Math.abs(twice) < 1e-12 ? [ox, oy] : [ox + x / (3 * twice), oy + y / (3 * twice)];
}

/** Two directions square to `normal` and to one another; u × v = normal. */
export function planeAxes(normal: THREE.Vector3) {
  const start = Math.abs(normal.x) < 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 0, 1);
  const u = start.addScaledVector(normal, -start.dot(normal)).normalize();
  return { u, v: new THREE.Vector3().crossVectors(normal, u) };
}

const flatten = (points: readonly THREE.Vector3[], middle: THREE.Vector3, u: THREE.Vector3, v: THREE.Vector3): Vec2[] =>
  points.map((point) => [
    (point.x - middle.x) * u.x + (point.y - middle.y) * u.y + (point.z - middle.z) * u.z,
    (point.x - middle.x) * v.x + (point.y - middle.y) * v.y + (point.z - middle.z) * v.z,
  ]);

/** Reads one side of a body: its outline, the largest opening in it and how flat it is. Null where nothing is cut there. */
function readEnd(runtime: ManifoldToplevel, solid: ManifoldSolid, shape: WorkplaneShape, side: AdapterSide, reach: number): End | null {
  const normal = new THREE.Vector3(...ADAPTER_SIDE_AXES[side]).applyQuaternion(quaternionForShape(shape)).normalize();
  const { u, v } = planeAxes(normal);
  const free: Array<{ delete?: () => void }> = [];
  const keep = <T extends { delete?: () => void }>(value: T) => {
    free.push(value);
    return value;
  };
  try {
    // The body with this side up: slice() cuts level.
    const turned = keep(solid.transform([u.x, v.x, normal.x, 0, u.y, v.y, normal.y, 0, u.z, v.z, normal.z, 0, 0, 0, 0, 1]));
    const box = turned.boundingBox();
    const height = box.max[2];
    const deep = height - box.min[2];
    if (!(deep > READ_DEPTH)) return null;
    const tooDeep = !(deep > reach);
    const within = tooDeep ? 0 : reach;
    const depth = Math.min(Math.max(within, READ_DEPTH), (deep + within) / 2);
    let section = keep(turned.slice(height - depth));
    let tolerance = 0.002;
    section = keep(section.simplify(tolerance));
    while (section.numVert() > MAX_OUTLINE_POINTS && tolerance < 0.5) {
      tolerance *= 3;
      section = keep(section.simplify(tolerance));
    }
    const loops = section.toPolygons() as Vec2[][];
    const outer = loops.filter((loop) => loop.length > 2 && signedArea(loop) > 0);
    if (!outer.length) return null;
    const largest = Math.max(...outer.map(signedArea));
    const islands = outer.filter((loop) => signedArea(loop) > largest * 1e-3);
    // An end of several pieces (the legs of a table) is taken as one, with a line drawn tight round them.
    const outline = islands.length === 1 ? islands[0] : (keep(runtime.CrossSection.hull(islands)).toPolygons() as Vec2[][])[0];
    const holes = islands.length === 1 ? loops.filter((loop) => loop.length > 2 && signedArea(loop) < 0) : [];
    const opening = holes.reduce<Vec2[] | null>((best, loop) => (!best || signedArea(loop) < signedArea(best) ? loop : best), null);
    const bounds = keep(new runtime.CrossSection([outline], "Positive")).bounds();
    const across = [bounds.max[0] - bounds.min[0], bounds.max[1] - bounds.min[1]];
    const full = [box.max[0] - box.min[0], box.max[1] - box.min[1]];
    // On a curved side the cut grows fast with its depth; a small flat end, such as a nozzle's, stays as it is.
    const share = Math.min(across[0] / full[0], across[1] / full[1]);
    let flat = share;
    if (share < 0.35 && deep > depth + 0.2) {
      const below = keep(turned.slice(height - depth - 0.1)).bounds();
      const growth = Math.max((below.max[0] - below.min[0]) / across[0], (below.max[1] - below.min[1]) / across[1]);
      flat = growth > 1.35 ? 0 : 0.5;
    }
    if (Math.min(...across) < MIN_ACROSS) flat = 0;
    const plane = height - within;
    const place = ([x, y]: Vec2) => new THREE.Vector3().addScaledVector(u, x).addScaledVector(v, y).addScaledVector(normal, plane);
    return {
      side, normal, flat, tooDeep,
      outline: outline.map(place),
      opening: opening && Math.abs(signedArea(opening)) > 0.1 ? opening.map(place) : null,
      middle: place(centroid(outline)),
    };
  } finally {
    free.forEach(freeManifold);
  }
}

/**
 * The plug or sleeve of an end. The body is looked at from its end all the way the part reaches: where any of it stands is
 * kept free, so the part goes on however the rim is rounded. A body that gets wider or narrower on the way would only
 * touch at one place; it is refused.
 */
function joinFor(runtime: ManifoldToplevel, solid: ManifoldSolid, end: End, join: Exclude<AdapterJoin, "none">, options: AdapterOptions, name: string): Join {
  const { u, v } = planeAxes(end.normal);
  const { x: ox, y: oy, z: oz } = end.middle;
  const free: Array<{ delete?: () => void }> = [];
  const keep = <T extends { delete?: () => void }>(value: T) => {
    free.push(value);
    return value;
  };
  const place = ([x, y]: Vec2) => end.middle.clone().addScaledVector(u, x).addScaledVector(v, y);
  const largest = (loops: Vec2[][], sign: 1 | -1) => loops.reduce<Vec2[] | null>((best, loop) => (loop.length > 2 && signedArea(loop) * sign > (best ? signedArea(best) * sign : 0.1) ? loop : best), null);
  try {
    const depth = options.joinDepth;
    // The end at height 0, the body below it.
    const n = end.normal;
    const turned = keep(solid.transform([u.x, v.x, n.x, 0, u.y, v.y, n.y, 0, u.z, v.z, n.z, 0, -(ox * u.x + oy * u.y + oz * u.z), -(ox * v.x + oy * v.y + oz * v.z), -(ox * n.x + oy * n.y + oz * n.z), 1]));
    // As deep as the body at most: a plug may end level with its far side, not come out there, and a sleeve covers it whole.
    if (-turned.boundingBox().min[2] < depth - READ_DEPTH / 2) throw new AdapterError("joinTooDeep", name);
    const upper = keep(turned.trimByPlane([0, 0, 1], -(depth + options.joinGap)));
    const seen = keep(keep(upper.project()).simplify(0.002));
    const loopsSeen = seen.toPolygons() as Vec2[][];
    const pieces = loopsSeen.filter((loop) => loop.length > 2 && signedArea(loop) > 0.1);
    if (!pieces.length) throw new AdapterError("kernel");
    const round = keep(runtime.CrossSection.compose(pieces.map((loop) => keep(new runtime.CrossSection([loop], "Positive")))));
    const outside = pieces.length === 1 ? round : keep(round.hull());
    // Halfway down and at the bottom, clear of a rounded rim.
    const sections = [depth / 2, depth - READ_DEPTH].map((down) => keep(turned.slice(-down)));
    const apart = (wide: typeof outside, narrow: typeof outside) => keep(wide.subtract(keep(narrow.offset(JOIN_STRAIGHT, "Round", 2, 64)))).area() > 0.05;
    const prism = (section: typeof outside) => keep(keep(section.extrude(depth + JOIN_OVERLAP)).translate([0, 0, -depth]));
    const back = (part: ManifoldSolid) => part.transform([u.x, u.y, u.z, 0, v.x, v.y, v.z, 0, n.x, n.y, n.z, 0, ox, oy, oz, 1]);

    if (join === "sleeve") {
      for (const section of sections) {
        const filled = keep(section.hull());
        if (apart(keep(outside.hull()), filled)) throw new AdapterError("joinNotStraight", name);
      }
      const inner = keep(keep(outside.offset(options.joinGap, "Round", 2, 64)).simplify(0.002));
      const wide = keep(keep(outside.offset(options.joinGap + options.joinWall, "Round", 2, 64)).simplify(0.002));
      const pocket = keep(keep(inner.extrude(depth + PASSAGE_PAST)).translate([0, 0, -(depth + PASSAGE_PAST)]));
      return { kind: "sleeve", solid: back(pocket), depth, outline: largest(wide.toPolygons() as Vec2[][], 1)!.map(place), bore: null };
    }

    const hole = pieces.length === 1 ? largest(loopsSeen, -1) : null;
    if (!hole) throw new AdapterError(end.opening ? "joinTooDeep" : "joinNoOpening", name);
    const opening = keep(new runtime.CrossSection([[...hole].reverse()], "Positive"));
    for (const section of sections) {
      const there = largest(section.toPolygons() as Vec2[][], -1);
      if (!there || apart(keep(new runtime.CrossSection([[...there].reverse()], "Positive")), opening)) throw new AdapterError("joinNotStraight", name);
    }
    const plug = keep(keep(opening.offset(-options.joinGap, "Round", 2, 64)).simplify(0.002));
    if (!(plug.area() > 0.5)) throw new AdapterError("joinNoOpening", name);
    if (options.inside === "solid") return { kind: "plug", solid: back(prism(plug)), depth, outline: end.outline, bore: null };
    const bore = largest(keep(keep(plug.offset(-options.joinWall, "Round", 2, 64)).simplify(0.002)).toPolygons() as Vec2[][], 1);
    if (!bore) throw new AdapterError("wallTooThick", name);
    return { kind: "plug", solid: back(prism(plug)), depth, outline: end.outline, bore: bore.map(place) };
  } finally {
    free.forEach(freeManifold);
  }
}

/** The two ends that face one another best, among the sides left open; null where no two leave room between them. */
function facingEnds(first: readonly End[], second: readonly End[]): [End, End] | null {
  let best: { ends: [End, End]; score: number } | null = null;
  for (const a of first) {
    for (const b of second) {
      const way = b.middle.clone().sub(a.middle);
      const length = way.length();
      if (length < MIN_ROOM) continue;
      way.divideScalar(length);
      const out = a.normal.dot(way);
      const into = -b.normal.dot(way);
      if (out <= 0.02 || into <= 0.02) continue;
      const facing = -a.normal.dot(b.normal);
      const score = out + into + facing * 0.75 + Math.min(a.flat, 0.5) * 2 + Math.min(b.flat, 0.5) * 2;
      if (!best || score > best.score + 1e-9) best = { ends: [a, b], score };
    }
  }
  return best?.ends ?? null;
}

/** Whether every part of the outline is seen from its middle, so an angle names one point of it. */
function seenFromMiddle(loop: readonly Vec2[]) {
  let turned = 0;
  for (let i = 0; i < loop.length; i += 1) {
    const a = loop[i];
    const b = loop[(i + 1) % loop.length];
    const cross = a[0] * b[1] - a[1] * b[0];
    const step = Math.atan2(cross, a[0] * b[0] + a[1] * b[1]);
    if (step < -1e-7) return false;
    turned += step;
  }
  return Math.abs(turned - Math.PI * 2) < 1e-3;
}

type Track = { points: Vec2[]; at: number[] };

/** The outline from `start` on (a point index and how far to the next), each point with its place from 0 to 1. */
function track(loop: readonly Vec2[], start: { index: number; part: number }, byAngle: boolean): Track {
  const from = loop[start.index];
  const to = loop[(start.index + 1) % loop.length];
  const first: Vec2 = [from[0] + (to[0] - from[0]) * start.part, from[1] + (to[1] - from[1]) * start.part];
  const points: Vec2[] = [first];
  for (let i = 1; i <= loop.length; i += 1) points.push(loop[(start.index + i) % loop.length]);
  points.push(first);
  const steps: Array<[number, number]> = [];
  let length = 0;
  let angle = 0;
  for (let i = 1; i < points.length; i += 1) {
    const [a, b] = [points[i - 1], points[i]];
    const along = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const turn = Math.max(0, Math.atan2(a[0] * b[1] - a[1] * b[0], a[0] * b[0] + a[1] * b[1]));
    steps.push([along, turn]);
    length += along;
    angle += turn;
  }
  const share = byAngle ? ALONG_SHARE : 1;
  const at = [0];
  let place = 0;
  for (const [along, turn] of steps) {
    place += share * along / length + (1 - share) * turn / (angle || 1);
    at.push(place);
  }
  at[at.length - 1] = 1;
  return { points, at };
}

function pointOnTrack({ points, at }: Track, place: number): Vec2 {
  let low = 0;
  let high = at.length - 1;
  while (high - low > 1) {
    const mid = (low + high) >> 1;
    if (at[mid] <= place) low = mid;
    else high = mid;
  }
  const span = at[high] - at[low];
  const part = span > 1e-12 ? Math.min(1, Math.max(0, (place - at[low]) / span)) : 0;
  const [a, b] = [points[low], points[high]];
  return [a[0] + (b[0] - a[0]) * part, a[1] + (b[1] - a[1]) * part];
}

/** Where the ray to the right of the middle leaves the outline. */
function rightmostCrossing(loop: readonly Vec2[]) {
  let found = { index: 0, part: 0 };
  let farthest = -Infinity;
  for (let index = 0; index < loop.length; index += 1) {
    const a = loop[index];
    const b = loop[(index + 1) % loop.length];
    if (!(a[1] <= 0 && b[1] > 0)) continue;
    const part = -a[1] / (b[1] - a[1]);
    const x = a[0] + (b[0] - a[0]) * part;
    if (x > farthest) {
      farthest = x;
      found = { index, part };
    }
  }
  return found;
}

/**
 * Pairs the points of two outlines, both round their own middle and running the same way. Every corner of either is kept,
 * so each end of the adapter has exactly the outline of its body.
 */
export function pairOutlines(a: readonly Vec2[], b: readonly Vec2[]): Array<[Vec2, Vec2]> {
  const byAngle = seenFromMiddle(a) && seenFromMiddle(b);
  const first = track(a, rightmostCrossing(a), byAngle);
  let second = track(b, rightmostCrossing(b), byAngle);
  if (!byAngle) {
    // By the way along: the start on the second outline is the one with the shortest way between all pairs, both outlines
    // brought to one size.
    const size = (loop: readonly Vec2[]) => Math.sqrt(Math.abs(signedArea(loop))) || 1;
    const [sizeA, sizeB] = [size(a), size(b)];
    const samples = 180;
    const pointsA = Array.from({ length: samples }, (_, i) => pointOnTrack(first, i / samples).map((value) => value / sizeA) as Vec2);
    const pointsB = Array.from({ length: samples }, (_, i) => pointOnTrack(second, i / samples).map((value) => value / sizeB) as Vec2);
    let bestShift = 0;
    let least = Infinity;
    for (let shift = 0; shift < samples; shift += 1) {
      let sum = 0;
      for (let i = 0; i < samples; i += 1) {
        const p = pointsA[i];
        const q = pointsB[(i + shift) % samples];
        sum += (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2;
      }
      if (sum < least - 1e-9) {
        least = sum;
        bestShift = shift;
      }
    }
    if (bestShift) {
      const start = bestShift / samples;
      let index = second.at.findIndex((place, i) => i + 1 < second.at.length && place <= start && second.at[i + 1] > start);
      if (index < 0) index = 0;
      const span = second.at[index + 1] - second.at[index];
      second = track(second.points.slice(0, -1), { index, part: span > 0 ? (start - second.at[index]) / span : 0 }, false);
    }
  }
  const places = [...first.at.slice(0, -1), ...second.at.slice(0, -1)].sort((p, q) => p - q);
  const pairs: Array<[Vec2, Vec2]> = [];
  let last = -1;
  for (const place of places) {
    if (place - last < 1e-7 || 1 - place < 1e-7) continue;
    last = place;
    pairs.push([pointOnTrack(first, place), pointOnTrack(second, place)]);
  }
  return pairs;
}

/** How far four corners of a wall panel are from lying in one plane. */
function warp(a0: THREE.Vector3, a1: THREE.Vector3, b0: THREE.Vector3, b1: THREE.Vector3) {
  const across = a1.clone().sub(b0).cross(b1.clone().sub(a0));
  const size = across.length();
  return size < 1e-9 ? 0 : Math.abs(a0.clone().sub(b0).dot(across)) / size;
}

/** How strongly a smooth curve leaves both its ends, for the way between them and how the second end faces the first. */
function pullAlong(way: THREE.Vector3, normalA: THREE.Vector3, facing: number) {
  const angle = Math.acos(Math.min(1, Math.max(-1, facing)));
  const bend = angle > 1e-4 ? 2 * Math.tan(angle / 4) / Math.sin(angle / 2) : 1;
  const straight = Math.max(0, facing);
  return bend * (way.length() * (1 - straight) + Math.max(0, way.dot(normalA)) * straight);
}

type Rail = [THREE.Vector3, THREE.Vector3];

/**
 * The walls and both caps between two outlines as one closed body. `past` carries it on straight beyond both ends.
 */
export function loftBetween(runtime: ManifoldToplevel, from: readonly THREE.Vector3[], to: readonly THREE.Vector3[], normalA: THREE.Vector3, normalB: THREE.Vector3, smooth: number, past: number | readonly [number, number]): ManifoldSolid {
  const travelB = normalB.clone().negate();
  const axesA = planeAxes(normalA);
  // The second end's axes are the first's, turned the shortest way: an outline does not twist on its way.
  const turn = new THREE.Quaternion();
  const facing = normalA.dot(travelB);
  const middleOf = (points: readonly THREE.Vector3[], normal: THREE.Vector3) => {
    const axes = planeAxes(normal);
    const [x, y] = centroid(flatten(points, points[0], axes.u, axes.v));
    return points[0].clone().addScaledVector(axes.u, x).addScaledVector(axes.v, y);
  };
  const middleA = middleOf(from, normalA);
  const middleB = middleOf(to, normalB);
  if (facing < -0.9999) {
    // Back the way it came (two tops side by side): over the line between the two ends.
    const hinge = new THREE.Vector3().crossVectors(normalA, middleB.clone().sub(middleA));
    turn.setFromAxisAngle(hinge.lengthSq() > 1e-9 ? hinge.normalize() : axesA.u, Math.PI);
  } else turn.setFromUnitVectors(normalA, travelB);
  const uB = axesA.u.clone().applyQuaternion(turn);
  const vB = axesA.v.clone().applyQuaternion(turn);
  const forward = (loop: Vec2[]) => (signedArea(loop) < 0 ? loop.reverse() : loop);
  const pairs = pairOutlines(forward(flatten(from, middleA, axesA.u, axesA.v)), forward(flatten(to, middleB, uB, vB)));
  const rails: Rail[] = pairs.map(([p, q]) => [
    middleA.clone().addScaledVector(axesA.u, p[0]).addScaledVector(axesA.v, p[1]),
    middleB.clone().addScaledVector(uB, q[0]).addScaledVector(vB, q[1]),
  ]);
  // A panel whose corners are not in one plane is a curved surface: it is drawn with narrower strips.
  const fine: Rail[] = [];
  rails.forEach(([a0, b0], index) => {
    const [a1, b1] = rails[(index + 1) % rails.length];
    const strips = Math.min(64, Math.max(1, Math.ceil(warp(a0, a1, b0, b1) / 0.05)));
    for (let i = 0; i < strips; i += 1) fine.push([a0.clone().lerp(a1, i / strips), b0.clone().lerp(b1, i / strips)]);
  });
  if (fine.length < 3) throw new AdapterError("kernel");

  // Curves for the smooth part. Between ends that face one another each point moves sideways on an S-curve and evenly along
  // the way; round a bend the curve is as strong as a circle's arc would ask for.
  let farthest = 0;
  const pulls = fine.map(([a, b]) => {
    const way = b.clone().sub(a);
    farthest = Math.max(farthest, way.length());
    return pullAlong(way, normalA, facing);
  });
  const steps = smooth > 0 ? Math.min(64, Math.max(12, Math.ceil(Math.sqrt(farthest * smooth * 6)))) : 1;
  const [pastA, pastB] = typeof past === "number" ? [past, past] : past;
  const rings: THREE.Vector3[][] = [];
  if (pastA > 0) rings.push(fine.map(([a]) => a.clone().addScaledVector(normalA, -pastA)));
  for (let step = 0; step <= steps; step += 1) {
    const at = step / steps;
    const [h1, h2, h3] = [at ** 3 - 2 * at ** 2 + at, 3 * at ** 2 - 2 * at ** 3, at ** 3 - at ** 2];
    rings.push(fine.map(([a, b], index) => {
      if (step === 0) return a.clone();
      if (step === steps) return b.clone();
      const point = a.clone().lerp(b, at);
      if (smooth <= 0) return point;
      const curved = a.clone().lerp(b, h2).addScaledVector(normalA, h1 * pulls[index]).addScaledVector(travelB, h3 * pulls[index]);
      return point.lerp(curved, smooth);
    }));
  }
  if (pastB > 0) rings.push(fine.map(([, b]) => b.clone().addScaledVector(travelB, pastB)));
  checkRings(runtime, rings);
  return solidFromRings(runtime, rings, flatten(rings[0], middleA, axesA.u, axesA.v), flatten(rings[rings.length - 1], middleB, uB, vB));
}

/** Rings of points, each paired with the next, as one closed body; the first and the last also as they lie in their planes. */
function solidFromRings(runtime: ManifoldToplevel, rings: readonly THREE.Vector3[][], firstCap: Vec2[], lastCap: Vec2[]): ManifoldSolid {
  const count = rings[0].length;
  const vertices = new Float32Array(rings.length * count * 3);
  rings.forEach((ring, r) => ring.forEach((point, i) => vertices.set([point.x, point.y, point.z], (r * count + i) * 3)));
  const triangles: number[] = [];
  for (let r = 0; r + 1 < rings.length; r += 1) {
    for (let i = 0; i < count; i += 1) {
      const next = (i + 1) % count;
      const [a, b, c, d] = [r * count + i, r * count + next, (r + 1) * count + next, (r + 1) * count + i];
      // Along the shorter diagonal, so a strip between a corner and an arc does not crease.
      if (rings[r][i].distanceToSquared(rings[r + 1][next]) <= rings[r][next].distanceToSquared(rings[r + 1][i])) triangles.push(a, b, c, a, c, d);
      else triangles.push(a, b, d, b, c, d);
    }
  }
  const last = (rings.length - 1) * count;
  for (const [a, b, c] of runtime.triangulate([firstCap], 1e-5)) triangles.push(a, c, b);
  for (const [a, b, c] of runtime.triangulate([lastCap], 1e-5)) triangles.push(last + a, last + b, last + c);
  const mesh = new runtime.Mesh({ numProp: 3, vertProperties: vertices, triVerts: new Uint32Array(triangles) });
  const solid = new runtime.Manifold(mesh);
  if (solid.status() !== "NoError" || !(solid.volume() > 1e-6)) {
    solid.delete?.();
    throw new AdapterError("folds");
  }
  return solid;
}

/** One place on the way of an adapter that keeps its size: the plane its outline lies in there, square to the way. */
type Station = { middle: THREE.Vector3; u: THREE.Vector3; v: THREE.Vector3; /** The part of the way behind it, 0 to 1. */ share: number };

/** How strongly the way leaves its two ends: 1 is the curve of the smooth walls, more goes on straighter for longer. */
type Strengths = readonly [number, number];
const WAY_STRENGTHS = [0.5, 0.75, 1, 1.5, 2, 3];
/** How much wider than the outline a bend has to be, so that its inner side is not pressed to a point. */
const BEND_ROOM = 1.1;
/** The parts an adapter that keeps its size is checked in for running through itself further on. */
const WAY_PARTS = 8;

/** The curve from the middle of one end to the middle of the other that leaves both square, and where it heads. */
function curveBetween(a: End, b: End, [strengthA, strengthB]: Strengths) {
  const travelB = b.normal.clone().negate();
  const way = b.middle.clone().sub(a.middle);
  const pull = pullAlong(way, a.normal, a.normal.dot(travelB));
  const [pullA, pullB] = [strengthA * pull, strengthB * pull];
  return {
    travelB,
    place: (at: number) => a.middle.clone()
      .addScaledVector(way, 3 * at ** 2 - 2 * at ** 3)
      .addScaledVector(a.normal, (at ** 3 - 2 * at ** 2 + at) * pullA)
      .addScaledVector(travelB, (at ** 3 - at ** 2) * pullB),
    heading: (at: number) => way.clone().multiplyScalar(6 * at - 6 * at ** 2)
      .addScaledVector(a.normal, (3 * at ** 2 - 4 * at + 1) * pullA)
      .addScaledVector(travelB, (3 * at ** 2 - 2 * at) * pullB),
  };
}

/** How long a way is and the radius of its sharpest bend. */
function measureWay(a: End, b: End, strengths: Strengths) {
  const { place, heading } = curveBetween(a, b, strengths);
  const samples = 96;
  let [length, radius] = [0, Infinity];
  let [middle, ahead] = [place(0), heading(0)];
  for (let i = 1; i <= samples; i += 1) {
    const [next, then] = [place(i / samples), heading(i / samples)];
    const step = next.distanceTo(middle);
    const turn = ahead.angleTo(then);
    length += step;
    if (turn > 1e-9) radius = Math.min(radius, step / turn);
    [middle, ahead] = [next, then];
  }
  return { strengths, length, radius };
}

/**
 * The ways worth trying, the best first: the curve of the smooth walls where it bends widely enough for the outline, or
 * the shortest that does. Where none does, the ones that bend most widely: a flat duct may still go round one of them.
 */
function waysToTry(a: End, b: End): Strengths[] {
  const reachOf = (end: End) => Math.max(...end.outline.map((point) => point.distanceTo(end.middle)));
  const needed = Math.max(reachOf(a), reachOf(b)) * BEND_ROOM;
  const usual = measureWay(a, b, [1, 1]);
  if (usual.radius >= needed) return [usual.strengths];
  const all = WAY_STRENGTHS.flatMap((first) => WAY_STRENGTHS.map((second) => measureWay(a, b, [first, second])));
  const wide = all.filter(({ radius }) => radius >= needed).sort((p, q) => p.length - q.length);
  // The usual curve is tried anyway.
  const rest = all.filter(({ radius, strengths: [first, second] }) => radius < needed && !(first === 1 && second === 1)).sort((p, q) => q.radius - p.radius);
  return [...wide.slice(0, 2), usual, ...rest.slice(0, 2)].map(({ strengths }) => strengths);
}

/**
 * The stations of the way from end to end. The outline's directions are carried along without turning about the way.
 * Where that leaves two outlines askew that would lie alike by the shortest turn between the ends (two square ducts round a bend that also goes sideways), the difference is spread over the whole way.
 */
function wayBetween(a: End, b: End, strengths: Strengths, steps: number): Station[] {
  const { travelB, place, heading } = curveBetween(a, b, strengths);
  let { u, v } = planeAxes(a.normal);
  const first = { u, v };
  let ahead = a.normal;
  let length = 0;
  let last = a.middle;
  const stations: Station[] = [{ middle: a.middle.clone(), u, v, share: 0 }];
  // Finer than the rings, so that the length and the carried directions do not depend on their number.
  const between = Math.max(1, Math.ceil(256 / steps));
  for (let i = 1; i <= steps * between; i += 1) {
    const at = i / (steps * between);
    const next = i === steps * between ? travelB : heading(at);
    if (!(next.length() > 1e-9)) throw new AdapterError("tooTight");
    const turn = new THREE.Quaternion().setFromUnitVectors(ahead, next.clone().normalize());
    u = u.clone().applyQuaternion(turn);
    v = v.clone().applyQuaternion(turn);
    ahead = next.clone().normalize();
    const middle = place(at);
    length += middle.distanceTo(last);
    last = middle;
    if (i % between === 0) stations.push({ middle, u, v, share: length });
  }
  for (const station of stations) station.share /= length;

  const shortest = first.u.clone().applyQuaternion(new THREE.Quaternion().setFromUnitVectors(a.normal, travelB));
  const twist = Math.atan2(shortest.dot(v), shortest.dot(u));
  if (Math.abs(twist) > 1e-6 && a.normal.dot(travelB) > -0.9999) {
    const start = atOneSize(flatten(a.outline, a.middle, first.u, first.v));
    const carried = atOneSize(flatten(b.outline, b.middle, u, v));
    const [cos, sin] = [Math.cos(twist), Math.sin(twist)];
    const turned = carried.map(([x, y]): Vec2 => [x * cos + y * sin, y * cos - x * sin]);
    if (skewBetween(start, turned) < skewBetween(start, carried) * 0.95) {
      for (const station of stations) {
        const turn = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3().crossVectors(station.u, station.v).normalize(), twist * station.share);
        station.u = station.u.clone().applyQuaternion(turn);
        station.v = station.v.clone().applyQuaternion(turn);
      }
    }
  }
  return stations;
}

/** An outline round its own middle with an area of 1, running the way pairOutlines wants. */
function atOneSize(loop: Vec2[]): Vec2[] {
  if (signedArea(loop) < 0) loop.reverse();
  const [x0, y0] = centroid(loop);
  const size = Math.sqrt(Math.abs(signedArea(loop))) || 1;
  return loop.map(([x, y]): Vec2 => [(x - x0) / size, (y - y0) / size]);
}

/**
 * How twisted the walls between two outlines of one size are. How much the outlines overlap would not tell: a small one
 * lies inside a large one however it is turned, and a long duct covers more of a square one when it lies across its corners.
 */
function skewBetween(a: readonly Vec2[], b: readonly Vec2[]) {
  const pairs = pairOutlines(a, b);
  return pairs.reduce((sum, [p0, q0], i) => {
    const [p1, q1] = pairs[(i + 1) % pairs.length];
    return sum + warp(new THREE.Vector3(...p0, 0), new THREE.Vector3(...p1, 0), new THREE.Vector3(...q0, 1), new THREE.Vector3(...q1, 1));
  }, 0);
}

/** The body between two outlines carried along a way. Its size goes from the one to the other by the length of the way. */
function carryAlong(runtime: ManifoldToplevel, from: readonly THREE.Vector3[], to: readonly THREE.Vector3[], stations: readonly Station[], smooth: number, past: readonly [number, number], check: boolean): ManifoldSolid {
  const [start, end] = [stations[0], stations[stations.length - 1]];
  // Paired round their own middles, and placed by where they lie to the way: an opening may sit off the middle of its end.
  const placed = (points: readonly THREE.Vector3[], { middle, u, v }: Station) => {
    const loop = flatten(points, middle, u, v);
    if (signedArea(loop) < 0) loop.reverse();
    const own = centroid(loop);
    return { own, loop: loop.map(([x, y]): Vec2 => [x - own[0], y - own[1]]) };
  };
  const [a, b] = [placed(from, start), placed(to, end)];
  const pairs = pairOutlines(a.loop, b.loop).map(([p, q]): [Vec2, Vec2] => [[p[0] + a.own[0], p[1] + a.own[1]], [q[0] + b.own[0], q[1] + b.own[1]]]);
  const mix = (p: Vec2, q: Vec2, part: number): Vec2 => [p[0] + (q[0] - p[0]) * part, p[1] + (q[1] - p[1]) * part];
  // Strips as narrow as for the walls from point to point, measured with the way laid out straight.
  const fine: Array<[Vec2, Vec2]> = [];
  const length = stations.reduce((sum, station, i) => (i ? sum + station.middle.distanceTo(stations[i - 1].middle) : 0), 0);
  pairs.forEach(([p0, q0], index) => {
    const [p1, q1] = pairs[(index + 1) % pairs.length];
    const bent = warp(new THREE.Vector3(...p0, 0), new THREE.Vector3(...p1, 0), new THREE.Vector3(...q0, length), new THREE.Vector3(...q1, length));
    const strips = Math.min(64, Math.max(1, Math.ceil(bent / 0.05)));
    for (let i = 0; i < strips; i += 1) fine.push([mix(p0, p1, i / strips), mix(q0, q1, i / strips)]);
  });
  if (fine.length < 3) throw new AdapterError("kernel");

  const flat = stations.map(({ share }) => {
    const part = share + (share * share * (3 - 2 * share) - share) * smooth;
    return fine.map(([p, q]) => mix(p, q, part));
  });
  const rings = flat.map((loop, i) => loop.map(([x, y]) => stations[i].middle.clone().addScaledVector(stations[i].u, x).addScaledVector(stations[i].v, y)));
  const [firstCap, lastCap] = [flat[0], flat[flat.length - 1]];
  const beyond = (station: Station, by: number) => new THREE.Vector3().crossVectors(station.u, station.v).multiplyScalar(by);
  const [pastA, pastB] = typeof past === "number" ? [past, past] : past;
  const all = [
    ...(pastA > 0 ? [rings[0].map((point) => point.clone().add(beyond(start, -pastA)))] : []),
    ...rings,
    ...(pastB > 0 ? [rings[rings.length - 1].map((point) => point.clone().add(beyond(end, pastB)))] : []),
  ];
  checkRings(runtime, all);
  if (check && rings.length > WAY_PARTS) checkParts(runtime, rings, flat);
  return solidFromRings(runtime, all, firstCap, lastCap);
}

/** Refuses a body that runs through itself further along the way, which each ring and the next do not show. */
function checkParts(runtime: ManifoldToplevel, rings: readonly THREE.Vector3[][], flat: readonly Vec2[][]) {
  const parts: ManifoldSolid[] = [];
  try {
    const ends = Array.from({ length: WAY_PARTS + 1 }, (_, i) => Math.round((i * (rings.length - 1)) / WAY_PARTS));
    for (let i = 0; i < WAY_PARTS; i += 1) parts.push(solidFromRings(runtime, rings.slice(ends[i], ends[i + 1] + 1), flat[ends[i]], flat[ends[i + 1]]));
    for (let i = 0; i < parts.length; i += 1) {
      for (let j = i + 2; j < parts.length; j += 1) {
        const shared = parts[i].intersect(parts[j]);
        const volume = shared.volume();
        freeManifold(shared);
        if (volume > 0.01) throw new AdapterError("folds");
      }
    }
  } finally {
    parts.forEach(freeManifold);
  }
}

/** The way of an adapter that keeps its size, and its body, on the first way on which it does not fold. */
function keptSizeBetween(runtime: ManifoldToplevel, a: End, b: End, smooth: number, past: readonly [number, number]) {
  const way = b.middle.clone().sub(a.middle);
  const aside = way.clone().addScaledVector(a.normal, -way.dot(a.normal)).length();
  const inLine = aside < 1e-3 && -a.normal.dot(b.normal) > 1 - 1e-9;
  const steps = inLine && smooth <= 0 ? 1 : Math.min(96, Math.max(24, Math.ceil(Math.sqrt(way.length() * 12))));
  for (const strengths of inLine ? [[1, 1] as const] : waysToTry(a, b)) {
    try {
      const stations = wayBetween(a, b, strengths, steps);
      return { stations, body: carryAlong(runtime, a.outline, b.outline, stations, smooth, past, !inLine) };
    } catch (error) {
      if (!(error instanceof AdapterError && (error.code === "folds" || error.code === "tooTight"))) throw error;
    }
  }
  throw new AdapterError("tooTight");
}

/**
 * A body that folds through itself is closed all the same, so the kernel takes it: each ring of points has to lie ahead of
 * the one before it all round, and its outline may not cross itself.
 */
function checkRings(runtime: ManifoldToplevel, rings: readonly THREE.Vector3[][]) {
  const every = Math.max(1, Math.floor(rings.length / 16));
  for (let r = 0; r < rings.length; r += 1) {
    const ring = rings[r];
    const normal = new THREE.Vector3();
    const from = ring[0];
    for (let i = 0; i < ring.length; i += 1) normal.add(ring[i].clone().sub(from).cross(ring[(i + 1) % ring.length].clone().sub(from)));
    const area = normal.length() / 2;
    if (!(area > 1e-6)) throw new AdapterError("folds");
    normal.normalize();
    for (let i = 0; i < ring.length; i += 1) {
      if (r > 0 && ring[i].clone().sub(rings[r - 1][i]).dot(normal) <= 1e-7) throw new AdapterError("folds");
      if (r + 1 < rings.length && rings[r + 1][i].clone().sub(ring[i]).dot(normal) <= 1e-7) throw new AdapterError("folds");
    }
    if (r === 0 || r === rings.length - 1 || r % every) continue;
    const { u, v } = planeAxes(normal);
    const section = new runtime.CrossSection([flatten(ring, from, u, v)], "NonZero");
    let covered: number;
    try {
      // Crossing itself, an outline covers more than the sum its turns come to.
      covered = section.area();
    } finally {
      section.delete?.();
    }
    if (covered > area * 1.002 + 0.01) throw new AdapterError("folds");
  }
}

/** The passage's outline at one end: the body's opening, or the outline drawn in by the wall. */
function passageOutline(runtime: ManifoldToplevel, end: End, options: AdapterOptions, name: string): THREE.Vector3[] {
  if (options.inside === "openings" && end.opening) return end.opening;
  const { u, v } = planeAxes(end.normal);
  const loop = flatten(end.outline, end.middle, u, v);
  const free: Array<{ delete?: () => void }> = [];
  const keep = <T extends { delete?: () => void }>(value: T) => {
    free.push(value);
    return value;
  };
  let loops: Vec2[][];
  try {
    const section = keep(new runtime.CrossSection([loop], "Positive"));
    const drawnIn = keep(section.offset(-options.wall, "Round", 2, 64));
    const clean = keep(drawnIn.simplify(0.002));
    loops = (clean.toPolygons() as Vec2[][]).filter((points) => points.length > 2 && signedArea(points) > 0.1);
  } finally {
    free.forEach(freeManifold);
  }
  if (!loops.length) throw new AdapterError("wallTooThick", name);
  const largest = loops.reduce((best, points) => (signedArea(points) > signedArea(best) ? points : best));
  return largest.map(([x, y]) => end.middle.clone().addScaledVector(u, x).addScaledVector(v, y));
}

/** The text for what went wrong, in the interface's language. */
export function adapterErrorMessage(code: AdapterErrorCode, body = "", detail = "") {
  switch (code) {
    case "needsTwo": return t("adapter.error.needsTwo");
    case "notClosed": return t("adapter.error.notClosed", { name: body });
    case "noRoom": return t("adapter.error.noRoom");
    case "notFlat": return t("adapter.error.notFlat", { name: body });
    case "reachTooDeep": return t("adapter.error.reachTooDeep", { name: body });
    case "wallTooThick": return t("adapter.error.wallTooThick", { name: body });
    case "folds": return t("adapter.error.folds");
    case "tooTight": return t("adapter.error.tooTight", { option: t("adapter.keepSize") });
    case "passage": return t("adapter.error.passage");
    case "joinNoOpening": return t("adapter.error.joinNoOpening", { name: body });
    case "joinTooDeep": return t("adapter.error.joinTooDeep", { name: body });
    case "joinNotStraight": return t("adapter.error.joinNotStraight", { name: body });
    case "kernel": return detail && isProgramLoadErrorMessage(detail) ? localizedErrorDetail(detail) : detail ? t("adapter.error.kernelDetail", { message: localizedErrorDetail(detail) }) : t("adapter.error.kernel");
  }
}

/** Drops triangles whose corners collapse to the same Float32 point after a boolean union along a sleeve seam. */
function withoutCollapsedTriangles(positions: number[]): number[] {
  const f = Math.fround;
  const kept: number[] = [];
  for (let i = 0; i + 8 < positions.length; i += 9) {
    const ax = f(positions[i]), ay = f(positions[i + 1]), az = f(positions[i + 2]);
    const bx = f(positions[i + 3]), by = f(positions[i + 4]), bz = f(positions[i + 5]);
    const cx = f(positions[i + 6]), cy = f(positions[i + 7]), cz = f(positions[i + 8]);
    if ((ax === bx && ay === by && az === bz) || (bx === cx && by === cy && bz === cz) || (cx === ax && cy === ay && cz === az)) continue;
    kept.push(positions[i], positions[i + 1], positions[i + 2], positions[i + 3], positions[i + 4], positions[i + 5], positions[i + 6], positions[i + 7], positions[i + 8]);
  }
  return kept;
}

export async function adapterForShapes(targets: readonly WorkplaneShape[], given: unknown): Promise<AdapterResult> {
  const fail = (code: AdapterErrorCode, body?: string, detail?: string): AdapterResult => ({ adapter: null, error: adapterErrorMessage(code, body, detail), code });
  const bodies = adapterTargets(targets);
  if (bodies.length !== 2) return fail("needsTwo");
  const options = normalizeAdapterOptions(given);
  const created: ManifoldSolid[] = [];
  try {
    const runtime = await getManifoldRuntime();
    const solids = bodies.map((shape) => {
      const solid = targetsToManifoldSolid(runtime, [shape.hole ? withHoleMode(shape, false) : shape], created);
      if (!solid) throw new AdapterError("notClosed", displayShapeName(shape));
      return solid;
    });
    const endsOf = (index: 0 | 1) => {
      const choice = index ? options.sideB : options.sideA;
      const sides = choice === "auto" ? ADAPTER_SIDES : [choice];
      return sides.map((side) => readEnd(runtime, solids[index], bodies[index], side, (index ? options.joinB : options.joinA) === "none" ? options.reach : 0)).filter((end): end is End => end !== null);
    };
    const [first, second] = [endsOf(0), endsOf(1)];
    if (!first.length) throw new AdapterError("notFlat", displayShapeName(bodies[0]));
    if (!second.length) throw new AdapterError("notFlat", displayShapeName(bodies[1]));
    // Two sides picked by hand are taken as they are: a bend may start away from the other body.
    const ends = options.sideA !== "auto" && options.sideB !== "auto" ? [first[0], second[0]] as [End, End] : facingEnds(first, second);
    if (!ends) throw new AdapterError("noRoom");
    ends.forEach((end, index) => {
      if (end.tooDeep) throw new AdapterError("reachTooDeep", displayShapeName(bodies[index]));
      if (end.flat === 0) throw new AdapterError("notFlat", displayShapeName(bodies[index]));
    });
    const [a, b] = ends;
    const facing = -a.normal.dot(b.normal);
    const way = b.middle.clone().sub(a.middle);
    if (way.length() < MIN_ROOM || (facing > 0.9 && way.dot(a.normal) < MIN_ROOM)) throw new AdapterError("noRoom");
    // Straight walls cannot turn further than a right angle: such an adapter is always bent.
    const smooth = facing < -0.01 ? 1 : options.smooth / 100;
    const joins = ends.map((end, index) => {
      const join = index ? options.joinB : options.joinA;
      if (join === "none") return null;
      const made = joinFor(runtime, solids[index], end, join, options, displayShapeName(bodies[index]));
      created.push(made.solid);
      return made;
    });
    const [outA, outB] = [joins[0]?.outline ?? a.outline, joins[1]?.outline ?? b.outline];
    const outerPast: [number, number] = [joins[0]?.kind === "sleeve" ? joins[0].depth : 0, joins[1]?.kind === "sleeve" ? joins[1].depth : 0];
    const kept = options.keepSize ? keptSizeBetween(runtime, { ...a, outline: outA }, { ...b, outline: outB }, options.smooth / 100, outerPast) : null;
    let body = kept?.body ?? loftBetween(runtime, outA, outB, a.normal, b.normal, smooth, outerPast);
    created.push(body);
    for (const join of joins) {
      if (join?.kind === "plug") {
        body = body.add(join.solid);
        created.push(body);
      } else if (join?.kind === "sleeve") {
        body = body.subtract(join.solid);
        created.push(body);
      }
    }
    if (options.inside !== "solid") {
      const [inA, inB] = [a, b].map((end, index) => joins[index]?.bore ?? passageOutline(runtime, end, options, displayShapeName(bodies[index])));
      // One way for the walls and the passage, so the wall is as thick in the bend as at the ends.
      const through = (past: readonly [number, number]) => kept
        ? carryAlong(runtime, inA, inB, kept.stations, options.smooth / 100, past, false)
        : loftBetween(runtime, inA, inB, a.normal, b.normal, smooth, past);
      const passagePast: [number, number] = [joins[0]?.kind === "plug" ? joins[0].depth : 0, joins[1]?.kind === "plug" ? joins[1].depth : 0];
      const passage = through(passagePast);
      created.push(passage);
      const cutter = through([passagePast[0] + PASSAGE_PAST, passagePast[1] + PASSAGE_PAST]);
      created.push(cutter);
      const outerVolume = body.volume();
      body = body.subtract(cutter);
      created.push(body);
      // The passage has to stay inside the walls the whole way, and leave one piece.
      const pieces = body.decompose();
      created.push(...pieces);
      if (pieces.length !== 1 || outerVolume - body.volume() < passage.volume() * 0.999 - 0.01) throw new AdapterError("passage");
    }
    if (joins.some(Boolean)) {
      const pieces = body.decompose();
      created.push(...pieces);
      // Unioning a tilted plug or sleeve at a nearly coplanar seam can leave a zero-volume numerical sliver (~1e-16 mm³).
      // A closed room inside comes as a piece of negative volume: it stays one too many, and is refused.
      const real = pieces.filter((piece) => Math.abs(piece.volume()) > 1e-4);
      if (real.length !== 1) throw new AdapterError("kernel");
      if (pieces.length !== 1) body = real[0];
    }
    if (body.status() !== "NoError" || body.numTri() < 1) throw new AdapterError("kernel");
    const source = bodies.find((shape) => !shape.hole) ?? bodies[0];
    const made = splitShapeFromWorldPositions(source, withoutCollapsedTriangles(manifoldMeshToPositions(body.getMesh())), createLocalId("adapter"), t("adapter.name"));
    if (!made) throw new AdapterError("kernel");
    return {
      // Between two holes it is a hole itself, as a hull round holes is.
      adapter: canonicalizeShape({ ...made, hidden: false, locked: false, hole: bodies.every((shape) => shape.hole) }),
      sides: [a.side, b.side],
      openings: [Boolean(a.opening), Boolean(b.opening)],
    };
  } catch (error) {
    if (error instanceof AdapterError) return fail(error.code, error.body);
    noteManifoldFault(error);
    return fail("kernel", undefined, error instanceof Error ? error.message : String(error ?? ""));
  } finally {
    Array.from(new Set(created)).forEach(freeManifold);
  }
}
