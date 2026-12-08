/**
 * Lines drawn by length and angle, as in AutoCAD (#194). The angle is counted counterclockwise
 * from the right as the sketch is seen: the sketch's z runs down the screen, so "up" is -z.
 */

type PlanePoint = { x: number; z: number };
export type PlaneBounds = { halfWidth: number; halfDepth: number };

const clean = (value: number) => Math.round(value * 1e6) / 1e6;
const clampAxis = (value: number, limit: number) => Math.max(-limit, Math.min(limit, value));

/** Maximum ray distance from `origin` along unit direction `(dirX, dirZ)` that stays inside `bounds`. */
function rayBoundsLimit(origin: PlanePoint, dirX: number, dirZ: number, bounds?: PlaneBounds): number {
  if (!bounds) return Infinity;
  let limit = Infinity;
  if (dirX > 1e-9) limit = Math.min(limit, (bounds.halfWidth - origin.x) / dirX);
  else if (dirX < -1e-9) limit = Math.min(limit, (-bounds.halfWidth - origin.x) / dirX);
  if (dirZ > 1e-9) limit = Math.min(limit, (bounds.halfDepth - origin.z) / dirZ);
  else if (dirZ < -1e-9) limit = Math.min(limit, (-bounds.halfDepth - origin.z) / dirZ);
  return Math.max(0, limit);
}

/** The line's direction from `origin` to `point` in degrees, 0 to under 360. */
export function sketchLineAngle(origin: PlanePoint, point: PlanePoint) {
  const degrees = (Math.atan2(origin.z - point.z, point.x - origin.x) * 180) / Math.PI;
  const turned = clean(((degrees % 360) + 360) % 360);
  return turned >= 360 ? 0 : turned;
}

/** The point `length` away from `origin` in the direction `degrees`. */
export function sketchPolarPoint(origin: PlanePoint, length: number, degrees: number): PlanePoint {
  const radians = (degrees * Math.PI) / 180;
  return { x: clean(origin.x + Math.cos(radians) * length), z: clean(origin.z - Math.sin(radians) * length) };
}

/**
 * Shift while drawing: the new line turns to the nearest step of `stepDegrees` (15° takes in
 * horizontal and vertical). Its length is what the pointer reaches along that direction, rounded
 * to `lengthStep` when the grid snaps, so a slanted line still ends on a whole millimetre.
 */
export function constrainToAngle(origin: PlanePoint, point: PlanePoint, stepDegrees = 15, lengthStep = 0): PlanePoint {
  const dx = point.x - origin.x;
  const dz = point.z - origin.z;
  if (Math.hypot(dx, dz) < 1e-9) return { ...point };
  const angle = Math.round(sketchLineAngle(origin, point) / stepDegrees) * stepDegrees;
  const radians = (angle * Math.PI) / 180;
  let length = dx * Math.cos(radians) - dz * Math.sin(radians);
  if (lengthStep > 0) length = Math.round(length / lengthStep) * lengthStep;
  return sketchPolarPoint(origin, Math.max(0, length), angle);
}

/**
 * Finds the nearest crossing ahead of `origin` between the unit ray `(dirX, dirZ)` and the vertical
 * (`x = target.x`) or horizontal (`z = target.z`) line through any point in `targets`, within `reach`
 * along the ray from `baseLength`. Keeps the aligned coordinate exact so alignment guides match.
 */
function findRayAlignment(
  origin: PlanePoint,
  dirX: number,
  dirZ: number,
  baseLength: number,
  targets: readonly PlanePoint[],
  reach: number,
  maxLength = Infinity,
): PlanePoint | null {
  if (reach <= 0 || targets.length === 0) return null;
  const horizontal = Math.abs(dirZ) < 1e-9;
  const vertical = Math.abs(dirX) < 1e-9;
  let best: PlanePoint | null = null;
  let bestDistance = reach;
  for (const target of targets) {
    if (!vertical) {
      const t = (target.x - origin.x) / dirX;
      if (t > 1e-9 && t <= maxLength + 1e-9) {
        const distance = Math.abs(t - baseLength);
        if (distance <= reach && (best === null || distance < bestDistance)) {
          bestDistance = distance;
          best = { x: target.x, z: horizontal ? origin.z : clean(origin.z + dirZ * t) };
        }
      }
    }
    if (!horizontal) {
      const t = (target.z - origin.z) / dirZ;
      if (t > 1e-9 && t <= maxLength + 1e-9) {
        const distance = Math.abs(t - baseLength);
        if (distance <= reach && (best === null || distance < bestDistance)) {
          bestDistance = distance;
          best = { x: vertical ? origin.x : clean(origin.x + dirX * t), z: target.z };
        }
      }
    }
  }
  return best;
}

/**
 * Shift while drawing with alignment guides (Discussion #2526): keeps the line on its 15° ray as
 * `constrainToAngle` does, and when the ray crosses the x or z of another sketch point within
 * `alignReach` of the pointer's projection along the ray, takes that exact crossing (also off the
 * grid) so the blue alignment guide stays visible. Pass `alignReach = 0` or no targets for grid only.
 * When `bounds` is given, the ray is shortened so the result stays inside `±halfWidth` / `±halfDepth`
 * without altering the 15° angle.
 */
export function constrainToAngleWithAlignment(
  origin: PlanePoint,
  point: PlanePoint,
  targets: readonly PlanePoint[],
  alignReach: number,
  stepDegrees = 15,
  lengthStep = 0,
  bounds?: PlaneBounds,
): PlanePoint {
  const dx = point.x - origin.x;
  const dz = point.z - origin.z;
  if (Math.hypot(dx, dz) < 1e-9) return { ...point };
  const angle = Math.round(sketchLineAngle(origin, point) / stepDegrees) * stepDegrees;
  const radians = (angle * Math.PI) / 180;
  const dirX = Math.cos(radians);
  const dirZ = -Math.sin(radians);
  const rawLength = dx * dirX + dz * dirZ;
  const maxLength = rayBoundsLimit(origin, dirX, dirZ, bounds);
  const aligned = findRayAlignment(origin, dirX, dirZ, rawLength, targets, alignReach, maxLength);
  if (aligned) return aligned;
  let length = rawLength;
  if (lengthStep > 0) length = Math.round(length / lengthStep) * lengthStep;
  return sketchPolarPoint(origin, Math.min(Math.max(0, length), maxLength), angle);
}

/**
 * Shift while dragging an existing sketch point: keeps the move on the axis of larger pointer
 * travel from `origin`, and snaps along the free axis onto the x or z of another point in `targets`
 * within `alignReach` (Discussion #2526).
 */
export function alignPointOnAxis(
  origin: PlanePoint,
  point: PlanePoint,
  rawPoint: PlanePoint,
  targets: readonly PlanePoint[],
  alignReach: number,
  bounds?: PlaneBounds,
): PlanePoint {
  const horizontal = Math.abs(rawPoint.x - origin.x) >= Math.abs(rawPoint.z - origin.z);
  const constrained = horizontal
    ? { x: bounds ? clampAxis(point.x, bounds.halfWidth) : point.x, z: origin.z }
    : { x: origin.x, z: bounds ? clampAxis(point.z, bounds.halfDepth) : point.z };
  if (alignReach <= 0 || targets.length === 0) return constrained;
  const delta = horizontal ? rawPoint.x - origin.x : rawPoint.z - origin.z;
  if (Math.abs(delta) < 1e-9) return constrained;
  const sign = delta >= 0 ? 1 : -1;
  const dirX = horizontal ? sign : 0;
  const dirZ = horizontal ? 0 : sign;
  const maxLength = rayBoundsLimit(origin, dirX, dirZ, bounds);
  return findRayAlignment(origin, dirX, dirZ, Math.abs(delta), targets, alignReach, maxLength) ?? constrained;
}

/**
 * Splits what was typed into the length field: "50<30" carries the angle along, as in AutoCAD;
 * "50" alone leaves the angle to its own field.
 */
export function splitTypedLine(text: string): { length: string; angle: string | null } {
  const index = text.indexOf("<");
  if (index < 0) return { length: text, angle: null };
  return { length: text.slice(0, index), angle: text.slice(index + 1) };
}
