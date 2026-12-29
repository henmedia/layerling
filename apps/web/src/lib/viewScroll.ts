import * as THREE from "three";
import { visibleViewHeight, type ViewCamera } from "@/lib/viewArrowKeys";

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

/** Real 3D bounds of the plates and shown bodies, used to decide whether each scrollbar is needed. */
export type ContentBounds = { minX: number; maxX: number; minY: number; maxY: number; minZ: number; maxZ: number };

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
const cornerClip = new THREE.Vector4();

/** Hysteresis decision for one axis from its farthest content reach (1 = canvas edge). */
export function axisNeedsScrollbar(reach: number, wasShown: boolean): boolean {
  if (!Number.isFinite(reach)) return true;
  return wasShown ? reach > SCROLLBAR_HIDE_EDGE : reach > SCROLLBAR_SHOW_EDGE;
}

/**
 * Whether the horizontal and vertical scrollbars are needed in the 3D view for `bounds` seen through `camera`
 * (perspective or orthographic). Projects all corners against the whole canvas (`[-1, 1]` NDC) with hysteresis from
 * `previous`. Any corner at or behind a perspective camera (`w <= 0`) counts as outside on both axes.
 */
export function viewScrollbarsNeeded(
  bounds: ContentBounds,
  camera: THREE.PerspectiveCamera | THREE.OrthographicCamera,
  previous: ScrollbarVisibility = { x: false, y: false },
): ScrollbarVisibility {
  camera.updateMatrixWorld();
  projViewMatrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
  let reachX = 0;
  let reachY = 0;
  const xs = [bounds.minX, bounds.maxX];
  const ys = bounds.minY === bounds.maxY ? [bounds.minY] : [bounds.minY, bounds.maxY];
  const zs = [bounds.minZ, bounds.maxZ];
  for (let ix = 0; ix < xs.length; ix += 1) {
    for (let iy = 0; iy < ys.length; iy += 1) {
      for (let iz = 0; iz < zs.length; iz += 1) {
        cornerClip.set(xs[ix], ys[iy], zs[iz], 1).applyMatrix4(projViewMatrix);
        if (!(cornerClip.w > 1e-9)) {
          return { x: true, y: true };
        }
        const ndcX = Math.abs(cornerClip.x / cornerClip.w);
        const ndcY = Math.abs(cornerClip.y / cornerClip.w);
        if (!Number.isFinite(ndcX) || !Number.isFinite(ndcY)) {
          return { x: true, y: true };
        }
        if (ndcX > reachX) reachX = ndcX;
        if (ndcY > reachY) reachY = ndcY;
      }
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
