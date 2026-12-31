import * as THREE from "three";
import { useCallback, useEffect, useRef, type RefObject } from "react";
import { CAMERA_FOV, cameraMaxDistanceOf, cameraSceneSpanOf, fitCameraDepthRange, orthoHalfHeight, orthographicZoomRange, syncViewCube, toggleCameraProjection, updateControlsAndNotifyOrtho, updateOrthographicFrustum, type CameraRig } from "@/components/workplane/cameraRig";
import { cameraBeforeLayerView } from "@/components/workplane/LayerViewOverlay";
import type { ThreeState } from "@/components/workplane/ViewportOverlays";
import { isDesignViewSuppressed } from "@/lib/designStorageCleanup";
import { readDesignView, readSavedViews, SAVED_VIEW_KEYS, writeDesignView, writeSavedViews, type DesignView } from "@/lib/designView";
import { t } from "@/lib/i18n";

/**
 * Where the camera of the 3D view looks, as a view that can be kept and brought back: the view a
 * design was left in (#220), the one it had before a sketch opened (#150), and the four views saved
 * under the keys 7, 8, 9 and 0. The second view's window saves and brings back those four too.
 */

/** Where the camera looked, per design, while the view was taken down for a sketch (#150). */
const MAX_REMEMBERED_CAMERA_VIEWS = 64;
const rememberedCameraViews = new Map<string, DesignView>();

/** The view is taken down while a sketch is open; it comes back looking where it looked (#150). */
export function rememberCameraView(projectId: string | null | undefined, state: ThreeState) {
  if (isDesignViewSuppressed(projectId)) {
    if (projectId) rememberedCameraViews.delete(projectId);
    return;
  }
  const key = projectId ?? "";
  rememberedCameraViews.delete(key);
  rememberedCameraViews.set(key, viewToKeep(state));
  while (rememberedCameraViews.size > MAX_REMEMBERED_CAMERA_VIEWS) {
    rememberedCameraViews.delete(rememberedCameraViews.keys().next().value!);
  }
}

function cameraViewOf(state: CameraRig): DesignView {
  return {
    orthographic: state.camera instanceof THREE.OrthographicCamera,
    position: state.camera.position.toArray() as [number, number, number],
    target: state.controls.target.toArray() as [number, number, number],
    up: state.camera.up.toArray() as [number, number, number],
    zoom: state.camera.zoom,
  };
}

/**
 * The view a design is left in. The layer view brings the camera to its findings and puts it back when it closes: a
 * design left while it is open keeps the view from before it, as it opens without the layer view.
 */
export function viewToKeep(state: ThreeState): DesignView {
  const before = cameraBeforeLayerView(state);
  if (!before) return cameraViewOf(state);
  return {
    orthographic: before.halfHeight !== null,
    position: before.position.toArray(),
    target: before.target.toArray(),
    up: before.up.toArray(),
    zoom: before.zoom,
  };
}

function applyCameraView(state: CameraRig, view: DesignView) {
  const prevZoom = state.camera.zoom;
  const prevHalfHeight = orthoHalfHeight(state.camera);
  state.cameraTurn = null;
  state.camera.up.fromArray(view.up);
  state.camera.position.fromArray(view.position);
  state.controls.target.fromArray(view.target);
  if (state.camera instanceof THREE.OrthographicCamera) {
    const distance = state.camera.position.distanceTo(state.controls.target);
    const halfHeight = Math.max(0.001, distance * Math.tan(THREE.MathUtils.degToRad(CAMERA_FOV / 2)));
    const canvas = state.renderer.domElement;
    updateOrthographicFrustum(state.camera, canvas.clientWidth / Math.max(1, canvas.clientHeight), halfHeight);
    const range = orthographicZoomRange(state.camera, cameraMaxDistanceOf(state));
    state.controls.minZoom = range.min;
    state.controls.maxZoom = range.max;
  }
  state.camera.zoom = view.zoom;
  state.camera.lookAt(state.controls.target);
  state.camera.updateProjectionMatrix();
  fitCameraDepthRange(state.camera, state.controls.target, cameraSceneSpanOf(state));
  // A flat view that differs in its zoom alone is told of too, or the section and the second view stay behind.
  updateControlsAndNotifyOrtho(state.controls, state.camera, prevZoom, prevHalfHeight);
  state.needsRender = true;
}

/** Turns a camera to a kept view, switching between the flat and the normal view where they differ. */
function showCameraView(state: CameraRig, view: DesignView) {
  if ((state.camera instanceof THREE.OrthographicCamera) !== view.orthographic) toggleCameraProjection(state);
  applyCameraView(state, view);
}

/**
 * Shift+7, 8, 9 or 0, in the 3D view or the second view: the view of that window's camera as it is
 * now - turn, pan, zoom and projection - goes into the design's slot. Returns the message saying so.
 */
export function saveViewInSlot(projectId: string | null | undefined, state: CameraRig, slot: number) {
  const views = readSavedViews(projectId);
  views[slot] = cameraViewOf(state);
  writeSavedViews(projectId, views);
  return t("camera.viewSaved", { key: SAVED_VIEW_KEYS[slot] });
}

/**
 * 7, 8, 9 or 0, in either window: that window's camera goes to the view saved there. Returns null when
 * it did, or, for an empty slot, the message that says how to fill it.
 */
export function showViewInSlot(projectId: string | null | undefined, state: CameraRig, slot: number) {
  const view = readSavedViews(projectId)[slot];
  if (!view) return t("camera.savedViewEmpty", { key: SAVED_VIEW_KEYS[slot] });
  showCameraView(state, view);
  return null;
}

type DesignViewOptions = {
  threeRef: RefObject<ThreeState | null>;
  projectIdRef: RefObject<string | null | undefined>;
  viewCubeRef: RefObject<HTMLDivElement | null>;
  /** Set once the design's own view is on screen, so the projection preference leaves it alone. */
  designViewRestoredRef: RefObject<boolean>;
  orthographicView: boolean;
  setOrthographicView: (orthographic: boolean) => void;
  onNotice?: (message: string) => void;
  /** Called before the camera turns to a kept view: the 3D view lets a view held to one side go (viewLock.ts). */
  onShowView?: () => void;
};

/**
 * Keeps the view of the design on screen: it opens the way it was left, and Shift+7, 8, 9 or 0
 * saves the view that the key alone brings back. The viewport's other effects that touch the camera
 * must come before this hook, as they did when its effects stood in the viewport.
 */
export function useDesignViews(options: DesignViewOptions) {
  const optionsRef = useRef(options);
  optionsRef.current = options;
  const readyRef = useRef(false);

  const showView = useCallback((state: ThreeState, view: DesignView) => {
    const { viewCubeRef, setOrthographicView, onShowView } = optionsRef.current;
    onShowView?.();
    showCameraView(state, view);
    syncViewCube(state, viewCubeRef.current);
    setOrthographicView(state.camera instanceof THREE.OrthographicCamera);
  }, []);

  // Back from the sketch view: the camera looks where it looked before (#150). A design opens the
  // way it was left, too: its view is kept in the browser and in a saved file (#220).
  useEffect(() => {
    const { threeRef, projectIdRef, designViewRestoredRef } = optionsRef.current;
    const state = threeRef.current;
    const key = projectIdRef.current ?? "";
    const view = rememberedCameraViews.get(key) ?? readDesignView(projectIdRef.current);
    rememberedCameraViews.delete(key);
    if (state && view) {
      showView(state, view);
      designViewRestoredRef.current = true;
    }
    // Only now may the camera's own movements be written down: before, the standard view
    // the viewport starts in would overwrite the one the design was left in.
    readyRef.current = true;
    if (!state) return;
    let timer = 0;
    const save = () => {
      window.clearTimeout(timer);
      const id = projectIdRef.current;
      if (isDesignViewSuppressed(id)) {
        if (id) rememberedCameraViews.delete(id);
        return;
      }
      writeDesignView(id, viewToKeep(state));
    };
    const saveSoon = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(save, 500);
    };
    const saveWhenHidden = () => {
      if (document.visibilityState === "hidden") save();
    };
    state.controls.addEventListener("change", saveSoon);
    window.addEventListener("pagehide", save);
    document.addEventListener("visibilitychange", saveWhenHidden);
    return () => {
      state.controls.removeEventListener("change", saveSoon);
      window.removeEventListener("pagehide", save);
      document.removeEventListener("visibilitychange", saveWhenHidden);
      window.clearTimeout(timer);
      // The viewport is taken down when the design is left (or a sketch opens): its view stays.
      save();
    };
  }, [showView]);

  // The projection switch moves no control, so it asks for the view to be kept itself.
  useEffect(() => {
    if (!readyRef.current) return;
    const state = optionsRef.current.threeRef.current;
    const id = optionsRef.current.projectIdRef.current;
    if (state && !isDesignViewSuppressed(id)) writeDesignView(id, viewToKeep(state));
  }, [options.orthographicView]);

  /** Shift+7, 8, 9 or 0: the view as it is now - turn, pan, zoom and projection - goes into the slot. */
  const saveView = useCallback((slot: number) => {
    const { threeRef, projectIdRef, onNotice } = optionsRef.current;
    const state = threeRef.current;
    if (!state) return false;
    onNotice?.(saveViewInSlot(projectIdRef.current, state, slot));
    return true;
  }, []);

  /** 7, 8, 9 or 0: back to the view saved there; an empty slot says how to fill it. */
  const showSavedView = useCallback((slot: number) => {
    const { threeRef, projectIdRef, onNotice } = optionsRef.current;
    const state = threeRef.current;
    if (!state) return false;
    const view = readSavedViews(projectIdRef.current)[slot];
    if (view) showView(state, view);
    else onNotice?.(t("camera.savedViewEmpty", { key: SAVED_VIEW_KEYS[slot] }));
    return Boolean(view);
  }, [showView]);

  return { saveView, showSavedView };
}
