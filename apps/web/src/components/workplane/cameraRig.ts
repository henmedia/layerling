import { platesExtentX, platesExtentZ, type PlateWorkspace } from "@/lib/buildPlates";
import { picturedBoxes } from "@/lib/projectThumbnail";
import * as THREE from "three";
import type { ThreeState } from "@/components/workplane/ViewportOverlays";
import { orthographicBoxFramingZoom, orthographicFramingZoom, perspectiveBoxFramingDistance, perspectiveFramingDistance, type CameraFramingBasis } from "@/lib/cameraFraming";
import { orbitOffsetByDrag, poleDirectionKeepingTurn, viewCubeAngles, viewCubeYawNear, viewFaceDirection, type ViewCubeFace } from "@/lib/viewCubeDrag";
import { cameraTurn, cameraTurnOffset, pivotSlide, pivotSlidePoint, prefersReducedMotion, type CameraTurn } from "@/lib/viewCubeTransition";
import { readStartView, type DesignView } from "@/lib/designView";
import { zoomDistanceScale } from "@/lib/workplaneSettings";
import { shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";
import { applyViewCentre, cameraRightInset } from "@/components/workplane/viewCentre";

/**
 * The camera of a 3D view and the moves it makes: home, a face of the view cube, a zoom step,
 * framing the selection, a slide to a spot, the switch between the normal and the flat view. The 3D view and the
 * second view's window each have a camera of their own and share these.
 */

/** How far the camera may back off from what it looks at, in mm. */
export const CAMERA_MAX_DISTANCE = 9000;
/** How close the camera may come to what it looks at, in mm. */
export const CAMERA_MIN_DISTANCE = 3;
export const CAMERA_FOV = 38;
export const CAMERA_HOME = new THREE.Vector3(118, 96, 118);
export const CAMERA_TARGET = new THREE.Vector3(0, 0, 0);

/**
 * A camera that looks at the scene with its own controls: the 3D view's, or the second view's in
 * its own window. The helpers below turn either.
 */
export type CameraRig = Pick<ThreeState, "renderer" | "camera" | "controls" | "needsRender" | "focusReach" | "sceneSpan"> & {
  /** The view cube turn under way: the camera eases to the clicked face instead of jumping. */
  cameraTurn?: CameraTurn | null;
};

/**
 * Multiplier from scene diagonal to zoom-out ceiling (cutoff CAMERA_MAX_DISTANCE / 2.5 = 3600 mm)
 * and extra depth margin behind the target (900 mm = 4500 - 3600, so scenes up to 3600 mm never
 * exceed max(6000, distance * 2 + 3000) at any camera distance).
 */
const CAMERA_SPAN_DISTANCE_FACTOR = 2.5;
const CAMERA_DEPTH_SPAN_MARGIN = 900;

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

/**
 * Millimetres: what lies farther out than this, or has no number for its place, is not part of what the camera is
 * fitted to. A kept view reaches as far (designView.ts), and MCP places nothing beyond a tenth of it. A single body at
 * 10^17 mm (set down in a flat side view, before that was limited) stretched the depth range until the next step of
 * the wheel had no number left, and the view stayed blank.
 */
export const SCENE_REACH_LIMIT = 1e7;

export function withinSceneReach(...values: number[]) {
  // Not a number fails the comparison too.
  return values.every((value) => Math.abs(value) <= SCENE_REACH_LIMIT);
}

function pointInSceneReach(point: THREE.Vector3) {
  return withinSceneReach(point.x, point.y, point.z);
}

/** Whether a box is one the camera can be fitted to: not empty, and no corner of it past every sensible place. */
export function boxInSceneReach(box: THREE.Box3) {
  return !box.isEmpty() && pointInSceneReach(box.min) && pointInSceneReach(box.max);
}

type SoundPose = { camera: THREE.Camera; position: THREE.Vector3; quaternion: THREE.Quaternion; up: THREE.Vector3; target: THREE.Vector3; zoom: number };
const soundPoses = new WeakMap<object, SoundPose>();

/** Whether a camera shows anything: its place, its turn and what it looks at are numbers, and so is its zoom, above 0. */
function cameraIsSound({ position, quaternion, up, zoom }: CameraRig["camera"], target: THREE.Vector3) {
  // A sum is a number only if every part of it is one.
  return zoom > 0 && Number.isFinite(position.x + position.y + position.z + quaternion.x + quaternion.y + quaternion.z + quaternion.w
    + up.x + up.y + up.z + target.x + target.y + target.z + zoom);
}

/**
 * The controls report a move with "change" from within their own update, before keepCameraSound sees the camera: a move
 * to a place that is no number goes unreported, so that no listener works with it.
 */
export function reportSoundMovesOnly(controls: CameraRig["controls"]) {
  const dispatch = controls.dispatchEvent.bind(controls);
  controls.dispatchEvent = (event) => {
    if (event.type !== "change" || cameraIsSound(controls.object as CameraRig["camera"], controls.target)) dispatch(event);
  };
}

/**
 * The last guard before a frame is drawn: a camera whose place, turn or zoom is no number shows nothing, and no later
 * step makes a number of it again. It goes back to where it last stood. Returns false when it had to.
 */
export function keepCameraSound(state: Pick<CameraRig, "camera" | "controls">): boolean {
  const { camera, controls } = state;
  const { position, quaternion, up } = camera;
  const target = controls.target;
  const kept = soundPoses.get(controls);
  if (cameraIsSound(camera, target)) {
    if (kept) {
      kept.camera = camera;
      kept.position.copy(position);
      kept.quaternion.copy(quaternion);
      kept.up.copy(up);
      kept.target.copy(target);
      kept.zoom = camera.zoom;
    } else {
      soundPoses.set(controls, { camera, position: position.clone(), quaternion: quaternion.clone(), up: up.clone(), target: target.clone(), zoom: camera.zoom });
    }
    return true;
  }
  // The controls carry a turn, a pan or a zoom over to the next frames, and compare with the pose they last reported:
  // both are cleaned, or the broken number came back with the next frame, and no later move was reported any more. Not
  // by their own update, which reports the broken place while it cleans.
  const inner = controls as unknown as {
    _sphericalDelta?: THREE.Spherical; _panOffset?: THREE.Vector3; _scale?: number; _performCursorZoom?: boolean;
    _lastPosition?: THREE.Vector3; _lastQuaternion?: THREE.Quaternion; _lastTargetPosition?: THREE.Vector3;
  };
  inner._sphericalDelta?.set(0, 0, 0);
  inner._panOffset?.set(0, 0, 0);
  inner._scale = 1;
  inner._performCursorZoom = false;
  position.copy(kept?.position ?? CAMERA_HOME);
  up.copy(kept?.up ?? new THREE.Vector3(0, 1, 0));
  target.copy(kept?.target ?? CAMERA_TARGET);
  camera.zoom = kept && kept.camera === camera ? kept.zoom : 1;
  camera.lookAt(target);
  if (kept) quaternion.copy(kept.quaternion);
  camera.updateProjectionMatrix();
  inner._lastPosition?.copy(position);
  inner._lastQuaternion?.copy(quaternion);
  inner._lastTargetPosition?.copy(target);
  return false;
}

export function orthoHalfHeight(camera: THREE.Camera): number | null {
  return camera instanceof THREE.OrthographicCamera ? (camera.top - camera.bottom) / 2 : null;
}

/**
 * OrbitControls.update() only sets its internal zoomChanged flag when its own wheel/pinch
 * scaling mutates camera.zoom. Programmatic writes to orthographic zoom or frustum height
 * leave position, quaternion and target untouched, so listeners (such as Section View's
 * "Move with the camera" and saved-view sync) never hear "change" unless we dispatch it.
 */
export function updateControlsAndNotifyOrtho(
  controls: CameraRig["controls"],
  camera: THREE.Camera,
  prevZoom: number,
  prevHalfHeight: number | null,
) {
  const changed = controls.update();
  if (!changed && camera instanceof THREE.OrthographicCamera) {
    const nextHalfHeight = (camera.top - camera.bottom) / 2;
    if (
      Math.abs(camera.zoom - prevZoom) > 1e-12
      || (prevHalfHeight !== null && Math.abs(nextHalfHeight - prevHalfHeight) > 1e-12)
    ) {
      controls.dispatchEvent?.({ type: "change" });
    }
  }
}

/** How far apart the farthest corners of all build plates lie, in mm. */
export function platesSceneSpan(workspace: PlateWorkspace): number {
  const extentX = platesExtentX(workspace);
  const extentZ = platesExtentZ(workspace);
  return Math.hypot(extentX.maxX - extentX.minX, extentZ.maxZ - extentZ.minZ);
}

export type SceneContentBounds = { minX: number; maxX: number; minY: number; maxY: number; minZ: number; maxZ: number };

/**
 * Real 3D union bounds of all build plates (at plate height) together with every shown body within scene reach.
 */
export function sceneContentBounds(
  workspace: PlateWorkspace,
  shapes: Iterable<WorkplaneShape> = [],
): SceneContentBounds {
  const extentX = platesExtentX(workspace);
  const extentZ = platesExtentZ(workspace);
  let minX = extentX.minX;
  let maxX = extentX.maxX;
  let minY = 0;
  let maxY = 0;
  let minZ = extentZ.minZ;
  let maxZ = extentZ.maxZ;

  for (const shape of shapes) {
    const x = shape.x;
    const z = shape.z;
    const elevation = shape.elevation ?? 0;
    const w = Math.max(0, shapeWidth(shape));
    const d = Math.max(0, shapeDepth(shape));
    const h = Math.max(0, shape.height);
    if (!withinSceneReach(x, z, elevation, w, d, h)) continue;
    if (shape.rotationX || shape.rotationZ) {
      const radius = Math.hypot(w, h, d) / 2;
      const centerY = elevation + h / 2;
      minX = Math.min(minX, x - radius);
      maxX = Math.max(maxX, x + radius);
      minY = Math.min(minY, centerY - radius);
      maxY = Math.max(maxY, centerY + radius);
      minZ = Math.min(minZ, z - radius);
      maxZ = Math.max(maxZ, z + radius);
    } else {
      let halfX = w / 2;
      let halfZ = d / 2;
      if (shape.rotation) {
        const radians = THREE.MathUtils.degToRad(shape.rotation);
        const cos = Math.abs(Math.cos(radians));
        const sin = Math.abs(Math.sin(radians));
        halfX = (w * cos + d * sin) / 2;
        halfZ = (w * sin + d * cos) / 2;
      }
      minX = Math.min(minX, x - halfX);
      maxX = Math.max(maxX, x + halfX);
      minY = Math.min(minY, elevation);
      maxY = Math.max(maxY, elevation + h);
      minZ = Math.min(minZ, z - halfZ);
      maxZ = Math.max(maxZ, z + halfZ);
    }
  }

  return { minX, maxX, minY, maxY, minZ, maxZ };
}

/** Real 3D diagonal of `bounds` together with any framed `focusReach`, in mm. */
export function sceneSpanFromBounds(bounds: SceneContentBounds, focusReach?: THREE.Box3 | null): number {
  let { minX, maxX, minY, maxY, minZ, maxZ } = bounds;
  if (focusReach && !focusReach.isEmpty()) {
    if (withinSceneReach(focusReach.min.x)) minX = Math.min(minX, focusReach.min.x);
    if (withinSceneReach(focusReach.max.x)) maxX = Math.max(maxX, focusReach.max.x);
    if (withinSceneReach(focusReach.min.y)) minY = Math.min(minY, focusReach.min.y);
    if (withinSceneReach(focusReach.max.y)) maxY = Math.max(maxY, focusReach.max.y);
    if (withinSceneReach(focusReach.min.z)) minZ = Math.min(minZ, focusReach.min.z);
    if (withinSceneReach(focusReach.max.z)) maxZ = Math.max(maxZ, focusReach.max.z);
  }
  return Math.hypot(maxX - minX, maxY - minY, maxZ - minZ);
}

/**
 * Real 3D diagonal of all build plates together with every shown body and any framed focus reach, in mm.
 * Uses the actual union bounds (not a doubled symmetric box about the origin), so normal plates, multi-plate
 * beds up to 3600 mm and parts parked beside the plate keep their original reach while wider or taller scenes expand.
 */
export function sceneReachSpan(
  workspace: PlateWorkspace,
  shapes: Iterable<WorkplaneShape> = [],
  focusReach?: THREE.Box3 | null,
): number {
  return sceneSpanFromBounds(sceneContentBounds(workspace, shapes), focusReach);
}

/**
 * How far the camera may back off for a scene of this span, in mm: CAMERA_MAX_DISTANCE on normal
 * plates, and further when large multi-plate beds (such as twelve 1000 mm plates) or tall/wide scenes
 * need more room to fit on screen.
 */
export function cameraMaxDistanceForSpan(sceneSpan: number): number {
  if (!Number.isFinite(sceneSpan) || sceneSpan <= 0) return CAMERA_MAX_DISTANCE;
  return Math.max(CAMERA_MAX_DISTANCE, sceneSpan * CAMERA_SPAN_DISTANCE_FACTOR);
}

/** The active zoom-out ceiling of a camera rig: at least CAMERA_MAX_DISTANCE, or wider for large scenes. */
export function cameraMaxDistanceOf(state: Pick<CameraRig, "controls">): number {
  const limit = state.controls?.maxDistance;
  return typeof limit === "number" && Number.isFinite(limit) && limit > CAMERA_MAX_DISTANCE ? limit : CAMERA_MAX_DISTANCE;
}

/** The active scene span recorded on a camera rig, in mm (0 when none has been recorded yet). */
export function cameraSceneSpanOf(state: Pick<CameraRig, "sceneSpan">): number {
  const span = state.sceneSpan;
  return typeof span === "number" && Number.isFinite(span) && span > 0 ? span : 0;
}

/**
 * Applies one scene span to a camera rig's stored span, maxDistance and (in the flat view) zoom range,
 * so rebuildWorkplane, constrainCamera and the second view window always agree.
 */
export function applyCameraReach(state: Pick<CameraRig, "camera" | "controls" | "sceneSpan">, sceneSpan: number) {
  const span = Number.isFinite(sceneSpan) && sceneSpan > 0 ? sceneSpan : 0;
  const maxDistance = cameraMaxDistanceForSpan(span);
  state.sceneSpan = span;
  state.controls.maxDistance = maxDistance;
  if (state.camera instanceof THREE.OrthographicCamera) {
    const range = orthographicZoomRange(state.camera, maxDistance);
    state.controls.minZoom = range.min;
    state.controls.maxZoom = range.max;
  }
  return maxDistance;
}

/**
 * The flat (orthographic) view's zoom range, so that it frames exactly what
 * the normal view frames between its closest and farthest distance: its zoom
 * divides the frame it was made with, the normal view's frame grows with the
 * distance. Before, the flat view had a fixed 0.02 to 100 and went much closer.
 */
export function orthographicZoomRange(camera: THREE.OrthographicCamera, maxDistance = CAMERA_MAX_DISTANCE) {
  const frameHalfHeight = Math.max(0.001, (camera.top - camera.bottom) / 2);
  const tanHalf = Math.tan(THREE.MathUtils.degToRad(CAMERA_FOV / 2));
  const farDistance = Math.max(CAMERA_MAX_DISTANCE, Number.isFinite(maxDistance) ? maxDistance : CAMERA_MAX_DISTANCE);
  return { min: frameHalfHeight / (farDistance * tanHalf), max: frameHalfHeight / (CAMERA_MIN_DISTANCE * tanHalf) };
}

/**
 * Near and far planes that follow the distance: up close a near plane of
 * 0.1 mm would cut into a 3 mm view, far out a fixed one would leave the
 * depth buffer too coarse and faces would flicker into each other.
 *
 * The flat view draws the same picture wherever the camera stands on its line
 * of sight, but the camera stays where the standard view (F) or the switch
 * left it, often closer than the parts in front of the pivot: tilted towards
 * the front, everything nearer than the camera was cut off. Its depth range
 * reaches behind the camera as far as in front, so nothing in the picture is.
 * `sceneSpan` extends the far plane (and orthographic reach) on wide multi-plate
 * beds so far plates stay visible even when looking closely at plate 1.
 */
export function fitCameraDepthRange(camera: THREE.Camera, target: THREE.Vector3, sceneSpan = 0) {
  const extraSpan = Number.isFinite(sceneSpan) && sceneSpan > 0 ? sceneSpan : 0;
  if (camera instanceof THREE.OrthographicCamera) {
    const reach = Math.max(CAMERA_MAX_DISTANCE, extraSpan + CAMERA_DEPTH_SPAN_MARGIN);
    const far = camera.position.distanceTo(target) + reach;
    if (camera.near === -reach && Math.abs(camera.far - far) <= camera.far * 0.05) return;
    camera.near = -reach;
    camera.far = far;
    camera.updateProjectionMatrix();
    return;
  }
  if (!(camera instanceof THREE.PerspectiveCamera)) return;
  const distance = camera.position.distanceTo(target);
  const near = Math.min(5, Math.max(0.01, distance / 2000));
  const far = Math.max(6000, distance * 2 + 3000, extraSpan > 0 ? distance + extraSpan + CAMERA_DEPTH_SPAN_MARGIN : 0);
  if (Math.abs(camera.near - near) <= camera.near * 0.05 && Math.abs(camera.far - far) <= camera.far * 0.05) return;
  camera.near = near;
  camera.far = far;
  camera.updateProjectionMatrix();
}

/** How far from what it looks at the camera stands, in mm; for the flat view, the distance from which the normal view shows as much. */
export function viewDistanceOf(camera: THREE.PerspectiveCamera | THREE.OrthographicCamera, target: THREE.Vector3) {
  return camera instanceof THREE.OrthographicCamera
    ? (camera.top - camera.bottom) / 2 / Math.max(camera.zoom, 1e-6) / Math.tan(THREE.MathUtils.degToRad(CAMERA_FOV / 2))
    : camera.position.distanceTo(target);
}

/**
 * The view as it is now, to start new designs in and to go Home to (#853). It is kept as the normal
 * camera would show it: the flat view's zoom becomes the distance that shows as much, so the start
 * view looks the same whichever projection the editor starts in.
 */
export function startViewOf(state: CameraRig): DesignView {
  const target = state.controls.target.clone();
  const offset = state.camera.position.clone().sub(target);
  const direction = offset.lengthSq() > 0 ? offset.normalize() : CAMERA_HOME.clone().sub(CAMERA_TARGET).normalize();
  const distance = viewDistanceOf(state.camera, target);
  const position = target.clone().add(direction.multiplyScalar(clamp(distance, CAMERA_MIN_DISTANCE, cameraMaxDistanceOf(state))));
  return {
    orthographic: false,
    position: position.toArray() as [number, number, number],
    target: target.toArray() as [number, number, number],
    up: state.camera.up.toArray() as [number, number, number],
    zoom: 1,
  };
}

/** Home: the start view the user chose (#853), else the standard one. */
export function resetCamera(state: CameraRig) {
  state.cameraTurn = null;
  state.focusReach = null;
  const prevZoom = state.camera.zoom;
  const prevHalfHeight = orthoHalfHeight(state.camera);
  const start = readStartView();
  const home = start ? new THREE.Vector3().fromArray(start.position) : CAMERA_HOME;
  const target = start ? new THREE.Vector3().fromArray(start.target) : CAMERA_TARGET;
  if (start) state.camera.up.fromArray(start.up);
  else state.camera.up.set(0, 1, 0);
  state.camera.position.copy(home);
  state.controls.target.copy(target);
  if (state.camera instanceof THREE.OrthographicCamera) {
    state.camera.zoom = 1;
    const distance = home.distanceTo(target);
    const halfHeight = distance * Math.tan(THREE.MathUtils.degToRad(CAMERA_FOV / 2));
    const canvas = state.renderer.domElement;
    updateOrthographicFrustum(state.camera, canvas.clientWidth / Math.max(1, canvas.clientHeight), halfHeight);
    const range = orthographicZoomRange(state.camera, cameraMaxDistanceOf(state));
    state.controls.minZoom = range.min;
    state.controls.maxZoom = range.max;
  } else {
    state.camera.zoom = 1;
  }
  state.camera.lookAt(target);
  state.camera.updateProjectionMatrix();
  updateControlsAndNotifyOrtho(state.controls, state.camera, prevZoom, prevHalfHeight);
  state.needsRender = true;
}

export type PresentationCameraSnapshot = {
  /** Half the flat view's height; null for the normal view. */
  halfHeight: number | null;
  position: THREE.Vector3;
  up: THREE.Vector3;
  target: THREE.Vector3;
  zoom: number;
  reach: THREE.Box3 | null;
};

/** The camera as it stands, to be brought back with `restorePresentationCamera`. */
export function presentationCameraOf(state: CameraRig): PresentationCameraSnapshot {
  return {
    halfHeight: orthoHalfHeight(state.camera),
    position: state.camera.position.clone(),
    up: state.camera.up.clone(),
    target: state.controls.target.clone(),
    zoom: state.camera.zoom,
    reach: state.focusReach?.clone() ?? null,
  };
}

/**
 * Brings the camera back to where it stood before presentation mode (#2974): flushes any
 * OrbitControls damping velocity left by orbiting or panning in presentation, restores
 * projection, orthographic frustum, zoom limits, depth range and pose, and notifies
 * change listeners even when only orthographic zoom or frustum changed.
 */
export function restorePresentationCamera(state: CameraRig, found: PresentationCameraSnapshot) {
  stopCameraTurn(state);
  const prevCamera = state.camera;
  const prevZoom = state.camera.zoom;
  const prevHalfHeight = orthoHalfHeight(state.camera);
  const wasDamping = state.controls.enableDamping;
  state.controls.enableDamping = false;
  try {
    // Drain residual _sphericalDelta / _panOffset / _scale so the restored editor view does not drift.
    state.controls.update();
    if ((state.camera instanceof THREE.OrthographicCamera) !== (found.halfHeight !== null)) {
      toggleCameraProjection(state);
    }
    if (state.camera instanceof THREE.OrthographicCamera && found.halfHeight !== null) {
      const canvas = state.renderer.domElement;
      updateOrthographicFrustum(state.camera, canvas.clientWidth / Math.max(1, canvas.clientHeight), found.halfHeight);
      // The zoom limits follow the restored height, or the ones from the presentation would cut the zoom off.
      const range = orthographicZoomRange(state.camera, cameraMaxDistanceOf(state));
      state.controls.minZoom = range.min;
      state.controls.maxZoom = range.max;
    }
    state.focusReach = found.reach;
    state.camera.position.copy(found.position);
    state.camera.up.copy(found.up);
    state.controls.target.copy(found.target);
    state.camera.zoom = found.zoom;
    state.camera.updateProjectionMatrix();
    fitCameraDepthRange(state.camera, state.controls.target, cameraSceneSpanOf(state));
    const changed = state.controls.update();
    if (!changed && (
      state.camera !== prevCamera
      || (state.camera instanceof THREE.OrthographicCamera && (
        Math.abs(state.camera.zoom - prevZoom) > 1e-12
        || (prevHalfHeight !== null && Math.abs((state.camera.top - state.camera.bottom) / 2 - prevHalfHeight) > 1e-12)
      ))
    )) {
      state.controls.dispatchEvent?.({ type: "change" });
    }
  } finally {
    state.controls.enableDamping = wasDamping;
  }
  state.needsRender = true;
}

export function updateCameraViewport(
  camera: THREE.PerspectiveCamera | THREE.OrthographicCamera,
  width: number,
  height: number,
) {
  const aspect = width / Math.max(1, height);
  if (camera instanceof THREE.PerspectiveCamera) {
    camera.aspect = aspect;
  } else {
    const halfHeight = Math.max(0.001, (camera.top - camera.bottom) / 2);
    updateOrthographicFrustum(camera, aspect, halfHeight);
  }
  // The lens shift for a covered strip (viewCentre.ts) is measured in pixels of this size: taken along to the new one.
  applyViewCentre(camera, width, height, cameraRightInset(camera));
}

export function updateOrthographicFrustum(camera: THREE.OrthographicCamera, aspect: number, halfHeight: number) {
  camera.left = -halfHeight * aspect;
  camera.right = halfHeight * aspect;
  camera.top = halfHeight;
  camera.bottom = -halfHeight;
  camera.updateProjectionMatrix();
}

export function toggleCameraProjection(state: CameraRig) {
  stopCameraTurn(state);
  const current = state.camera;
  const target = state.controls.target;
  const canvas = state.renderer.domElement;
  const aspect = canvas.clientWidth / Math.max(1, canvas.clientHeight);
  const offset = current.position.clone().sub(target);
  const direction = offset.lengthSq() > 0
    ? offset.clone().normalize()
    : CAMERA_HOME.clone().sub(CAMERA_TARGET).normalize();
  let next: THREE.PerspectiveCamera | THREE.OrthographicCamera;

  if (current instanceof THREE.PerspectiveCamera) {
    const visibleHalfHeight = Math.max(
      0.001,
      offset.length() * Math.tan(THREE.MathUtils.degToRad(current.getEffectiveFOV() / 2)),
    );
    next = new THREE.OrthographicCamera(
      -visibleHalfHeight * aspect,
      visibleHalfHeight * aspect,
      visibleHalfHeight,
      -visibleHalfHeight,
      current.near,
      current.far,
    );
    next.position.copy(current.position);
  } else {
    const visibleHalfHeight = Math.max(0.001, (current.top - current.bottom) / (2 * current.zoom));
    const distance = clamp(
      visibleHalfHeight / Math.tan(THREE.MathUtils.degToRad(CAMERA_FOV / 2)),
      CAMERA_MIN_DISTANCE,
      cameraMaxDistanceOf(state),
    );
    next = new THREE.PerspectiveCamera(CAMERA_FOV, aspect, 0.1, 6000);
    next.position.copy(target).addScaledVector(direction, distance);
  }

  if (next instanceof THREE.OrthographicCamera) {
    const range = orthographicZoomRange(next, cameraMaxDistanceOf(state));
    state.controls.minZoom = range.min;
    state.controls.maxZoom = range.max;
  }
  next.up.copy(current.up);
  next.layers.mask = current.layers.mask;
  next.lookAt(target);
  // The flat view and the normal one look at the same open part of the view (viewCentre.ts).
  applyViewCentre(next, canvas.clientWidth, canvas.clientHeight, cameraRightInset(current));
  fitCameraDepthRange(next, target, cameraSceneSpanOf(state));
  // What rides on the camera (the "Soft light" light, #812, viewportScene.ts) moves to the new one, and the new one
  // takes the old one's place in the scene: left behind, the light stayed frozen where the old camera last looked.
  // The second view's camera is in no scene and carries nothing.
  const parent = current.parent;
  if (parent) {
    while (current.children.length > 0) next.add(current.children[0]);
    parent.remove(current);
    parent.add(next);
  }
  next.updateMatrixWorld();
  state.camera = next;
  state.controls.object = next;
  state.controls.update();
  state.needsRender = true;
}

/** Top and Bottom keep the view's turn, to the nearest quarter (Discussion #1967): the setting under Settings > Appearance, off by default. */
let viewCubeKeepsTurn = false;

/** Takes over the setting "Top and Bottom keep the view's turn" for the 3D view and the second view. */
export function setViewCubeKeepsTurn(keep: boolean) {
  viewCubeKeepsTurn = keep;
}

export function setCameraToViewFace(state: CameraRig, face: ViewCubeFace) {
  if (viewCubeKeepsTurn && (face === "top" || face === "bottom")) {
    setCameraToViewDirection(state, poleDirectionKeepingTurn(face, state.camera.position.clone().sub(state.controls.target)));
    return;
  }
  setCameraToViewDirection(state, viewFaceDirection(face));
}

/** Looks at the orbit target from a unit direction, keeping the distance: a face, an edge or a corner of the view cube. */
export function setCameraToViewDirection(state: CameraRig, direction: THREE.Vector3, animate = true) {
  const offset = state.camera.position.clone().sub(state.controls.target);
  const distance = clamp(offset.length(), CAMERA_MIN_DISTANCE, cameraMaxDistanceOf(state));

  if (animate && !prefersReducedMotion()) {
    // A click on the cube turns the view; the render loop eases the camera there and keeps
    // drawing while it does. A second click starts from wherever the first has got to.
    state.cameraTurn = cameraTurn(offset, direction.clone().normalize().multiplyScalar(distance), performance.now());
    state.needsRender = true;
    return;
  }

  state.cameraTurn = null;
  state.camera.up.set(0, 1, 0);
  state.camera.position.copy(state.controls.target).add(direction.clone().normalize().multiplyScalar(distance));
  state.camera.lookAt(state.controls.target);
  state.camera.updateProjectionMatrix();
  state.controls.update();
  state.needsRender = true;
}

/**
 * Looks straight onto a plane from the side its normal points to, with a point of it in the middle
 * (#1128): a workplane on a face seen square, as the top view shows the base plate. The distance stays.
 */
export function setCameraOntoPlane(state: CameraRig, point: THREE.Vector3, normal: THREE.Vector3, animate = true) {
  if (!pointInSceneReach(point)) return;
  state.focusReach = (state.focusReach?.clone() ?? new THREE.Box3()).expandByPoint(point);
  const offset = state.camera.position.clone().sub(state.controls.target);
  const distance = clamp(offset.length(), CAMERA_MIN_DISTANCE, cameraMaxDistanceOf(state));
  const toOffset = normal.clone().normalize().multiplyScalar(distance);

  if (animate && !prefersReducedMotion()) {
    const now = performance.now();
    state.cameraTurn = { ...cameraTurn(offset, toOffset, now), slide: pivotSlide(state.controls.target, point, now) };
    state.needsRender = true;
    return;
  }

  state.cameraTurn = null;
  state.controls.target.copy(point);
  state.camera.up.set(0, 1, 0);
  state.camera.position.copy(point).add(toOffset);
  state.camera.lookAt(point);
  state.camera.updateProjectionMatrix();
  state.controls.update();
  state.needsRender = true;
}

/** Slides the view so that a point comes to the middle of the screen and becomes the pivot, from the same angle and distance. */
export function panCameraTo(state: CameraRig, point: THREE.Vector3, animate = true) {
  if (!pointInSceneReach(point)) return;
  stopCameraTurn(state);
  // constrainCamera holds the pivot on the plate; a spot beside it may be centred too, as with
  // "Center view" (#352), until the house button takes the allowance back.
  state.focusReach = (state.focusReach?.clone() ?? new THREE.Box3()).expandByPoint(point);
  if (animate && !prefersReducedMotion()) {
    state.cameraTurn = pivotSlide(state.controls.target, point, performance.now());
    state.needsRender = true;
    return;
  }
  state.camera.position.add(point.clone().sub(state.controls.target));
  state.controls.target.copy(point);
  state.controls.update();
  state.needsRender = true;
}

/**
 * Ends a turn of the view cube under way, when another move of the camera takes over. A view held to one side (see
 * viewLock.ts: its turning is off) is first brought the rest of the way there, so a pan or a zoom started during the
 * turn never leaves it held between two sides.
 */
export function stopCameraTurn(state: CameraRig) {
  if (state.cameraTurn && state.controls.enableRotate === false) stepCameraTurn(state, Number.POSITIVE_INFINITY);
  state.cameraTurn = null;
}

/** One frame of the view cube turn or the slide of the pivot, before OrbitControls orients the camera. */
export function stepCameraTurn(state: CameraRig, now: number): boolean {
  const turn = state.cameraTurn;
  if (!turn) return false;
  if ("pivotTo" in turn) {
    // The camera moves as far as the pivot, so the angle and the distance stay exactly as they were.
    const { pivot, done } = pivotSlidePoint(turn, now);
    state.camera.position.add(pivot.clone().sub(state.controls.target));
    state.controls.target.copy(pivot);
    if (done) state.cameraTurn = null;
    return true;
  }
  const { offset, done } = cameraTurnOffset(turn, now);
  if (turn.slide) state.controls.target.copy(pivotSlidePoint(turn.slide, now).pivot);
  state.camera.up.set(0, 1, 0);
  state.camera.position.copy(state.controls.target).add(offset);
  state.camera.lookAt(state.controls.target);
  state.camera.updateProjectionMatrix();
  if (done) state.cameraTurn = null;
  return true;
}

/** Orbits the camera around the controls target for a drag on the view cube. */
export function orbitCameraByDrag(state: CameraRig, dx: number, dy: number) {
  state.cameraTurn = null;
  const offset = orbitOffsetByDrag(state.camera.position.clone().sub(state.controls.target), dx, dy);

  state.camera.up.set(0, 1, 0);
  state.camera.position.copy(state.controls.target).add(offset);
  state.camera.lookAt(state.controls.target);
  state.camera.updateProjectionMatrix();
  state.controls.update();
  state.needsRender = true;
}

export function syncViewCube(state: CameraRig, cube: HTMLDivElement | null) {
  if (!cube) {
    return;
  }

  const { pitch, yaw } = viewCubeAngles(state.camera.position.clone().sub(state.controls.target));
  // Turned past the back, the cube goes on the short way rather than spinning round once (Discussion #2325).
  const shown = viewCubeYawNear(yaw, cube.dataset.yaw === undefined ? undefined : Number(cube.dataset.yaw));
  cube.dataset.yaw = String(shown);
  // Turned over the top by the 3D mouse through 3DxWare, the view is upside down: the cube turns over with it.
  const roll = state.camera.up.y < 0 ? "rotateZ(180deg) " : "";
  cube.style.transform = `${roll}rotateX(${-pitch}deg) rotateY(${-shown}deg)`;
}

/** A zoom step of the buttons or the + and - keys: the flat view enlarges, the normal view moves closer to its pivot. */
export function zoomCameraBy(state: CameraRig, scale: number) {
  stopCameraTurn(state);
  const prevZoom = state.camera.zoom;
  const prevHalfHeight = orthoHalfHeight(state.camera);
  const scaled = zoomDistanceScale(scale);
  const maxDistance = cameraMaxDistanceOf(state);
  if (state.camera instanceof THREE.OrthographicCamera) {
    const range = orthographicZoomRange(state.camera, maxDistance);
    state.camera.zoom = clamp(state.camera.zoom / scaled, range.min, range.max);
  } else {
    const offset = state.camera.position.clone().sub(state.controls.target);
    const direction = offset.lengthSq() > 0 ? offset.clone().normalize() : CAMERA_HOME.clone().sub(CAMERA_TARGET).normalize();
    const distance = clamp(offset.length() * scaled, CAMERA_MIN_DISTANCE, maxDistance);
    state.camera.position.copy(state.controls.target).addScaledVector(direction, distance);
  }
  state.camera.updateProjectionMatrix();
  updateControlsAndNotifyOrtho(state.controls, state.camera, prevZoom, prevHalfHeight);
  state.needsRender = true;
}

/** The box around the bodies with these ids, or null when none of them is drawn. */
export function selectionBounds(state: Pick<ThreeState, "shapeRecords">, ids: readonly string[]) {
  const bounds = new THREE.Box3();
  ids.forEach((id) => {
    const record = state.shapeRecords.get(id);
    if (!record) return;
    // One body past every sensible place does not carry the view off with it: the others are framed.
    const box = new THREE.Box3().expandByObject(record.object);
    if (boxInSceneReach(box)) bounds.union(box);
  });
  return bounds.isEmpty() ? null : bounds;
}

/** The box a design's picture is framed on: every visible body, without one lying far off on its own (Discussion #2622). */
export function pictureBounds(state: Pick<ThreeState, "shapeRecords">, onlyIds?: ReadonlySet<string>) {
  const boxes: THREE.Box3[] = [];
  state.shapeRecords.forEach((record, id) => {
    if (!record.object.visible || (onlyIds && !onlyIds.has(id))) return;
    const box = new THREE.Box3().expandByObject(record.object);
    if (boxInSceneReach(box)) boxes.push(box);
  });
  const framed = picturedBoxes(boxes.map((box) => ({ min: box.min.toArray(), max: box.max.toArray() })));
  if (!framed.length) return null;
  return framed.reduce((bounds, index) => bounds.union(boxes[index]), new THREE.Box3());
}

/**
 * Zooms onto these objects, or onto every visible one when ids are left out, from the side the camera looks
 * from once a turn under way has ended: F for MCP (layerling_saved_view frame), so a picture taken next shows
 * them whole. A face of the view cube keeps the distance, so they stay whole from every side. Returns the box
 * framed, or null when none of them is drawn.
 */
export function frameObjects(state: CameraRig & Pick<ThreeState, "shapeRecords">, ids?: readonly string[]) {
  const chosen = ids?.length ? ids : [...state.shapeRecords.keys()].filter((id) => state.shapeRecords.get(id)?.object.visible);
  const bounds = selectionBounds(state, chosen);
  if (!bounds) return null;
  // A turn to a saved view or onto the workplane in the same call would be cut short, and the
  // camera left at the angle it started from.
  if (state.cameraTurn) stepCameraTurn(state, Number.POSITIVE_INFINITY);
  frameBounds(state, bounds);
  return bounds;
}

const ORIGIN = new THREE.Vector3(0, 0, 0);

function cameraBasisForDirection(direction: THREE.Vector3, cameraUp: THREE.Vector3): CameraFramingBasis {
  const right = new THREE.Vector3();
  const up = new THREE.Vector3();
  const forward = new THREE.Vector3();
  new THREE.Matrix4().lookAt(direction, ORIGIN, cameraUp).extractBasis(right, up, forward);
  return {
    right: [right.x, right.y, right.z],
    up: [up.x, up.y, up.z],
    forward: [forward.x, forward.y, forward.z],
  };
}

/** The shape of the part of the view a box has to fit into: the whole view less what the properties panel covers (viewCentre.ts). */
function framingAspect(state: CameraRig, canvas: HTMLCanvasElement) {
  return Math.max(1, canvas.clientWidth - cameraRightInset(state.camera)) / Math.max(1, canvas.clientHeight);
}

/** Zooms to a box from the side the camera looks from now (F), after finishing any view-cube turn under way. */
export function frameBounds(state: CameraRig, bounds: THREE.Box3) {
  if (!bounds.isEmpty() && !boxInSceneReach(bounds)) return;
  if (state.cameraTurn) stepCameraTurn(state, Number.POSITIVE_INFINITY);
  const prevZoom = state.camera.zoom;
  const prevHalfHeight = orthoHalfHeight(state.camera);
  const center = bounds.getCenter(new THREE.Vector3());
  const boundsSpan = bounds.getSize(new THREE.Vector3()).length();
  const radius = Math.max(boundsSpan / 2, 0.5);
  const canvas = state.renderer.domElement;
  const aspect = framingAspect(state, canvas);
  const offset = state.camera.position.clone().sub(state.controls.target);
  const direction = offset.lengthSq() > 0
    ? offset.clone().normalize()
    : CAMERA_HOME.clone().sub(CAMERA_TARGET).normalize();

  const span = Math.max(cameraSceneSpanOf(state), boundsSpan);
  const maxDistance = Math.max(cameraMaxDistanceOf(state), cameraMaxDistanceForSpan(span));
  state.sceneSpan = span;
  if (typeof state.controls.maxDistance === "number" && maxDistance > state.controls.maxDistance) {
    state.controls.maxDistance = maxDistance;
  }
  if (state.camera instanceof THREE.OrthographicCamera) {
    const halfHeight = Math.max(0.001, (state.camera.top - state.camera.bottom) / 2);
    const zoom = orthographicFramingZoom(radius, halfHeight, aspect);
    const range = orthographicZoomRange(state.camera, maxDistance);
    if (typeof state.controls.minZoom === "number" && range.min < state.controls.minZoom) state.controls.minZoom = range.min;
    if (zoom) state.camera.zoom = clamp(zoom, range.min, range.max);
    state.camera.position.copy(center).add(direction.multiplyScalar(clamp(offset.length(), CAMERA_MIN_DISTANCE, maxDistance)));
  } else {
    const distance = clamp(perspectiveFramingDistance(radius, CAMERA_FOV, aspect), CAMERA_MIN_DISTANCE, maxDistance);
    state.camera.position.copy(center).add(direction.multiplyScalar(distance));
  }

  // constrainCamera keeps the orbit target on the plate on every frame, as far out as this
  // part: one parked beyond the plate edge is centred too, as in Tinkercad (#352). The house
  // button takes the allowance back.
  state.focusReach = bounds.clone();
  state.controls.target.copy(center);
  state.camera.lookAt(center);
  state.camera.updateProjectionMatrix();
  updateControlsAndNotifyOrtho(state.controls, state.camera, prevZoom, prevHalfHeight);
  state.needsRender = true;
}

/**
 * Frames `bounds` against the viewport's real width and height from the camera's current angle (after
 * finishing any view-cube turn under way), so a wide grid of build plates fills a widescreen monitor
 * instead of shrinking inside a bounding sphere fitted to the screen's height.
 */
export function frameBoundsToView(state: CameraRig, bounds: THREE.Box3) {
  if (!bounds.isEmpty() && !boxInSceneReach(bounds)) return;
  if (state.cameraTurn) stepCameraTurn(state, Number.POSITIVE_INFINITY);
  const prevZoom = state.camera.zoom;
  const prevHalfHeight = orthoHalfHeight(state.camera);
  const center = bounds.getCenter(new THREE.Vector3());
  const size = bounds.getSize(new THREE.Vector3());
  const halfExtents: [number, number, number] = size.x <= 0 && size.y <= 0 && size.z <= 0
    ? [0.5, 0.5, 0.5]
    : [Math.max(0, size.x / 2), Math.max(0, size.y / 2), Math.max(0, size.z / 2)];
  const canvas = state.renderer.domElement;
  const aspect = framingAspect(state, canvas);
  const offset = state.camera.position.clone().sub(state.controls.target);
  const direction = offset.lengthSq() > 0
    ? offset.clone().normalize()
    : CAMERA_HOME.clone().sub(CAMERA_TARGET).normalize();
  const basis = cameraBasisForDirection(direction, state.camera.up);

  const span = Math.max(cameraSceneSpanOf(state), size.length());
  const maxDistance = Math.max(cameraMaxDistanceOf(state), cameraMaxDistanceForSpan(span));
  state.sceneSpan = span;
  if (typeof state.controls.maxDistance === "number" && maxDistance > state.controls.maxDistance) {
    state.controls.maxDistance = maxDistance;
  }
  if (state.camera instanceof THREE.OrthographicCamera) {
    const halfHeight = Math.max(0.001, (state.camera.top - state.camera.bottom) / 2);
    const zoom = orthographicBoxFramingZoom(halfExtents, basis, halfHeight, aspect);
    const range = orthographicZoomRange(state.camera, maxDistance);
    if (typeof state.controls.minZoom === "number" && range.min < state.controls.minZoom) state.controls.minZoom = range.min;
    if (zoom) state.camera.zoom = clamp(zoom, range.min, range.max);
    state.camera.position.copy(center).add(direction.multiplyScalar(clamp(offset.length(), CAMERA_MIN_DISTANCE, maxDistance)));
  } else {
    const distance = clamp(perspectiveBoxFramingDistance(halfExtents, basis, CAMERA_FOV, aspect), CAMERA_MIN_DISTANCE, maxDistance);
    state.camera.position.copy(center).add(direction.multiplyScalar(distance));
  }

  state.focusReach = bounds.clone();
  state.controls.target.copy(center);
  state.camera.lookAt(center);
  state.camera.updateProjectionMatrix();
  updateControlsAndNotifyOrtho(state.controls, state.camera, prevZoom, prevHalfHeight);
  state.needsRender = true;
}
