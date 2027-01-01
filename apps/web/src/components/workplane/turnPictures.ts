import * as THREE from "three";
import { cameraSceneSpanOf, fitCameraDepthRange, pictureBounds } from "@/components/workplane/cameraRig";
import { withPartsApart } from "@/components/workplane/partsApart";
import { renderFrame } from "@/components/workplane/renderFrame";
import { withLensCentred } from "@/components/workplane/viewCentre";
import { applySectionClipping, overhangUniforms, RENDER_LAYER_MODIFIERS, RENDER_LAYER_PREVIEWS, tagsShownTurnedNow, turnTagsShown, withColorPreviewSuspended } from "@/components/workplane/viewportShapeObjects";
import { RENDER_LAYER_HELPERS, type ThreeState } from "@/components/workplane/ViewportOverlays";
import { layPresentationText, presentationTextPicture } from "@/lib/presentationTextDrawing";
import type { PresentationText } from "@/lib/presentationText";
import { turnPictureSize, type TurnPictures } from "@/lib/turnRecording";

/** Takes the handles, the frames, the guides and (unless `plate`) the workplane out of the view; returns what brings them back. */
export function hideViewAids(state: ThreeState, camera: THREE.Camera, plate: boolean) {
  const helpers: Array<THREE.Object3D | null> = [
    state.workplanePreviewLayer,
    state.layFlatHoverLayer ?? null,
    state.paintFillLayer ?? null,
    state.paintFillDragLayer ?? null,
    state.paintGuideLayer ?? null,
    state.paintMirrorPointerLayer ?? null,
    state.bentTubeSegmentLayer ?? null,
    state.cadFaceLayer ?? null,
    state.flushHatchLayer,
    state.helperLayer,
    state.splitLayer ?? null,
    state.transformGuideLayer,
    state.moveDimensionLayer,
    state.originDimensionLayer,
    state.cornerRulerLayer,
    state.modifierLayer,
    state.sectionPlaneHelper,
    state.scene.getObjectByName("FaceMarks") ?? null,
    state.scene.getObjectByName("HeightSnapGuides") ?? null,
    state.scene.getObjectByName("ObjectSnapGuides") ?? null,
    state.scene.getObjectByName("ObjectSnapPanes") ?? null,
    plate ? null : state.workplaneLayer,
  ];
  const hidden = helpers.filter((object): object is THREE.Object3D => Boolean(object?.visible));
  hidden.forEach((object) => { object.visible = false; });
  // Helpers and tool previews drawn straight into the scene sit on the helper, modifier, and preview layers.
  const helpersWereOn = camera.layers.isEnabled(RENDER_LAYER_HELPERS);
  const modifiersWereOn = camera.layers.isEnabled(RENDER_LAYER_MODIFIERS);
  const previewsWereOn = camera.layers.isEnabled(RENDER_LAYER_PREVIEWS);
  camera.layers.disable(RENDER_LAYER_HELPERS);
  camera.layers.disable(RENDER_LAYER_MODIFIERS);
  camera.layers.disable(RENDER_LAYER_PREVIEWS);
  return () => {
    hidden.forEach((object) => { object.visible = true; });
    if (helpersWereOn) camera.layers.enable(RENDER_LAYER_HELPERS);
    if (modifiersWereOn) camera.layers.enable(RENDER_LAYER_MODIFIERS);
    if (previewsWereOn) camera.layers.enable(RENDER_LAYER_PREVIEWS);
  };
}

/**
 * For the design's own picture (its card, the server copy, the one in its file): the bodies whole and by themselves. The
 * cut of the section view or the layer view with its face, the aids and the overhang stripes are only ways to look at
 * it, and go; returns what brings them all back. Pictures asked for on purpose show the view as it stands.
 */
export function showWholeDesign(state: ThreeState) {
  const cut = state.sectionPlane;
  const lowerCut = state.renderer.clippingPlanes;
  const overhangs = overhangUniforms.uOverhangOn.value;
  const cutFace = state.sectionCapGroup?.visible ? state.sectionCapGroup : null;
  const showAids = hideViewAids(state, state.camera, true);
  let cutCleared = false;
  let lowerCutCleared = false;
  const restore = () => {
    try {
      if (cutFace) cutFace.visible = true;
      overhangUniforms.uOverhangOn.value = overhangs;
      try {
        if (cutCleared) applySectionClipping(state, cut);
      } finally {
        if (lowerCutCleared) state.renderer.clippingPlanes = lowerCut;
      }
    } finally {
      showAids();
      state.needsRender = true;
    }
  };
  try {
    if (cut) {
      cutCleared = true;
      applySectionClipping(state, null);
    }
    lowerCutCleared = true;
    state.renderer.clippingPlanes = [];
    overhangUniforms.uOverhangOn.value = 0;
    if (cutFace) cutFace.visible = false;
  } catch (error) {
    try {
      restore();
    } catch {
      // View aids are back via restore's own finally; rethrow the original error.
    }
    throw error;
  }
  return restore;
}

/** The drawn target as picture rows from the top; WebGL counts them from the bottom. `pixels` is room to read into. */
export function readTargetUpright(renderer: THREE.WebGLRenderer, target: THREE.WebGLRenderTarget, pixels: Uint8Array, out: Uint8ClampedArray) {
  const { width, height } = target;
  renderer.readRenderTargetPixels(target, 0, 0, width, height, pixels);
  const row = width * 4;
  for (let y = 0; y < height; y += 1) out.set(pixels.subarray((height - 1 - y) * row, (height - y) * row), y * row);
}

/**
 * A clean picture of the view, as posted to a forum: only the bodies, optionally with the build plate,
 * without handles, selection frames or guides, and optionally without a background. Drawn into its own
 * higher-resolution target so the screen stays untouched.
 */
export function captureCleanImage(
  state: ThreeState,
  { plate = true, transparent = false, scale = 2 }: { plate?: boolean; transparent?: boolean; scale?: number } = {},
): string {
  const canvas = state.renderer.domElement;
  const cssWidth = Math.max(1, canvas.clientWidth);
  const cssHeight = Math.max(1, canvas.clientHeight);
  const factor = Math.max(0.25, Math.min(scale, 4096 / Math.max(cssWidth, cssHeight)));
  const width = Math.round(cssWidth * factor);
  const height = Math.round(cssHeight * factor);
  state.needsRender = true;
  return withLensCentred(state.camera, canvas.clientWidth, canvas.clientHeight, () => withColorPreviewSuspended(state, () => {
    const target = new THREE.WebGLRenderTarget(width, height, { samples: 4, stencilBuffer: true });
    target.texture.colorSpace = THREE.SRGBColorSpace;
    const background = state.scene.background;
    let savedClear: { color: THREE.Color; alpha: number } | null = null;
    let showAids: (() => void) | null = null;
    let targetBound = false;
    try {
      showAids = hideViewAids(state, state.camera, plate);
      if (transparent) {
        const color = state.renderer.getClearColor(new THREE.Color());
        const alpha = state.renderer.getClearAlpha();
        state.scene.background = null;
        state.renderer.setClearColor(0x000000, 0);
        savedClear = { color, alpha };
      }
      fitCameraDepthRange(state.camera, state.controls.target, cameraSceneSpanOf(state));
      state.camera.updateMatrixWorld();
      targetBound = true;
      state.renderer.setRenderTarget(target);
      withPartsApart(state, () => renderFrame(state));
      const pixels = new Uint8Array(width * height * 4);
      const out = document.createElement("canvas");
      out.width = width;
      out.height = height;
      const context = out.getContext("2d");
      if (!context) return "";
      const image = context.createImageData(width, height);
      readTargetUpright(state.renderer, target, pixels, image.data);
      // Blended over nothing, a see-through pixel (the plate, a smoothed
      // edge) comes back with its colour already multiplied by its alpha -
      // darker. A PNG wants the colour itself.
      if (transparent) {
        const data = image.data;
        for (let index = 0; index < data.length; index += 4) {
          const alpha = data[index + 3];
          if (alpha === 0 || alpha === 255) continue;
          data[index] = Math.min(255, Math.round(data[index] * 255 / alpha));
          data[index + 1] = Math.min(255, Math.round(data[index + 1] * 255 / alpha));
          data[index + 2] = Math.min(255, Math.round(data[index + 2] * 255 / alpha));
        }
      }
      context.putImageData(image, 0, 0);
      return out.toDataURL("image/png");
    } finally {
      showAids?.();
      state.scene.background = background;
      state.needsRender = true;
      try {
        if (targetBound) state.renderer.setRenderTarget(null);
      } finally {
        try {
          if (savedClear) state.renderer.setClearColor(savedClear.color, savedClear.alpha);
        } finally {
          target.dispose();
        }
      }
    }
  }));
}

/** Runs `fn` with every name tag as it is; one turned over to show its back is turned again afterwards. */
function withoutFlippedTags<T>(state: ThreeState, fn: () => T): T {
  const turned = tagsShownTurnedNow();
  if (!turned.length) return fn();
  turnTagsShown(state, []);
  try {
    return fn();
  } finally {
    turnTagsShown(state, turned);
  }
}

/**
 * The pictures of one turn round the model (Discussion #3031), as the presentation shows it: from the angle and distance
 * the view has now, round the middle of `onlyIds` (the current build plate's parts) or of everything drawn. Drawn with a
 * camera of its own into a picture of its own, so neither the screen nor a hand on the view has a part in it.
 * `text` stands in its corner in every picture (Discussion #3173). Null while there is nothing to show.
 */
export function openTurnPictures(state: ThreeState, side: number, onlyIds?: readonly string[], text?: PresentationText): TurnPictures | null {
  // Tags turned back first: that sets them down anew, where they stand together.
  const bounds = withoutFlippedTags(state, () => withPartsApart(state, () => (onlyIds?.length ? pictureBounds(state, new Set(onlyIds)) : null) ?? pictureBounds(state)));
  // The parts stay for the whole film as they are now, also when the slider is moved while it is being made.
  const apart = state.partsApart ? { ...state.partsApart } : null;
  const view = state.renderer.domElement;
  if (!bounds || view.clientWidth < 2 || view.clientHeight < 2) return null;
  const { width, height } = turnPictureSize(view.clientWidth, view.clientHeight, side);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d", { alpha: false });
  if (!context) return null;
  const image = context.createImageData(width, height);
  // Drawn once and laid over the pixels themselves: the GIF is made of these, the video of the canvas.
  const label = text ? presentationTextPicture(text, width, height) : null;
  const pixels = new Uint8Array(width * height * 4);
  const target = new THREE.WebGLRenderTarget(width, height, { samples: 4, stencilBuffer: true });
  target.texture.colorSpace = THREE.SRGBColorSpace;

  // Without its children: the light in it is lent for each picture below.
  const camera = state.camera instanceof THREE.PerspectiveCamera
    ? new THREE.PerspectiveCamera().copy(state.camera, false)
    : new THREE.OrthographicCamera().copy(state.camera, false);
  // The lens in the middle: no panel lies over the film (viewCentre.ts).
  camera.userData = {};
  if (camera.view) camera.clearViewOffset();
  if (camera instanceof THREE.PerspectiveCamera) {
    camera.aspect = width / height;
  } else {
    const halfWidth = ((camera.top - camera.bottom) / 2) * (width / height);
    camera.left = -halfWidth;
    camera.right = halfWidth;
  }
  camera.updateProjectionMatrix();
  const middle = bounds.getCenter(new THREE.Vector3());
  const offset = state.camera.position.clone().sub(state.controls.target);
  // Straight from above or below there is no side to look from: a hair off, as the turntable does.
  const start = new THREE.Spherical().setFromVector3(offset);
  start.phi = THREE.MathUtils.clamp(start.phi, 1e-3, Math.PI - 1e-3);
  camera.up.set(0, 1, 0);
  // One background for the whole film, also when another colour is chosen while it is being made (Discussion #3092).
  const background = state.scene.background;

  const draw = (degrees: number) => {
    if (state.renderer.getContext().isContextLost()) throw new Error("The graphics card lost the view");
    return withColorPreviewSuspended(state, () => {
      camera.position.setFromSphericalCoords(start.radius, start.phi, start.theta + THREE.MathUtils.degToRad(degrees)).add(middle);
      camera.lookAt(middle);
      fitCameraDepthRange(camera, middle, cameraSceneSpanOf(state));
      // "Soft light" sits in the view's camera and shines where it looks: for the picture it moves into this one.
      const { head } = state.lights;
      const lightHome = head.parent;
      const targetBefore = state.renderer.getRenderTarget();
      let showAids: (() => void) | null = null;
      let targetBound = false;
      const backgroundBefore = state.scene.background;
      try {
        state.scene.background = background;
        showAids = hideViewAids(state, camera, false);
        camera.add(head, head.target);
        state.scene.add(camera);
        camera.updateMatrixWorld();
        targetBound = true;
        state.renderer.setRenderTarget(target);
        withoutFlippedTags(state, () => withPartsApart(state, () => {
          renderFrame({ renderer: state.renderer, scene: state.scene, camera, shapeLayer: state.shapeLayer, shapeRecords: state.shapeRecords, sectionPlane: state.sectionPlane });
          readTargetUpright(state.renderer, target, pixels, image.data);
        }, apart));
      } finally {
        state.scene.background = backgroundBefore;
        state.scene.remove(camera);
        if (lightHome) lightHome.add(head, head.target);
        else camera.remove(head, head.target);
        showAids?.();
        state.needsRender = true;
        if (targetBound) state.renderer.setRenderTarget(targetBefore);
      }
      if (label) layPresentationText(image, label);
      context.putImageData(image, 0, 0);
      return image;
    });
  };
  return {
    width,
    height,
    canvas,
    draw,
    close: () => {
      target.dispose();
      canvas.width = 0;
      canvas.height = 0;
    },
  };
}
