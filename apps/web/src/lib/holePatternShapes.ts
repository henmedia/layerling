import * as THREE from "three";
import { faceFrameWorkplane } from "@/lib/carryOntoFace";
import {
  faceOutlineFromTriangles,
  HOLE_PATTERN_MIN_SIZE,
  holeFootprintPolygon,
  holeFootprintSize,
  holeCenterOwnSize,
  holeHasHead,
  holeHeadOnFarSide,
  holeHeadAngle,
  holeHeadDepth,
  holeHeadSize,
  holePatternCenters,
  holePatternEdgeBorder,
  holePatternTopLayer,
  holeCrossSection,
  insetFaceLoops,
  normalizeHolePattern,
  holeTiltRadians,
  holeScaledBy,
  holeTurn,
  holeVariations,
  rackSlotSettings,
  rectangleTurn,
  roundWallCenters,
  withoutHoleTilt,
  type FaceOutline,
  type HolePatternRing,
  type HolePatternSettings,
  type Point2,
  type RackFit,
  type RoundWallOutline,
} from "@/lib/holePattern";
import { groupOpensAsDrawn, restoreGroupedChildren } from "@/lib/editorBooleans";
import { groupIsResized } from "@/lib/editorMeshCore";
import { placementPatchForNewShape, type PlacementWorkplane } from "@/lib/placementWorkplane";
import { facetOfCurvedSurface } from "@/lib/protractor";
import { rayTriangleDistance } from "@/lib/rayTriangle";
import { nearestFaceTriangle, planarFaceTriangles } from "@/lib/rotationPivot";
import { roundFaceTriangles, type RoundFaceAxis } from "@/lib/roundFaceAxis";
import { scaleShapesByPercent } from "@/lib/scaleByPercent";
import { isCounterboreOf, isCountersinkOf, screwHoleFields, screwHoleSizesFor, type ScrewHoleSize } from "@/lib/screwHoleSizes";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { createLocalId } from "@/lib/localIds";
import { tubeProfilesOf } from "@/lib/tubeProfile";
import { freeManifold, loadedManifoldRuntime } from "@/lib/manifoldHandle";
import { canonicalizeShape, shapeDepth, shapeWidth, withHoleMode } from "@/lib/workplaneShapes";
import { shapedOutlineIsRound } from "@/lib/shapedCylinderSettings";
import type { ShapeKind, WorkplaneShape } from "@/types/layerling";

type Vec = { x: number; y: number; z: number };

/** How far a hole reaches out of the face and past the far side, so the cut leaves no skin behind. */
export const HOLE_OVERSHOOT = 0.2;

/** A flat face of a body, measured once when it is picked. */
export type PerforableFace = {
  workplane: PlacementWorkplane;
  outline: FaceOutline;
  /** How thick the body is behind the face, along the face's normal. */
  thickness: number;
  /**
   * How thick the wall is behind the point picked, straight in to the next surface of the body: on a hollow box the
   * wall itself, not the whole box. Holes sloping through the wall are fitted and cut with it.
   */
  wall?: number;
  /** The body's world triangles, nine numbers each, to find where each sloping hole leaves the wall. */
  body?: Float64Array;
  /** The triangle picked and all triangles of the face, by their place in the body, to tell whether two picks are on one face. */
  hit?: number;
  triangles?: number[];
};

export type FaceReadResult =
  | { ok: true; face: PerforableFace }
  | { ok: false; reason: "noFace" | "curved" };

/**
 * The flat face around a click. `positions` holds the body's world triangles
 * (nine numbers each); the face is the one whose triangle lies nearest to
 * `point` among those that face `normal`. A face of a single facet is part of
 * a curved surface, not a face to perforate, when a neighbour bends gently
 * away from it; else it is a whole flat face of one triangle (#2173).
 */
export function readPerforableFace(positions: ArrayLike<number>, point: Vec, normal: Vec): FaceReadResult {
  const triangleCount = Math.floor(positions.length / 9);
  const n = new THREE.Vector3(normal.x, normal.y, normal.z);
  if (triangleCount === 0 || n.lengthSq() < 1e-12) return { ok: false, reason: "noFace" };
  n.normalize();

  const hit = nearestFaceTriangle(positions, point, n);
  if (hit < 0) return { ok: false, reason: "noFace" };
  return perforableFaceAt(positions, point, n, hit, planarFaceTriangles(positions, hit));
}

/**
 * `readPerforableFace` from the triangle the click landed on: `n` is the click's normal at length one, `face` the flat
 * face round `hit`. Each of these is a walk over the whole mesh, so whoever has them already hands them on, and with
 * `round` the round face round `hit` as well (null for none); left out, it is looked for here, once.
 */
function perforableFaceAt(
  positions: ArrayLike<number>,
  point: Vec,
  n: THREE.Vector3,
  hit: number,
  face: ReturnType<typeof planarFaceTriangles>,
  round?: ReturnType<typeof roundFaceTriangles>,
): FaceReadResult {
  const p = new THREE.Vector3(point.x, point.y, point.z);
  if (!face || (face.triangles.length < 2 && facetOfCurvedSurface(positions, face.triangles))) return { ok: false, reason: face ? "curved" : "noFace" };
  // A facet of a round wall is two triangles in one plane, but the wall is curved: not a flat face (#1393). The round
  // face wins as in flatOrRoundFaceTriangles: when it reaches further than the flat strip.
  const wall = round === undefined ? roundFaceTriangles(positions, hit) : round;
  if (wall && wall.triangles.length > face.triangles.length) return { ok: false, reason: "curved" };

  const workplane = faceFrameWorkplane(point, n);
  // Lay the origin on the face's plane itself, not on whatever the click was slightly off by.
  const o = hit * 9;
  const onPlane = new THREE.Vector3(positions[o], positions[o + 1], positions[o + 2]);
  const offset = n.dot(p.clone().sub(onPlane));
  const origin = p.clone().addScaledVector(n, -offset);
  workplane.origin = { x: origin.x, y: origin.y, z: origin.z };

  const outline = faceOutlineFromTriangles(positions, face.triangles, {
    origin: workplane.origin,
    xAxis: workplane.xAxis,
    zAxis: workplane.zAxis,
  });
  if (!outline) return { ok: false, reason: "noFace" };

  const planeOffset = n.dot(origin);
  let lowest = Infinity;
  for (let index = 0; index < positions.length; index += 3) {
    lowest = Math.min(lowest, n.x * positions[index] + n.y * positions[index + 1] + n.z * positions[index + 2]);
  }
  const thickness = Math.max(0, planeOffset - lowest);
  const body = positions instanceof Float64Array ? positions : Float64Array.from(positions);
  const behind = nearestRayHit(body, origin, n.clone().negate());
  return { ok: true, face: { workplane, outline, thickness, wall: behind === null ? thickness : Math.min(thickness, behind), body, hit, triangles: face.triangles } };
}

/**
 * A round wall of a body (#1393): the outside of a cylinder or tube, or the inside of a bore, with its axis. The holes
 * go into it straight towards the axis (from the outside) or away from it (from the inside of a bore).
 */
export type RoundWall = {
  /** A point on the axis; `v` is measured along the axis from it. */
  axisPoint: Vec;
  /** The axis, pointing the way `v` grows. */
  axis: Vec;
  radius: number;
  /** Straight out from the axis to where the wall was picked: `u = 0`. */
  reference: Vec;
  /** Round the axis the way `u` grows: axis × reference. */
  around: Vec;
  /** The face looks away from the axis (a cylinder's or tube's outside), not into it (a bore). */
  outside: boolean;
  outline: RoundWallOutline;
  /** The body's other triangles, nine numbers each, to find the wall's far side behind a hole. */
  others: Float64Array;
};

/** A round wall picked for the hole pattern, with a frame on it where it was clicked. */
export type RoundWallFace = {
  round: RoundWall;
  workplane: PlacementWorkplane;
  /** How thick the wall is behind the point picked, measured straight in. */
  thickness: number;
  /** The body's world triangles, nine numbers each, for what is laid against the wall. */
  body?: Float64Array;
};

/** What the hole pattern works on: a flat face or a round wall. */
export type HolePatternFace = PerforableFace | RoundWallFace;

export function isRoundWallFace(face: HolePatternFace): face is RoundWallFace {
  return "round" in face;
}

/** The settings kept inside what the tool offers on this face: round a closed wall a number of holes frees the rows (Discussion #2982). */
export function normalizeHolePatternOn(face: HolePatternFace | null, input: Partial<HolePatternSettings>): HolePatternSettings {
  return normalizeHolePattern(input, face !== null && isRoundWallFace(face) && face.round.outline.closed);
}

export type HolePatternFaceReadResult =
  | { ok: true; face: HolePatternFace }
  | { ok: false; reason: "noFace" | "curved" };

/**
 * The face a click picks for the hole pattern: the round wall of a cylinder, tube or bore when the click lies on one,
 * else the flat face around it. A cylinder's facet is two triangles in one plane, a strip a flat read would also
 * take, so the round read comes first and wins when it reaches further than that strip. Other curved surfaces (a
 * sphere, a cone) are neither.
 */
export function readHolePatternFace(positions: ArrayLike<number>, point: Vec, normal: Vec): HolePatternFaceReadResult {
  const n = new THREE.Vector3(normal.x, normal.y, normal.z);
  if (Math.floor(positions.length / 9) === 0 || n.lengthSq() < 1e-12) return { ok: false, reason: "noFace" };
  n.normalize();
  const hit = nearestFaceTriangle(positions, point, n);
  if (hit < 0) return { ok: false, reason: "noFace" };
  // The flat and the round face round the hit are found once here and handed on to the flat read: it looked for the
  // hit and both faces again, seven walks over the mesh for a click on a flat face where three do.
  const flat = planarFaceTriangles(positions, hit);
  const round = roundFaceTriangles(positions, hit);
  if (round && round.triangles.length > (flat?.triangles.length ?? 1)) {
    const wall = readRoundWall(positions, round.triangles, round.axis, point, n);
    if (wall) return { ok: true, face: wall };
  }
  return perforableFaceAt(positions, point, n, hit, flat, round);
}

/**
 * The face around a triangle that the hole pattern would take: a round wall that reaches beyond the triangle's flat
 * strip, else the flat face. For the light under the pointer and for the click alike.
 */
export function flatOrRoundFaceTriangles(positions: ArrayLike<number>, hit: number): { triangles: number[]; round: RoundFaceAxis | null } | null {
  const flat = planarFaceTriangles(positions, hit);
  const round = roundFaceTriangles(positions, hit);
  if (round && round.triangles.length > (flat?.triangles.length ?? 1)) return { triangles: round.triangles, round: round.axis };
  return flat ? { triangles: flat.triangles, round: null } : null;
}

/** How a wall's coverage round the axis is checked for a gap: in slices of one degree. */
const WALL_COVER_SLICES = 360;

function readRoundWall(positions: ArrayLike<number>, triangles: number[], axisFit: RoundFaceAxis, point: Vec, normal: THREE.Vector3): RoundWallFace | null {
  const radius = axisFit.radius;
  if (!(radius > 0)) return null;
  const axis = new THREE.Vector3(axisFit.direction.x, axisFit.direction.y, axisFit.direction.z).normalize();
  // v grows upward on a standing wall (or along +x, +z on a lying one), so the rows count from the bottom.
  if (axis.y < -1e-6 || (Math.abs(axis.y) <= 1e-6 && (axis.x < -1e-6 || (Math.abs(axis.x) <= 1e-6 && axis.z < 0)))) axis.negate();
  const centre = new THREE.Vector3(axisFit.point.x, axisFit.point.y, axisFit.point.z);
  const clicked = new THREE.Vector3(point.x, point.y, point.z);
  const reference = clicked.clone().sub(centre).projectOnPlane(axis);
  if (reference.lengthSq() < 1e-12) return null;
  reference.normalize();
  const around = axis.clone().cross(reference);
  const outside = normal.dot(reference) > 0;

  // Every facet laid flat: its corners' angle round the axis, kept together where a facet spans the seam.
  const angleAt = (x: number, y: number, z: number) => {
    const dx = x - centre.x;
    const dy = y - centre.y;
    const dz = z - centre.z;
    return {
      angle: Math.atan2(dx * around.x + dy * around.y + dz * around.z, dx * reference.x + dy * reference.y + dz * reference.z),
      along: dx * axis.x + dy * axis.y + dz * axis.z,
    };
  };
  const flatCorners = triangles.map((triangle) => {
    const corners = [0, 1, 2].map((corner) => {
      const o = triangle * 9 + corner * 3;
      return angleAt(positions[o], positions[o + 1], positions[o + 2]);
    });
    for (let corner = 1; corner < 3; corner += 1) {
      while (corners[corner].angle - corners[0].angle > Math.PI) corners[corner].angle -= Math.PI * 2;
      while (corners[corner].angle - corners[0].angle < -Math.PI) corners[corner].angle += Math.PI * 2;
    }
    return corners;
  });

  // Does the wall go all the way round? If not, the seam goes into the middle of its widest gap.
  const covered = new Uint8Array(WALL_COVER_SLICES);
  const slice = (angle: number) => Math.floor(((((angle / (Math.PI * 2)) % 1) + 1) % 1) * WALL_COVER_SLICES) % WALL_COVER_SLICES;
  for (const corners of flatCorners) {
    const low = Math.min(...corners.map((corner) => corner.angle));
    const high = Math.max(...corners.map((corner) => corner.angle));
    const steps = Math.max(1, Math.ceil(((high - low) / (Math.PI * 2)) * WALL_COVER_SLICES * 4));
    for (let step = 0; step <= steps; step += 1) covered[slice(low + ((high - low) * step) / steps)] = 1;
  }
  let gapStart = -1;
  let gapLength = 0;
  for (let start = 0; start < WALL_COVER_SLICES; start += 1) {
    if (covered[start] || covered[(start - 1 + WALL_COVER_SLICES) % WALL_COVER_SLICES] === 0) continue;
    let length = 0;
    while (length < WALL_COVER_SLICES && !covered[(start + length) % WALL_COVER_SLICES]) length += 1;
    if (length > gapLength) {
      gapLength = length;
      gapStart = start;
    }
  }
  const closed = gapLength === 0;
  // On a closed wall the window runs half a round either side of the click; on an open one it starts in the gap.
  const seam = closed ? -Math.PI : ((gapStart + gapLength / 2) / WALL_COVER_SLICES) * Math.PI * 2;
  const intoWindow = (angle: number) => {
    let a = angle;
    while (a < seam) a += Math.PI * 2;
    while (a >= seam + Math.PI * 2) a -= Math.PI * 2;
    return a;
  };
  const flatTriangles = flatCorners.map((corners) => {
    const shift = intoWindow(corners[0].angle) - corners[0].angle;
    return corners.map((corner) => ({ u: (corner.angle + shift) * radius, v: corner.along }));
  });

  // The edges only one facet of the wall has: its rims and the edges of openings in it.
  let extent = 1;
  for (let index = 0; index < positions.length; index += 1) extent = Math.max(extent, Math.abs(positions[index]));
  const weld = extent * 1e-6;
  const key = (triangle: number, corner: number) => {
    const o = triangle * 9 + corner * 3;
    return `${Math.round(positions[o] / weld)},${Math.round(positions[o + 1] / weld)},${Math.round(positions[o + 2] / weld)}`;
  };
  const edgeUse = new Map<string, { count: number; a: Point2; b: Point2 }>();
  triangles.forEach((triangle, index) => {
    const keys = [key(triangle, 0), key(triangle, 1), key(triangle, 2)];
    for (let corner = 0; corner < 3; corner += 1) {
      const next = (corner + 1) % 3;
      if (keys[corner] === keys[next]) continue;
      const edgeKey = keys[corner] < keys[next] ? `${keys[corner]}|${keys[next]}` : `${keys[next]}|${keys[corner]}`;
      const entry = edgeUse.get(edgeKey);
      if (entry) entry.count += 1;
      else edgeUse.set(edgeKey, { count: 1, a: flatTriangles[index][corner], b: flatTriangles[index][next] });
    }
  });
  const edges: [Point2, Point2][] = [];
  edgeUse.forEach((entry) => { if (entry.count === 1) edges.push([entry.a, entry.b]); });

  const onWall = new Set(triangles);
  const others = new Float64Array((Math.floor(positions.length / 9) - onWall.size) * 9);
  let slot = 0;
  for (let triangle = 0; triangle < Math.floor(positions.length / 9); triangle += 1) {
    if (onWall.has(triangle)) continue;
    for (let offset = 0; offset < 9; offset += 1) others[slot * 9 + offset] = positions[triangle * 9 + offset];
    slot += 1;
  }

  // The world's x seen along the axis (z on a wall lying along x), as a flat face's frame runs along it too.
  const fixed = new THREE.Vector3(1, 0, 0).projectOnPlane(axis);
  if (fixed.lengthSq() < 1e-8) fixed.set(0, 0, 1);
  const start = Math.atan2(fixed.dot(around), fixed.dot(reference)) * radius;

  const clickedAlong = clicked.clone().sub(centre).dot(axis);
  const round: RoundWall = {
    axisPoint: { x: centre.x, y: centre.y, z: centre.z },
    axis: { x: axis.x, y: axis.y, z: axis.z },
    radius,
    reference: { x: reference.x, y: reference.y, z: reference.z },
    around: { x: around.x, y: around.y, z: around.z },
    outside,
    outline: { radius, circumference: Math.PI * 2 * radius, closed, triangles: flatTriangles, edges, start },
    others,
  };
  const facing = outside ? reference.clone() : reference.clone().negate();
  const origin = centre.clone().addScaledVector(axis, clickedAlong).addScaledVector(reference, radius);
  const workplane: PlacementWorkplane = {
    origin: { x: origin.x, y: origin.y, z: origin.z },
    normal: { x: facing.x, y: facing.y, z: facing.z },
    xAxis: vec(facing.clone().cross(axis)),
    zAxis: { x: axis.x, y: axis.y, z: axis.z },
  };
  return { round, workplane, thickness: roundWallThickness(round, 0, clickedAlong), body: positions instanceof Float64Array ? positions : Float64Array.from(positions) };
}

function vec(value: THREE.Vector3): Vec {
  return { x: value.x, y: value.y, z: value.z };
}

/** The point on the axis at `v` and the way straight out from it at `u`. */
function roundWallFrameAt(wall: RoundWall, u: number, v: number) {
  const angle = u / wall.radius;
  const out = new THREE.Vector3(wall.reference.x, wall.reference.y, wall.reference.z).multiplyScalar(Math.cos(angle))
    .addScaledVector(new THREE.Vector3(wall.around.x, wall.around.y, wall.around.z), Math.sin(angle));
  const onAxis = new THREE.Vector3(wall.axisPoint.x, wall.axisPoint.y, wall.axisPoint.z).addScaledVector(new THREE.Vector3(wall.axis.x, wall.axis.y, wall.axis.z), v);
  return { out, onAxis };
}

/**
 * How thick the wall is at a place: from the face straight in (towards the axis from the outside, away from it from a
 * bore) to the next surface of the body. A solid cylinder has none before the axis, so from the outside it counts
 * up to the axis.
 */
export function roundWallThickness(wall: RoundWall, u: number, v: number): number {
  const { out, onAxis } = roundWallFrameAt(wall, u, v);
  const start = onAxis.clone().addScaledVector(out, wall.radius);
  const direction = wall.outside ? out.clone().negate() : out.clone();
  const hit = nearestRayHit(wall.others, start, direction);
  if (wall.outside) return Math.min(hit ?? wall.radius, wall.radius);
  return hit ?? wall.radius;
}

/** The distance along a ray to the nearest triangle it meets past its start (Möller-Trumbore), or null. */
function nearestRayHit(triangles: Float64Array, origin: THREE.Vector3, direction: THREE.Vector3): number | null {
  let nearest = Infinity;
  const ox = origin.x, oy = origin.y, oz = origin.z;
  const dx = direction.x, dy = direction.y, dz = direction.z;
  for (let o = 0; o + 8 < triangles.length; o += 9) {
    const distance = rayTriangleDistance(triangles, o, ox, oy, oz, dx, dy, dz);
    if (distance > 1e-5 && distance < nearest) nearest = distance;
  }
  return Number.isFinite(nearest) ? nearest : null;
}

/** The most places a wall remembers its thickness at; past that it starts over. */
const REMEMBERED_THICKNESS_LIMIT = 20000;

/** The thickness already measured on a wall, by the exact place: a pattern redrawn while its numbers change asks at the same places again. */
const rememberedThickness = new WeakMap<RoundWall, Map<string, number>>();

/** `roundWallThickness`, measured once for each place of a wall (the wall as it was read: nothing changes it afterwards). */
function rememberedWallThickness(wall: RoundWall, u: number, v: number): number {
  let known = rememberedThickness.get(wall);
  if (!known) {
    known = new Map();
    rememberedThickness.set(wall, known);
  }
  // The numbers in full, and -0 apart from 0, so only the very same ray is taken as measured.
  const key = `${Object.is(u, -0) ? "-0" : u}:${Object.is(v, -0) ? "-0" : v}`;
  let thickness = known.get(key);
  if (thickness === undefined) {
    thickness = roundWallThickness(wall, u, v);
    if (known.size >= REMEMBERED_THICKNESS_LIMIT) known.clear();
    known.set(key, thickness);
  }
  return thickness;
}

/** How much wider a countersink's cone gets for each millimetre it rises: 1 at 90 degrees (Discussion #1534). */
function countersinkSlope(settings: Partial<Pick<HolePatternSettings, "headAngle">>) {
  const angle = holeHeadAngle(settings);
  return angle === 90 ? 1 : Math.tan((angle * Math.PI) / 360);
}

/** The screw sizes a hole with this head offers (a countersink those ISO 15065 has and the inch ones). */
export function holePatternScrewSizes(type: "counterbore" | "countersink"): ScrewHoleSize[] {
  return screwHoleSizesFor(type);
}

/** Shaft, head and depth for a screw of this size, as the counterbore and countersink shapes take them (#1232). */
export function holePatternScrewPatch(type: "counterbore" | "countersink", size: ScrewHoleSize): Pick<HolePatternSettings, "size" | "headSize" | "headDepth" | "headAngle"> {
  const fields = screwHoleFields(type, size, 0);
  return {
    size: fields.screwHoleShaft,
    headSize: fields.width,
    ...(fields.screwHoleHeadDepth !== undefined ? { headDepth: fields.screwHoleHeadDepth } : {}),
    ...(fields.screwHoleAngle !== undefined ? { headAngle: fields.screwHoleAngle } : {}),
  };
}

/** The screw size whose hole the settings make, or null for measures of their own. */
export function holePatternScrewSize(settings: Pick<HolePatternSettings, "form" | "size" | "holeType" | "headSize" | "headDepth" | "headAngle">): ScrewHoleSize | null {
  if (!holeHasHead(settings)) return null;
  const type = settings.holeType as "counterbore" | "countersink";
  const near = (a: number | undefined, b: number | undefined) => a !== undefined && b !== undefined && Math.abs(a - b) < 0.005;
  return holePatternScrewSizes(type).find((size) => {
    const patch = holePatternScrewPatch(type, size);
    return near(settings.size, patch.size) && (type === "countersink" ? isCountersinkOf(size, holeHeadSize(settings), patch.headSize) : isCounterboreOf(size, holeHeadSize(settings), patch.headSize))
      && (type === "countersink" ? near(holeHeadAngle(settings), patch.headAngle) : near(holeHeadDepth(settings), patch.headDepth));
  }) ?? null;
}

const FORM_KIND: Record<HolePatternSettings["form"], ShapeKind> = {
  round: "cylinder",
  square: "box",
  rectangle: "box",
  hexagon: "polygon",
  slot: "slot",
  teardrop: "teardrop",
  // An own shape is a copy of itself; the kind is not used for it.
  custom: "box",
};

/**
 * A hole's frame turned round its normal by `turn` radians from x towards z, as `holeTurn` gives it: a turned rectangle
 * or slot stands in it, its width along the new x. The turn stays in the face, so the frame keeps its handedness.
 */
/** A frame turned over about its x axis: its normal points the other way, so a shape standing on it hangs down instead. */
function turnedOver(workplane: PlacementWorkplane): PlacementWorkplane {
  return {
    ...workplane,
    normal: { x: -workplane.normal.x, y: -workplane.normal.y, z: -workplane.normal.z },
    zAxis: { x: -workplane.zAxis.x, y: -workplane.zAxis.y, z: -workplane.zAxis.z },
  };
}

/** The settings of one hole of a random arrangement, in its own size and turn (`holeVariations`). */
function holeVaried(settings: HolePatternSettings, own: { scale: number; turn: number }): HolePatternSettings {
  return { ...holeScaledBy(settings, own.scale), holeAngle: (settings.holeAngle ?? 0) + own.turn };
}

function turnedWorkplane(workplane: PlacementWorkplane, turn: number): PlacementWorkplane {
  if (turn === 0) return workplane;
  const x = new THREE.Vector3(workplane.xAxis.x, workplane.xAxis.y, workplane.xAxis.z);
  const z = new THREE.Vector3(workplane.zAxis.x, workplane.zAxis.y, workplane.zAxis.z);
  const cos = Math.cos(turn);
  const sin = Math.sin(turn);
  return {
    ...workplane,
    xAxis: vec(x.clone().multiplyScalar(cos).addScaledVector(z, sin)),
    zAxis: vec(z.clone().multiplyScalar(cos).addScaledVector(x, -sin)),
  };
}

/**
 * A hole's frame tipped through the wall by `tilt` radians about the face's x axis: the frame's normal (the hole's axis,
 * out of the wall) goes from the face's normal towards the face's z, so the hole's inner end rises on a standing face
 * (whose z points down). The frame's x and z go along, staying square to the axis.
 */
function tiltedWorkplane(frame: PlacementWorkplane, face: PlacementWorkplane, tilt: number): PlacementWorkplane {
  const u = new THREE.Vector3(face.xAxis.x, face.xAxis.y, face.xAxis.z).normalize();
  const n = new THREE.Vector3(face.normal.x, face.normal.y, face.normal.z);
  const z = new THREE.Vector3(face.zAxis.x, face.zAxis.y, face.zAxis.z);
  // Turning by a about u takes n to n cos a + (u x n) sin a: pick the way round that leans n towards z.
  const way = u.clone().cross(n).dot(z) >= 0 ? 1 : -1;
  const turn = (value: Vec) => vec(new THREE.Vector3(value.x, value.y, value.z).applyAxisAngle(u, way * tilt));
  return { ...frame, normal: turn(frame.normal), xAxis: turn(frame.xAxis), zAxis: turn(frame.zAxis) };
}

/** Above this many ray tests a pattern measures the wall once, where it was picked, instead of at every hole. */
const SLOPED_RAY_BUDGET = 20_000_000;

/**
 * How far a hole sloping through the wall reaches. `cap` is how far its square end stands out past the face (or past
 * the back of the wall) along the axis so that no part of its slanted meeting with the face is left as skin; `inside`
 * is the length of the axis within the wall, from the face to where it comes out, or to the depth asked for (measured
 * straight in, as for a straight hole).
 */
function slopedHoleReach(face: PerforableFace, settings: HolePatternSettings, tilt: number, wall: number, count: number) {
  const cos = Math.cos(tilt);
  let halfAcross = 0;
  for (const point of holeCrossSection(settings)) halfAcross = Math.max(halfAcross, Math.abs(point.v));
  const cap = halfAcross * Math.tan(Math.abs(tilt)) + HOLE_OVERSHOOT / cos;
  const body = face.body;
  const perHole = body && count * (body.length / 9) <= SLOPED_RAY_BUDGET;
  const inside = (onFace: THREE.Vector3, out: THREE.Vector3) => {
    if (settings.depth !== null) return settings.depth / cos;
    if (!perHole || !body) return wall / cos;
    const into = out.clone().negate();
    const hit = nearestRayHit(body, onFace, into);
    return hit === null ? wall / cos : hit;
  };
  return { cap, inside };
}

/** How much deeper than a top layer in a second colour its holes reach, so they cut it clean through. */
export const TOP_LAYER_OVERCUT = 0.05;

/** The depth the holes actually get: the body's thickness plus a skin's worth, or what was asked for. */
export function holeDepth(face: Pick<PerforableFace, "thickness">, settings: Pick<HolePatternSettings, "depth">) {
  return settings.depth === null ? face.thickness + HOLE_OVERSHOOT : settings.depth;
}

/** Kinds that are round seen from above, so an own shape of one takes a round room on the face (#1235). */
const ROUND_KINDS = new Set<ShapeKind>(["cylinder", "sphere", "halfSphere", "cone", "curvedCone", "head", "egg", "paraboloid", "tube", "ring", "torus", "counterbore", "countersink", "doubleCountersink", "finishingWasher", "shapedCylinder"]);

/** The footprint settings of a shape repeated over the face: its own width and depth, round for the round kinds. */
export function holePatternCustomFootprint(shape: WorkplaneShape): Pick<HolePatternSettings, "customId" | "customWidth" | "customDepth" | "customRound"> {
  // A straight tube or ring with a square, hexagonal or octagonal outside (#2556) is not round: its corners reach past
  // the circle, so spacing it as round let neighbours overlap there (Antigravity, round 34).
  // A shaped cylinder (#3065) is round only while its outline is: a D or a bean is not.
  const roundKind = ROUND_KINDS.has(shape.kind) && (shape.kind !== "shapedCylinder" || shapedOutlineIsRound(shape)) && ((shape.kind !== "tube" && shape.kind !== "ring") || tubeProfilesOf(shape).profile === "round");
  return { customId: shape.id, customWidth: shapeWidth(shape), customDepth: shapeDepth(shape), customRound: roundKind && Math.abs(shapeWidth(shape) - shapeDepth(shape)) < 1e-6 };
}

/** A shape and its parts with ids made by `idFor`, so a preview keeps the same ids while the numbers change. */
function cloneTree(shape: WorkplaneShape, idFor: (id: string) => string): WorkplaneShape {
  return { ...shape, id: idFor(shape.id), groupedShapes: shape.groupedShapes?.map((child) => cloneTree(child, idFor)) };
}

/**
 * A group resized evenly, with its parts at the size it is drawn at: grouped with the body, a stretched group keeps the
 * whole group in Multicolor (`groupDisplayMergeable`), and its parts then leave as bodies of their own.
 */
function partsAtGroupSize(group: WorkplaneShape): WorkplaneShape {
  if (!group.groupedShapes?.length || group.importedMesh || !groupIsResized(group) || !groupOpensAsDrawn(group)) return group;
  // Opened where a group keeps its parts: about its own middle, on its foot.
  const flat = { ...group, x: 0, z: 0, elevation: 0, rotation: 0, rotationX: 0, rotationZ: 0, mirrorX: undefined, mirrorY: undefined, mirrorZ: undefined, hidden: false, hole: false };
  return { ...group, groupedShapes: restoreGroupedChildren(flat).map(partsAtGroupSize), groupedBaseWidth: shapeWidth(group), groupedBaseDepth: shapeDepth(group), groupedBaseHeight: group.height };
}

/** An own shape `scale` times as large all round. One that has only the one size, or would come out larger than the room kept for it, stays as it is. A `preview` keeps a group's parts as they are: it draws the same, and opening 400 groups took a third of a second. */
function scaledCustom(custom: WorkplaneShape, scale: number, preview: boolean): WorkplaneShape {
  if (scale === 1) return custom;
  const scaled = scaleShapesByPercent([custom], scale * 100, "each", () => Infinity);
  const patch = scaled.ok ? scaled.patches[0]?.patch : undefined;
  if (!patch) return custom;
  const shape = canonicalizeShape({ ...custom, ...patch });
  // A pulley's teeth or a bearing's balls come in whole numbers, so it can miss the size asked for.
  const most = Math.max(1, scale);
  if (shapeWidth(shape) > shapeWidth(custom) * most + 1e-6 || shapeDepth(shape) > shapeDepth(custom) * most + 1e-6) return custom;
  return preview ? shape : partsAtGroupSize(shape);
}

export type HolePatternPlan = {
  holes: WorkplaneShape[];
  tooMany: boolean;
  /** Holes round the edge: the length of the line they go round on, and whether they sit on its corners. */
  ring?: HolePatternRing;
  /** Mounting holes on a round face: they go round a circle. */
  roundFace?: boolean;
  /** Mounting holes on a round face: the diameter of the circle through their middles (the bolt circle). */
  boltCircle?: number;
  /** 19" rack holes: how the slots came out on the face, or why there are none. */
  rack?: RackFit;
  /** A hole in the middle was asked for (Discussion #1904): its place among `holes`, or null where it does not fit. */
  centerHole?: { index: number | null };
  /** The face's edge cuts the holes (Discussion #1771): how many thin strips it keeps to holes inside, and the wall it is measured by. */
  edgeCut?: { thin: number; wall: number; border: number };
  countShort?: boolean;
  /**
   * The edge cuts the holes and keeps a frame (`edgeBorder`): the frame as a solid of its own, along the face's edge and
   * its openings, as thick as the body behind the face. It goes with the body after the holes are cut, so they stop where
   * it starts. Its colour is set to the body's by whoever builds the group.
   */
  frame?: WorkplaneShape;
  /**
   * The top layer in a second colour (Discussion #1771): a slab of the face, `thickness` deep from it, in its colour. What
   * of the perforated body (frame and all) lies in it becomes the top layer, a net; the body less the net is the other
   * colour, solid below and filling the net's holes up to the face.
   */
  topLayer?: { slab: WorkplaneShape; thickness: number; color: string };
  /** On a round wall (#1393): its diameter, whether it goes all the way round, and then how many holes a row holds at what step. */
  wall?: { diameter: number; closed: boolean; columns?: number; spacing?: number; rowSpacing?: number; noTeardrop?: boolean };
};

/**
 * Where each hole of a round wall goes (#1393): one frame per hole, standing straight out of the wall (or into the
 * bore) at its place, x round the axis, z along it. `reach(halfWidth)` gives how far from the axis the hole's foot and
 * top lie so that a straight hole of that half width cuts the wall clean: the side of the wall that bends away from
 * the hole's flat end is reached at the hole's edges too, not only in its middle. The wall's thickness is only looked
 * for when `measured` asks for it (a ray against every other triangle of the body); else it is 0.
 */
function roundWallPlaces(face: RoundWallFace, centers: Point2[], measured: boolean) {
  const { round } = face;
  const axis = new THREE.Vector3(round.axis.x, round.axis.y, round.axis.z);
  const thicknessByRow = new Map<string, number>();
  return centers.map((center) => {
    const { out, onAxis } = roundWallFrameAt(round, center.u, center.v);
    const normal = round.outside ? out.clone() : out.clone().negate();
    const workplane: PlacementWorkplane = {
      origin: vec(onAxis),
      normal: vec(normal),
      xAxis: vec(normal.clone().cross(axis)),
      zAxis: round.axis,
    };
    // The wall is measured once per row and twelfth of the way round: enough for a tapered or off-centre bore.
    const rowKey = `${Math.round(center.u / round.radius / (Math.PI / 6))}:${Math.round(center.v * 1000)}`;
    let thickness = measured ? thicknessByRow.get(rowKey) : 0;
    if (thickness === undefined) {
      thickness = rememberedWallThickness(round, center.u, center.v);
      thicknessByRow.set(rowKey, thickness);
    }
    /** A point `distance` from the axis, straight out at this hole. */
    const at = (distance: number) => onAxis.clone().addScaledVector(out, distance);
    return { workplane, normal, thickness, at };
  });
}

/**
 * How upright a round wall's axis has to stand for teardrop holes: within 45 degrees. On a wall lying flatter "up" turns
 * from hole to hole round it.
 */
const TEARDROP_MIN_AXIS_UP = Math.SQRT1_2 - 1e-6;

/** How far from the axis a flat end must lie for a straight hole of half width `half` to clear a wall surface of `radius` across its width. */
function clearOfSurface(radius: number, half: number, inward: boolean) {
  // Towards the axis the surface bends away from the end; outward the end lies beyond it everywhere once past it in the middle.
  return inward ? Math.sqrt(Math.max(0, radius * radius - half * half)) : radius;
}

/**
 * The face as a pattern is laid on it: a rectangular one turned in its plane (a plate turned on the workplane) in a frame
 * turned with it, so the rows and the holes lie along its sides as on the same plate standing straight. Left as it is: any
 * other face, holes scattered at random, and on a face that stands or leans a teardrop, whose point goes up, and a slope,
 * which is counted from the level.
 */
function faceAlongItsSides(face: PerforableFace, settings: HolePatternSettings, tilt: number): PerforableFace {
  if (settings.arrangement === "random") return face;
  if ((settings.form === "teardrop" || tilt !== 0) && Math.abs(face.workplane.normal.y) < 0.999) return face;
  const turn = rectangleTurn(face.outline.loops.filter((loop) => loop.length >= 3));
  if (turn === 0) return face;
  const cos = Math.cos(turn);
  const sin = Math.sin(turn);
  return {
    ...face,
    workplane: turnedWorkplane(face.workplane, turn),
    outline: { ...face.outline, loops: face.outline.loops.map((loop) => loop.map((point) => ({ ...point, u: point.u * cos + point.v * sin, v: -point.u * sin + point.v * cos }))) },
  };
}

/**
 * The hole shapes of a pattern on a face: ordinary hole shapes standing on the
 * face, reaching `depth` into the body and a little out of it. Nothing is cut
 * here - grouping them with the body does that, and ungrouping frees them.
 */
export function holePatternShapes(
  face: HolePatternFace,
  settings: HolePatternSettings,
  namePrefix: string,
  /** Ids that stay the same from one call to the next, for a preview that is redrawn while the numbers change. */
  previewIdPrefix?: string,
  /** Own shape (#1235): the shape from the scene that is repeated in place of a hole. */
  custom?: WorkplaneShape | null,
): HolePatternPlan {
  // Sloping through the wall is for flat faces for now.
  if (isRoundWallFace(face)) return roundWallHoleShapes(face, withoutHoleTilt(settings), namePrefix, previewIdPrefix, custom);
  // 19" rack holes are the standard slot whatever form was set before.
  const forRack = settings.arrangement === "corners" && Boolean(settings.rack);
  if (forRack) settings = rackSlotSettings(settings);
  if (settings.form === "custom" && !custom) return { holes: [], tooMany: false };
  // A top layer in a second colour is a net: the holes go through that layer and a little into the body below, so the
  // net is cut clean right through; the body's own colour is the body less the net, filling its holes.
  const layer = holePatternTopLayer(settings, face.thickness);
  if (layer) settings = { ...settings, depth: layer.thickness + TOP_LAYER_OVERCUT };
  const tilt = holeTiltRadians(settings);
  face = faceAlongItsSides(face, settings, tilt);
  const wall = face.wall ?? face.thickness;
  const { centers, tooMany, ring, roundFace, boltCircle, rack, edgeCut, centerHole, countShort } = holePatternCenters(face.outline, settings, tilt === 0 ? 0 : wall);
  // The slots lie along the panel's width, however the face's frame runs.
  if (forRack && rack) settings = rackSlotSettings(settings, rack.angle);
  const variations = holeVariations(settings, centers.length);
  if (tooMany || centers.length === 0) return { holes: [], tooMany, ...(ring ? { ring } : {}), ...(roundFace ? { roundFace } : {}), ...(boltCircle !== undefined ? { boltCircle } : {}), ...(rack ? { rack } : {}), ...(edgeCut ? { edgeCut } : {}), ...(centerHole ? { centerHole } : {}), ...(countShort ? { countShort } : {}) };

  if (settings.form === "custom" && custom) {
    // A copy of the shape stands upright on every place, turned with the face: a body a little sunk in so it joins, a
    // hole reaching its own height into the face and a little out of it. Its own turn is not taken along.
    const { workplane } = face;
    const normal = new THREE.Vector3(workplane.normal.x, workplane.normal.y, workplane.normal.z);
    const origin = new THREE.Vector3(workplane.origin.x, workplane.origin.y, workplane.origin.z);
    const xAxis = new THREE.Vector3(workplane.xAxis.x, workplane.xAxis.y, workplane.xAxis.z);
    const zAxis = new THREE.Vector3(workplane.zAxis.x, workplane.zAxis.y, workplane.zAxis.z);
    const name = custom.name || namePrefix;
    const pieces = centers.map((center, index) => {
      const onFace = origin.clone().addScaledVector(xAxis, center.u).addScaledVector(zAxis, center.v);
      const own = variations?.[index];
      const piece = own ? scaledCustom(custom, own.scale, Boolean(previewIdPrefix)) : custom;
      const base = piece.hole
        ? onFace.addScaledVector(normal, HOLE_OVERSHOOT - piece.height)
        : onFace.addScaledVector(normal, -HOLE_OVERSHOOT);
      const copy = cloneTree(piece, (id) => (previewIdPrefix ? `${previewIdPrefix}-${index}-${id}` : createLocalId(`${id}-pattern`)));
      const placed: WorkplaneShape = {
        ...copy,
        ...(previewIdPrefix ? { id: `${previewIdPrefix}-${index}` } : {}),
        name: `${name} ${index + 1}`,
        hidden: false,
        locked: false,
        ...placementPatchForNewShape(copy, own ? turnedWorkplane(workplane, -THREE.MathUtils.degToRad(own.turn)) : workplane, base),
      };
      return canonicalizeShape(placed);
    });
    return { holes: pieces, tooMany: false, ...(ring ? { ring } : {}), ...(roundFace ? { roundFace } : {}), ...(boltCircle !== undefined ? { boltCircle } : {}), ...(centerHole ? { centerHole } : {}) };
  }

  // A round hole with a head is a counterbore or countersink shape (#1232), its head on the face.
  const headType = holeHasHead(settings) ? settings.holeType as "counterbore" | "countersink" : null;
  const kind = headType ?? FORM_KIND[settings.form];
  const asset = toolbarShapeAssets.find((entry) => entry.kind === kind);
  if (!asset) return { holes: [], tooMany: false };
  const depth = holeDepth(face, settings);
  const height = depth + HOLE_OVERSHOOT;
  // The shape's top stands HOLE_OVERSHOOT out of the face: the counterbore reaches that much deeper, and the
  // countersink's cone, opening at 90 degrees, is that much wider up there, so both meet the face as set.
  const head: { width: number; screwHoleShaft: number; screwHoleHeadDepth?: number; screwHoleAngle?: number } | null = headType ? {
    screwHoleShaft: Math.max(0.5, settings.size),
    ...(headType === "counterbore"
      ? { screwHoleHeadDepth: holeHeadDepth(settings) + HOLE_OVERSHOOT, width: holeHeadSize(settings) }
      : { screwHoleAngle: holeHeadAngle(settings), width: holeHeadSize(settings) + 2 * HOLE_OVERSHOOT * countersinkSlope(settings) }),
  } : null;
  const patternSize = head ? { width: head.width, height: head.width } : holeFootprintSize(settings);
  // The head on the far side of the wall (Discussion #2256): the same shape turned over, its head HOLE_OVERSHOOT past the
  // wall's inner surface and its shaft out through the face. Heads never slope, so the frame is the face's own turned over.
  // Each hole measures the wall behind its own place, as a sloping hole does: the wall at the click may be a side wall
  // seen end on (60 mm on a hollow box picked near its edge), and the heads went through the box to the far wall.
  const farSideWall = holeHeadOnFarSide(settings) ? Math.max(0.5, face.wall ?? face.thickness) : null;
  const farSideBody = farSideWall !== null && face.body && centers.length * (face.body.length / 9) <= SLOPED_RAY_BUDGET ? face.body : null;
  const { workplane } = face;
  const normal = new THREE.Vector3(workplane.normal.x, workplane.normal.y, workplane.normal.z);
  const intoFace = normal.clone().negate();
  const origin = new THREE.Vector3(workplane.origin.x, workplane.origin.y, workplane.origin.z);
  const xAxis = new THREE.Vector3(workplane.xAxis.x, workplane.xAxis.y, workplane.xAxis.z);
  const zAxis = new THREE.Vector3(workplane.zAxis.x, workplane.zAxis.y, workplane.zAxis.z);
  // A turned rectangle or slot stands turned in the face as its outline was when the holes were fitted.
  // A hole sloping through the wall stands in that frame tipped about the face's x; `out` is its axis, out of the wall.
  const frameTurned = (turn: number) => {
    const turned = turnedWorkplane(workplane, turn);
    return tilt === 0 ? turned : tiltedWorkplane(turned, workplane, tilt);
  };
  const holeFrame = frameTurned(holeTurn(settings));
  const out = new THREE.Vector3(holeFrame.normal.x, holeFrame.normal.y, holeFrame.normal.z);
  const holeSized = (own: HolePatternSettings) => ({
    size: holeFootprintSize(own),
    frame: frameTurned(holeTurn(own)),
    sloped: tilt === 0 ? null : slopedHoleReach(face, own, tilt, wall, centers.length),
  });
  const pattern = { size: patternSize, frame: holeFrame, sloped: tilt === 0 ? null : slopedHoleReach(face, settings, tilt, wall, centers.length) };
  // The hole in the middle in a size of its own (Discussion #1904): the same hole, wider or narrower.
  const middleSize = holeCenterOwnSize(settings);
  const middleSettings = middleSize === null ? null : { ...settings, size: middleSize };
  const middle = middleSettings && centerHole && centerHole.index !== null
    ? { index: centerHole.index, ...holeSized(middleSettings) }
    : null;

  const holes = centers.map((center, index) => {
    const { size, frame, sloped } = variations ? holeSized(holeVaried(settings, variations[index])) : middle && middle.index === index ? middle : pattern;
    const onFace = origin.clone().addScaledVector(xAxis, center.u).addScaledVector(zAxis, center.v);
    let top: THREE.Vector3;
    let base: THREE.Vector3;
    let length = height;
    if (sloped) {
      // From a little out of the face, past the whole slanted end, to where it comes out of the wall (or the depth asked).
      const inside = sloped.inside(onFace, out);
      top = onFace.clone().addScaledVector(out, sloped.cap);
      base = onFace.clone().addScaledVector(out, -(inside + (settings.depth === null ? sloped.cap : 0)));
      length = top.distanceTo(base);
    } else if (farSideWall !== null) {
      const behind = farSideBody ? nearestRayHit(farSideBody, onFace, intoFace) : null;
      const farSide = behind === null ? farSideWall : Math.max(0.5, behind);
      top = onFace.clone().addScaledVector(normal, -(farSide + HOLE_OVERSHOOT));
      length = farSide + 2 * HOLE_OVERSHOOT;
      base = onFace.clone().addScaledVector(normal, HOLE_OVERSHOOT);
    } else {
      top = onFace.clone().addScaledVector(normal, HOLE_OVERSHOOT);
      base = top.clone().addScaledVector(normal, -height);
    }
    // The teardrop lies along its own depth with its point up, unlike the others, which are outlines pushed up: it is
    // turned a quarter about its x, so its depth goes along the hole's axis and its point to the face's -z, which is up.
    const teardrop = settings.form === "teardrop";
    const box = teardrop ? { width: size.width, depth: length, height: size.height } : { width: size.width, depth: size.height, height: length };
    const made = makeShapeFromAsset(
      { ...asset, name: `${namePrefix} ${index + 1}` },
      { x: 0, z: 0, elevation: 0 },
      {
        width: box.width,
        depth: box.depth,
        height: box.height,
        sides: settings.form === "hexagon" ? 6 : undefined,
        ...(head ? { screwHoleShaft: head.screwHoleShaft, screwHoleHeadDepth: head.screwHoleHeadDepth, screwHoleAngle: head.screwHoleAngle } : {}),
      },
    );
    const sized = { ...made, ...box, size: Math.max(box.width, box.depth) };
    const placed = { ...sized, ...placementPatchForNewShape(sized, farSideWall !== null ? turnedOver(frame) : frame, base, false, teardrop ? -90 : 0), ...(previewIdPrefix ? { id: `${previewIdPrefix}-${index}` } : {}) };
    return canonicalizeShape(withHoleMode(placed, true));
  });
  const frame = edgeCut && edgeCut.border > 0 ? holePatternFrame(face, edgeCut.border, namePrefix, previewIdPrefix) : null;
  const slab = layer ? faceSlab(face, layer.thickness, null, namePrefix, previewIdPrefix ? `${previewIdPrefix}-top` : undefined) : null;
  const topLayer = layer && slab ? { slab: { ...slab, color: layer.color }, ...layer } : null;
  return { holes, tooMany: false, ...(ring ? { ring } : {}), ...(roundFace ? { roundFace } : {}), ...(boltCircle !== undefined ? { boltCircle } : {}), ...(rack ? { rack } : {}), ...(edgeCut ? { edgeCut } : {}), ...(centerHole ? { centerHole } : {}), ...(countShort ? { countShort } : {}), ...(frame ? { frame } : {}), ...(topLayer ? { topLayer } : {}) };
}

/** Whether these settings ask the kernel on this face: without it the ring, the frame or the top layer is left out (holePatternShapes). */
export function holePatternAsksKernel(face: HolePatternFace, settings: HolePatternSettings) {
  return !isRoundWallFace(face) && (settings.arrangement === "perimeter" || holePatternEdgeBorder(settings) > 0 || holePatternTopLayer(settings, face.thickness) !== null);
}

/**
 * The frame along a flat face's edge and its openings, `border` wide: the face less the face set in by that much, from
 * the face down through the body's thickness behind it, as a mesh object in the scene's frame.
 */
export function holePatternFrame(face: PerforableFace, border: number, name: string, previewIdPrefix?: string): WorkplaneShape | null {
  if (!(border > 0)) return null;
  return faceSlab(face, face.thickness, border, name, previewIdPrefix ? `${previewIdPrefix}-frame` : undefined);
}

/**
 * The face, `height` deep from it into the body, as a mesh object in the scene's frame: the whole face, or with `border`
 * only the band that wide along its edge and openings.
 */
function faceSlab(face: PerforableFace, height: number, border: number | null, name: string, previewId?: string): WorkplaneShape | null {
  const runtime = loadedManifoldRuntime();
  if (!runtime || !(height > 0)) return null;
  const loops = face.outline.loops.filter((loop) => loop.length >= 3);
  if (!loops.length) return null;
  const inner = border ? insetFaceLoops(runtime, loops, border) : [];
  const made: { delete(): void }[] = [];
  let positions: number[] = [];
  try {
    const region = new runtime.CrossSection(loops.map((loop) => loop.map((point): [number, number] => [point.u, point.v])), "EvenOdd");
    made.push(region);
    const kept = border && inner.length ? new runtime.CrossSection(inner.map((loop) => loop.map((point): [number, number] => [point.u, point.v])), "EvenOdd") : null;
    if (kept) made.push(kept);
    const band = kept ? region.subtract(kept) : region;
    if (band !== region) made.push(band);
    if (band.isEmpty()) return null;
    const solid = band.extrude(height);
    made.push(solid);
    const mesh = solid.getMesh();
    const { workplane } = face;
    const origin = new THREE.Vector3(workplane.origin.x, workplane.origin.y, workplane.origin.z);
    const xAxis = new THREE.Vector3(workplane.xAxis.x, workplane.xAxis.y, workplane.xAxis.z);
    const zAxis = new THREE.Vector3(workplane.zAxis.x, workplane.zAxis.y, workplane.zAxis.z);
    const normal = new THREE.Vector3(workplane.normal.x, workplane.normal.y, workplane.normal.z);
    // The section's x and y run along the face's x and z; its height runs down from the face into the body.
    const flip = new THREE.Matrix3().set(xAxis.x, zAxis.x, normal.x, xAxis.y, zAxis.y, normal.y, xAxis.z, zAxis.z, normal.z).determinant() < 0;
    const at = (index: number) => {
      const base = index * mesh.numProp;
      const u = mesh.vertProperties[base];
      const v = mesh.vertProperties[base + 1];
      const h = mesh.vertProperties[base + 2] - height;
      return origin.clone().addScaledVector(xAxis, u).addScaledVector(zAxis, v).addScaledVector(normal, h);
    };
    for (let t = 0; t < mesh.triVerts.length; t += 3) {
      const corners = [mesh.triVerts[t], mesh.triVerts[t + 1], mesh.triVerts[t + 2]];
      if (flip) corners.reverse();
      for (const corner of corners) {
        const point = at(corner);
        positions.push(point.x, point.y, point.z);
      }
    }
  } finally {
    made.forEach((item) => freeManifold(item));
  }
  if (positions.length < 9) return null;
  // A mesh object standing on its lowest point, as the scene keeps them.
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  positions.forEach((value, index) => {
    min[index % 3] = Math.min(min[index % 3], value);
    max[index % 3] = Math.max(max[index % 3], value);
  });
  const center = [(min[0] + max[0]) / 2, min[1], (min[2] + max[2]) / 2];
  positions = positions.map((value, index) => value - center[index % 3]);
  const width = Math.max(1e-3, max[0] - min[0]);
  const tall = Math.max(1e-3, max[1] - min[1]);
  const depth = Math.max(1e-3, max[2] - min[2]);
  return canonicalizeShape({
    id: previewId ?? createLocalId("hole-pattern-slab"),
    name,
    kind: "mesh",
    color: "#888888",
    hole: false,
    x: center[0],
    z: center[2],
    elevation: center[1],
    size: Math.max(width, depth),
    width,
    depth,
    height: tall,
    rotation: 0,
    importedMesh: { positions, baseWidth: width, baseDepth: depth, baseHeight: tall, triangleCount: Math.floor(positions.length / 9), sourceFormat: "json" },
    locked: false,
    hidden: false,
  } as WorkplaneShape);
}

/**
 * The holes of a pattern on a round wall (#1393): each one a straight hole pointing at the axis, set at its place
 * round the wall. Through the wall it reaches from just outside the face to just past the wall's other side - on a
 * solid cylinder to the axis - far enough at its edges too that no skin is left where the wall bends away.
 */
function roundWallHoleShapes(
  face: RoundWallFace,
  settings: HolePatternSettings,
  namePrefix: string,
  previewIdPrefix?: string,
  custom?: WorkplaneShape | null,
): HolePatternPlan {
  const { round } = face;
  // The wall's flat frame runs round it and along the axis; seen from outside that turns the other way to a flat
  // face's frame (and to a hole's own frame there, whose x points back round the wall). So on the outside a turned
  // hole is fitted turned the other way round, and both the fit and the hole come out turned as seen looking at the wall.
  const fitSettings: HolePatternSettings = round.outside && holeTurn(settings) !== 0
    ? { ...settings, holeAngle: -(settings.holeAngle ?? 0) }
    : settings;
  const teardrop = settings.form === "teardrop";
  if (teardrop && Math.abs(round.axis.y) < TEARDROP_MIN_AXIS_UP) {
    return { holes: [], tooMany: false, wall: { diameter: round.radius * 2, closed: round.outline.closed, noTeardrop: true } };
  }
  // On a wall whose axis points up, a teardrop's point is fitted towards +v; on one pointing down, like a flat face.
  const axisUp = round.axis.y > 0;
  const result = roundWallCenters(round.outline, teardrop && axisUp ? { ...fitSettings, teardropTipPlusV: true } as HolePatternSettings : fitSettings);
  const wall = { diameter: round.radius * 2, closed: round.outline.closed, ...(result.columns !== undefined ? { columns: result.columns, spacing: result.spacing } : {}), ...(result.rowSpacing !== undefined ? { rowSpacing: result.rowSpacing } : {}) };
  if (settings.form === "custom" && !custom) return { holes: [], tooMany: false, wall };
  const short = result.countShort ? { countShort: true } : {};
  if (result.tooMany || result.centers.length === 0) return { holes: [], tooMany: result.tooMany, wall, ...short };
  // Only a hole right through the wall reaches as far as the wall is thick; an own shape and a hole of a set depth do not ask.
  const places = roundWallPlaces(face, result.centers, settings.form !== "custom" && settings.depth === null);
  const variations = holeVariations(settings, places.length);
  const radius = round.radius;
  const inward = round.outside;
  /** Distance from the axis, measured the way the hole points into the body: in from the outside, out from a bore. */
  const intoBody = (depth: number) => (inward ? radius - depth : radius + depth);

  if (settings.form === "custom" && custom) {
    const name = custom.name || namePrefix;
    const pieces = places.map((place, index) => {
      const own = variations?.[index];
      const piece = own ? scaledCustom(custom, own.scale, Boolean(previewIdPrefix)) : custom;
      const turn = own ? THREE.MathUtils.degToRad(own.turn) : 0;
      // How far its foot reaches round the wall from its middle, turned or not.
      const half = turn ? (shapeWidth(piece) * Math.abs(Math.cos(turn)) + shapeDepth(piece) * Math.abs(Math.sin(turn))) / 2 : Math.max(shapeWidth(piece), shapeDepth(piece)) / 2;
      // A body stands sunk in far enough to meet the wall across its whole foot, a hole reaches its height into it.
      const foot = piece.hole
        ? (inward ? clearOfSurface(radius + HOLE_OVERSHOOT, half, false) - piece.height : clearOfSurface(radius - HOLE_OVERSHOOT, half, true) + piece.height)
        : (inward ? clearOfSurface(radius, half, true) - HOLE_OVERSHOOT : radius + HOLE_OVERSHOOT);
      const copy = cloneTree(piece, (id) => (previewIdPrefix ? `${previewIdPrefix}-${index}-${id}` : createLocalId(`${id}-pattern`)));
      const placed: WorkplaneShape = {
        ...copy,
        ...(previewIdPrefix ? { id: `${previewIdPrefix}-${index}` } : {}),
        name: `${name} ${index + 1}`,
        hidden: false,
        locked: false,
        ...placementPatchForNewShape(copy, turnedWorkplane(place.workplane, -turn), place.at(foot)),
      };
      return canonicalizeShape(placed);
    });
    return { holes: pieces, tooMany: false, wall, ...short };
  }

  const headType = holeHasHead(settings) ? settings.holeType as "counterbore" | "countersink" : null;
  const kind = headType ?? FORM_KIND[settings.form];
  const asset = toolbarShapeAssets.find((entry) => entry.kind === kind);
  if (!asset) return { holes: [], tooMany: false, wall };
  const holeSized = (own: HolePatternSettings) => {
    const footprint = holeFootprintSize(own);
    const width = headType ? holeHeadSize(own) : footprint.width;
    // How far the hole reaches round the wall from its middle: half its width, or more for a turned hole.
    const turn = holeTurn(own);
    const half = turn !== 0 && !headType
      ? Math.max(...holeFootprintPolygon(own).map((point) => Math.abs(point.u)))
      : width / 2;
    // The open end stands just clear of the face: outside a cylinder in its middle, inside a bore at its edges as well.
    const top = inward ? radius + HOLE_OVERSHOOT : clearOfSurface(radius - HOLE_OVERSHOOT, half, true);
    return { footprint, turn, half, top, topOver: Math.abs(top - radius) };
  };
  const pattern = holeSized(settings);

  const holes = places.map((place, index) => {
    const { footprint, turn, half, top, topOver } = variations ? holeSized(holeVaried(settings, variations[index])) : pattern;
    const through = settings.depth === null;
    // Through: past the far side of the wall by a skin's worth, reached at the hole's edges too where it bends away.
    const far = through ? intoBody(place.thickness + HOLE_OVERSHOOT) : intoBody(settings.depth as number);
    const end = through && inward ? clearOfSurface(Math.max(0, far), half, true) : far;
    const height = Math.max(HOLE_PATTERN_MIN_SIZE, Math.abs(top - end));
    const head: { width: number; screwHoleShaft: number; screwHoleHeadDepth?: number; screwHoleAngle?: number } | null = headType ? {
      screwHoleShaft: Math.max(0.5, settings.size),
      ...(headType === "counterbore"
        ? { screwHoleHeadDepth: holeHeadDepth(settings) + topOver, width: holeHeadSize(settings) }
        : { screwHoleAngle: holeHeadAngle(settings), width: holeHeadSize(settings) + 2 * topOver * countersinkSlope(settings) }),
    } : null;
    const size = head ? { width: head.width, height: head.width } : footprint;
    const box = teardrop ? { width: size.width, depth: height, height: size.height } : { width: size.width, depth: size.height, height };
    const made = makeShapeFromAsset(
      { ...asset, name: `${namePrefix} ${index + 1}` },
      { x: 0, z: 0, elevation: 0 },
      {
        width: box.width,
        depth: box.depth,
        height: box.height,
        sides: settings.form === "hexagon" ? 6 : undefined,
        ...(head ? { screwHoleShaft: head.screwHoleShaft, screwHoleHeadDepth: head.screwHoleHeadDepth, screwHoleAngle: head.screwHoleAngle } : {}),
      },
    );
    const sized = { ...made, ...box, size: Math.max(box.width, box.depth) };
    // The hole stands on its far end and reaches up to the open end, along the frame's normal. A teardrop's point goes
    // to whichever end of the wall's axis is the upper one.
    const placed = { ...sized, ...placementPatchForNewShape(sized, turnedWorkplane(place.workplane, turn), place.at(end), false, teardrop ? (axisUp ? 90 : -90) : 0), ...(previewIdPrefix ? { id: `${previewIdPrefix}-${index}` } : {}) };
    return canonicalizeShape(withHoleMode(placed, true));
  });
  return { holes, tooMany: false, wall, ...short };
}
