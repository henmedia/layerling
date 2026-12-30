import * as THREE from "three";
import { displayYTurn } from "@/lib/displayAxes";
import { pressedKey } from "@/lib/keyPressed";
import type { PlacementWorkplane } from "@/lib/placementWorkplane";
import { cleanNearZero, cleanRotationDegrees, meshYawDegrees, mirrorSign, shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

export const GEOMETRY_ROTATION_STEP_DEGREES = 45;
export const GEOMETRY_FINE_ROTATION_STEP_DEGREES = 22.5;

type GeometryRotationShortcutEvent = {
  altKey: boolean;
  code: string;
  ctrlKey: boolean;
  key: string;
  metaKey: boolean;
  shiftKey: boolean;
};

export function geometryRotationDegreesForShortcut(event: GeometryRotationShortcutEvent) {
  if (event.ctrlKey || event.metaKey || event.altKey) {
    return null;
  }
  // By the letter, as every other key: on Colemak or Dvorak the key in R's place is another letter with a job of its own.
  if (pressedKey(event) !== "r") {
    return null;
  }
  return event.shiftKey ? GEOMETRY_FINE_ROTATION_STEP_DEGREES : GEOMETRY_ROTATION_STEP_DEGREES;
}

/** The turn by so many degrees about the workplane's normal, or about another axis given. */
export function geometryRotationDelta(workplane: PlacementWorkplane, degrees: number, about?: THREE.Vector3) {
  const axis = about?.clone() ?? new THREE.Vector3(workplane.normal.x, workplane.normal.y, workplane.normal.z);
  if (axis.lengthSq() < 0.000001) {
    axis.set(0, 1, 0);
  } else {
    axis.normalize();
  }
  return new THREE.Quaternion().setFromAxisAngle(axis, THREE.MathUtils.degToRad(Number.isFinite(degrees) ? degrees : 0));
}

type ShapeRotation = Pick<WorkplaneShape, "rotation"> & { rotationX?: number; rotationZ?: number };

/**
 * Zwei Drehungen hintereinander. Ueber Eulerwinkel liesse sich das nicht
 * ehrlich addieren - ueber Quaternionen schon, und heraus kommen wieder die
 * drei Winkel, die der Datensatz fuehrt.
 */
export function composedShapeRotation(outer: ShapeRotation, inner: ShapeRotation) {
  return rotationPatchFromQuaternion(quaternionForShape(outer).multiply(quaternionForShape(inner)));
}

/** A body's own angle about X, Y or Z as the panel shows it. `axis` is the inside one: z is the panel's Y, which counts the other way (#182). */
export function shownTurn(shape: ShapeRotation, axis: "x" | "y" | "z") {
  return signedDegrees(axis === "x" ? shape.rotationX ?? 0 : axis === "z" ? displayYTurn(shape.rotationZ ?? 0) : shape.rotation);
}

/**
 * The axis a rotation arrow turns about, pointing so that a turn counts as the panel's angles do: inside, z runs towards
 * the viewer and the user's Y towards the back (#182). What is typed at the arrow, the angle shown while it is dragged and a
 * notch of the mouse wheel all count about it.
 */
export function turnArrowVector(axis: "x" | "y" | "z", frame: { xAxis: THREE.Vector3; yAxis: THREE.Vector3; zAxis: THREE.Vector3 }) {
  if (axis === "x") return frame.xAxis.clone().normalize();
  if (axis === "z") return frame.zAxis.clone().normalize().negate();
  return frame.yAxis.clone().normalize();
}

/**
 * The angle a typed turn at a rotation arrow starts from (#2579), as the panel shows it. A typed value is the body's
 * angle about that axis only while the other two angles are 0, because then the arrow's axis is the field's own; a body
 * already turned about another axis is turned by what is typed, so the field starts at 0.
 */
export function typedTurnBase(shape: ShapeRotation, axis: "x" | "y" | "z", onBasePlane = true) {
  // On a raised or side-face workplane the arrows follow its axes, not the field's own.
  if (!onBasePlane) return 0;
  const others = (["x", "y", "z"] as const).filter((other) => other !== axis);
  return others.every((other) => shownTurn(shape, other) === 0) ? shownTurn(shape, axis) : 0;
}

/** The turn in degrees a typed value makes from that base: an unedited field (shown to two decimals, as an angle is kept) turns nothing. */
export function typedTurnChange(value: number, base: number) {
  return value === Number(base.toFixed(2)) ? 0 : value - base;
}

export function quaternionForShape(shape: ShapeRotation) {
  return new THREE.Quaternion().setFromEuler(
    new THREE.Euler(
      THREE.MathUtils.degToRad(shape.rotationX ?? 0),
      THREE.MathUtils.degToRad(shape.rotation),
      THREE.MathUtils.degToRad(shape.rotationZ ?? 0),
      "XYZ",
    ),
  );
}

/**
 * Liegt die Richtung auf einer eigenen Achse des Koerpers (in welche Richtung
 * auch immer)? Dann laesst sich ein Zug entlang dieser Richtung als blosses
 * Mass ausdruecken, und die Drehung bleibt stehen (Forum 617212).
 */
export function directionIsOwnShapeAxis(shape: ShapeRotation, direction: { x: number; y: number; z: number }) {
  const wanted = new THREE.Vector3(direction.x, direction.y, direction.z);
  if (wanted.lengthSq() < 1e-12) return false;
  wanted.normalize();
  const quaternion = quaternionForShape(shape);
  return [new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1)]
    .some((axis) => Math.abs(axis.applyQuaternion(quaternion).dot(wanted)) > 1 - 1e-6);
}

/** Half of the hundredth of a degree an angle is kept to: a turn below it is rounding noise. */
const LEAST_TURN_SINE = Math.sin(THREE.MathUtils.degToRad(0.005) / 2);

/**
 * Whether a turn turns anything. Asked of the axis part of the quaternion: its w stays so close to 1 near no turn that
 * a limit on it took a tenth of a degree for none, although the fields keep hundredths (#3012).
 */
export function turnsAtAll(quaternion: THREE.Quaternion) {
  return Math.hypot(quaternion.x, quaternion.y, quaternion.z) > LEAST_TURN_SINE;
}

/** The angle shown while turning: as many decimals as the finest wheel notch needs, none that say nothing (#3012). */
export function turnReadout(degrees: number, decimals = 2) {
  const rounded = Number(degrees.toFixed(decimals));
  return `${rounded === 0 ? 0 : rounded}°`;
}

/** An angle in degrees between -180 and 180. */
export function signedDegrees(value: number) {
  const wrapped = ((value % 360) + 360) % 360;
  return wrapped > 180 ? wrapped - 360 : wrapped;
}

/**
 * The X, Y and Z angles of a turn, the way a person would write them. Every
 * turn has two sets of XYZ angles - (x, y, z) and (x + 180, 180 - y, z + 180)
 * are the same turn - and the plain conversion sometimes picks the odd one: a
 * quarter and a half turn about Y came out as X 180, Y 45, Z 180. Of the two,
 * the one with the smaller tilts about X and Z is taken.
 */
export function readableEulerDegrees(quaternion: THREE.Quaternion) {
  const euler = new THREE.Euler().setFromQuaternion(quaternion, "XYZ");
  const first = [euler.x, euler.y, euler.z].map((angle) => signedDegrees(THREE.MathUtils.radToDeg(angle)));
  const second = [signedDegrees(first[0] + 180), signedDegrees(180 - first[1]), signedDegrees(first[2] + 180)];
  const tilt = ([x, y, z]: number[]) => Math.abs(x) + Math.abs(z) + Math.abs(y) * 1e-6;
  const [x, y, z] = tilt(second) < tilt(first) - 1e-6 ? second : first;
  return { x, y, z };
}

export function rotationPatchFromQuaternion(quaternion: THREE.Quaternion) {
  const { x, y, z } = readableEulerDegrees(quaternion);
  return {
    rotationX: cleanRotationDegrees(x),
    rotation: cleanRotationDegrees(y),
    rotationZ: cleanRotationDegrees(z),
  };
}

/**
 * A body with the same turn in the angles a person would write, where its own are the odd set: a part turned by 120
 * degrees came out of its group as X 180, 60, 180. The body itself when its angles are the readable ones already, or
 * when its mesh would leave the yaw of the readable ones out: a standing cylinder or cone, whose facets would turn
 * (meshYawDegrees), keeps the odd set. The set is counted over, not taken from the turn anew, so nothing is rounded;
 * where an angle of it would count as straight (179.97 as 0) the body keeps its own too.
 */
export function withReadableAngles(shape: WorkplaneShape): WorkplaneShape {
  const other = [(shape.rotationX ?? 0) + 180, 180 - shape.rotation, (shape.rotationZ ?? 0) + 180];
  const [rotationX, rotation, rotationZ] = other.map((angle) => cleanRotationDegrees(angle));
  if ([rotationX, rotation, rotationZ].some((angle, index) => Math.abs(signedDegrees(angle - other[index])) > 1e-6)) return shape;
  const readable = { rotationX, rotation, rotationZ };
  const tilt = (turn: ShapeRotation) => Math.abs(signedDegrees(turn.rotationX ?? 0)) + Math.abs(signedDegrees(turn.rotationZ ?? 0));
  if (tilt(readable) >= tilt(shape) - 0.05) return shape;
  const next = { ...shape, ...readable };
  return meshYawDegrees(next) === next.rotation ? next : shape;
}

function matchesOwnPivot(shape: WorkplaneShape, startCenter: THREE.Vector3, startQuaternion: THREE.Quaternion, pivot: THREE.Vector3): boolean {
  const stored = shape.rotationPivot;
  if (!stored || !stored.every(Number.isFinite)) return false;
  const own = new THREE.Vector3(
    stored[0] * Math.max(1e-6, shapeWidth(shape)) * mirrorSign(shape.mirrorX),
    stored[1] * Math.max(1e-6, shape.height) * mirrorSign(shape.mirrorY),
    stored[2] * Math.max(1e-6, shapeDepth(shape)) * mirrorSign(shape.mirrorZ),
  ).applyQuaternion(startQuaternion).add(startCenter);
  return own.distanceToSquared(pivot) < 1e-8;
}

export function rotatedGeometryShapePatch(
  shape: WorkplaneShape,
  rotationDelta: THREE.Quaternion,
  pivot: THREE.Vector3 | null,
  pinPivot = false,
): Partial<WorkplaneShape> {
  const startQuaternion = quaternionForShape(shape);
  const patch: Partial<WorkplaneShape> = rotationPatchFromQuaternion(
    rotationDelta.clone().multiply(startQuaternion),
  );

  if (pivot) {
    const startCenter = new THREE.Vector3(shape.x, (shape.elevation ?? 0) + shape.height / 2, shape.z);
    // When turning around a pinned point on the body (its own pivot or a mated point), orbit the centre by the
    // actual stored rotation rather than the unrounded delta so Euler rounding never drifts the pivot off its spot.
    const pinned = pinPivot || matchesOwnPivot(shape, startCenter, startQuaternion, pivot);
    const centerDelta = pinned
      ? quaternionForShape(patch as ShapeRotation).multiply(startQuaternion.clone().invert())
      : rotationDelta;
    const nextCenter = pivot.clone().add(startCenter.sub(pivot).applyQuaternion(centerDelta));
    const epsilon = pinned ? 1e-9 : 0.0005;
    patch.x = cleanNearZero(nextCenter.x, epsilon);
    patch.z = cleanNearZero(nextCenter.z, epsilon);
    patch.elevation = cleanNearZero(nextCenter.y - shape.height / 2, epsilon);
  }

  return patch;
}
