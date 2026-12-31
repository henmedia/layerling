import * as THREE from "three";
import { withinSceneReach } from "@/components/workplane/cameraRig";
import { plateCenterX, plateCenterZ, plateCount, type PlateWorkspace } from "@/lib/buildPlates";
import { quaternionForShape } from "@/lib/geometryRotation";
import { visibleViewHeight, type ViewCamera } from "@/lib/viewArrowKeys";
import { shapeOverallFootprintDimensions } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/**
 * Scrollbars for the 3D view (Discussion #1241), switched in the view bar. They slide the view as Ctrl and the
 * arrow keys do - camera and pivot together, nothing turns - but smoothly and also while a part is selected.
 *
 * A scrollbar needs something to scroll through. Here that is the room the view's pivot may move in: the plate, and
 * as far out as the bodies reach (`pivotLimits`, kept by the viewport). Along each screen axis that box spans a
 * range; the view, centred on the pivot, is a window of the visible width (or height) on it. The track stands for
 * the range widened by half the window at each end, so every edge of the plate can be brought to the middle; the
 * thumb is the window, its length the window's share of the track.
 */

export type PivotLimits = { halfWidth: number; halfDepth: number; minY: number; maxY: number };

/**
 * Packed world-space `(x, y, z)` corners of each build plate rectangle (at `y = 0`) and each shown body's own
 * oriented box (8 corners), used to decide whether each scrollbar is needed without inflating to one union box.
 */
export type ScrollContentCorners = { coords: Float64Array; length: number };

/** Whether the horizontal (`x`) and vertical (`y`) scrollbars should be shown. */
export type ScrollbarVisibility = { x: boolean; y: boolean };

/** One scrollbar's reading: where the thumb starts and how long it is, both as parts of the track (0 to 1). */
export type ScrollAxisMetrics = { start: number; size: number; min: number; length: number };

/** The shortest thumb, as a part of the track, so it stays easy to catch. */
const MIN_THUMB = 0.06;

/**
 * Hysteresis thresholds in NDC (half-view units, where 1 is the canvas edge): a bar appears once content reaches a
 * little past the edge and hides only once clearly inside, preventing flicker near the boundary.
 */
export const SCROLLBAR_SHOW_EDGE = 1.01;
export const SCROLLBAR_HIDE_EDGE = 0.98;

const projViewMatrix = new THREE.Matrix4();
const shapeRotationMatrix = new THREE.Matrix4();

/** Hysteresis decision for one axis from its farthest content reach (1 = canvas edge). */
export function axisNeedsScrollbar(reach: number, wasShown: boolean): boolean {
  if (!Number.isFinite(reach)) return true;
  return wasShown ? reach > SCROLLBAR_HIDE_EDGE : reach > SCROLLBAR_SHOW_EDGE;
}

/**
 * Packs the world-space corners of each build plate rectangle (at `y = 0`) and each shown body's own oriented box
 * (8 corners, using the renderer's `quaternionForShape` rotation order) into a flat `Float64Array`. Bodies outside
 * sensible scene reach are ignored. When `target` is given, its backing buffer is reused whenever large enough.
 */
export function buildScrollContentCorners(
  workspace: PlateWorkspace,
  shapes: Iterable<WorkplaneShape> = [],
  target?: ScrollContentCorners,
): ScrollContentCorners {
  const plates = plateCount(workspace);
  const initialFloats = Array.isArray(shapes) ? (plates * 4 + shapes.length * 8) * 3 : Math.max(plates * 12, 96);
  let coords = target && target.coords.length >= initialFloats ? target.coords : new Float64Array(Math.max(initialFloats, (target?.coords.length ?? 0) * 2));
  let offset = 0;

  const ensureCapacity = (needed: number) => {
    if (needed <= coords.length) return;
    const grown = new Float64Array(Math.max(needed, coords.length * 2, 96));
    if (offset > 0) grown.set(coords.subarray(0, offset));
    coords = grown;
  };

  const halfW = Math.max(0, workspace.width) / 2;
  const halfD = Math.max(0, workspace.depth) / 2;
  if (withinSceneReach(halfW, halfD)) {
    ensureCapacity(offset + plates * 12);
    for (let index = 0; index < plates; index += 1) {
      const cx = plateCenterX(workspace, index);
      const cz = plateCenterZ(workspace, index);
      if (!withinSceneReach(cx, cz)) continue;
      const minX = cx - halfW;
      const maxX = cx + halfW;
      const minZ = cz - halfD;
      const maxZ = cz + halfD;
      coords[offset] = minX; coords[offset + 1] = 0; coords[offset + 2] = minZ;
      coords[offset + 3] = maxX; coords[offset + 4] = 0; coords[offset + 5] = minZ;
      coords[offset + 6] = minX; coords[offset + 7] = 0; coords[offset + 8] = maxZ;
      coords[offset + 9] = maxX; coords[offset + 10] = 0; coords[offset + 11] = maxZ;
      offset += 12;
    }
  }

  for (const shape of shapes) {
    const x = shape.x;
    const z = shape.z;
    const elevation = shape.elevation ?? 0;
    const footprint = shapeOverallFootprintDimensions(shape);
    const w = Math.max(0, footprint.width);
    const d = Math.max(0, footprint.depth);
    const h = Math.max(0, shape.height);
    if (!withinSceneReach(x, z, elevation, w, d, h)) continue;
    const rx = shape.rotationX ?? 0;
    const ry = shape.rotation;
    const rz = shape.rotationZ ?? 0;
    if (!Number.isFinite(rx) || !Number.isFinite(ry) || !Number.isFinite(rz)) continue;

    ensureCapacity(offset + 24);
    const cy = elevation + h / 2;
    const hx = w / 2;
    const hy = h / 2;
    const hz = d / 2;

    if (rx === 0 && ry === 0 && rz === 0) {
      const x0 = x - hx;
      const x1 = x + hx;
      const y0 = cy - hy;
      const y1 = cy + hy;
      const z0 = z - hz;
      const z1 = z + hz;
      coords[offset] = x0; coords[offset + 1] = y0; coords[offset + 2] = z0;
      coords[offset + 3] = x1; coords[offset + 4] = y0; coords[offset + 5] = z0;
      coords[offset + 6] = x0; coords[offset + 7] = y1; coords[offset + 8] = z0;
      coords[offset + 9] = x1; coords[offset + 10] = y1; coords[offset + 11] = z0;
      coords[offset + 12] = x0; coords[offset + 13] = y0; coords[offset + 14] = z1;
      coords[offset + 15] = x1; coords[offset + 16] = y0; coords[offset + 17] = z1;
      coords[offset + 18] = x0; coords[offset + 19] = y1; coords[offset + 20] = z1;
      coords[offset + 21] = x1; coords[offset + 22] = y1; coords[offset + 23] = z1;
      offset += 24;
      continue;
    }

    shapeRotationMatrix.makeRotationFromQuaternion(quaternionForShape(shape));
    const e = shapeRotationMatrix.elements;
    const ux = e[0] * hx; const uy = e[1] * hx; const uz = e[2] * hx;
    const vx = e[4] * hy; const vy = e[5] * hy; const vz = e[6] * hy;
    const wx = e[8] * hz; const wy = e[9] * hz; const wz = e[10] * hz;

    coords[offset] = x - ux - vx - wx; coords[offset + 1] = cy - uy - vy - wy; coords[offset + 2] = z - uz - vz - wz;
    coords[offset + 3] = x + ux - vx - wx; coords[offset + 4] = cy + uy - vy - wy; coords[offset + 5] = z + uz - vz - wz;
    coords[offset + 6] = x - ux + vx - wx; coords[offset + 7] = cy - uy + vy - wy; coords[offset + 8] = z - uz + vz - wz;
    coords[offset + 9] = x + ux + vx - wx; coords[offset + 10] = cy + uy + vy - wy; coords[offset + 11] = z + uz + vz - wz;
    coords[offset + 12] = x - ux - vx + wx; coords[offset + 13] = cy - uy - vy + wy; coords[offset + 14] = z - uz - vz + wz;
    coords[offset + 15] = x + ux - vx + wx; coords[offset + 16] = cy + uy - vy + wy; coords[offset + 17] = z + uz - vz + wz;
    coords[offset + 18] = x - ux + vx + wx; coords[offset + 19] = cy - uy + vy + wy; coords[offset + 20] = z - uz + vz + wz;
    coords[offset + 21] = x + ux + vx + wx; coords[offset + 22] = cy + uy + vy + wy; coords[offset + 23] = z + uz + vz + wz;
    offset += 24;
  }

  if (target) {
    target.coords = coords;
    target.length = offset;
    return target;
  }
  return { coords, length: offset };
}

/**
 * Whether the horizontal and vertical scrollbars are needed in the 3D view for `content` seen through `camera`
 * (perspective or orthographic). Projects every item corner against the whole canvas (`[-1, 1]` NDC) with hysteresis
 * from `previous`. Any corner at or behind a perspective camera (`w <= 0`) counts as outside on both axes.
 */
export function viewScrollbarsNeeded(
  content: ScrollContentCorners,
  camera: THREE.PerspectiveCamera | THREE.OrthographicCamera,
  previous: ScrollbarVisibility = { x: false, y: false },
): ScrollbarVisibility {
  camera.updateMatrixWorld();
  projViewMatrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
  const e = projViewMatrix.elements;
  const m0 = e[0]; const m1 = e[1]; const m3 = e[3];
  const m4 = e[4]; const m5 = e[5]; const m7 = e[7];
  const m8 = e[8]; const m9 = e[9]; const m11 = e[11];
  const m12 = e[12]; const m13 = e[13]; const m15 = e[15];
  const needX = previous.x ? SCROLLBAR_HIDE_EDGE : SCROLLBAR_SHOW_EDGE;
  const needY = previous.y ? SCROLLBAR_HIDE_EDGE : SCROLLBAR_SHOW_EDGE;
  const coords = content.coords;
  const length = content.length;
  let reachX = 0;
  let reachY = 0;

  for (let i = 0; i < length; i += 3) {
    const x = coords[i];
    const y = coords[i + 1];
    const z = coords[i + 2];
    const w = m3 * x + m7 * y + m11 * z + m15;
    if (!(w > 1e-9)) {
      return { x: true, y: true };
    }
    const invW = 1 / w;
    const ndcX = Math.abs((m0 * x + m4 * y + m8 * z + m12) * invW);
    const ndcY = Math.abs((m1 * x + m5 * y + m9 * z + m13) * invW);
    if (!Number.isFinite(ndcX) || !Number.isFinite(ndcY)) {
      return { x: true, y: true };
    }
    if (ndcX > reachX) reachX = ndcX;
    if (ndcY > reachY) reachY = ndcY;
    if (reachX > needX && reachY > needY) {
      return { x: true, y: true };
    }
  }
  return {
    x: axisNeedsScrollbar(reachX, previous.x),
    y: axisNeedsScrollbar(reachY, previous.y),
  };
}

/**
 * Whether one scrollbar is needed in a flat 2D view (the sketch): content runs from `low` to `high`, the view shows
 * `window` centred on `centre`.
 */
export function rangeNeedsScrollbar(low: number, high: number, centre: number, window: number, wasShown = false): boolean {
  if (!(window > 0) || !Number.isFinite(window) || !Number.isFinite(low) || !Number.isFinite(high) || !Number.isFinite(centre)) return false;
  const reach = Math.max(Math.abs(low - centre), Math.abs(high - centre)) / (window / 2);
  return axisNeedsScrollbar(reach, wasShown);
}

/** The eight corners of the box the pivot may move in. */
export function pivotBoxCorners(limits: PivotLimits): THREE.Vector3[] {
  const corners: THREE.Vector3[] = [];
  for (const x of [-limits.halfWidth, limits.halfWidth]) for (const y of [limits.minY, limits.maxY]) for (const z of [-limits.halfDepth, limits.halfDepth]) corners.push(new THREE.Vector3(x, y, z));
  return corners;
}

/**
 * The thumb on one axis: `axis` is the screen's right or up direction in the world, `pivot` the view's centre,
 * `window` how much of the world the view shows along that axis. `min` and `length` are the track in world units,
 * which a drag holds on to while the thumb moves.
 */
export function scrollAxisMetrics(corners: readonly THREE.Vector3[], axis: THREE.Vector3, pivot: THREE.Vector3, window: number): ScrollAxisMetrics {
  let low = Infinity;
  let high = -Infinity;
  for (const corner of corners) {
    const along = corner.dot(axis);
    low = Math.min(low, along);
    high = Math.max(high, along);
  }
  return scrollRangeMetrics(low, high, pivot.dot(axis), window);
}

/**
 * The same reading along one line: the room runs from `low` to `high`, the view is a window of `window` centred on
 * `centre`. The flat sketch view (Discussion #2135) reads its two bars with this directly.
 */
export function scrollRangeMetrics(low: number, high: number, centre: number, window: number): ScrollAxisMetrics {
  // The view may stand a little past the box (the pivot is clamped only in the next frame): the track takes it in.
  const min = Math.min(low, centre) - window / 2;
  const max = Math.max(high, centre) + window / 2;
  const length = Math.max(max - min, 1e-9);
  const size = Math.min(1, Math.max(MIN_THUMB, window / length));
  // With a thumb held longer than the window's share, its start is spread over the room that is left.
  const travel = (centre - (min + window / 2)) / Math.max(length - window, 1e-9);
  const start = Math.min(1 - size, Math.max(0, travel * (1 - size)));
  return { start, size, min, length };
}

/** How far the view moves in the world for a thumb dragged by `fraction` of its track, on a track held as it was. */
export function scrollDistance(metrics: Pick<ScrollAxisMetrics, "length" | "size">, windowSize: number, fraction: number) {
  // The thumb's travel (1 - size) covers the pivot's travel (length - window).
  const travel = Math.max(1 - metrics.size, 1e-9);
  return (fraction / travel) * Math.max(metrics.length - windowSize, 0);
}

/** A line of a wheel that counts in lines (Firefox), in pixels. */
const WHEEL_LINE_PX = 16;

/**
 * How far one wheel event over a bar slides the view, as a part of what it shows (Discussion #1361): as far as the wheel
 * turned, the way a page scrolls, so the view moves `delta` pixels on the screen. A fixed step per event made a Mac's
 * mouse or trackpad, which sends dozens of tiny events from a resting finger or the glide after a swipe, throw the view
 * off the screen as the pointer crossed a bar. One event moves at most a whole view.
 */
export function wheelScrollFraction(delta: number, deltaMode: number, viewPx: number) {
  const size = Math.max(viewPx, 1);
  const pixels = deltaMode === 1 ? delta * WHEEL_LINE_PX : deltaMode === 2 ? delta * size : delta;
  if (!Number.isFinite(pixels)) return 0;
  return Math.max(-1, Math.min(1, pixels / size));
}

/** The screen's right and up directions in the world, and how much of the world the view shows across and up. */
export function viewScrollFrame(view: ViewCamera, aspect: number) {
  const { camera } = view;
  camera.updateMatrixWorld();
  const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0).normalize();
  const up = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 1).normalize();
  const height = visibleViewHeight(view);
  return { right, up, width: height * aspect, height };
}

/** Slides camera and pivot together by `distance` along `direction` (a unit vector in the world): the view moves, nothing turns. */
export function scrollViewAlong(view: ViewCamera, direction: THREE.Vector3, distance: number) {
  if (!Number.isFinite(distance) || distance === 0) return;
  const step = direction.clone().multiplyScalar(distance);
  view.camera.position.add(step);
  view.controls.target.add(step);
  view.controls.update();
}

/**
 * The view bar's switch, remembered for this browser as before #1346, so whoever had the bars on keeps them. The
 * setting "Start editor with scrollbars" turns them on for a design as well; switched off in the view bar, the choice
 * here is forgotten.
 */
export const VIEW_SCROLLBARS_STORAGE_KEY = "layerling.viewScrollbars";

export function readViewScrollbars(): boolean {
  try {
    return window.localStorage.getItem(VIEW_SCROLLBARS_STORAGE_KEY) === "on";
  } catch {
    return false;
  }
}

export function storeViewScrollbars(on: boolean) {
  try {
    if (on) window.localStorage.setItem(VIEW_SCROLLBARS_STORAGE_KEY, "on");
    else window.localStorage.removeItem(VIEW_SCROLLBARS_STORAGE_KEY);
  } catch {
    // Without storage the switch still holds for this visit.
  }
}
