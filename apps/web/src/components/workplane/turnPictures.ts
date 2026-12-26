import * as THREE from "three";
import { cameraSceneSpanOf, fitCameraDepthRange, pictureBounds } from "@/components/workplane/cameraRig";
import { renderFrame } from "@/components/workplane/renderFrame";
import { applySectionClipping, overhangUniforms, RENDER_LAYER_PREVIEWS, withColorPreviewSuspended } from "@/components/workplane/viewportShapeObjects";
import { RENDER_LAYER_HELPERS, type ThreeState } from "@/components/workplane/ViewportOverlays";
import { turnPictureSize, type TurnPictures } from "@/lib/turnRecording";

/** Takes the handles, the frames, the guides and (unless `plate`) the workplane out of the view; returns what brings them back. */
export function hideViewAids(state: ThreeState, camera: THREE.Camera, plate: boolean) {
  const helpers: Array<THREE.Object3D | null> = [
    state.workplanePreviewLayer,
    state.layFlatHoverLayer ?? null,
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
    plate ? null : state.workplaneLayer,
  ];
  const hidden = helpers.filter((object): object is THREE.Object3D => Boolean(object?.visible));
  hidden.forEach((object) => { object.visible = false; });
  // Helpers and tool previews drawn straight into the scene sit on the helper and preview layers.
  const helpersWereOn = camera.layers.isEnabled(RENDER_LAYER_HELPERS);
  const previewsWereOn = camera.layers.isEnabled(RENDER_LAYER_PREVIEWS);
  camera.layers.disable(RENDER_LAYER_HELPERS);
  camera.layers.disable(RENDER_LAYER_PREVIEWS);
  return () => {
    hidden.forEach((object) => { object.visible = true; });
    if (helpersWereOn) camera.layers.enable(RENDER_LAYER_HELPERS);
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
  if (cut) applySectionClipping(state, null);
  state.renderer.clippingPlanes = [];
  overhangUniforms.uOverhangOn.value = 0;
  if (cutFace) cutFace.visible = false;
  return () => {
    if (cutFace) cutFace.visible = true;
    overhangUniforms.uOverhangOn.value = overhangs;
    state.renderer.clippingPlanes = lowerCut;
    if (cut) applySectionClipping(state, cut);
    showAids();
    state.needsRender = true;
  };
}

/** The drawn target as picture rows from the top; WebGL counts them from the bottom. `pixels` is room to read into. */
export function readTargetUpright(renderer: THREE.WebGLRenderer, target: THREE.WebGLRenderTarget, pixels: Uint8Array, out: Uint8ClampedArray) {
  const { width, height } = target;
  renderer.readRenderTargetPixels(target, 0, 0, width, height, pixels);
  const row = width * 4;
  for (let y = 0; y < height; y += 1) out.set(pixels.subarray((height - 1 - y) * row, (height - y) * row), y * row);
}

/**
 * The pictures of one turn round the model (Discussion #3031), as the presentation shows it: from the angle and distance
 * the view has now, round the middle of `onlyIds` (the current build plate's parts) or of everything drawn. Drawn with a
 * camera of its own into a picture of its own, so neither the screen nor a hand on the view has a part in it.
 * Null while there is nothing to show.
 */
export function openTurnPictures(state: ThreeState, side: number, onlyIds?: readonly string[]): TurnPictures | null {
  const bounds = (onlyIds?.length ? pictureBounds(state, new Set(onlyIds)) : null) ?? pictureBounds(state);
  const view = state.renderer.domElement;
  if (!bounds || view.clientWidth < 2 || view.clientHeight < 2) return null;
  const { width, height } = turnPictureSize(view.clientWidth, view.clientHeight, side);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d", { alpha: false });
  if (!context) return null;
  const image = context.createImageData(width, height);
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
      const showAids = hideViewAids(state, camera, false);
      try {
        camera.add(head, head.target);
        state.scene.add(camera);
        camera.updateMatrixWorld();
        state.renderer.setRenderTarget(target);
        renderFrame({ renderer: state.renderer, scene: state.scene, camera, shapeLayer: state.shapeLayer, shapeRecords: state.shapeRecords, sectionPlane: state.sectionPlane });
        readTargetUpright(state.renderer, target, pixels, image.data);
      } finally {
        state.renderer.setRenderTarget(targetBefore);
        state.scene.remove(camera);
        if (lightHome) lightHome.add(head, head.target);
        else camera.remove(head, head.target);
        showAids();
        state.needsRender = true;
      }
      context.putImageData(image, 0, 0);
      return image;
    });
  };
  return { width, height, canvas, draw, close: () => target.dispose() };
}
