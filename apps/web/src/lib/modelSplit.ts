import type { AlignAxis, WorkplaneShape } from "@/types/layerling";

/** Degrees about the two axes `splitRotationAxes` names for the split axis, in that order. */
export type SplitRotation = readonly [number, number];

export const NO_SPLIT_ROTATION: SplitRotation = [0, 0];

export type ModelSplitPlane = {
  axis: AlignAxis;
  rotation: SplitRotation;
  normal: [number, number, number];
  origin: [number, number, number];
  position: number;
  min: number;
  max: number;
  size: number;
  /** The translucent rectangle the viewport draws: it fits the part on the plane, see `splitPlanePreview`. */
  preview: SplitPlanePreview;
  /**
   * Cutting into more than two pieces (Discussion #2244): the further planes after this one, the lowest first, each as
   * far from the one before as this one is from `min`. The view draws them all and leaves out the arrow, as they stand
   * where the count puts them.
   */
  others?: ModelSplitPlane[];
  /** The planes stand where Split to fit puts them (splitFit.ts), so the view leaves out the arrow as for `others`, a single one too. */
  fixed?: boolean;
};

/**
 * Where the preview of the plane is drawn (Issue #1606): a rectangle on the plane with the in-plane axes `u` and `v`
 * (u × v = normal), centred on what the part covers there and as wide and tall as that, with a margin. It used to be a
 * square as large as the part's whole diagonal around its middle, so for a flat part cut in X or Y it stood far above
 * and below the part, and seen from above that tall half looked shifted away from the white cut line.
 */
export type SplitPlanePreview = {
  center: [number, number, number];
  u: [number, number, number];
  v: [number, number, number];
  width: number;
  height: number;
};

type Point3 = readonly [number, number, number];

// The scene is y-up, but the panel and the AI name the axes as the Position
// card does: X to the right, Y along the depth (the scene's z), Z up (the scene's y).
export const SPLIT_AXIS_DISPLAY_ORDER: readonly AlignAxis[] = ["x", "z", "y"];

export function splitAxisLabel(axis: AlignAxis): "X" | "Y" | "Z" {
  return axis === "x" ? "X" : axis === "y" ? "Z" : "Y";
}

export function splitAxisFromLabel(label: string): AlignAxis | null {
  const value = label.trim().toLowerCase();
  return value === "x" ? "x" : value === "y" ? "z" : value === "z" ? "y" : null;
}

/**
 * A cut across Y counts towards the back like the position fields (#182); inside it runs along z. Everything that
 * shows where the plane stands goes through here, so the panel and the label at the handle count the same way.
 */
export function splitShownPosition(axis: AlignAxis, position: number) {
  return axis === "z" ? -position : position;
}

/** A position as shown, back to the plane's own. */
export function splitPositionFromShown(axis: AlignAxis, shown: number) {
  return axis === "z" ? -shown : shown;
}

/** How far the plane has moved since `start`, as the panel's Position counts it. */
export function splitShownDistance(axis: AlignAxis, start: number, position: number) {
  return splitShownPosition(axis, position) - splitShownPosition(axis, start);
}

/** Which way an arrow key moves the split plane as the panel's Position counts it (Discussion #2547). */
export function splitArrowDirection(key: string): -1 | 0 | 1 {
  if (key === "ArrowRight" || key === "ArrowUp") return 1;
  if (key === "ArrowLeft" || key === "ArrowDown") return -1;
  return 0;
}

/**
 * Moves a split plane's internal position by `shownDelta` millimetres as the panel counts it (positive towards higher
 * shown positions, negative towards lower) and clamps it to the plane's `[min, max]` range (Discussion #2547).
 */
export function nudgeSplitPosition(
  axis: AlignAxis,
  position: number,
  min: number,
  max: number,
  shownDelta: number,
): number {
  if (!Number.isFinite(position) || !Number.isFinite(min) || !Number.isFinite(max)) return position;
  const low = Math.min(min, max);
  const high = Math.max(min, max);
  const delta = Number.isFinite(shownDelta) ? shownDelta : 0;
  const next = splitPositionFromShown(axis, splitShownPosition(axis, position) + delta);
  const clamped = Math.min(high, Math.max(low, next));
  return Object.is(clamped, -0) ? 0 : clamped;
}

export function splitAxisNormal(axis: AlignAxis): [number, number, number] {
  return axis === "x" ? [1, 0, 0] : axis === "y" ? [0, 1, 0] : [0, 0, 1];
}

/** The two axes the plane turns about - the two it does not cut across. */
export function splitRotationAxes(axis: AlignAxis): readonly [AlignAxis, AlignAxis] {
  return axis === "x" ? ["z", "y"] : axis === "y" ? ["x", "z"] : ["y", "x"];
}

function rotateAboutAxis(normal: readonly [number, number, number], axis: AlignAxis, degrees: number): [number, number, number] {
  const rotationVector = splitAxisNormal(axis);
  const radians = degrees * Math.PI / 180;
  const cosine = Math.cos(radians);
  const sine = Math.sin(radians);
  const dot = rotationVector[0] * normal[0] + rotationVector[1] * normal[1] + rotationVector[2] * normal[2];
  const cross: [number, number, number] = [
    rotationVector[1] * normal[2] - rotationVector[2] * normal[1],
    rotationVector[2] * normal[0] - rotationVector[0] * normal[2],
    rotationVector[0] * normal[1] - rotationVector[1] * normal[0],
  ];
  return normal.map((value, index) => {
    const rotated = value * cosine + cross[index] * sine + rotationVector[index] * dot * (1 - cosine);
    return Math.abs(rotated) < 1e-12 ? 0 : rotated;
  }) as [number, number, number];
}

// The second turn is about a fixed axis, applied after the first, so either
// slider alone tilts the plane exactly as its label says.
function rotatedSplitNormal(axis: AlignAxis, rotation: SplitRotation): [number, number, number] {
  const [first, second] = splitRotationAxes(axis);
  return rotateAboutAxis(rotateAboutAxis(splitAxisNormal(axis), first, rotation[0]), second, rotation[1]);
}

const AXIS_INDEX: Record<AlignAxis, 0 | 1 | 2> = { x: 0, y: 1, z: 2 };

function crossComponent(left: AlignAxis, right: AlignAxis, along: AlignAxis) {
  const a = splitAxisNormal(left);
  const b = splitAxisNormal(right);
  const cross = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  return cross[AXIS_INDEX[along]];
}

/**
 * The axis and the two turns that lay the plane on a face with this normal -
 * the inverse of `rotatedSplitNormal`. The axis is the one the normal leans
 * on most, so a face square to the axes gets no turn at all; the side the
 * normal points to does not matter for a cut.
 */
export function splitOrientationForNormal(normal: Point3): { axis: AlignAxis; rotation: SplitRotation } | null {
  const length = Math.hypot(normal[0], normal[1], normal[2]);
  if (!Number.isFinite(length) || length < 1e-9) return null;
  const axis: AlignAxis = (["x", "y", "z"] as const).reduce((best, candidate) =>
    Math.abs(normal[AXIS_INDEX[candidate]]) > Math.abs(normal[AXIS_INDEX[best]]) ? candidate : best);
  const sign = normal[AXIS_INDEX[axis]] < 0 ? -1 : 1;
  const unit = normal.map((value) => (value * sign) / length) as [number, number, number];
  const [first, second] = splitRotationAxes(axis);
  // Turning about the first axis lifts the normal towards the second axis;
  // turning about the second then swings it towards the first.
  const towardsSecond = crossComponent(first, axis, second);
  const towardsFirst = crossComponent(second, axis, first);
  const firstAngle = Math.asin(Math.max(-1, Math.min(1, towardsSecond * unit[AXIS_INDEX[second]])));
  const secondAngle = Math.cos(firstAngle) < 1e-9 ? 0 : Math.atan2(towardsFirst * unit[AXIS_INDEX[first]], unit[AXIS_INDEX[axis]]);
  // Only float noise is rounded away: a face at an odd angle keeps it exactly,
  // or the plane would tilt against the face and cut a wedge-thin skin off it.
  const degrees = (radians: number) => {
    const exact = radians * 180 / Math.PI;
    const round = Math.round(exact * 1e4) / 1e4;
    const value = Math.abs(exact - round) < 1e-6 ? round : exact;
    return Object.is(value, -0) || Math.abs(value) < 1e-9 ? 0 : value;
  };
  return { axis, rotation: [degrees(firstAngle), degrees(secondAngle)] };
}

function pointProjection(point: Point3, normal: Point3) {
  return point[0] * normal[0] + point[1] * normal[1] + point[2] * normal[2];
}

/**
 * What a split plane takes from the points for one direction: their box, how far they reach along the plane's normal,
 * and how far along the two axes the plane is drawn by. None of it depends on where along the normal the plane stands.
 */
type SplitFrame = {
  key: string;
  mins: number[];
  maxs: number[];
  normal: [number, number, number];
  min: number;
  max: number;
  u: [number, number, number];
  v: [number, number, number];
  /** The points' reach along u and v, measured from the world's origin. */
  reach: [number, number, number, number];
};

/**
 * The last direction asked for, per list of points. While the plane is dragged along its normal only its position
 * changes: read anew at every tenth of a millimetre, the points of a million triangles were gone through six times
 * a step (0.4 s), since the tool asks twice.
 */
const splitFrames = new WeakMap<readonly Point3[], Map<string, SplitFrame | { key: string; none: true }>>();
const SPLIT_FRAME_CACHE_LIMIT = 8;

function splitFrame(points: readonly Point3[], axis: AlignAxis, rotation: SplitRotation): SplitFrame | null {
  const key = `${axis}|${rotation[0]}|${rotation[1]}`;
  let byKey = splitFrames.get(points);
  const kept = byKey?.get(key);
  if (kept) return "none" in kept ? null : kept;
  const remember = (entry: SplitFrame | { key: string; none: true }) => {
    if (!byKey) {
      byKey = new Map();
      splitFrames.set(points, byKey);
    }
    if (byKey.size >= SPLIT_FRAME_CACHE_LIMIT) {
      const oldest = byKey.keys().next().value;
      if (oldest !== undefined) byKey.delete(oldest);
    }
    byKey.set(key, entry);
  };
  const none = () => {
    remember({ key, none: true });
    return null;
  };
  const mins = [Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY];
  const maxs = [Number.NEGATIVE_INFINITY, Number.NEGATIVE_INFINITY, Number.NEGATIVE_INFINITY];
  const normal = rotatedSplitNormal(axis, rotation);
  const { u, v } = splitPlaneAxes(normal);
  let min = Number.POSITIVE_INFINITY;
  let max = Number.NEGATIVE_INFINITY;
  let minU = Number.POSITIVE_INFINITY;
  let maxU = Number.NEGATIVE_INFINITY;
  let minV = Number.POSITIVE_INFINITY;
  let maxV = Number.NEGATIVE_INFINITY;
  for (let index = 0; index < points.length; index += 1) {
    const point = points[index];
    for (let k = 0; k < 3; k += 1) {
      const value = point[k];
      if (!Number.isFinite(value)) continue;
      mins[k] = Math.min(mins[k], value);
      maxs[k] = Math.max(maxs[k], value);
    }
    if (!Number.isFinite(point[0]) || !Number.isFinite(point[1]) || !Number.isFinite(point[2])) continue;
    const projection = pointProjection(point, normal);
    min = Math.min(min, projection);
    max = Math.max(max, projection);
    const a = pointProjection(point, u);
    const b = pointProjection(point, v);
    minU = Math.min(minU, a);
    maxU = Math.max(maxU, a);
    minV = Math.min(minV, b);
    maxV = Math.max(maxV, b);
  }
  if (![...mins, ...maxs].every(Number.isFinite)) return none();
  if (!Number.isFinite(min) || !Number.isFinite(max)) return none();
  const frame: SplitFrame = { key, mins, maxs, normal, min, max, u, v, reach: [minU, maxU, minV, maxV] };
  remember(frame);
  return frame;
}

/**
 * The same plane seen from its other side (Discussion #2428): the normal turned round and the position with it, so the
 * plane stays where it is and only its plus side changes. Stretch moves the part on the plus side, so this is how it is
 * made to grow the other way. Only the normal and the position change, so min, max and the preview of a full plane no
 * longer fit it: hand it only to what reads the normal and the position.
 */
export function flipSplitPlaneSide<T extends { normal: [number, number, number]; position: number }>(plane: T): T {
  return {
    ...plane,
    normal: [-plane.normal[0] || 0, -plane.normal[1] || 0, -plane.normal[2] || 0],
    position: -plane.position || 0,
  };
}

/**
 * Turns a split plane's normal by 180 degrees while keeping both angles in [-180, 180] (Discussion #2560): adding or
 * subtracting 180 on the first rotation axis negates `rotatedSplitNormal` for every split axis and every pair of angles
 * (including ±90°), and pressing it twice returns the original rotation.
 */
export function swapSplitRotation(rotation: SplitRotation): SplitRotation {
  const clampedFirst = Math.max(-180, Math.min(180, rotation[0]));
  const clampedSecond = Math.max(-180, Math.min(180, rotation[1]));
  const first = clampedFirst > 0 ? clampedFirst - 180 : clampedFirst + 180;
  return [Object.is(first, -0) ? 0 : first, Object.is(clampedSecond, -0) ? 0 : clampedSecond];
}

/**
 * Turns a split plane's normal by 180 degrees without moving the plane in space (Discussion #2560): the rotation flips
 * via `swapSplitRotation`, the position turns with the reversed normal (the same plane: n . x = p is -n . x = -p), and a
 * matching picked face flips with it so the "From face" distance stays consistent. The point the plane turns about
 * stays as it was: taken from the plane's middle instead, a plane moved and then tilted jumped by millimetres when it
 * was tilted back after the swap, and one held at the part's end by a tilt was put somewhere else (Antigravity round 35).
 */
export function swapSplitPlane<
  T extends {
    axis: AlignAxis;
    rotation: SplitRotation;
    position: number;
    pivot: [number, number, number];
    pickedFace?: { axis: AlignAxis; rotation: SplitRotation; position: number } | null;
  },
>(
  points: readonly Point3[],
  current: T,
): { rotation: SplitRotation; position: number; pivot: [number, number, number]; pickedFace: T["pickedFace"] } | null {
  const nextRotation = swapSplitRotation(current.rotation);
  const plane = modelSplitPlane(points, current.axis, -current.position || 0, nextRotation);
  if (!plane) return null;
  const pickedFace = current.pickedFace
    && current.pickedFace.axis === current.axis
    && current.pickedFace.rotation[0] === current.rotation[0]
    && current.pickedFace.rotation[1] === current.rotation[1]
    ? { axis: current.axis, rotation: nextRotation, position: -current.pickedFace.position || 0 }
    : current.pickedFace;
  return { rotation: nextRotation, position: plane.position, pivot: current.pivot, pickedFace };
}

export function modelSplitPlane(points: readonly Point3[], axis: AlignAxis, requestedPosition?: number, rotation: SplitRotation = NO_SPLIT_ROTATION): ModelSplitPlane | null {
  if (points.length === 0) return null;
  const frame = splitFrame(points, axis, rotation);
  if (!frame) return null;
  const { mins, maxs, normal, min, max } = frame;
  const midpoint = (min + max) / 2;
  const position = Math.min(max, Math.max(min, Number.isFinite(requestedPosition) ? requestedPosition as number : midpoint));
  const center: [number, number, number] = [
    (mins[0] + maxs[0]) / 2,
    (mins[1] + maxs[1]) / 2,
    (mins[2] + maxs[2]) / 2,
  ];
  const rawOffset = position - pointProjection(center, normal);
  const offset = Math.abs(rawOffset) < 1e-12 ? 0 : rawOffset;
  const origin: [number, number, number] = [
    center[0] + normal[0] * offset,
    center[1] + normal[1] * offset,
    center[2] + normal[2] * offset,
  ];
  // The points' reach from the plane's own origin: their reach from the world's, less where that origin lies.
  const originU = pointProjection(origin, frame.u);
  const originV = pointProjection(origin, frame.v);

  return {
    axis,
    rotation,
    normal: [normal[0], normal[1], normal[2]],
    origin,
    position,
    min,
    max,
    size: Math.max(10, Math.hypot(maxs[0] - mins[0], maxs[1] - mins[1], maxs[2] - mins[2]) * 1.1),
    preview: previewOfReach(origin, frame.u, frame.v, frame.reach[0] - originU, frame.reach[1] - originU, frame.reach[2] - originV, frame.reach[3] - originV),
  };
}

const PREVIEW_MARGIN_RATIO = 1.1;
const PREVIEW_MARGIN_MM = 4;
const PREVIEW_MIN_MM = 10;
// The short side of a flat part's rectangle keeps at least this share of the long side, so the plane still reads as a
// plane and not as a line.
const PREVIEW_MIN_SHARE = 0.1;

/**
 * The rectangle a split plane is drawn as: the part's points projected onto the plane, their extent along two
 * in-plane axes, plus a margin. One in-plane axis follows the scene's up (y) wherever the plane allows, so a
 * standing plane is drawn upright.
 */
export function splitPlanePreview(points: readonly Point3[], normal: Point3, origin: Point3): SplitPlanePreview {
  const { u, v } = splitPlaneAxes(normal);
  let minU = Number.POSITIVE_INFINITY;
  let maxU = Number.NEGATIVE_INFINITY;
  let minV = Number.POSITIVE_INFINITY;
  let maxV = Number.NEGATIVE_INFINITY;
  points.forEach((point) => {
    if (!point.every(Number.isFinite)) return;
    const relative: Point3 = [point[0] - origin[0], point[1] - origin[1], point[2] - origin[2]];
    const a = pointProjection(relative, u);
    const b = pointProjection(relative, v);
    minU = Math.min(minU, a);
    maxU = Math.max(maxU, a);
    minV = Math.min(minV, b);
    maxV = Math.max(maxV, b);
  });
  return previewOfReach(origin, u, v, minU, maxU, minV, maxV);
}

/** The two axes a split plane is drawn by: v follows the scene's up (y) wherever the plane allows, u lies across. */
function splitPlaneAxes(normal: Point3): { u: [number, number, number]; v: [number, number, number] } {
  const reference: Point3 = Math.abs(normal[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  const along = pointProjection(reference, normal);
  const vRaw: Point3 = [reference[0] - normal[0] * along, reference[1] - normal[1] * along, reference[2] - normal[2] * along];
  const vLength = Math.hypot(vRaw[0], vRaw[1], vRaw[2]);
  const v: [number, number, number] = [vRaw[0] / vLength, vRaw[1] / vLength, vRaw[2] / vLength];
  const u: [number, number, number] = [
    v[1] * normal[2] - v[2] * normal[1],
    v[2] * normal[0] - v[0] * normal[2],
    v[0] * normal[1] - v[1] * normal[0],
  ];
  return { u, v };
}

/** The rectangle for points that reach from minU to maxU and from minV to maxV along u and v, seen from `origin`. */
function previewOfReach(origin: Point3, u: Point3, v: Point3, minU: number, maxU: number, minV: number, maxV: number): SplitPlanePreview {
  if (![minU, maxU, minV, maxV].every(Number.isFinite)) {
    minU = 0; maxU = 0; minV = 0; maxV = 0;
  }
  const midU = (minU + maxU) / 2;
  const midV = (minV + maxV) / 2;
  const longest = Math.max(maxU - minU, maxV - minV);
  const side = (span: number) => Math.max(PREVIEW_MIN_MM, longest * PREVIEW_MIN_SHARE, span * PREVIEW_MARGIN_RATIO + PREVIEW_MARGIN_MM);
  const clean = (value: number) => Math.abs(value) < 1e-9 ? 0 : value;
  return {
    center: [0, 1, 2].map((index) => clean(origin[index] + u[index] * midU + v[index] * midV)) as [number, number, number],
    u: u.map(clean) as [number, number, number],
    v: v.map(clean) as [number, number, number],
    width: side(maxU - minU),
    height: side(maxV - minV),
  };
}

/**
 * A picked point is only as exact as the screen mesh it was read from. When a
 * vertex of the target lies within `tolerance` of the plane, the plane goes
 * through it exactly - so it lies on the face, not a hair beside it.
 */
export function snapSplitPositionToVertices(points: readonly Point3[], normal: Point3, position: number, tolerance = 1e-3) {
  let snapped = position;
  let nearest = tolerance;
  for (const point of points) {
    const projection = pointProjection(point, normal);
    const distance = Math.abs(projection - position);
    if (distance <= nearest) {
      nearest = distance;
      snapped = projection;
    }
  }
  return snapped;
}

/**
 * Where "Align to workplane" puts the plane (#644): through the workplane's origin where that crosses the parts, so a
 * workplane laid on a face cuts right there; otherwise through their middle. Across the base plate its origin is only
 * the middle of the plate and says nothing about the parts, so the caller passes `throughOrigin` false there and the
 * plane goes through their middle (Discussion #1590); the plate's surface is a real level, so Parallel keeps it.
 */
export function splitPositionAlongWorkplane(points: readonly Point3[], centered: ModelSplitPlane, workplaneOrigin: Point3, throughOrigin: boolean) {
  if (!throughOrigin) return centered.position;
  const through = pointProjection(workplaneOrigin, centered.normal);
  const crosses = through > centered.min + 1e-6 && through < centered.max - 1e-6;
  return crosses ? snapSplitPositionToVertices(points, centered.normal, through) : centered.position;
}

/** The most pieces Split cuts into at once (Discussion #2244). */
export const MAX_SPLIT_PIECES = 10;

/** A piece count as Split takes it: a whole number from 2 (one plane, the plain split) to `MAX_SPLIT_PIECES`. */
export function clampSplitPieces(pieces: unknown) {
  const value = typeof pieces === "number" && Number.isFinite(pieces) ? Math.round(pieces) : 2;
  return Math.min(MAX_SPLIT_PIECES, Math.max(2, value));
}

/**
 * Where the planes go to cut into `pieces` of the same length along the plane's normal (Discussion #2244): `pieces - 1`
 * positions spread evenly between `min` and `max`, the selection's reach along the normal, the lowest first.
 */
export function splitPiecePositions(min: number, max: number, pieces: number) {
  const count = clampSplitPieces(pieces);
  if (!Number.isFinite(min) || !Number.isFinite(max) || max <= min) return [];
  return Array.from({ length: count - 1 }, (_, index) => min + ((max - min) * (index + 1)) / count);
}

/**
 * The planes that cut the points into `pieces` of the same length (Discussion #2244): the lowest, with the rest in its
 * `others`. Null for two pieces or fewer, where the one plane the panel sets cuts as always.
 */
export function modelSplitPieces(points: readonly Point3[], axis: AlignAxis, pieces: number, rotation: SplitRotation = NO_SPLIT_ROTATION): ModelSplitPlane | null {
  if (clampSplitPieces(pieces) <= 2) return null;
  const range = modelSplitPlane(points, axis, undefined, rotation);
  if (!range) return null;
  const planes = splitPiecePositions(range.min, range.max, pieces)
    .map((position) => modelSplitPlane(points, axis, position, rotation))
    .filter((plane): plane is ModelSplitPlane => plane !== null);
  if (planes.length < 2) return null;
  const [first, ...others] = planes;
  return { ...first, others };
}

export function splitPlaneIntersectsPoints(points: readonly Point3[], normal: Point3, position: number, tolerance = 1e-5) {
  let below = false;
  let above = false;
  for (const point of points) {
    const projection = pointProjection(point, normal);
    below ||= projection < position - tolerance;
    above ||= projection > position + tolerance;
    if (below && above) return true;
  }
  return false;
}

export function splitShapeFromWorldPositions(source: WorkplaneShape, positions: readonly number[], id: string, name: string): WorkplaneShape | null {
  if (positions.length < 9 || positions.length % 9 !== 0 || positions.some((value) => !Number.isFinite(value))) return null;
  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let minZ = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  let maxZ = Number.NEGATIVE_INFINITY;
  for (let index = 0; index < positions.length; index += 3) {
    minX = Math.min(minX, positions[index]);
    minY = Math.min(minY, positions[index + 1]);
    minZ = Math.min(minZ, positions[index + 2]);
    maxX = Math.max(maxX, positions[index]);
    maxY = Math.max(maxY, positions[index + 1]);
    maxZ = Math.max(maxZ, positions[index + 2]);
  }
  if (![minX, minY, minZ, maxX, maxY, maxZ].every(Number.isFinite)) return null;

  const centerX = (minX + maxX) / 2;
  const centerZ = (minZ + maxZ) / 2;
  const width = Math.max(0.01, maxX - minX);
  const height = Math.max(0.01, maxY - minY);
  const depth = Math.max(0.01, maxZ - minZ);
  const localPositions: number[] = [];
  for (let index = 0; index < positions.length; index += 3) {
    localPositions.push(positions[index] - centerX, positions[index + 1] - minY, positions[index + 2] - centerZ);
  }

  return {
    id,
    name,
    kind: "mesh",
    color: source.color,
    x: centerX,
    z: centerZ,
    elevation: minY,
    size: Math.max(width, depth),
    width,
    depth,
    height,
    rotation: 0,
    importedMesh: {
      positions: localPositions,
      baseWidth: width,
      baseDepth: depth,
      baseHeight: height,
      triangleCount: positions.length / 9,
      sourceFormat: "json",
    },
    locked: false,
    hidden: source.hidden,
    // Drawn as the body was, as its colour is: a see-through or wood-look part came out of the split plain (round 35).
    ...(source.finish !== undefined ? { finish: source.finish } : {}),
    ...(source.transparent !== undefined ? { transparent: source.transparent } : {}),
    // A split hole leaves two holes, so both halves still cut once grouped.
    ...(source.hole ? { hole: true } : {}),
  };
}
