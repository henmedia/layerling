import type { PointerEvent as ReactPointerEvent, WheelEvent as ReactWheelEvent } from "react";

/** "slide": the red and green arrows that move the selection along X or Y only (Discussion #1434). */
import type { TransformHandleMode } from "@/lib/touchHandleMode";
import type { FrameSizeFields } from "@/lib/frameDirections";

export type TransformHandleKind = "scale" | "height" | "lift" | "rotate" | "slide";
export type RotationAxis = "x" | "y" | "z";
export type RotationWheelView = { x: number; y: number; radius: number };

export type RotationPlaneView = {
  x: number;
  y: number;
  a: number;
  b: number;
  c: number;
  d: number;
  directionSign?: number;
};

export type RotationPlaneBasis = Pick<RotationPlaneView, "a" | "b" | "c" | "d">;

export type TransformOverlayPoint = { x: number; y: number };
export type TransformOverlayPoint3D = TransformOverlayPoint & { z: number };
export type TransformOverlayClipPoint = TransformOverlayPoint3D & { w: number };

export function isPointInsideTransformBounds(
  point: TransformOverlayPoint3D,
  min: TransformOverlayPoint3D,
  max: TransformOverlayPoint3D,
) {
  return point.x >= min.x
    && point.x <= max.x
    && point.y >= min.y
    && point.y <= max.y
    && point.z >= min.z
    && point.z <= max.z;
}

export function transformBoundsIntersectClipVolume(points: TransformOverlayClipPoint[]) {
  if (points.length === 0 || points.some((point) => ![point.x, point.y, point.z, point.w].every(Number.isFinite))) {
    return false;
  }

  // A convex selection box is outside the camera frustum only when every one
  // of its corners is beyond the same homogeneous clip plane. Checking the
  // planes before dividing by w also handles boxes behind the camera and boxes
  // that surround the camera during close zoom.
  const outsidePlanes = [
    (point: TransformOverlayClipPoint) => point.x < -point.w,
    (point: TransformOverlayClipPoint) => point.x > point.w,
    (point: TransformOverlayClipPoint) => point.y < -point.w,
    (point: TransformOverlayClipPoint) => point.y > point.w,
    (point: TransformOverlayClipPoint) => point.z < -point.w,
    (point: TransformOverlayClipPoint) => point.z > point.w,
  ];
  return !outsidePlanes.some((isOutside) => points.every(isOutside));
}

export function transformOverlayScreenPoint(
  projectedNdc: TransformOverlayPoint,
  cameraSpaceZ: number,
  width: number,
  height: number,
) {
  const x = ((projectedNdc.x + 1) / 2) * width;
  const y = ((1 - projectedNdc.y) / 2) * height;
  return {
    x,
    y,
    visible: cameraSpaceZ < -0.0001 && Number.isFinite(x) && Number.isFinite(y),
  };
}

/**
 * Smallest screen distance between the lift arrow and the height handle it stands above.
 * The arrow sits a world distance (2 mm at least) over the handle, which is a few pixels for
 * a thin body and nothing at all when looking straight down, so it would cover the handle.
 */
export const LIFT_HANDLE_MIN_SCREEN_DISTANCE = 30;

/** Keeps the lift arrow at least that far from the height handle on the screen, along the way it already points. */
export function liftHandleScreenPoint<T extends { x: number; y: number }>(base: { x: number; y: number }, lifted: T, below: boolean): T {
  const dx = lifted.x - base.x;
  const dy = lifted.y - base.y;
  const length = Math.hypot(dx, dy);
  if (length >= LIFT_HANDLE_MIN_SCREEN_DISTANCE) return lifted;
  // Straight along the view the axis has no direction on the screen: up (or down, for the lower arrow).
  const unitX = length > 1e-6 ? dx / length : 0;
  const unitY = length > 1e-6 ? dy / length : below ? 1 : -1;
  return { ...lifted, x: base.x + unitX * LIFT_HANDLE_MIN_SCREEN_DISTANCE, y: base.y + unitY * LIFT_HANDLE_MIN_SCREEN_DISTANCE };
}

/**
 * Where a size number stands: at its own place, held inside `range` (the places its middle may take). Close up, one held at the
 * edge of the view would lie over the lift, X and Y arrows, which come to that edge too (Discussion #2978), and take their
 * press: it slides along the edge until it is clear of them. `pinShift` is how far to its right the middle of its pin stands.
 */
export function sizeNumberClearOfArrows(
  own: { x: number; y: number },
  range: { left: number; right: number; top: number; bottom: number },
  pinShift: number,
  arrows: ReadonlyArray<{ x: number; y: number }>,
): { x: number; y: number } {
  const hold = (value: number, low: number, high: number) => (high < low ? (low + high) / 2 : Math.min(high, Math.max(low, value)));
  const at = { x: hold(own.x, range.left, range.right), y: hold(own.y, range.top, range.bottom) };
  // Half an arrow and half the number: its box reaches about 15 px less far than the middle of the pin, the pin 11 px further.
  const before = pinShift - 15 + 18;
  const after = pinShift + 11 + 18;
  const beside = 13 + 18;
  const isClear = (place: { x: number; y: number }) => arrows.every((arrow) => arrow.x <= place.x - before || arrow.x >= place.x + after || Math.abs(arrow.y - place.y) >= beside);
  if ((at.x === own.x && at.y === own.y) || isClear(at)) return at;
  const places = arrows.flatMap((arrow) => [
    ...(at.x === own.x ? [] : [{ x: at.x, y: arrow.y - beside }, { x: at.x, y: arrow.y + beside }]),
    ...(at.y === own.y ? [] : [{ x: arrow.x - after, y: at.y }, { x: arrow.x + before, y: at.y }]),
  ]).filter((place) => place.x >= range.left && place.x <= range.right && place.y >= range.top && place.y <= range.bottom && isClear(place));
  const way = (place: { x: number; y: number }) => Math.hypot(place.x - at.x, place.y - at.y);
  return places.reduce((best: { x: number; y: number } | null, place) => (best && way(best) <= way(place) ? best : place), null) ?? at;
}

/** The corner radius dot keeps at least this far (px) from every other handle. */
export const CORNER_DOT_MIN_SCREEN_DISTANCE = 22;

/**
 * Moves a handle along `along` (a direction on the screen) until it is `min` px clear of all the `others`.
 * A plain Box has its corner radius dot right on a corner, and seen from above that corner is where a
 * resize handle lies too; the dot slides along the edge so both can be taken. Only where the dot is drawn
 * changes: a drag measures how far the pointer moved, not where the dot was.
 */
export function handleClearOfOthers<T extends { x: number; y: number }>(
  point: T,
  along: { x: number; y: number },
  others: ReadonlyArray<{ x: number; y: number }>,
  min = CORNER_DOT_MIN_SCREEN_DISTANCE,
): T {
  const length = Math.hypot(along.x, along.y);
  // Straight along the view the edge has no direction on the screen: up.
  const unitX = length > 1e-6 ? along.x / length : 0;
  const unitY = length > 1e-6 ? along.y / length : -1;
  for (let step = 0; step <= 40; step += 1) {
    const x = point.x + unitX * step * 2;
    const y = point.y + unitY * step * 2;
    if (others.every((other) => Math.hypot(other.x - x, other.y - y) >= min)) return step === 0 ? point : { ...point, x, y };
  }
  return point;
}

/**
 * Where the height handle of the face turned away from the camera is drawn (Discussion #2710), or null for nowhere. Its place is
 * the middle of that face; with another handle there it slides towards the near face's handle, at most half way. A thin body,
 * or one seen straight from above, has no room for a second one: then it stays away, and the near one is never in doubt.
 */
export function farHeightHandlePoint<T extends { x: number; y: number }>(
  far: T,
  near: { x: number; y: number },
  others: ReadonlyArray<{ x: number; y: number; room?: number }>,
): T | null {
  const dx = near.x - far.x;
  const dy = near.y - far.y;
  const length = Math.hypot(dx, dy);
  if (!(length >= CORNER_DOT_MIN_SCREEN_DISTANCE)) return null;
  for (let way = 0; way <= length / 2; way += 2) {
    const x = far.x + (dx / length) * way;
    const y = far.y + (dy / length) * way;
    if (Math.hypot(near.x - x, near.y - y) < CORNER_DOT_MIN_SCREEN_DISTANCE) return null;
    if (others.every((other) => Math.hypot(other.x - x, other.y - y) >= (other.room ?? CORNER_DOT_MIN_SCREEN_DISTANCE))) {
      return way === 0 ? far : { ...far, x, y };
    }
  }
  return null;
}

/** Inside the wheel the turn snaps to the drawn ticks, one every 22.5°; Shift halves the step. */
export const ROTATION_WHEEL_SNAP_DEGREES = 22.5;
export const ROTATION_WHEEL_SHIFT_SNAP_DEGREES = 11.25;
/** Outside the wheel the turn is free (1°); Shift snaps it to this step. */
export const ROTATION_FREE_SHIFT_SNAP_DEGREES = 45;

/**
 * Smallest screen distance between a measured edge and its dimension label.
 *
 * Rotate handles sit up to 28px outside the silhouette and their hit area
 * reaches 20px further, so a label centre closer than 28 + 20 + half a label
 * (13px) lands under one. Labels are placed at a fixed *world* offset, which
 * shrinks to nothing as you zoom out, so that distance has to be enforced in
 * screen space instead.
 */
export const DIMENSION_LABEL_MIN_SCREEN_OFFSET = 62;

/**
 * Extra screen-space offset that lifts a whole dimension mark — rail,
 * extension lines and label together — off the selection when the projected
 * world offset alone would leave it too close. Returns a zero push once the
 * mark already clears `minOffset`, so zoomed-in views are untouched.
 */
export function dimensionMarkScreenPush(
  edgeMidpoint: TransformOverlayPoint,
  labelPoint: TransformOverlayPoint,
  minOffset = DIMENSION_LABEL_MIN_SCREEN_OFFSET,
): TransformOverlayPoint {
  const dx = labelPoint.x - edgeMidpoint.x;
  const dy = labelPoint.y - edgeMidpoint.y;
  const distance = Math.hypot(dx, dy);
  if (!Number.isFinite(distance) || distance < 0.001 || distance >= minOffset) {
    return { x: 0, y: 0 };
  }
  const scale = (minOffset - distance) / distance;
  return { x: dx * scale, y: dy * scale };
}

/**
 * Largest screen distance between a measured edge and its dimension label.
 *
 * The same fixed world offset grows without bound as you zoom in: on a part
 * below a millimetre that fills the view, the label landed many screen widths
 * away and you had to zoom out to read it (#989).
 */
export const DIMENSION_LABEL_MAX_SCREEN_OFFSET = 120;

/**
 * Whether a dimension mark has to be laid out in screen space: its label lands
 * further than `maxOffset` from the edge, or one of its world offset points lies
 * behind the camera, where the projection flips it back across the body.
 */
export function dimensionMarkNeedsScreenLayout(
  edgeMidpoint: TransformOverlayPoint,
  labelPoint: TransformOverlayPoint,
  offsetPointsVisible: boolean,
  maxOffset = DIMENSION_LABEL_MAX_SCREEN_OFFSET,
) {
  const distance = Math.hypot(labelPoint.x - edgeMidpoint.x, labelPoint.y - edgeMidpoint.y);
  return !offsetPointsVisible || !Number.isFinite(distance) || distance > maxOffset;
}

/**
 * How far to go along a line in space for a given distance on the screen, from two probes on that line: their
 * distances in space (`nearOffset` < `farOffset`) and on the screen. A camera draws an offset d at
 * a * d / (1 + b * d) pixels, so 1 / pixels is linear in 1 / d and two probes settle it, with or without perspective.
 * Null when that screen distance is never reached in front of the camera.
 */
export function worldOffsetForScreenDistance(
  nearOffset: number,
  nearPixels: number,
  farOffset: number,
  farPixels: number,
  pixels: number,
): number | null {
  const slope = (1 / nearPixels - 1 / farPixels) / (1 / nearOffset - 1 / farOffset);
  const inverse = (1 / pixels - (1 / farPixels - slope / farOffset)) / slope;
  return Number.isFinite(inverse) && slope > 0 && inverse > 0 ? 1 / inverse : null;
}

/**
 * Lays a dimension mark out along a screen direction, with the label exactly
 * `maxOffset` from the edge and rail and extension lines at the same ratios as
 * their world offsets, so it looks like the world-placed mark, only closer.
 */
export function screenSpaceDimensionMark(
  from: TransformOverlayPoint,
  to: TransformOverlayPoint,
  edgeMidpoint: TransformOverlayPoint,
  direction: TransformOverlayPoint,
  offsets: { rail: number; overrun: number; label: number },
  maxOffset = DIMENSION_LABEL_MAX_SCREEN_OFFSET,
) {
  const pixelsPerUnit = maxOffset / (offsets.rail + offsets.label);
  const along = (point: TransformOverlayPoint, distance: number) => ({
    x: point.x + direction.x * distance * pixelsPerUnit,
    y: point.y + direction.y * distance * pixelsPerUnit,
  });
  return {
    railFrom: along(from, offsets.rail),
    railTo: along(to, offsets.rail),
    extensionFrom: along(from, offsets.rail + offsets.overrun),
    extensionTo: along(to, offsets.rail + offsets.overrun),
    labelPoint: along(edgeMidpoint, offsets.rail + offsets.label),
  };
}

type RotationDirectionVector = { x: number; y: number; z: number };

export function rotationPlaneDirectionSign(
  axis: RotationDirectionVector,
  uAxis: RotationDirectionVector,
  vAxis: RotationDirectionVector,
) {
  const crossX = uAxis.y * vAxis.z - uAxis.z * vAxis.y;
  const crossY = uAxis.z * vAxis.x - uAxis.x * vAxis.z;
  const crossZ = uAxis.x * vAxis.y - uAxis.y * vAxis.x;
  const alignment = axis.x * crossX + axis.y * crossY + axis.z * crossZ;
  return alignment < 0 ? -1 : 1;
}

export type RotateArrowVector = { x: number; y: number; z: number };

const ROTATE_ARROW_HALF_SPAN = (58 * Math.PI) / 180;
const ROTATE_ARROW_STEPS = 14;
const ROTATE_ARROW_HEAD_LENGTH = 7;
const ROTATE_ARROW_HEAD_HALF_WIDTH = 3.6;
/** The curve is never flatter than this many pixels, so a plane seen edge-on is still an arrow, not a bar. */
const ROTATE_ARROW_MIN_SAGITTA = 3;

/**
 * The arrow of a rotate handle, built in space like the circle it stands for: an arc in the plane
 * perpendicular to `axis`, bulging away from the axis along `radial`, with `mid` as its middle, run
 * through the camera by `project`. So it sits in perspective on the selection and turns with the view,
 * as the arrows of similar tools do. Coordinates are relative to the projected `mid`, in pixels.
 */
export function rotateHandleArrow(
  project: (point: RotateArrowVector) => TransformOverlayPoint,
  mid: RotateArrowVector,
  radial: RotateArrowVector,
  axis: RotateArrowVector,
  glyphRadius: number,
) {
  const tangent = {
    x: axis.y * radial.z - axis.z * radial.y,
    y: axis.z * radial.x - axis.x * radial.z,
    z: axis.x * radial.y - axis.y * radial.x,
  };
  const centre = { x: mid.x - radial.x * glyphRadius, y: mid.y - radial.y * glyphRadius, z: mid.z - radial.z * glyphRadius };
  const origin = project(mid);
  const raw = Array.from({ length: ROTATE_ARROW_STEPS + 1 }, (_, index) => {
    const angle = -ROTATE_ARROW_HALF_SPAN + (2 * ROTATE_ARROW_HALF_SPAN * index) / ROTATE_ARROW_STEPS;
    const along = glyphRadius * Math.cos(angle);
    const across = glyphRadius * Math.sin(angle);
    const screen = project({
      x: centre.x + radial.x * along + tangent.x * across,
      y: centre.y + radial.y * along + tangent.y * across,
      z: centre.z + radial.z * along + tangent.z * across,
    });
    return { x: screen.x - origin.x, y: screen.y - origin.y };
  });
  // Bow a nearly straight arc, away from the axis as seen on screen.
  const first = raw[0];
  const last = raw[ROTATE_ARROW_STEPS];
  const chord = { x: last.x - first.x, y: last.y - first.y };
  const tangentOnScreen = project({ x: mid.x + tangent.x, y: mid.y + tangent.y, z: mid.z + tangent.z });
  // The way the arrow travels: its chord, or - when the arc folds back on itself - its projected tangent.
  const travel = Math.hypot(chord.x, chord.y) >= 4
    ? chord
    : { x: tangentOnScreen.x - origin.x, y: tangentOnScreen.y - origin.y };
  const travelLength = Math.hypot(travel.x, travel.y);
  const along = travelLength > 1e-6 ? { x: travel.x / travelLength, y: travel.y / travelLength } : { x: 1, y: 0 };
  const normal = { x: -along.y, y: along.x };
  const sag = raw.map((p) => (p.x - first.x) * normal.x + (p.y - first.y) * normal.y);
  const peak = sag.reduce((best, value) => (Math.abs(value) > Math.abs(best) ? value : best), 0);
  const outward = project({ x: mid.x + radial.x, y: mid.y + radial.y, z: mid.z + radial.z });
  const outwardSign = ((outward.x - origin.x) * normal.x + (outward.y - origin.y) * normal.y) >= 0 ? 1 : -1;
  const bowSign = Math.abs(peak) > 0.3 ? Math.sign(peak) : outwardSign;
  const bow = Math.max(0, ROTATE_ARROW_MIN_SAGITTA - Math.abs(peak));
  const arc = raw.map((p, index) => {
    const lift = bow * Math.sin((Math.PI * index) / ROTATE_ARROW_STEPS) * bowSign;
    return { x: p.x + normal.x * lift, y: p.y + normal.y * lift };
  });
  const direction = (from: TransformOverlayPoint, to: TransformOverlayPoint) => {
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const size = Math.hypot(dx, dy) || 1;
    return { x: dx / size, y: dy / size };
  };
  const head = (base: TransformOverlayPoint, along: TransformOverlayPoint) => {
    const tip = { x: base.x + along.x * ROTATE_ARROW_HEAD_LENGTH, y: base.y + along.y * ROTATE_ARROW_HEAD_LENGTH };
    const side = { x: -along.y * ROTATE_ARROW_HEAD_HALF_WIDTH, y: along.x * ROTATE_ARROW_HEAD_HALF_WIDTH };
    return [tip, { x: base.x + side.x, y: base.y + side.y }, { x: base.x - side.x, y: base.y - side.y }];
  };
  const heads = [
    head(arc[0], direction(arc[1], arc[0])),
    head(arc[ROTATE_ARROW_STEPS], direction(arc[ROTATE_ARROW_STEPS - 1], arc[ROTATE_ARROW_STEPS])),
  ];
  const fmt = (p: TransformOverlayPoint) => `${p.x.toFixed(2)} ${p.y.toFixed(2)}`;
  return {
    x: origin.x,
    y: origin.y,
    arc: `M${arc.map(fmt).join(" L")}`,
    heads: heads.map((triangle) => `M${triangle.map(fmt).join(" L")}Z`).join(" "),
  };
}

export function snappedRotationDelta(rawDelta: number, insideSnapWheel: boolean, shiftKey: boolean) {
  const step = insideSnapWheel
    ? (shiftKey ? ROTATION_WHEEL_SHIFT_SNAP_DEGREES : ROTATION_WHEEL_SNAP_DEGREES)
    : (shiftKey ? ROTATION_FREE_SHIFT_SNAP_DEGREES : 1);
  return Math.round(rawDelta / step) * step;
}

export function snappedWheelRotation(
  pointerAngle: number,
  startPointerAngle: number,
  directionSign = 1,
  snapDegrees = ROTATION_WHEEL_SNAP_DEGREES,
) {
  const snappedPointerAngle = Math.round(pointerAngle / snapDegrees) * snapDegrees;
  const snappedStartPointerAngle = Math.round(startPointerAngle / snapDegrees) * snapDegrees;
  let pointerDelta = snappedPointerAngle - snappedStartPointerAngle;
  while (pointerDelta > 180) pointerDelta -= 360;
  while (pointerDelta <= -180) pointerDelta += 360;
  const direction = directionSign < 0 ? -1 : 1;
  const delta = pointerDelta * direction;
  return {
    delta: delta === 0 ? 0 : delta,
    pointerAngle: snappedPointerAngle,
  };
}

/**
 * Where the protractor's needle points, in the wheel's degrees: from its zero line (straight up, -90) on by the turn being
 * applied, in the wheel's direction. Taken from the pointer itself, it started beside the zero by as much as the arrow was
 * grabbed beside its middle, while the readout said 0° (#1672).
 */
export function rotationNeedleAngle(delta: number, directionSign = 1) {
  let angle = -90 + delta * (directionSign < 0 ? -1 : 1);
  while (angle > 180) angle -= 360;
  while (angle <= -180) angle += 360;
  return angle;
}

/** The turn, between -180 and 180, that brings the wheel's zero line to the tick so many degrees clockwise from it. */
export function rotationTickTurn(tickDegrees: number, directionSign = 1) {
  const turn = (((tickDegrees * (directionSign < 0 ? -1 : 1)) % 360) + 360) % 360;
  return turn > 180 ? turn - 360 : turn;
}

/**
 * The sign of a turn that runs clockwise as one sees the wheel on the screen. Seen from its back the wheel is drawn mirrored,
 * so its own direction does not say it alone. Seen exactly from its side neither way is clockwise: then it counts as seen
 * from the axis' tip, from above for the turn about up.
 */
export function clockwiseTurnSign(plane: RotationPlaneBasis & { directionSign?: number }): 1 | -1 {
  const longest = Math.max(plane.a ** 2 + plane.b ** 2, plane.c ** 2 + plane.d ** 2);
  const facing = longest > 0 ? (plane.a * plane.d - plane.b * plane.c) / longest : 0;
  if (Math.abs(facing) < 0.01) return -1;
  return (facing < 0) === ((plane.directionSign ?? 1) < 0) ? 1 : -1;
}

/** Whether the wheel is seen open enough to click its ticks: nearly from the side they lie on each other across the body. */
export function rotationTicksReachable(plane: RotationPlaneBasis) {
  const longest = Math.max(plane.a ** 2 + plane.b ** 2, plane.c ** 2 + plane.d ** 2);
  return longest > 0 && Math.abs(plane.a * plane.d - plane.b * plane.c) / longest >= 0.2;
}

/** The place round a tick that takes its click, in the wheel's own units: half way to its neighbours, from the inner circle out. */
export function rotationTickTargetPath(tickDegrees: number, tickStep: number, inner = 66, outer = 106) {
  const at = (degrees: number, radius: number) => {
    const radians = ((degrees - 90) * Math.PI) / 180;
    return `${(Math.cos(radians) * radius).toFixed(2)} ${(Math.sin(radians) * radius).toFixed(2)}`;
  };
  const from = tickDegrees - tickStep / 2;
  const to = tickDegrees + tickStep / 2;
  return `M${at(from, inner)} L${at(from, outer)} A${outer} ${outer} 0 0 1 ${at(to, outer)} L${at(to, inner)} A${inner} ${inner} 0 0 0 ${at(from, inner)} Z`;
}

export function continuousSnappedWheelRotation(
  rotation: { delta: number; pointerAngle: number },
  snapDegrees: number,
  previousSnapDegrees: number | undefined,
  previousDelta: number | undefined,
  previousPointerAngle: number | undefined,
  previousDeltaOffset = 0,
  previousPointerOffset = 0,
) {
  const snapModeChanged = previousSnapDegrees !== undefined && previousSnapDegrees !== snapDegrees;
  const deltaOffset = snapModeChanged && previousDelta !== undefined
    ? previousDelta - rotation.delta
    : previousDeltaOffset;
  const pointerOffset = snapModeChanged && previousPointerAngle !== undefined
    ? previousPointerAngle - rotation.pointerAngle
    : previousPointerOffset;
  let pointerAngle = rotation.pointerAngle + pointerOffset;
  while (pointerAngle > 180) pointerAngle -= 360;
  while (pointerAngle < -180) pointerAngle += 360;
  const delta = rotation.delta + deltaOffset;
  return {
    delta: delta === 0 ? 0 : delta,
    pointerAngle,
    deltaOffset,
    pointerOffset,
  };
}

export function normalizedRotationPlaneBasis(plane: RotationPlaneView, invertVerticalAxis = false): RotationPlaneBasis {
  const longestAxis = Math.max(Math.hypot(plane.a, plane.b), Math.hypot(plane.c, plane.d));
  if (!Number.isFinite(longestAxis) || longestAxis < 0.000001) {
    return { a: 1, b: 0, c: 0, d: 1 };
  }
  return {
    a: plane.a / longestAxis,
    b: plane.b / longestAxis,
    c: (plane.c / longestAxis) * (invertVerticalAxis ? -1 : 1),
    d: (plane.d / longestAxis) * (invertVerticalAxis ? -1 : 1),
  };
}

export type PinnedRotationWheelView = {
  axis: RotationAxis;
  wheel: RotationWheelView;
  plane: RotationPlaneView;
};

export type DimensionMark = {
  key: string;
  handleKey: string;
  axis: "width" | "depth" | "height" | "elevation";
  label: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  e1x1: number;
  e1y1: number;
  e1x2: number;
  e1y2: number;
  e2x1: number;
  e2y1: number;
  e2x2: number;
  e2y2: number;
  labelX: number;
  labelY: number;
  /**
   * Only the number, without rails: the second place of the height value, right at the height handle, shown
   * while the handle is hovered or pulled (#488). It is left out where marks stand on their own.
   */
  labelOnly?: boolean;
};

export type TransformOverlayState = {
  id: string;
  width: number;
  height: number;
  guides: Array<{ x1: number; y1: number; x2: number; y2: number }>;
  handles: Array<{ key: string; className: string; kind: TransformHandleKind; x: number; y: number; title: string; angle?: number }>;
  /** arc/heads: the arrow's SVG paths, relative to x/y (see rotateHandleArrow); room: see withRotateArrowRooms. */
  rotateHandles: Array<{ key: string; className: string; x: number; y: number; arc: string; heads: string; room: number }>;
  /** The X and Y arrows beside the lift arrow (Discussion #1434); angle: where the tip points on the screen, in degrees. */
  slideHandles: Array<{ key: string; className: string; x: number; y: number; angle: number; title: string }>;
  /**
   * Where the lift arrow and the X and Y arrows stand in the room (arrowAnchor.ts, Discussion #2978): `shift` leads there from the
   * middle of the top and is zero unless the view is zoomed in past that; `liftOffset` is how far (mm) over that point the lift
   * arrow stands, `near` whether that is less than usual, to keep it in view. A drag of one of them is measured there, so the
   * selection follows the pointer close up too.
   */
  arrowPlace?: { shift: { x: number; y: number; z: number }; liftOffset: number; near: boolean };
  dimensions: Record<string, DimensionMark[]>;
  /** The field in the panel each measure of the handles' box belongs to (frameDirections.ts, Discussion #3013); without it the plain ones. */
  sizeFields?: FrameSizeFields;
  /** The box stands turned by 90° on the workplane: its width and depth carry each other's colour. */
  quarterTurned?: boolean;
  /**
   * Handle keys whose dimension marks stay on screen as soon as a shape, or
   * several of them, is selected. Filled when the workspace setting
   * dimensionsAlwaysVisible is on: width, depth and height (diameter and
   * height for a cylinder), each on the side of the selection facing the
   * camera. Empty when that setting is off.
   */
  alwaysVisibleDimensionKeys: string[];
  /** The sizes pinned on the lone selected body (Discussion #2458): their handle keys, shown whatever else is. */
  pinnedDimensionKeys: string[];
  /** The bore of a lone selected round tube or ring, across its top, with a pin of its own; null for any other body. */
  boreMark: DimensionMark | null;
  rotationWheel: RotationWheelView | null;
  rotationWheels: Record<RotationAxis, RotationWheelView>;
  rotationPlaneCenters: Record<RotationAxis, { x: number; y: number; z: number }>;
  rotationPlanes: Record<RotationAxis, RotationPlaneView>;
  /** Screen position of the rotation pivot the user set; null without one. */
  pivotMarker: { x: number; y: number } | null;
};

export type RotationReadout = {
  x: number;
  y: number;
  text: string;
  angle?: number;
  pointerAngle?: number;
  /** Shift is held inside the wheel: the finer ticks show. */
  fine?: boolean;
} | null;

export type EditingDimension = {
  key: string;
  axis: "width" | "depth" | "height" | "elevation";
  x: number;
  y: number;
  /** The size number it was opened from: the field stands where that does, also where it gives way to an arrow. */
  label?: string;
  value: string;
  /** The text the box opened with: left unchanged, it applies nothing (the label is rounded). */
  original: string;
} | null;

/** Click on a corner handle: width and depth open together, like the usual X and Y boxes. */
export type EditingCorner = {
  entries: Array<{ key: string; axis: "width" | "depth"; x: number; y: number; label?: string; value: string; original: string }>;
} | null;

export type EditingRotation = {
  axis: RotationAxis;
  handleKey: string;
  x: number;
  y: number;
  value: string;
  /** The text the field opened with: left as it is, nothing turns. */
  original?: string;
  /** A direction picked beside the field (forum 633980): the number turns the body on by so much, times this sign. */
  turnSign?: 1 | -1;
} | null;

export type TransformOverlayProps = {
  box: TransformOverlayState;
  measureKey: string | null;
  editingDimension: EditingDimension;
  editingCorner: EditingCorner;
  editingRotation: EditingRotation;
  rotationReadout: RotationReadout;
  /** The turned body's angles, shown below it while it is selected; null hides it. */
  angleBadge?: string | null;
  /** The letter size of the lone selected text, beside it as in the properties; null hides it. */
  letterSize?: { shapeId: string; label: string; formula?: string; onCommit: (text: string) => void } | null;
  /** The selection is locked: handles are greyed and only show dimensions on hover. */
  locked?: boolean;
  /** Lock shape (#1277): the size handles and size labels are left out; moving and turning stay. */
  sizeLocked?: boolean;
  /** The red and green arrows that move the selection along X or Y; off in the settings, they are left out. */
  showSlideArrows?: boolean;
  /** On a touch screen, which handles a finger can reach (Discussion #1747); "all" shows every one, "none" (Shift+Q, #1893) not one. */
  handleMode?: TransformHandleMode;
  showRotationWheel: boolean;
  hideSelectionChrome: boolean;
  hideDimensionMarks: boolean;
  rotationWheelAxis: RotationAxis;
  pinnedRotationWheelView: PinnedRotationWheelView | null;
  onBeginCameraDrag: (event: ReactPointerEvent<Element>) => void;
  onCameraWheel: (event: ReactWheelEvent<Element>) => void;
  /** Drags the pivot marker to a new place (#140). */
  onBeginPivotDrag?: (event: ReactPointerEvent<HTMLElement>) => void;
  onBeginTransform: (kind: TransformHandleKind, handleKey: string, event: ReactPointerEvent<Element>) => void;
  onMoveTransform: (clientX: number, clientY: number, shiftKey?: boolean, altKey?: boolean) => boolean;
  onFinishTransform: (event: ReactPointerEvent<Element>) => void;
  onHoverMeasure: (key: string | null) => void;
  onPinMeasure: (key: string | null) => void;
  onBeginDimensionEdit: (mark: DimensionMark) => void;
  /** The sizes pinned on the lone selected body, and the click on a label's pin that pins or lets one go (Discussion #2458). */
  pinnedAxes?: readonly import("@/lib/pinnedSizes").PinnedSizeAxis[];
  onTogglePin?: (axis: import("@/lib/pinnedSizes").PinnedSizeAxis) => void;
  onBeginLiftEdit: (handleKey: string, x: number, y: number) => void;
  onBeginCornerEdit: (handleKey: string) => void;
  onEditingCornerChange: (axis: "width" | "depth", value: string) => void;
  /** Alt+Enter: the size grows round the middle instead of from the opposite edge. */
  onCommitCornerEdit: (aroundCenter?: boolean) => void;
  onCancelCornerEdit: () => void;
  onEditingDimensionChange: (value: string) => void;
  /** `aroundCenter` with Alt+Enter (#327), `proportional` with Shift+Enter (#899). */
  onCommitDimensionEdit: (aroundCenter?: boolean, proportional?: boolean) => void;
  /** Tab in a dimension box: keep the value and open the next one (Shift: the one before) (#300). */
  onTabDimensionEdit: (backwards: boolean) => void;
  onCancelDimensionEdit: () => void;
  onBeginRotationEdit: (handleKey: string, x: number, y: number) => void;
  onEditingRotationChange: (value: string) => void;
  onCommitRotationEdit: () => void;
  onCancelRotationEdit: () => void;
  /** A tick of the wheel was clicked while the angle field is open: turn by so many degrees from where the body stands (Discussion #3070). */
  onTurnToTick?: (degrees: number) => void;
  /** Picks the direction the typed number turns in; the picked one again gives it up. */
  onPickTurnDirection?: (turnSign: 1 | -1) => void;
};

export function getElevationMeasureKey(overlay: TransformOverlayState | null) {
  return (
    Object.values(overlay?.dimensions ?? {})
      .flat()
      .find((mark) => mark.axis === "elevation")?.handleKey ?? null
  );
}

export function measureKeyForHandle(kind: TransformHandleKind, handleKey: string, overlay: TransformOverlayState | null) {
  if (kind === "lift") {
    return getElevationMeasureKey(overlay) ?? handleKey;
  }
  return handleKey;
}
