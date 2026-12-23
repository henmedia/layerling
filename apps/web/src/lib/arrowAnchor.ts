import * as THREE from "three";
import type { VisibleWorkArea } from "@/lib/visibleWorkArea";

/** Room (px) the lift arrow and the X and Y arrows take around the point they stand at; that point keeps this far from the edge of the view. */
export const ARROW_CLUSTER_MARGIN = 62;
/** Tried next, where only a narrow strip of the selection is in view. */
export const ARROW_CLUSTER_SMALL_MARGIN = 26;
/** The middle of the lift arrow keeps this far (px) from the edge of the view. */
export const LIFT_ARROW_EDGE_MARGIN = 24;
/** Away from its usual place the lift arrow stands this close (px) to the X and Y arrows at most. */
export const LIFT_ARROW_NEAR_DISTANCE = 48;

type ClipPoint = { world: THREE.Vector3; clip: THREE.Vector4 };
type HalfSpace = (clip: THREE.Vector4) => number;

export type ArrowBox = {
  center: THREE.Vector3;
  xAxis: THREE.Vector3;
  yAxis: THREE.Vector3;
  zAxis: THREE.Vector3;
  width: number;
  height: number;
  depth: number;
};

export type ArrowView = {
  camera: THREE.Camera;
  /** Size of the canvas in px. */
  width: number;
  height: number;
  /** The parts of it nothing lies over (`freeWorkAreas`). */
  areas: VisibleWorkArea[];
};

/** The area less `margin` on every side (`marginY` above and below); a view too small for that keeps its middle. */
export function insetArea(area: VisibleWorkArea, margin: number, marginY = margin): VisibleWorkArea {
  const x = Math.min(margin, Math.max(0, (area.right - area.left) / 2 - 1));
  const y = Math.min(marginY, Math.max(0, (area.bottom - area.top) / 2 - 1));
  return { left: area.left + x, right: area.right - x, top: area.top + y, bottom: area.bottom - y };
}

/** Each is zero or more for a point (in clip space) on the inner side of one edge of `area`, or in front of the camera. */
function halfSpaces(area: VisibleWorkArea, width: number, height: number, flat: boolean): HalfSpace[] {
  const left = (area.left / width) * 2 - 1;
  const right = (area.right / width) * 2 - 1;
  const top = 1 - (area.top / height) * 2;
  const bottom = 1 - (area.bottom / height) * 2;
  return [
    // The flat view's camera stands anywhere on its line of sight and sees behind itself too.
    ...(flat ? [] : [(clip: THREE.Vector4) => clip.w - 1e-4, (clip: THREE.Vector4) => clip.z + clip.w]),
    (clip) => clip.x - left * clip.w,
    (clip) => right * clip.w - clip.x,
    (clip) => clip.y - bottom * clip.w,
    (clip) => top * clip.w - clip.y,
  ];
}

function clipPolygon(points: ClipPoint[], planes: HalfSpace[]): ClipPoint[] {
  return planes.reduce((polygon, distance) => {
    const kept: ClipPoint[] = [];
    polygon.forEach((point, index) => {
      const next = polygon[(index + 1) % polygon.length];
      const here = distance(point.clip);
      const there = distance(next.clip);
      if (here >= 0) kept.push(point);
      if ((here >= 0) !== (there >= 0)) {
        const share = here / (here - there);
        kept.push({ world: point.world.clone().lerp(next.world, share), clip: point.clip.clone().lerp(next.clip, share) });
      }
    });
    return kept;
  }, points);
}

function boxFaces(box: ArrowBox): { normal: THREE.Vector3; middle: THREE.Vector3; corners: THREE.Vector3[] }[] {
  const halves = [
    box.xAxis.clone().multiplyScalar(box.width / 2),
    box.yAxis.clone().multiplyScalar(box.height / 2),
    box.zAxis.clone().multiplyScalar(box.depth / 2),
  ];
  const axes = [box.xAxis, box.yAxis, box.zAxis];
  return halves.flatMap((half, index) => {
    const u = halves[(index + 1) % 3];
    const v = halves[(index + 2) % 3];
    return [1, -1].map((sign) => {
      // From the axis, not from the half: a box without thickness still has its two faces.
      const normal = axes[index].clone().multiplyScalar(sign);
      const middle = box.center.clone().addScaledVector(half, sign);
      const corners = [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([a, b]) => middle.clone().addScaledVector(u, a).addScaledVector(v, b));
      return { normal, middle, corners };
    });
  });
}

/** Farther off than any view is wide (px): there a point counts by its direction alone. */
const FAR_OFF = 1e5;

/**
 * Where the lift arrow and the X and Y arrows stand (Discussion #2978): at `base`, the middle of the selection's top, while
 * that is in view; zoomed in past it, on the selection's box at the point nearest to it on the screen. Null when no part of the
 * box is in view.
 */
export function arrowAnchorInView(base: THREE.Vector3, box: ArrowBox, view: ArrowView): THREE.Vector3 | null {
  const { camera, width, height, areas } = view;
  if (!(width > 0) || !(height > 0)) return null;
  const flat = camera instanceof THREE.OrthographicCamera;
  const viewProjection = new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
  const clipPoint = (world: THREE.Vector3): ClipPoint => ({ world, clip: new THREE.Vector4(world.x, world.y, world.z, 1).applyMatrix4(viewProjection) });
  const baseClip = clipPoint(base).clip;
  // On the screen from its middle, in px. A base beside or behind the camera has no place there, only the side it lies to.
  const onScreen = (clip: THREE.Vector4) => new THREE.Vector3((clip.x / clip.w) * (width / 2), (-clip.y / clip.w) * (height / 2), 0);
  // Built lazily only when `base` is outside the clear part of the view (zoomed-in / covered path).
  let seen: ClipPoint[][] | null = null;
  let target: THREE.Vector3 | null = null;
  let triangle: THREE.Triangle | null = null;
  const roomyFor = (margin: number) => areas.filter((area) => area.right - area.left > margin * 2 && area.bottom - area.top > margin * 2);
  for (const margin of [ARROW_CLUSTER_MARGIN, ARROW_CLUSTER_SMALL_MARGIN]) {
    let roomy = roomyFor(margin);
    // None has the wide room: a strip with the small one (a phone's, beside the panels) keeps the wide margin along its
    // long side, or the lift arrow went over its top. Then one the lift arrow at least fits into, and where there is
    // not even that, the widest there is: never a gap of a few pixels between two panels beside it.
    if (roomy.length === 0) roomy = roomyFor(ARROW_CLUSTER_SMALL_MARGIN);
    if (roomy.length === 0) {
      const across = (area: VisibleWorkArea) => Math.min(area.right - area.left, area.bottom - area.top);
      const least = Math.min(LIFT_ARROW_EDGE_MARGIN, Math.max(...areas.map(across)));
      roomy = areas.filter((area) => across(area) >= least);
    }
    const along = (size: number) => (size > margin * 2 ? margin : ARROW_CLUSTER_SMALL_MARGIN);
    const rooms = roomy.map((area) => halfSpaces(insetArea(area, along(area.right - area.left), along(area.bottom - area.top)), width, height, flat));
    if (rooms.some((planes) => planes.every((distance) => distance(baseClip) >= 0))) return base.clone();
    if (!seen) {
      const lineOfSight = camera.getWorldDirection(new THREE.Vector3());
      const faces = boxFaces(box);
      const facing = faces.filter(({ normal, middle }) => normal.dot(flat ? lineOfSight : middle.clone().sub(camera.position)) < 0);
      // From inside the box every face is turned away: then the walls around the camera count.
      seen = (facing.length > 0 ? facing : faces).map(({ corners }) => corners.map(clipPoint));
      target = new THREE.Vector3(baseClip.x * (width / 2), -baseClip.y * (height / 2), 0);
      if (baseClip.w > 1e-9 && target.length() < FAR_OFF * baseClip.w) target.divideScalar(baseClip.w);
      else target.setLength(FAR_OFF);
      triangle = new THREE.Triangle();
    }
    let nearest: THREE.Vector3 | null = null;
    let least = Infinity;
    for (const polygon of rooms.flatMap((planes) => seen!.map((face) => clipPolygon(face, planes)))) {
      for (let index = 1; index + 1 < polygon.length; index += 1) {
        const corners = [polygon[0], polygon[index], polygon[index + 1]];
        triangle!.set(onScreen(corners[0].clip), onScreen(corners[1].clip), onScreen(corners[2].clip));
        const point = triangle!.closestPointToPoint(target!, new THREE.Vector3());
        const away = point.distanceTo(target!);
        // A hair nearer is no nearer: two faces share their edge, and rounding would let the point flicker between them.
        if (away >= least - 1e-6) continue;
        // A face seen edge on has no width to find the point in; the one beside it has the same edge.
        const shares = triangle!.getBarycoord(point, new THREE.Vector3());
        if (!shares) continue;
        // Back into the room: what is farther away takes less of the screen.
        const weights = [shares.x / corners[0].clip.w, shares.y / corners[1].clip.w, shares.z / corners[2].clip.w];
        const total = weights[0] + weights[1] + weights[2];
        least = away;
        nearest = new THREE.Vector3();
        corners.forEach(({ world }, corner) => nearest!.addScaledVector(world, weights[corner] / total));
      }
    }
    if (nearest) return nearest;
  }
  return null;
}

/**
 * How far (px) from `from` a handle may go along `direction` (a unit on the screen) and stay in `area`, at most `wanted`
 * and never less than `least`.
 */
export function reachWithinArea(from: { x: number; y: number }, direction: { x: number; y: number }, wanted: number, least: number, area: VisibleWorkArea): number {
  let reach = wanted;
  if (direction.x > 1e-9) reach = Math.min(reach, (area.right - from.x) / direction.x);
  if (direction.x < -1e-9) reach = Math.min(reach, (area.left - from.x) / direction.x);
  if (direction.y > 1e-9) reach = Math.min(reach, (area.bottom - from.y) / direction.y);
  if (direction.y < -1e-9) reach = Math.min(reach, (area.top - from.y) / direction.y);
  return Math.max(least, reach);
}
