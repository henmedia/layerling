import * as THREE from "three";
import { cleanRotationDegrees } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

export type ScenePoint = { x: number; y: number; z: number };

/** The diameter the first bar along a measurement has, in mm. */
export const BAR_DIAMETER = 3;
/** The thickest bar, and the furthest one runs on past a point: a guard against a typo, as a size in the inspector has. */
export const BAR_MAX = 480;
/** Two points closer than this make no bar: its direction would be noise. */
export const BAR_MIN_DISTANCE = 0.05;

const UP = new THREE.Vector3(0, 1, 0);
const TWISTS = [0, 1, 2, 3].map((step) => new THREE.Quaternion().setFromAxisAngle(UP, (step * Math.PI) / 4));

/** The turn as the shape keeps it, written both ways: (x, y, z) and (x + 180, 180 - y, z + 180) turn alike. */
function cleanTurns(quaternion: THREE.Quaternion): Array<[number, number, number]> {
  const euler = new THREE.Euler().setFromQuaternion(quaternion, "XYZ");
  const [x, y, z] = [euler.x, euler.y, euler.z].map((radians) => THREE.MathUtils.radToDeg(radians));
  return [[x, y, z], [x + 180, 180 - y, z + 180]].map((turn) => turn.map((degrees) => cleanRotationDegrees(degrees)) as [number, number, number]);
}

function axisOfTurn([x, y, z]: [number, number, number]) {
  return UP.clone().applyEuler(new THREE.Euler(THREE.MathUtils.degToRad(x), THREE.MathUtils.degToRad(y), THREE.MathUtils.degToRad(z), "XYZ"));
}

/**
 * Where a cylinder stands whose axis runs from `from` to `to` (scene millimetres, y up) and on by `past` at both ends.
 * A cylinder is turned about its middle, so the middle goes halfway and the height is the length of the bar.
 *
 * A shape keeps its turn rounded to 0.01°, and an angle under 0.5° goes to 0 (cleanRotationDegrees), which would stand
 * a bar that leans by 0.3° upright. Many turns give the same bar: one about the cylinder's own axis changes the angles
 * but not the body, and every turn can be written two ways. Of a few of them, the one that points closest along the
 * line once rounded is taken.
 */
export function barBetweenPoints(from: ScenePoint, to: ScenePoint, past = 0): Pick<WorkplaneShape, "x" | "z" | "elevation" | "height" | "rotationX" | "rotation" | "rotationZ"> | null {
  const start = new THREE.Vector3(from.x, from.y, from.z);
  const end = new THREE.Vector3(to.x, to.y, to.z);
  const distance = start.distanceTo(end);
  if (!Number.isFinite(distance) || distance < BAR_MIN_DISTANCE) return null;
  const direction = end.clone().sub(start).divideScalar(distance);
  const onto = new THREE.Quaternion().setFromUnitVectors(UP, direction);
  const turns = TWISTS.flatMap((twist) => cleanTurns(onto.clone().multiply(twist)));
  const errorOf = (turn: [number, number, number]) => axisOfTurn(turn).distanceToSquared(direction);
  const [rotationX, rotation, rotationZ] = turns.reduce((best, turn) => (errorOf(turn) < errorOf(best) - 1e-12 ? turn : best));
  const middle = start.add(end).multiplyScalar(0.5);
  const height = distance + 2 * past;
  return { x: middle.x, z: middle.z, elevation: middle.y - height / 2, height, rotationX, rotation, rotationZ };
}

/** The two ends of a measurement that runs straight, or null for one along a curved edge. */
export function straightEnds(points: readonly ScenePoint[]): [ScenePoint, ScenePoint] | null {
  if (points.length < 2) return null;
  const [start, end] = [points[0], points[points.length - 1]].map((point) => new THREE.Vector3(point.x, point.y, point.z));
  const line = new THREE.Line3(start, end);
  const at = new THREE.Vector3();
  const near = new THREE.Vector3();
  if (points.some((point) => line.closestPointToPoint(at.set(point.x, point.y, point.z), true, near).distanceTo(at) > 0.001)) return null;
  return [start, end].map(({ x, y, z }) => ({ x, y, z })) as [ScenePoint, ScenePoint];
}

const DIAMETER_STORAGE_KEY = "layerling.editor.tapeBarDiameter";

/** The diameter of the last bar made along a measurement, kept in the browser. */
export function readBarDiameter() {
  try {
    const stored = Number(window.localStorage.getItem(DIAMETER_STORAGE_KEY));
    return stored > 0 && stored <= BAR_MAX ? stored : BAR_DIAMETER;
  } catch {
    return BAR_DIAMETER;
  }
}

export function writeBarDiameter(diameter: number) {
  try {
    window.localStorage.setItem(DIAMETER_STORAGE_KEY, String(diameter));
  } catch {
    // Without storage the diameter lasts until the 3D view is built again.
  }
}
