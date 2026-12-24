import * as THREE from "three";
import type { PlacementWorkplane } from "@/lib/placementWorkplane";
import type { WorkplaneShape } from "@/types/layerling";

export type SelectionFrame = {
  ids: string[];
  center: THREE.Vector3;
  quaternion: THREE.Quaternion;
  xAxis: THREE.Vector3;
  yAxis: THREE.Vector3;
  zAxis: THREE.Vector3;
  width: number;
  height: number;
  depth: number;
  min: THREE.Vector3;
  max: THREE.Vector3;
  singleShape: WorkplaneShape | null;
  /**
   * Set for a single body that lies on its side on a level workplane (Discussion #1838): the frame then stands
   * upright on the workplane instead of following the body's own axes, and this says which of the body's own
   * measures runs along each of the frame's axes.
   */
  lying?: { x: "width" | "height" | "depth"; y: "width" | "height" | "depth"; z: "width" | "height" | "depth" };
};

/**
 * The handles for the underside (lift arrow, height handle, slide arrows) stand there once the camera looks up at the
 * selection from this far below its middle, as the sine of the angle (about 10 degrees) - not for a level view, where a part
 * standing high over the plate put the camera just under its middle and they flipped with every nudge (Discussion #2615).
 */
export const LIFT_HANDLE_BELOW_SIN = -0.17;

/**
 * Whether the camera looks up at a selection from below along `axis`, by the way it looks - its line of sight, for a flat
 * (orthographic) camera as well, which stands anywhere on it - not by where it stands: a level view is not "from below"
 * for being a little under the middle of a part high over the plate.
 */
export function cameraLooksUp(camera: THREE.Camera, axis: THREE.Vector3): boolean {
  const sight = camera.getWorldDirection(new THREE.Vector3());
  return -sight.dot(axis) < LIFT_HANDLE_BELOW_SIN;
}

export type LiftGeometry = {
  axis: THREE.Vector3;
  low: number;
  high: number;
  height: number;
  elevation: number;
  pointAt: (h: number) => THREE.Vector3;
};

/** How far the bodies of a frame reach along a direction, measured from the world's origin. */
const frameReach = new WeakMap<SelectionFrame, (axis: THREE.Vector3) => { low: number; high: number }>();

/**
 * Keeps with a frame how far its bodies really reach along a direction. The frame is the box round them along its own
 * axes: turned over, a corner of it stands where nothing of the body is. A copy of the frame with other sizes does not
 * take it along and goes by its box.
 */
export function rememberFrameReach(frame: SelectionFrame, reach: (axis: THREE.Vector3) => { low: number; high: number }) {
  frameReach.set(frame, reach);
}

export function liftGeometryForFrame(frame: SelectionFrame, workplane: PlacementWorkplane): LiftGeometry {
  const axis = new THREE.Vector3(workplane.normal.x, workplane.normal.y, workplane.normal.z).normalize();
  const origin = new THREE.Vector3(workplane.origin.x, workplane.origin.y, workplane.origin.z);
  const centerHeight = frame.center.clone().sub(origin).dot(axis);
  const reach = [
    frame.xAxis.clone().normalize().multiplyScalar(frame.width / 2),
    frame.yAxis.clone().normalize().multiplyScalar(frame.height / 2),
    frame.zAxis.clone().normalize().multiplyScalar(frame.depth / 2),
  ].reduce((total, halfSide) => total + Math.abs(halfSide.dot(axis)), 0);
  const measured = frameReach.get(frame)?.(axis);
  const low = measured ? measured.low - origin.dot(axis) : centerHeight - reach;
  const high = measured ? measured.high - origin.dot(axis) : centerHeight + reach;
  return {
    axis,
    low,
    high,
    height: Math.max(0.01, high - low),
    elevation: Math.min(Math.max(0, low), high),
    pointAt: (h: number) => frame.center.clone().addScaledVector(axis, h - centerHeight),
  };
}

const onGrid = (value: number, step: number) => Math.round(value / step) * step;
const cleanSum = (value: number) => Math.round(value * 1e9) / 1e9;

/**
 * The height a selection gets when the face being dragged lands on the grid of the workplane, not
 * one grid step from where it started (#329): a body 0.5 mm high on a 1 mm grid goes to 1.0 mm, not
 * 1.5 mm. `startBottom` is where the bottom stands above the workplane, `rawHeight` the height the
 * pointer asks for, `fromBottom` whether the bottom face is the one being dragged.
 */
export function heightWithFaceOnGrid(startBottom: number, startHeight: number, rawHeight: number, fromBottom: boolean, step: number): number {
  if (!(step > 0)) return rawHeight;
  if (fromBottom) {
    const top = startBottom + startHeight;
    return cleanSum(top - onGrid(top - rawHeight, step));
  }
  return cleanSum(onGrid(startBottom + rawHeight, step) - startBottom);
}

/** How far the lift arrow moves a selection when its bottom has to land on the grid of the workplane. */
export function liftDeltaOnGrid(startBottom: number, rawDelta: number, step: number): number {
  if (!(step > 0)) return rawDelta;
  return cleanSum(onGrid(startBottom + rawDelta, step) - startBottom);
}

/** How far a selection has to clear the workplane before its footprint is drawn. */
const GROUND_FOOTPRINT_MIN_GAP = 0.08;
/** Lifts the footprint just off the plane so it does not fight with the grid. */
const GROUND_FOOTPRINT_OFFSET = 0.04;

/**
 * The outline a selection that floats above (or sits below) the workplane
 * throws onto it, or null while it touches the plane.
 *
 * Measured along the workplane normal, like the lift: a single rotated shape
 * keeps its own axes as the selection frame, and after a 90 degree turn its y
 * axis lies flat - measuring along that read the sideways distance to the
 * plane origin as a height and stood the footprint upright next to the shape.
 * The frame's corners are projected onto the plane and wrapped in their convex
 * hull, which is the frame's own footprint rectangle whenever the frame is
 * upright on the plane.
 */
export function groundFootprintForFrame(frame: SelectionFrame, workplane: PlacementWorkplane): THREE.Vector3[] | null {
  const lift = liftGeometryForFrame(frame, workplane);
  if (lift.low <= GROUND_FOOTPRINT_MIN_GAP && lift.high >= -GROUND_FOOTPRINT_MIN_GAP) {
    return null;
  }

  const origin = new THREE.Vector3(workplane.origin.x, workplane.origin.y, workplane.origin.z);
  const planeX = new THREE.Vector3(workplane.xAxis.x, workplane.xAxis.y, workplane.xAxis.z).normalize();
  const planeZ = new THREE.Vector3(workplane.zAxis.x, workplane.zAxis.y, workplane.zAxis.z).normalize();
  const projected: { u: number; v: number }[] = [];
  [-1, 1].forEach((xSign) => {
    [-1, 1].forEach((ySign) => {
      [-1, 1].forEach((zSign) => {
        const corner = frame.center.clone()
          .addScaledVector(frame.xAxis, (xSign * frame.width) / 2)
          .addScaledVector(frame.yAxis, (ySign * frame.height) / 2)
          .addScaledVector(frame.zAxis, (zSign * frame.depth) / 2)
          .sub(origin);
        projected.push({ u: corner.dot(planeX), v: corner.dot(planeZ) });
      });
    });
  });

  // Andrew's monotone chain; collinear and duplicate points are dropped.
  const sorted = projected.sort((a, b) => a.u - b.u || a.v - b.v);
  const cross = (o: { u: number; v: number }, a: { u: number; v: number }, b: { u: number; v: number }) =>
    (a.u - o.u) * (b.v - o.v) - (a.v - o.v) * (b.u - o.u);
  const epsilon = 1e-9;
  const lower: { u: number; v: number }[] = [];
  for (const point of sorted) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], point) <= epsilon) lower.pop();
    lower.push(point);
  }
  const upper: { u: number; v: number }[] = [];
  for (const point of [...sorted].reverse()) {
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], point) <= epsilon) upper.pop();
    upper.push(point);
  }
  const hull = [...lower.slice(0, -1), ...upper.slice(0, -1)];
  if (hull.length < 3) {
    return null;
  }

  return hull.map(({ u, v }) => origin.clone()
    .addScaledVector(planeX, u)
    .addScaledVector(planeZ, v)
    .addScaledVector(lift.axis, GROUND_FOOTPRINT_OFFSET));
}
