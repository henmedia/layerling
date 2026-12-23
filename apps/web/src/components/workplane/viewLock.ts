import * as THREE from "three";
import { CAMERA_FOV, cameraMaxDistanceOf, orthoHalfHeight, orthographicZoomRange, setCameraToViewFace, stepCameraTurn, toggleCameraProjection, updateControlsAndNotifyOrtho, updateOrthographicFrustum, type CameraRig } from "@/components/workplane/cameraRig";
import type { DesignView } from "@/lib/designView";
import type { ViewCubeFace } from "@/lib/viewCubeDrag";
import { cameraTurn, pivotSlide, prefersReducedMotion } from "@/lib/viewCubeTransition";

/**
 * A view button - a face of the view cube, or the keys 1 to 6 - holds the view to its side, for lining parts up: the
 * view no longer turns, while panning and zooming still work. The side is shown flat (orthographic), so it is seen
 * straight on. Esc, the lock badge or the same button again go back to the view from before; the house button, a
 * corner or edge of the cube, a drag on it or the arrow keys let go where the view is.
 */
export type HeldView = {
  /** The side the view is held to. */
  face: ViewCubeFace;
  /** The view from before the hold, which going back returns to. */
  before: DesignView;
  /** Whether the hold switched the flat view on, so letting go switches the normal view back. Off once the projection is switched by hand. */
  flattened: boolean;
};

function viewOf(state: CameraRig): DesignView {
  return {
    orthographic: state.camera instanceof THREE.OrthographicCamera,
    position: state.camera.position.toArray() as [number, number, number],
    target: state.controls.target.toArray() as [number, number, number],
    up: state.camera.up.toArray() as [number, number, number],
    zoom: state.camera.zoom,
  };
}

/**
 * Holds the view to `face`, turning there as a click on the cube does. A view already held moves on to the new side
 * and keeps the view from before the first hold.
 */
export function holdView(state: CameraRig, held: HeldView | null, face: ViewCubeFace): HeldView {
  // The view to go back to is where a turn under way was heading, not a point halfway.
  if (!held && state.cameraTurn) stepCameraTurn(state, Number.POSITIVE_INFINITY);
  const before = held?.before ?? viewOf(state);
  let flattened = held?.flattened ?? false;
  if (state.camera instanceof THREE.PerspectiveCamera) {
    // Flattened before the turn: switching the projection ends a turn under way.
    toggleCameraProjection(state);
    flattened = true;
  }
  state.controls.enableRotate = false;
  setCameraToViewFace(state, face);
  return { face, before, flattened };
}

/** Lets a held view go where it is now: it turns again, in the normal view if the hold had flattened it. */
export function letGoOfView(state: CameraRig, held: HeldView | null) {
  if (held?.flattened && state.camera instanceof THREE.OrthographicCamera) toggleCameraProjection(state);
  state.controls.enableRotate = true;
}

/** Lets a held view go and turns back to the view from before the hold, as it was: its pivot, distance, zoom and projection. */
export function goBackFromHeldView(state: CameraRig, held: HeldView) {
  if (state.cameraTurn) stepCameraTurn(state, Number.POSITIVE_INFINITY);
  state.controls.enableRotate = true;
  const { before } = held;
  if ((state.camera instanceof THREE.OrthographicCamera) !== before.orthographic) toggleCameraProjection(state);
  const prevZoom = state.camera.zoom;
  const prevHalfHeight = orthoHalfHeight(state.camera);
  const target = new THREE.Vector3().fromArray(before.target);
  const position = new THREE.Vector3().fromArray(before.position);
  if (state.camera instanceof THREE.OrthographicCamera) {
    const distance = position.distanceTo(target);
    const halfHeight = Math.max(0.001, distance * Math.tan(THREE.MathUtils.degToRad(CAMERA_FOV / 2)));
    const canvas = state.renderer.domElement;
    updateOrthographicFrustum(state.camera, canvas.clientWidth / Math.max(1, canvas.clientHeight), halfHeight);
    const range = orthographicZoomRange(state.camera, cameraMaxDistanceOf(state));
    state.controls.minZoom = range.min;
    state.controls.maxZoom = range.max;
  }
  state.camera.zoom = before.zoom;
  state.camera.updateProjectionMatrix();
  if (!prefersReducedMotion() && before.up[1] > 0.999) {
    // Back the way a click on the cube turns: the pivot slides along, and the distance eases to the one from before.
    const now = performance.now();
    const turn = cameraTurn(state.camera.position.clone().sub(state.controls.target), position.clone().sub(target), now);
    turn.to.radius = position.distanceTo(target);
    turn.slide = pivotSlide(state.controls.target, target, now);
    state.cameraTurn = turn;
  } else {
    state.cameraTurn = null;
    state.camera.up.fromArray(before.up);
    state.camera.position.copy(position);
    state.controls.target.copy(target);
    state.camera.lookAt(target);
    state.camera.updateProjectionMatrix();
  }
  // The zoom is back at once, also where the view turns back slowly: told of even if it is all that differs.
  updateControlsAndNotifyOrtho(state.controls, state.camera, prevZoom, prevHalfHeight);
  state.needsRender = true;
}
