"use client";

import { sectionPointFromFrame, sectionPointToFrame, type SectionPlaneSettings } from "@/lib/sectionView";
import * as THREE from "three";
import { unwatchCachedGeometries, watchCachedGeometries } from "@/lib/cachedGeometryRelease";
import { installSafariBufferUploads } from "@/lib/safariBufferUploads";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { cameraButtonsFor, guardOrbitCameraDrags, installDragZoom, leftButtonCameraAction } from "@/lib/cameraMouseButtons";
import { LineMaterial } from "three/examples/jsm/lines/LineMaterial.js";
import { type AppThemePalette, type ResolvedAppTheme } from "@/lib/appTheme";
import type { ModelSplitPlane } from "@/lib/modelSplit";
import { planeCrossingSegments } from "@/lib/splitCutLine";
import { askWheelMode, pinchWheelDelta, wheelZoomDelta } from "@/lib/wheelZoom";
import { CAMERA_FOV, CAMERA_MAX_DISTANCE, CAMERA_MIN_DISTANCE, CAMERA_TARGET, applyCameraReach, cameraMaxDistanceOf, reportSoundMovesOnly, sceneReachSpan, stopCameraTurn, updateCameraViewport } from "@/components/workplane/cameraRig";
import { horizontalPlacementWorkplane, placementWorkplaneIsBase, placementWorkplaneLiesOnBase, placementWorkplaneQuaternion, type PlacementWorkplane } from "@/lib/placementWorkplane";
import { printerPresetById } from "@/lib/printBed";
import { nozzleStrips, type NozzleStrip } from "@/lib/nozzleAreas";
import { t } from "@/lib/i18n";
import { thinPlateFromBelow } from "./renderFrame";
import { firstPlateCornerLabel, plateCenterX, plateCenterZ, plateCount, platesExtentX, platesExtentZ } from "@/lib/buildPlates";
import { DEFAULT_WORKPLANE_WORKSPACE, effectiveViewSettings, viewPixelRatio, orbitControlsZoomSpeed, orbitControlsPanSpeed } from "@/lib/workplaneSettings";
import { axisCrossWidth, mmPerScreenPixel, worldLengthForScreenPixels, workplaneGridBandWidths, AXIS_ARROW_COLORS, axisArrowLayout, fillLightPosition, keyLightPosition, sceneLightLevels, shadowBlurRadius, softSceneLightLevels, workplaneGridLayout, workplaneGridLines, workplaneGridPalette, workplaneLabelLayout, workplaneThemePalette, WORKPLANE_LABEL_ASPECT, WORKPLANE_LINE_ELEVATION, type WorkplaneGridLayout } from "@/lib/workplaneGrid";
import type { WorkplaneWorkspaceSettings } from "@/types/layerling";
import { pivotKeptAhead, ZOOM_PIVOT_REACH_MM } from "@/lib/zoomPivot";
import { intersectShapeLayer, RENDER_LAYER_SHAPES } from "@/components/workplane/viewportPicking";
import { RENDER_LAYER_HELPERS, type ShapeRenderRecord, type ThreeState, pointCutAway, setObjectRenderLayer, freezeStaticObjectMatrices, disposeChildren, disposeObject } from "@/components/workplane/ViewportOverlays";
import { RENDER_LAYER_MODIFIERS, RENDER_LAYER_PREVIEWS, clamp, pullModifierEdgeTowardCamera, shownShapes, WORKPLANE_LABEL_FONT_STACK } from "./viewportShapeObjects";
import { CAMERA_DAMPING_PER_60HZ_FRAME } from "@/lib/cameraInertia";
import { resizePickHighlights } from "@/components/workplane/historyPickHighlight";
import { releaseDisposeListeners, trackDisposeListeners } from "@/components/workplane/rendererListeners";

export const WORKPLANE_WIDTH = 200;
export const WORKPLANE_DEPTH = 140;
export const DEFAULT_WORKSPACE = DEFAULT_WORKPLANE_WORKSPACE;
/** How many pieces the rim of a round plate is drawn with: smooth at any zoom a plate is looked at. */
const ROUND_PLATE_SEGMENTS = 192;
const DEFAULT_SHADOW_HALF_EXTENT = 130;
const DEFAULT_SHADOW_NEAR = 0.5;
const DEFAULT_SHADOW_FAR = 500;
const DEFAULT_SHADOW_DISTANCE = 165;
const DEFAULT_SHADOW_MAP_SIZE = 2048;
const LARGE_SHADOW_MAP_SIZE = 3072;
const BASELINE_SHADOW_TEXEL_MM = (DEFAULT_SHADOW_HALF_EXTENT * 2) / DEFAULT_SHADOW_MAP_SIZE;
const DEFAULT_SHADOW_BIAS = -0.00008;
const DEFAULT_SHADOW_NORMAL_BIAS = 0.045;

export type KeyLightShadowLayout = {
  position: { x: number; y: number; z: number };
  target: { x: number; y: number; z: number };
  left: number;
  right: number;
  top: number;
  bottom: number;
  near: number;
  far: number;
  mapSize: number;
  bias: number;
  normalBias: number;
};

/**
 * Fits the directional key light's shadow frustum, map size, bias and light offset to the build plates.
 * Plates fitting inside the original ±130 mm square (every single plate up to 260 × 260 mm)
 * keep the exact original frustum, 2048 map size, light position, target and bias so they render bit-identically.
 * Larger beds and multi-plate layouts centre the light target on the plates' union, tightly bound all plates
 * up to the bed build height in the light's view frame, and step the shadow map once from 2048 to 3072
 * (capped by WebGL maxTextureSize) independent of light angle or bodies.
 */
export function keyLightShadowLayout(
  workspace: Pick<WorkspaceSettings, "width" | "depth" | "plates" | "platesPerRow" | "printer" | "lightAzimuth" | "lightElevation">,
  maxTextureSize = LARGE_SHADOW_MAP_SIZE,
): KeyLightShadowLayout {
  const extentX = platesExtentX(workspace);
  const extentZ = platesExtentZ(workspace);
  const validExtents = Number.isFinite(extentX.minX)
    && Number.isFinite(extentX.maxX)
    && Number.isFinite(extentZ.minZ)
    && Number.isFinite(extentZ.maxZ);
  const fitsDefault = !validExtents
    || (extentX.minX >= -DEFAULT_SHADOW_HALF_EXTENT
      && extentX.maxX <= DEFAULT_SHADOW_HALF_EXTENT
      && extentZ.minZ >= -DEFAULT_SHADOW_HALF_EXTENT
      && extentZ.maxZ <= DEFAULT_SHADOW_HALF_EXTENT);
  if (fitsDefault) {
    return {
      position: keyLightPosition(workspace.lightAzimuth, workspace.lightElevation),
      target: { x: 0, y: 0, z: 0 },
      left: -DEFAULT_SHADOW_HALF_EXTENT,
      right: DEFAULT_SHADOW_HALF_EXTENT,
      top: DEFAULT_SHADOW_HALF_EXTENT,
      bottom: -DEFAULT_SHADOW_HALF_EXTENT,
      near: DEFAULT_SHADOW_NEAR,
      far: DEFAULT_SHADOW_FAR,
      mapSize: DEFAULT_SHADOW_MAP_SIZE,
      bias: DEFAULT_SHADOW_BIAS,
      normalBias: DEFAULT_SHADOW_NORMAL_BIAS,
    };
  }

  const centerX = (extentX.minX + extentX.maxX) / 2;
  const centerZ = (extentZ.minZ + extentZ.maxZ) / 2;
  const printer = printerPresetById(workspace.printer);
  const maxY = Math.max(
    0,
    printer && printer.width === workspace.width && printer.depth === workspace.depth
      ? printer.height
      : Math.max(workspace.width, workspace.depth),
  );
  // Unit vector from target toward the key light, and the exact right/up basis that THREE.Object3D.lookAt builds.
  const dir = keyLightPosition(workspace.lightAzimuth, workspace.lightElevation, 1);
  const horiz = Math.hypot(dir.x, dir.z);
  const rx = horiz > 1e-9 ? dir.z / horiz : 1;
  const rz = horiz > 1e-9 ? -dir.x / horiz : 0;
  const ux = dir.y * rz;
  const uy = horiz;
  const uz = -dir.y * rx;

  let minCamX = Infinity;
  let maxCamX = -Infinity;
  let minCamY = Infinity;
  let maxCamY = -Infinity;
  let minDot = Infinity;
  let maxDot = -Infinity;
  for (const x of [extentX.minX, extentX.maxX]) {
    for (const y of [0, maxY]) {
      for (const z of [extentZ.minZ, extentZ.maxZ]) {
        const dx = x - centerX;
        const dz = z - centerZ;
        const vx = dx * rx + dz * rz;
        const vy = dx * ux + y * uy + dz * uz;
        const dot = dx * dir.x + y * dir.y + dz * dir.z;
        if (vx < minCamX) minCamX = vx;
        if (vx > maxCamX) maxCamX = vx;
        if (vy < minCamY) minCamY = vy;
        if (vy > maxCamY) maxCamY = vy;
        if (dot < minDot) minDot = dot;
        if (dot > maxDot) maxDot = dot;
      }
    }
  }

  const pad = Math.max(4, Math.max(maxCamX - minCamX, maxCamY - minCamY) * 0.01);
  const left = minCamX - pad;
  const right = maxCamX + pad;
  const bottom = minCamY - pad;
  const top = maxCamY + pad;
  const depthMargin = Math.max(10, (maxDot - minDot) * 0.05);
  const distance = Math.max(DEFAULT_SHADOW_DISTANCE, maxDot + depthMargin);
  const near = Math.max(DEFAULT_SHADOW_NEAR, distance - maxDot - depthMargin * 0.5);
  const far = distance - minDot + depthMargin;
  const mapSize = Number.isFinite(maxTextureSize) && maxTextureSize > 0
    ? Math.min(LARGE_SHADOW_MAP_SIZE, Math.floor(maxTextureSize))
    : LARGE_SHADOW_MAP_SIZE;
  const span = Math.max(right - left, top - bottom);
  const texelSize = span / mapSize;
  const texelScale = Math.max(1, texelSize / BASELINE_SHADOW_TEXEL_MM);

  return {
    position: {
      x: centerX + dir.x * distance,
      y: dir.y * distance,
      z: centerZ + dir.z * distance,
    },
    target: { x: centerX, y: 0, z: centerZ },
    left,
    right,
    top,
    bottom,
    near,
    far,
    mapSize,
    bias: DEFAULT_SHADOW_BIAS,
    normalBias: DEFAULT_SHADOW_NORMAL_BIAS * texelScale,
  };
}

/**
 * The normal view zooms towards its pivot and stops at the closest distance
 * to it - so with the pivot in the middle of the plate it could not come
 * close to a part at the edge, nor to one behind the pivot, while the flat
 * view, which only enlarges, went anywhere. Before a zoom-in, the pivot moves
 * along the line of sight - forward or back - to the depth of the body under
 * the pointer (the middle of the screen for the buttons), or of the plate
 * when no body is there. The picture stays put, and the zoom can go on right
 * up to what is under the pointer, as close as the flat view enlarges.
 *
 * Where the pivot would lie outside what the camera clamp allows - the plate
 * is a hit for a ray close to the horizon thousands of millimetres out - it
 * stays put: the clamp pulls it back and carries the camera along, and the
 * picture jumps far out (the forum, 14.10.2026).
 */
export function movePivotToDepthUnder(state: ThreeState, ndcX: number, ndcY: number) {
  if (!(state.camera instanceof THREE.PerspectiveCamera)) return;
  state.pointer.set(ndcX, ndcY);
  state.raycaster.setFromCamera(state.pointer, state.camera);
  const layers = state.raycaster.layers.mask;
  state.raycaster.layers.set(RENDER_LAYER_SHAPES);
  let hit: THREE.Intersection | undefined;
  try {
    hit = intersectShapeLayer(state).find((entry) => (
      entry.object instanceof THREE.Mesh && entry.object.visible && !pointCutAway(state, entry.point)
    ));
  } finally {
    state.raycaster.layers.mask = layers;
  }
  const point = hit?.point ?? state.raycaster.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), new THREE.Vector3());
  const forward = state.camera.getWorldDirection(new THREE.Vector3());
  // Nothing to zoom towards under the pointer (the sky, a spot past the plate): the pivot stays ahead of the camera.
  const keepAhead = () => {
    const limits = state.pivotLimits;
    const ahead = pivotKeptAhead(state.camera.position, state.controls.target, forward, ZOOM_PIVOT_REACH_MM, limits ? { halfWidth: limits.halfWidth, halfDepth: limits.halfDepth, minY: limits.minY, maxY: limits.maxY } : null);
    if (ahead) state.controls.target.copy(ahead);
  };
  if (!point) { keepAhead(); return; }
  const depth = point.clone().sub(state.camera.position).dot(forward);
  if (!(depth > 0) || depth > cameraMaxDistanceOf(state)) { keepAhead(); return; }
  const target = state.camera.position.clone().addScaledVector(forward, depth);
  const limits = state.pivotLimits;
  if (limits && (Math.abs(target.x) > limits.halfWidth || Math.abs(target.z) > limits.halfDepth || target.y < limits.minY || target.y > limits.maxY)) { keepAhead(); return; }
  state.controls.target.copy(target);
}
export const RENDER_LAYER_WORKPLANE = 0;

export type WorkspaceSettings = WorkplaneWorkspaceSettings;
const lastWorkspaceByState = new WeakMap<ThreeState, WorkspaceSettings>();

/** The pixel ratio the view's settings give on a screen of this density: the second view's window follows it on its own screen. */
export function viewPixelRatioFor(state: ThreeState, devicePixelRatio: number) {
  const workspace = lastWorkspaceByState.get(state);
  return workspace ? viewPixelRatio(workspace, devicePixelRatio) : Math.min(Math.max(1, devicePixelRatio || 1), 2);
}

export function createThreeScene(host: HTMLDivElement): ThreeState {
  installSafariBufferUploads();
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance", preserveDrawingBuffer: false, stencil: true });
  trackDisposeListeners(renderer);
  renderer.localClippingEnabled = true;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(host.clientWidth, host.clientHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = DEFAULT_WORKSPACE.showShadows;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#f8fbfc");
  watchCachedGeometries(scene);

  const camera = new THREE.PerspectiveCamera(CAMERA_FOV, host.clientWidth / Math.max(1, host.clientHeight), 0.1, 6000);
  camera.layers.enable(RENDER_LAYER_SHAPES);
  camera.layers.enable(RENDER_LAYER_HELPERS);
  camera.layers.enable(RENDER_LAYER_MODIFIERS);
  camera.layers.enable(RENDER_LAYER_PREVIEWS);
  const controls = new OrbitControls(camera, renderer.domElement);
  installDragZoom(controls);
  reportSoundMovesOnly(controls);
  controls.enableDamping = true;
  controls.dampingFactor = CAMERA_DAMPING_PER_60HZ_FRAME;
  controls.rotateSpeed = 0.58;
  controls.zoomSpeed = orbitControlsZoomSpeed(DEFAULT_WORKPLANE_WORKSPACE.zoomSpeed);
  controls.panSpeed = orbitControlsPanSpeed(DEFAULT_WORKPLANE_WORKSPACE.panSpeed);
  controls.screenSpacePanning = true;
  controls.zoomToCursor = true;
  controls.mouseButtons = {
    LEFT: null,
    MIDDLE: THREE.MOUSE.PAN,
    RIGHT: THREE.MOUSE.ROTATE,
  };
  controls.minDistance = CAMERA_MIN_DISTANCE;
  controls.maxDistance = CAMERA_MAX_DISTANCE;
  // Allow the documented OrbitControls pole limits so Top and Bottom views can
  // settle on the vertical axis instead of being held roughly 3.4 degrees off it.
  controls.minPolarAngle = 0;
  controls.maxPolarAngle = Math.PI;
  controls.target.copy(CAMERA_TARGET);

  const ambient = new THREE.HemisphereLight("#ffffff", "#d6edf5", 2.1);
  scene.add(ambient);

  const key = new THREE.DirectionalLight("#ffffff", 3.1);
  key.position.set(70, 130, 75);
  key.castShadow = true;
  key.shadow.camera.left = -DEFAULT_SHADOW_HALF_EXTENT;
  key.shadow.camera.right = DEFAULT_SHADOW_HALF_EXTENT;
  key.shadow.camera.top = DEFAULT_SHADOW_HALF_EXTENT;
  key.shadow.camera.bottom = -DEFAULT_SHADOW_HALF_EXTENT;
  key.shadow.camera.near = DEFAULT_SHADOW_NEAR;
  key.shadow.camera.far = DEFAULT_SHADOW_FAR;
  key.shadow.camera.updateProjectionMatrix();
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.bias = DEFAULT_SHADOW_BIAS;
  key.shadow.normalBias = DEFAULT_SHADOW_NORMAL_BIAS;
  scene.add(key, key.target);

  const fill = new THREE.DirectionalLight("#c8f4ff", 1.2);
  fill.position.set(-95, 45, -60);
  scene.add(fill);

  // The light of "Soft light" (#812): it sits in the camera and shines where the camera looks, so it turns
  // with the view. Off (0) unless the setting is on.
  const head = new THREE.DirectionalLight("#ffffff", 0);
  head.position.set(0, 0, 0);
  head.target.position.set(0, 0, -1);
  camera.add(head);
  camera.add(head.target);
  scene.add(camera);

  const workplaneLayer = new THREE.Group();
  workplaneLayer.name = "Workplane";
  workplaneLayer.layers.set(RENDER_LAYER_WORKPLANE);
  const workplanePreviewLayer = new THREE.Group();
  workplanePreviewLayer.name = "WorkplanePreview";
  workplanePreviewLayer.layers.set(RENDER_LAYER_PREVIEWS);
  workplanePreviewLayer.visible = false;
  const shapeLayer = new THREE.Group();
  shapeLayer.name = "Shapes";
  shapeLayer.layers.set(RENDER_LAYER_SHAPES);
  const helperLayer = new THREE.Group();
  helperLayer.name = "SelectionHelpers";
  helperLayer.layers.set(RENDER_LAYER_HELPERS);
  const splitLayer = new THREE.Group();
  splitLayer.name = "SplitPlane";
  splitLayer.layers.set(RENDER_LAYER_PREVIEWS);
  const transformGuideLayer = new THREE.Group();
  transformGuideLayer.name = "TransformGuides";
  transformGuideLayer.layers.set(RENDER_LAYER_HELPERS);
  const moveDimensionLayer = new THREE.Group();
  moveDimensionLayer.name = "MoveDimensions";
  moveDimensionLayer.layers.set(RENDER_LAYER_HELPERS);
  const originDimensionLayer = new THREE.Group();
  originDimensionLayer.name = "OriginDimensions";
  originDimensionLayer.layers.set(RENDER_LAYER_HELPERS);
  const cornerRulerLayer = new THREE.Group();
  cornerRulerLayer.name = "CornerRuler";
  cornerRulerLayer.layers.set(RENDER_LAYER_HELPERS);
  const modifierLayer = new THREE.Group();
  modifierLayer.name = "EdgeModifier";
  modifierLayer.layers.set(RENDER_LAYER_MODIFIERS);
  const flushHatchLayer = new THREE.Group();
  flushHatchLayer.name = "FlushHatch";
  flushHatchLayer.layers.set(RENDER_LAYER_PREVIEWS);
  scene.add(workplaneLayer, workplanePreviewLayer, shapeLayer, flushHatchLayer, helperLayer, splitLayer, transformGuideLayer, moveDimensionLayer, originDimensionLayer, cornerRulerLayer, modifierLayer);

  const raycaster = new THREE.Raycaster();
  raycaster.params.Line = { threshold: 1.15 };
  (raycaster as THREE.Raycaster & { firstHitOnly?: boolean }).firstHitOnly = true;
  const pointer = new THREE.Vector2();
  const dragPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

  const resize = () => {
    const width = Math.max(1, host.clientWidth);
    const height = Math.max(1, host.clientHeight);
    const pixelRatio = viewPixelRatioFor(state, window.devicePixelRatio);
    if (renderer.getPixelRatio() !== pixelRatio) renderer.setPixelRatio(pixelRatio);
    renderer.setSize(width, height);
    updateCameraViewport(state.camera, width, height);
    [state.transformGuideLayer, state.moveDimensionLayer, state.originDimensionLayer, state.cornerRulerLayer, state.modifierLayer].forEach((layer) => {
      layer.traverse((child) => {
        const material = (child as THREE.Mesh).material;
        const materials = Array.isArray(material) ? material : material ? [material] : [];
        materials.forEach((candidate) => {
          if (candidate instanceof LineMaterial) {
            candidate.resolution.set(width, height);
          }
        });
      });
    });
    resizePickHighlights(state, width, height);
    state.needsRender = true;
  };

  const state: ThreeState = {
    renderer,
    scene,
    camera,
    controls,
    workplaneLayer,
    workplanePreviewLayer,
    shapeLayer,
    helperLayer,
    splitLayer,
    transformGuideLayer,
    moveDimensionLayer,
    originDimensionLayer,
    cornerRulerLayer,
    modifierLayer,
    flushHatchLayer,
    shapeRecords: new Map<string, ShapeRenderRecord>(),
    officialShapeLayerActive: false,
    raycaster,
    pointer,
    dragPlane,
    animationId: 0,
    needsRender: true,
    wasCameraMoving: false,
    lastOverlaySync: 0,
    lastViewCubeSync: 0,
    rotationHandleSides: null,
    sectionPlane: null,
    sectionPlaneHelper: null,
    sectionCapGroup: null,
    lights: { ambient, key, fill, head },
    disposeInteractionListeners: () => {},
    resize,
  };
  const requestRender = () => {
    state.needsRender = true;
  };
  const configureLayerlingMouseButtons = (event: PointerEvent) => {
    // Ctrl or Cmd with the left button moves the view (#654), see leftButtonCameraAction.
    controls.mouseButtons.LEFT = leftButtonCameraAction(event);
    Object.assign(controls.mouseButtons, cameraButtonsFor(state.mouseScheme, event));
    // A zoom by dragging comes closer to what lies under the pointer, as the wheel does.
    if (event.button === 1 && controls.mouseButtons.MIDDLE === THREE.MOUSE.DOLLY) pullPivotTo(event);
  };
  const resetLayerlingMouseButtons = () => {
    controls.mouseButtons.LEFT = null;
    Object.assign(controls.mouseButtons, cameraButtonsFor(state.mouseScheme));
  };
  const cameraDragGuard = guardOrbitCameraDrags(controls, renderer.domElement, { onReset: resetLayerlingMouseButtons });
  /*
   * A left drag on empty space turns the view in the slicer scheme (#1013). The view only knows the press hit nothing
   * after OrbitControls has seen it with the left button switched off, so the turn is started here by hand: on the
   * pointer the controls already follow, or as a fresh press when they were off at the time.
   */
  type OrbitInternals = { _isTrackingPointer: (event: PointerEvent) => boolean; _onPointerDown: (event: PointerEvent) => void; _onMouseDown: (event: PointerEvent) => void };
  const turnWithLeftButton = (event: PointerEvent) => {
    const orbit = controls as unknown as OrbitInternals;
    cameraDragGuard.track(event);
    controls.enabled = true;
    controls.mouseButtons.LEFT = THREE.MOUSE.ROTATE;
    if (orbit._isTrackingPointer(event)) orbit._onMouseDown(event);
    else orbit._onPointerDown(event);
  };
  state.turnWithLeftButton = turnWithLeftButton;
  const preventContextMenu = (event: MouseEvent) => {
    event.preventDefault();
  };
  /**
   * Safaris eigene Zwei-Finger-Geste abwenden.
   *
   * Seit iOS 10 laesst Safari das Aufziehen der Seite zu, was auch immer im
   * Viewport-Kopf steht - `user-scalable=no` wird dort absichtlich uebergangen.
   * Bleibt nur, `gesturestart` und seine Geschwister abzulehnen; sonst nimmt
   * der Browser das Spreizen fuer sich und bricht die Zeigerereignisse ab,
   * bevor die Kamera sie sieht. Auf allem ausser Safari gibt es diese
   * Ereignisse gar nicht.
   */
  // Safari on a Mac sends no wheel steps for a pinch on the trackpad, only gestures with a scale; each change of it
  // is passed on as the Ctrl wheel step that other browsers send, so the pinch zooms as the wheel does.
  let gestureScale = 1;
  const preventSafariGesture = (event: Event) => {
    if (event.cancelable) event.preventDefault();
    if (event.type === "gesturestart") {
      gestureScale = 1;
      return;
    }
    if (event.type !== "gesturechange") return;
    const gesture = event as Event & { scale?: number; clientX?: number; clientY?: number };
    const ratio = typeof gesture.scale === "number" && gesture.scale > 0 ? gesture.scale / gestureScale : NaN;
    if (typeof gesture.scale === "number" && gesture.scale > 0) gestureScale = gesture.scale;
    const deltaY = pinchWheelDelta(ratio, controls.zoomSpeed);
    if (deltaY === null) return;
    renderer.domElement.dispatchEvent(new WheelEvent("wheel", {
      deltaY,
      deltaMode: 0,
      ctrlKey: true,
      clientX: gesture.clientX ?? renderer.domElement.getBoundingClientRect().left + renderer.domElement.clientWidth / 2,
      clientY: gesture.clientY ?? renderer.domElement.getBoundingClientRect().top + renderer.domElement.clientHeight / 2,
      bubbles: true,
      cancelable: true,
    }));
  };
  const SAFARI_GESTURES = ["gesturestart", "gesturechange", "gestureend"] as const;
  const pullPivotToSurface = (event: WheelEvent) => {
    if (event.deltaY < 0) pullPivotTo(event);
  };
  const pullPivotTo = (event: MouseEvent) => {
    const rect = renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    movePivotToDepthUnder(state, ((event.clientX - rect.left) / rect.width) * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1);
  };
  // A mouse notch counts as one whatever number the browser sends for it (#331): the step that stands
  // alone is looked at before OrbitControls reads it and dropped again after.
  let lastWheelAt = Number.NEGATIVE_INFINITY;
  let wheelDeltaOverride: number | null = null;
  const zoomControls = controls as unknown as { _getZoomScale: (delta: number) => number };
  const orbitZoomScale = zoomControls._getZoomScale.bind(controls);
  zoomControls._getZoomScale = (delta: number) => orbitZoomScale(wheelDeltaOverride ?? delta);
  const countWheelNotch = (event: WheelEvent) => {
    wheelDeltaOverride = wheelZoomDelta(event, event.timeStamp - lastWheelAt);
    lastWheelAt = event.timeStamp;
  };
  const endWheelNotch = () => {
    wheelDeltaOverride = null;
  };
  controls.addEventListener("change", requestRender);
  // Any camera input (drag, wheel, touch) takes over from a view cube turn that is still running.
  const cancelCameraTurn = () => {
    stopCameraTurn(state);
  };
  controls.addEventListener("start", cancelCameraTurn);
  // The 3D mouse through 3DxWare may turn the view over the top, upside down (navlibCamera.ts); a turn with the mouse or
  // a finger sets it upright again first, as their own turn cannot go over the top.
  const uprightForMouseTurn = () => {
    const turning = (controls as unknown as { state: number }).state;
    if (state.camera.up.y < 0 && (turning === 0 || turning === 3 || turning === 6)) state.camera.up.set(0, 1, 0);
  };
  controls.addEventListener("start", uprightForMouseTurn);
  SAFARI_GESTURES.forEach((name) => renderer.domElement.addEventListener(name, preventSafariGesture));
  renderer.domElement.addEventListener("pointerdown", configureLayerlingMouseButtons, { capture: true });
  renderer.domElement.addEventListener("contextmenu", preventContextMenu);
  renderer.domElement.addEventListener("wheel", requestRender, { passive: true });
  // Counted first: it has to read deltaMode before anything reads deltaY, see wheelZoomDelta.
  renderer.domElement.addEventListener("wheel", countWheelNotch, { passive: true, capture: true });
  renderer.domElement.addEventListener("wheel", pullPivotToSurface, { passive: true, capture: true });
  renderer.domElement.addEventListener("wheel", endWheelNotch, { passive: true });
  renderer.domElement.addEventListener("pointerdown", requestRender);
  // A lost context (the GPU reset, the machine slept, a tab put away on an iPad) is kept by three.js itself, which
  // prevents the loss's default and uploads everything again once it is back; the view only draws on a change, so it
  // stays blank after that until something moves. The restored context asks for a frame.
  renderer.domElement.addEventListener("webglcontextrestored", requestRender);
  const ownWindow = renderer.domElement.ownerDocument.defaultView;
  // Over an overlay of the view React gets the wheel first and sends it on from there, see askWheelMode.
  const askModeBeforeReact = (event: WheelEvent) => {
    if (event.target instanceof Node && renderer.domElement.closest(".workplane-wrap")?.contains(event.target)) askWheelMode(event);
  };
  ownWindow?.addEventListener("wheel", askModeBeforeReact, { capture: true, passive: true });
  state.disposeInteractionListeners = () => {
    controls.removeEventListener("start", uprightForMouseTurn);
    cameraDragGuard.dispose();
    ownWindow?.removeEventListener("wheel", askModeBeforeReact, { capture: true });
    renderer.domElement.removeEventListener("wheel", pullPivotToSurface, { capture: true });
    renderer.domElement.removeEventListener("wheel", countWheelNotch, { capture: true });
    renderer.domElement.removeEventListener("wheel", endWheelNotch);
    controls.removeEventListener("change", requestRender);
    controls.removeEventListener("start", cancelCameraTurn);
    renderer.domElement.removeEventListener("pointerdown", configureLayerlingMouseButtons, { capture: true });
    renderer.domElement.removeEventListener("contextmenu", preventContextMenu);
    renderer.domElement.removeEventListener("wheel", requestRender);
    renderer.domElement.removeEventListener("pointerdown", requestRender);
    renderer.domElement.removeEventListener("webglcontextrestored", requestRender);
    SAFARI_GESTURES.forEach((name) => renderer.domElement.removeEventListener(name, preventSafariGesture));
  };
  rebuildWorkplane(state, DEFAULT_WORKSPACE);
  return state;
}

/**
 * A background instead of the editor's, for the presentation (Discussion #3092); "" gives the editor's back. Kept in
 * the view, so drawing the workplane anew (a theme, a setting) leaves it.
 */
export function setOwnBackground(state: ThreeState | null, color: string) {
  if (!state || (state.ownBackground ?? "") === color) return;
  state.ownBackground = color;
  const shown = color || state.editorBackground;
  if (shown) state.scene.background = new THREE.Color(shown);
  state.needsRender = true;
}

export function rebuildWorkplane(
  state: ThreeState | null,
  workspace: WorkspaceSettings,
  theme: ResolvedAppTheme = "light",
  placementWorkplane: PlacementWorkplane = horizontalPlacementWorkplane(),
  projectName = "",
  /**
   * The label written on each further build plate (Discussion #456), by its index from 1; plate 0 shows the design's
   * name, and once it has a name of its own its label as well, the design's name in small above it (Discussion #1860).
   */
  plateLabel: (index: number) => string = (index) => `${index + 1}`,
) {
  if (!state) {
    return;
  }

  const palette = workplaneThemePalette(theme, workspace.background, workspace.gridColor, state.palette, workspace.surfaceColor);
  disposeChildren(state.workplaneLayer);
  state.editorBackground = palette.sceneBackground;
  state.scene.background = new THREE.Color(state.ownBackground || palette.sceneBackground);
  // Fast mode turns shadows, edge lines and camera inertia off together, and draws fewer pixels.
  const view = effectiveViewSettings(workspace);
  lastWorkspaceByState.set(state, workspace);
  state.renderer.shadowMap.enabled = view.showShadows;
  state.controls.enableDamping = view.cameraInertia;
  const pixelRatio = viewPixelRatio(workspace, window.devicePixelRatio);
  if (state.renderer.getPixelRatio() !== pixelRatio) state.renderer.setPixelRatio(pixelRatio);
  const lightLevels = workspace.softLighting ? softSceneLightLevels(workspace.shadeContrast) : sceneLightLevels(workspace.shadeContrast);
  state.lights.ambient.intensity = lightLevels.ambient;
  state.lights.key.intensity = lightLevels.key;
  state.lights.fill.intensity = lightLevels.fill;
  state.lights.head.intensity = lightLevels.head;
  const key = state.lights.key;
  key.shadow.intensity = workspace.shadowStrength / 100;
  key.shadow.radius = shadowBlurRadius(workspace.shadowSoftness);
  const maxTextureSize = state.renderer?.capabilities?.maxTextureSize ?? LARGE_SHADOW_MAP_SIZE;
  const shadowLayout = keyLightShadowLayout(workspace, maxTextureSize);
  key.position.set(shadowLayout.position.x, shadowLayout.position.y, shadowLayout.position.z);
  key.target.position.set(shadowLayout.target.x, shadowLayout.target.y, shadowLayout.target.z);
  if (!key.target.parent) state.scene.add(key.target);
  key.target.updateMatrixWorld();
  const shadowCamera = key.shadow.camera;
  if (
    shadowCamera.left !== shadowLayout.left
    || shadowCamera.right !== shadowLayout.right
    || shadowCamera.top !== shadowLayout.top
    || shadowCamera.bottom !== shadowLayout.bottom
    || shadowCamera.near !== shadowLayout.near
    || shadowCamera.far !== shadowLayout.far
  ) {
    shadowCamera.left = shadowLayout.left;
    shadowCamera.right = shadowLayout.right;
    shadowCamera.top = shadowLayout.top;
    shadowCamera.bottom = shadowLayout.bottom;
    shadowCamera.near = shadowLayout.near;
    shadowCamera.far = shadowLayout.far;
    shadowCamera.updateProjectionMatrix();
  }
  if (key.shadow.mapSize.x !== shadowLayout.mapSize || key.shadow.mapSize.y !== shadowLayout.mapSize) {
    key.shadow.mapSize.set(shadowLayout.mapSize, shadowLayout.mapSize);
    if (key.shadow.map) {
      key.shadow.map.depthTexture?.dispose();
      key.shadow.map.dispose();
      key.shadow.map = null;
    }
  }
  key.shadow.bias = shadowLayout.bias;
  key.shadow.normalBias = shadowLayout.normalBias;
  // The fill light stays opposite the main light, so the side facing away is not left black.
  const fillPosition = fillLightPosition(workspace.lightAzimuth);
  state.lights.fill.position.set(fillPosition.x, fillPosition.y, fillPosition.z);
  state.needsRender = true;
  state.controls.zoomSpeed = orbitControlsZoomSpeed(workspace.zoomSpeed);
  state.controls.panSpeed = orbitControlsPanSpeed(workspace.panSpeed);
  state.plateWorkspace = workspace;
  applyCameraReach(state, sceneReachSpan(workspace, shownShapes(state), state.focusReach));
  state.mouseScheme = workspace.mouseScheme;
  Object.assign(state.controls.mouseButtons, cameraButtonsFor(workspace.mouseScheme));

  const activeIsBase = placementWorkplaneIsBase(placementWorkplane);
  // A workplane lying on the plate shares its plane, so the plate drops its grid (#178).
  const plateOutlineOnly = !activeIsBase && placementWorkplaneLiesOnBase(placementWorkplane);
  // A delta printer's plate is round (#1024): the plate itself, not a workplane laid on a face.
  const roundPlate = printerPresetById(workspace.printer)?.round === true && workspace.width === workspace.depth;
  const addPlane = (workplane: PlacementWorkplane, muted: boolean, showMarker: boolean, outlineOnly = false, round = false, extraPlate: { label: string } | null = null, plateIndex: number | null = null) => {
    const group = new THREE.Group();
    group.name = extraPlate ? "BuildPlate" : muted ? "ReferenceWorkplane" : "ActiveWorkplane";
    // The name and the printer, and the axis arrows, sit in the corners of the square inside a round plate.
    const cornerWidth = round ? workspace.width * Math.SQRT1_2 : workspace.width;
    const cornerDepth = round ? workspace.depth * Math.SQRT1_2 : workspace.depth;
    const surface = new THREE.Mesh(
      round ? new THREE.CircleGeometry(workspace.width / 2, ROUND_PLATE_SEGMENTS) : new THREE.PlaneGeometry(workspace.width, workspace.depth),
      new THREE.MeshStandardMaterial({
        color: muted
          ? theme === "dark" ? "#59646b" : "#b8c0c5"
          : palette.surface.color,
        transparent: true,
        opacity: muted ? (theme === "dark" ? 0.17 : 0.22) : palette.surface.opacity,
        roughness: 0.92,
        side: THREE.DoubleSide,
        // A face-on orthographic view interpolates this large coplanar quad
        // slightly in front of the grid, so part of the grid fails the depth
        // test. Sixteen depth units holds the plate behind those lines.
        polygonOffset: true,
        polygonOffsetFactor: 1,
        // Under a workplane on the same level, the plate stays behind its surface too.
        polygonOffsetUnits: outlineOnly ? 48 : 16,
      }),
    );
    surface.name = muted ? "WorkplaneBaseReference" : "WorkplaneBase";
    // The plate is see-through too, and three.js draws those by the distance of their centres. A body
    // standing behind the plate's centre was then drawn first and the plate laid over it, so it
    // faded to a ghost, depending on the view. The plate always goes first.
    surface.renderOrder = -10;
    surface.rotation.x = -Math.PI / 2;
    surface.receiveShadow = view.showShadows && !muted;
    thinPlateFromBelow(surface, workspace.surfaceOpacityBelow);
    group.add(surface);

    const lineColor = muted ? theme === "dark" ? "#76828a" : "#99a3aa" : workspace.gridColor;
    const majorLineColor = muted ? "" : workspace.gridMajorColor;
    // What only one of two nozzles reaches, on every real plate; it goes with the plate's names (#3280).
    if (!muted && !showMarker && !outlineOnly && workspace.showPlateLabels !== false) {
      const ink = workplaneGridPalette(theme, lineColor, state.palette, majorLineColor).major.color;
      for (const strip of nozzleStrips(workspace)) group.add(createNozzleStrip(strip, workspace.depth, ink, palette.surface.color, workspace.surfaceOpacityBelow));
    }
    if (outlineOnly) {
      group.add(createGridLines(
        workspace.width,
        workspace.depth,
        workplaneGridLayout(workspace),
        theme,
        lineColor,
        state.palette,
        true,
        majorLineColor,
        workspace.gridLinesGrow !== false,
        round,
      ));
    } else if (workspace.showGrid) {
      group.add(createGridLines(
        workspace.width,
        workspace.depth,
        workplaneGridLayout(workspace),
        theme,
        lineColor,
        state.palette,
        false,
        majorLineColor,
        workspace.gridLinesGrow !== false,
        round,
        // In the arrows' colours where the arrows stand (Discussion #1714).
        !muted && !extraPlate && workspace.showAxes,
      ));
      // The names follow the darker lines, their own colour included: a pale grid colour left them unreadable (#3269).
      const labelPalette = workplaneGridPalette(theme, lineColor, state.palette, majorLineColor).major;
      // The design's name in the near left corner, so a screenshot of the scene
      // says what it shows - unless it was switched off as a distraction (#192).
      const cornerLabel = extraPlate ? { title: extraPlate.label, subtitle: "" } : firstPlateCornerLabel(workspace, projectName, plateLabel);
      const label = workspace.showPlateLabels === false ? null : createWorkplaneLabel(
        cornerWidth,
        cornerDepth,
        labelPalette.color,
        muted ? labelPalette.opacity * 0.5 : labelPalette.opacity,
        cornerLabel.title,
        cornerLabel.subtitle,
        { outline: muted ? undefined : palette.surface.color },
      );
      if (label) {
        group.add(label);
      }
      // Only on the real plate, and hidden together with the design name. A workplane set on a face or on the
      // empty plate (the one with the normal marker) leaves it off: with the printer's name it looked like a
      // second build plate beside the real, greyed one (Issue #1512).
      const printer = muted || extraPlate || showMarker || workspace.showPlateLabels === false ? null : printerPresetById(workspace.printer);
      if (printer) {
        const printerLabel = createWorkplaneLabel(
          cornerWidth,
          cornerDepth,
          labelPalette.color,
          labelPalette.opacity,
          `${printer.vendor} ${printer.model}`,
          printer.round ? `Ø ${printer.width} × ${printer.height} mm` : `${printer.width} × ${printer.depth} × ${printer.height} mm`,
          { align: "right", outline: palette.surface.color },
        );
        if (printerLabel) {
          printerLabel.name = "WorkplanePrinterLabel";
          group.add(printerLabel);
        }
      }
    }
    if (!muted && !extraPlate && workspace.showAxes) {
      group.add(createAxisArrows(cornerWidth, cornerDepth));
    }
    if (showMarker) {
      const markerMaterial = new THREE.MeshBasicMaterial({
        color: theme === "dark" ? "#d7f4ff" : "#17405c",
        depthTest: false,
        transparent: true,
        opacity: 0.9,
      });
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 4, 12), markerMaterial);
      stem.position.y = 2.2;
      const arrow = new THREE.Mesh(new THREE.ConeGeometry(1.35, 3.2, 18), markerMaterial);
      arrow.position.y = 5.7;
      const marker = new THREE.Group();
      marker.name = "WorkplaneNormal";
      marker.add(stem, arrow);
      group.add(marker);
    }
    group.position.set(workplane.origin.x, workplane.origin.y, workplane.origin.z);
    group.quaternion.copy(placementWorkplaneQuaternion(workplane));
    // The workplane laid on a face: the plate's switch leaves it alone, it has its own eye (Discussion #1714).
    if (showMarker) group.userData.faceWorkplane = true;
    else if (plateIndex !== null) group.userData.plateIndex = plateIndex;
    state.workplaneLayer.add(group);
  };

  addPlane(horizontalPlacementWorkplane(), !activeIsBase, false, plateOutlineOnly, roundPlate, null, 0);
  // The further build plates to the right of the first, or in rows in front of it (Discussion #456, #2073): the same plate with its grid and its name.
  for (let index = 1; index < plateCount(workspace); index += 1) {
    const plate = horizontalPlacementWorkplane();
    addPlane({ ...plate, origin: { ...plate.origin, x: plateCenterX(workspace, index), z: plateCenterZ(workspace, index) } }, !activeIsBase, false, false, roundPlate, { label: plateLabel(index) }, index);
  }
  if (!activeIsBase) {
    addPlane(placementWorkplane, false, true);
  }
  state.workplaneLayer.position.set(0, 0, 0);
  state.workplaneLayer.quaternion.identity();
  setObjectRenderLayer(state.workplaneLayer, RENDER_LAYER_WORKPLANE);
  freezeStaticObjectMatrices(state.workplaneLayer);
  showWorkplanePlates(state.workplaneLayer, !state.workplaneLayer.userData.platesHidden);
}

function applyWorkplanePlateVisibility(layer: THREE.Object3D) {
  const allHidden = Boolean(layer.userData.platesHidden);
  const perPlate = Array.isArray(layer.userData.hiddenPlates) ? (layer.userData.hiddenPlates as readonly boolean[]) : null;
  layer.visible = true;
  for (const child of layer.children) {
    if (child.userData.faceWorkplane === true) {
      child.visible = true;
      continue;
    }
    const index = typeof child.userData.plateIndex === "number" ? child.userData.plateIndex : -1;
    child.visible = !allHidden && !(perPlate && index >= 0 && perPlate[index] === true);
  }
}

/**
 * The view bar's workplane switch (Discussion #1714): it shows or hides the build plates, and with them the workplane
 * when that lies on the plate. A workplane laid on a face stays, so the plate can be put away while working on the face;
 * that one has its own eye. Kept on the layer, so a rebuilt workplane hides its plates again.
 */
export function showWorkplanePlates(layer: THREE.Object3D, visible: boolean) {
  layer.userData.platesHidden = !visible;
  applyWorkplanePlateVisibility(layer);
}

/**
 * Hides individual build plate surfaces whose bodies are all hidden (Discussion #3339), without rebuilding the
 * workplane. Combines with `showWorkplanePlates` and survives `rebuildWorkplane`. Returns true when visibility changed.
 */
export function setHiddenWorkplanePlates(layer: THREE.Object3D, hidden: readonly boolean[]): boolean {
  const prev = Array.isArray(layer.userData.hiddenPlates) ? (layer.userData.hiddenPlates as readonly boolean[]) : [];
  if (prev.length === hidden.length && prev.every((value, index) => value === hidden[index])) return false;
  layer.userData.hiddenPlates = [...hidden];
  applyWorkplanePlateVisibility(layer);
  return true;
}

export function syncWorkplaneHoverPreview(
  state: ThreeState | null,
  workplane: PlacementWorkplane | null,
  workspace: WorkspaceSettings,
  theme: ResolvedAppTheme,
) {
  if (!state) return;
  let layer = state.workplanePreviewLayer;
  if (!layer) {
    layer = new THREE.Group();
    layer.name = "WorkplanePreview";
    layer.layers.set(RENDER_LAYER_PREVIEWS);
    layer.visible = false;
    state.workplanePreviewLayer = layer;
    state.scene.add(layer);
  }
  if (!workplane) {
    if (layer.visible) {
      layer.visible = false;
      state.needsRender = true;
    }
    return;
  }

  const previewSize = clamp(workspace.gridBlockSize * 6, 18, 42);
  const signature = `${theme}:${workspace.gridBlockSize}:${previewSize}`;
  if (layer.userData.previewSignature !== signature) {
    disposeChildren(layer);
    layer.userData.previewSignature = signature;
    const color = theme === "dark" ? "#69d9ff" : "#079bc6";
    const patch = new THREE.Mesh(
      new THREE.PlaneGeometry(previewSize, previewSize),
      new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.22,
        side: THREE.DoubleSide,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -4,
      }),
    );
    patch.rotation.x = -Math.PI / 2;
    patch.renderOrder = 950;
    layer.add(patch);

    const outlineMaterial = new THREE.LineBasicMaterial({
      color,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
    });
    const half = previewSize / 2;
    const outlinePoints = [
      -half, WORKPLANE_LINE_ELEVATION, -half, half, WORKPLANE_LINE_ELEVATION, -half,
      half, WORKPLANE_LINE_ELEVATION, -half, half, WORKPLANE_LINE_ELEVATION, half,
      half, WORKPLANE_LINE_ELEVATION, half, -half, WORKPLANE_LINE_ELEVATION, half,
      -half, WORKPLANE_LINE_ELEVATION, half, -half, WORKPLANE_LINE_ELEVATION, -half,
    ];
    const outlineGeometry = new THREE.BufferGeometry();
    outlineGeometry.setAttribute("position", new THREE.Float32BufferAttribute(outlinePoints, 3));
    const outline = new THREE.LineSegments(outlineGeometry, outlineMaterial);
    outline.renderOrder = 951;
    layer.add(outline);

    const markerMaterial = new THREE.MeshBasicMaterial({
      color,
      depthTest: false,
      depthWrite: false,
      transparent: true,
      opacity: 0.95,
    });
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 3.4, 12), markerMaterial);
    stem.position.y = 1.9;
    const arrow = new THREE.Mesh(new THREE.ConeGeometry(1.15, 2.6, 16), markerMaterial);
    arrow.position.y = 4.7;
    const marker = new THREE.Group();
    marker.add(stem, arrow);
    marker.renderOrder = 952;
    layer.add(marker);
  }

  const normal = new THREE.Vector3(workplane.normal.x, workplane.normal.y, workplane.normal.z);
  layer.position.set(
    workplane.origin.x + normal.x * 0.04,
    workplane.origin.y + normal.y * 0.04,
    workplane.origin.z + normal.z * 0.04,
  );
  layer.quaternion.copy(placementWorkplaneQuaternion(workplane));
  layer.visible = true;
  setObjectRenderLayer(layer, RENDER_LAYER_PREVIEWS);
  layer.updateMatrixWorld(true);
  state.needsRender = true;
}

/**
 * The workplane lined up with a shape that moves along its own axes (setting "Show the shape's workplane while
 * moving"): a square grid patch in the hover preview's cyan, its lines fading towards the edge, with an outline. A
 * guide only: it takes no clicks, hides nothing behind it, and the real workplane stays as it is. Null hides it.
 */
export function syncShapeWorkplanePreview(
  state: ThreeState | null,
  preview: { workplane: PlacementWorkplane; size: number; spacing: number } | null,
  theme: ResolvedAppTheme,
) {
  if (!state) return;
  let layer = state.scene.getObjectByName("ShapeWorkplanePreview") as THREE.Group | undefined;
  if (!preview) {
    if (layer?.visible) {
      layer.visible = false;
      state.needsRender = true;
    }
    return;
  }
  if (!layer) {
    layer = new THREE.Group();
    layer.name = "ShapeWorkplanePreview";
    state.scene.add(layer);
  }
  const signature = `${theme}:${preview.size}:${preview.spacing}`;
  if (layer.userData.previewSignature !== signature) {
    disposeChildren(layer);
    layer.userData.previewSignature = signature;
    const color = new THREE.Color(theme === "dark" ? "#69d9ff" : "#079bc6");
    const half = preview.size / 2;
    const patch = new THREE.Mesh(
      new THREE.PlaneGeometry(preview.size, preview.size),
      new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.08,
        side: THREE.DoubleSide,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -4,
      }),
    );
    patch.rotation.x = -Math.PI / 2;
    patch.renderOrder = 940;
    layer.add(patch);
    // Each line fades from the middle to the edge, and lines further out are fainter: RGBA per end.
    const positions: number[] = [];
    const colors: number[] = [];
    const lineCount = Math.floor(half / preview.spacing + 1e-9);
    const fade = (offset: number) => Math.max(0, 1 - Math.abs(offset) / half) * 0.7;
    for (let index = -lineCount; index <= lineCount; index += 1) {
      const at = index * preview.spacing;
      const strength = fade(at);
      if (strength <= 0) continue;
      for (const [x1, z1, x2, z2] of [[at, -half, at, 0], [at, 0, at, half], [-half, at, 0, at], [0, at, half, at]]) {
        positions.push(x1, WORKPLANE_LINE_ELEVATION, z1, x2, WORKPLANE_LINE_ELEVATION, z2);
        const end = (x: number, z: number) => strength * Math.max(0, 1 - Math.max(Math.abs(x), Math.abs(z)) / half);
        colors.push(color.r, color.g, color.b, end(x1, z1), color.r, color.g, color.b, end(x2, z2));
      }
    }
    const gridGeometry = new THREE.BufferGeometry();
    gridGeometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    gridGeometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 4));
    const grid = new THREE.LineSegments(gridGeometry, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false }));
    grid.renderOrder = 941;
    layer.add(grid);
    const outlineGeometry = new THREE.BufferGeometry();
    outlineGeometry.setAttribute("position", new THREE.Float32BufferAttribute([
      -half, WORKPLANE_LINE_ELEVATION, -half, half, WORKPLANE_LINE_ELEVATION, -half,
      half, WORKPLANE_LINE_ELEVATION, -half, half, WORKPLANE_LINE_ELEVATION, half,
      half, WORKPLANE_LINE_ELEVATION, half, -half, WORKPLANE_LINE_ELEVATION, half,
      -half, WORKPLANE_LINE_ELEVATION, half, -half, WORKPLANE_LINE_ELEVATION, -half,
    ], 3));
    const outline = new THREE.LineSegments(outlineGeometry, new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.35, depthWrite: false }));
    outline.renderOrder = 942;
    layer.add(outline);
  }
  const { workplane } = preview;
  layer.position.set(workplane.origin.x, workplane.origin.y, workplane.origin.z);
  layer.quaternion.copy(placementWorkplaneQuaternion(workplane));
  layer.visible = true;
  setObjectRenderLayer(layer, RENDER_LAYER_PREVIEWS);
  layer.traverse((child) => {
    child.raycast = () => {};
  });
  layer.updateMatrixWorld(true);
  state.needsRender = true;
}

export const WORKPLANE_LABEL_TEXTURE_WIDTH = 1024;

/**
 * Flat label along the near edge of a workplane: the design's name on the
 * left, the chosen printer on the right.
 *
 * Drawn into a canvas rather than built from glyph geometry: it is a single
 * static string that never needs to be a solid, and a texture costs one quad.
 */
/**
 * Arrows for X, Y and Z at the plate's front left corner, in the frame of the workplane they sit
 * on: X to the right, Y towards the front (as the Y field counts), Z up. They are flat-coloured,
 * never take a click, and the letters stay readable from every side.
 */
/** The shaded strip one nozzle alone reaches, with its words running along it as the slicer writes them. */
export function createNozzleStrip(strip: NozzleStrip, depth: number, color: string, outline: string, opacityBelow: number) {
  const group = new THREE.Group();
  group.name = `NozzleStrip-${strip.side}`;
  group.position.x = strip.x;
  const flat = (width: number, length: number, material: THREE.MeshBasicMaterial, order: number) => {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, length), material);
    mesh.rotation.x = -Math.PI / 2;
    mesh.renderOrder = order;
    group.add(mesh);
    return mesh;
  };
  const shade = flat(strip.width, depth, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.13, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 8 }), -9);
  // Seen from below the shade thins with the plate it lies on.
  thinPlateFromBelow(shade, opacityBelow);

  const text = t(strip.side === "left" ? "workplane.leftNozzleOnly" : "workplane.rightNozzleOnly");
  // A narrow strip has its words no smaller than can be read; they reach a little over its inner edge then.
  const height = Math.max(8, Math.min(14, strip.width * 0.6));
  const length = Math.min(depth * 0.6, height * 14);
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = Math.max(1, Math.round((1024 * height) / length));
  const context = canvas.getContext("2d");
  if (!context) return group;
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.lineJoin = "round";
  let size = Math.round(canvas.height * 0.72);
  context.font = `700 ${size}px ${WORKPLANE_LABEL_FONT_STACK}`;
  const measured = context.measureText(text).width;
  if (measured > canvas.width * 0.97) {
    size = Math.floor((size * canvas.width * 0.97) / measured);
    context.font = `700 ${size}px ${WORKPLANE_LABEL_FONT_STACK}`;
  }
  context.strokeStyle = outline;
  context.lineWidth = size * 0.22;
  context.strokeText(text, canvas.width / 2, canvas.height / 2);
  context.fillStyle = color;
  context.fillText(text, canvas.width / 2, canvas.height / 2);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  const label = flat(length, height, new THREE.MeshBasicMaterial({ map: texture, transparent: true, opacity: 0.75, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 }), 2);
  // Read from the front on the left side, from the back on the right, as the slicer has it.
  label.rotation.z = strip.side === "left" ? Math.PI / 2 : -Math.PI / 2;
  label.position.y = 0.05;
  if (strip.width < height) label.position.x = ((strip.side === "left" ? 1 : -1) * (height - strip.width)) / 2;
  return group;
}

export function createAxisArrows(width: number, depth: number) {
  const layout = axisArrowLayout(width, depth);
  const group = new THREE.Group();
  group.name = "WorkplaneAxisArrows";
  group.position.set(layout.x, 0.06, layout.z);
  const headLength = Math.min(layout.length * 0.3, 5);
  const shaftRadius = Math.max(0.3, layout.length * 0.022);
  const headRadius = shaftRadius * 3;
  const axes = [
    { letter: "X", color: AXIS_ARROW_COLORS.x, direction: new THREE.Vector3(1, 0, 0) },
    // Y counts towards the back, right-handed (#182): inside, that is minus z.
    { letter: "Y", color: AXIS_ARROW_COLORS.y, direction: new THREE.Vector3(0, 0, -1) },
    { letter: "Z", color: AXIS_ARROW_COLORS.z, direction: new THREE.Vector3(0, 1, 0) },
  ];
  axes.forEach(({ letter, color, direction }) => {
    const arrow = new THREE.Group();
    arrow.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction);
    const material = new THREE.MeshBasicMaterial({ color });
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(shaftRadius, shaftRadius, layout.length - headLength, 14), material);
    shaft.position.y = (layout.length - headLength) / 2;
    const head = new THREE.Mesh(new THREE.ConeGeometry(headRadius, headLength, 20), material);
    head.position.y = layout.length - headLength / 2;
    arrow.add(shaft, head);
    group.add(arrow);

    const canvas = document.createElement("canvas");
    canvas.width = 64;
    canvas.height = 64;
    const context = canvas.getContext("2d");
    if (context) {
      context.textAlign = "center";
      context.textBaseline = "middle";
      context.font = `700 46px ${WORKPLANE_LABEL_FONT_STACK}`;
      context.lineJoin = "round";
      context.lineWidth = 8;
      context.strokeStyle = "rgba(255, 255, 255, 0.92)";
      context.strokeText(letter, 32, 34);
      context.fillStyle = color;
      context.fillText(letter, 32, 34);
      const texture = new THREE.CanvasTexture(canvas);
      texture.colorSpace = THREE.SRGBColorSpace;
      // Hidden behind a body like the arrow itself; it showed through every part in front of it.
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false }));
      const size = Math.max(4, layout.length * 0.3);
      sprite.scale.set(size, size, 1);
      sprite.position.copy(direction.clone().multiplyScalar(layout.length + size * 0.65));
      sprite.renderOrder = 5;
      group.add(sprite);
    }
  });
  // The arrows are a picture, not a body: nothing under the pointer may stop at them.
  group.traverse((object) => {
    object.raycast = () => undefined;
  });
  return group;
}

export function createWorkplaneLabel(
  width: number,
  depth: number,
  color: string,
  opacity: number,
  title: string,
  subtitle = "",
  { align = "left", outline }: { align?: "left" | "right"; outline?: string } = {},
) {
  const layout = workplaneLabelLayout(width, depth);
  if (!title.trim() || layout.width <= 0 || layout.height <= 0) {
    return null;
  }

  const canvas = document.createElement("canvas");
  canvas.width = WORKPLANE_LABEL_TEXTURE_WIDTH;
  canvas.height = Math.round(WORKPLANE_LABEL_TEXTURE_WIDTH / WORKPLANE_LABEL_ASPECT);
  const context = canvas.getContext("2d");
  if (!context) {
    return null;
  }
  context.clearRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = color;
  // Set against the left edge and low in the texture, so the caption keeps to
  // the corner of the plane instead of floating in the middle of empty texture.
  context.textAlign = align;
  const textInset = canvas.width * 0.015;
  const textLeft = align === "right" ? canvas.width - textInset : textInset;
  const textWidth = canvas.width - textInset * 2;
  // A rim in the colour of the plate keeps the grid lines away from the
  // letters, so the caption stays readable where it crosses them.
  context.lineJoin = "round";
  const drawText = (text: string, weight: number, size: number, y: number, alpha = 1) => {
    context.font = `${weight} ${size}px ${WORKPLANE_LABEL_FONT_STACK}`;
    // A long name gets smaller rather than squeezed.
    const measured = context.measureText(text).width;
    if (measured > textWidth) {
      size = Math.floor((size * textWidth) / measured);
      context.font = `${weight} ${size}px ${WORKPLANE_LABEL_FONT_STACK}`;
    }
    if (outline) {
      context.strokeStyle = outline;
      context.lineWidth = size * 0.22;
      context.strokeText(text, textLeft, y, textWidth);
    }
    context.globalAlpha = alpha;
    context.fillText(text, textLeft, y, textWidth);
    context.globalAlpha = 1;
  };
  const caption = subtitle.trim();
  // Every name sits on the same baseline near the bottom, so the design name
  // and the printer line up along the front edge.
  context.textBaseline = "alphabetic";
  const baseline = canvas.height * 0.8;
  if (caption) {
    // Two lines: the detail small on top, the name underneath.
    drawText(caption, 500, Math.round(canvas.height * 0.26), canvas.height * 0.3, 0.78);
    drawText(title, 600, Math.round(canvas.height * 0.46), baseline);
  } else {
    drawText(title.trim(), 700, Math.round(canvas.height * 0.68), baseline);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;

  const label = new THREE.Mesh(
    new THREE.PlaneGeometry(layout.width, layout.height),
    new THREE.MeshBasicMaterial({
      map: texture,
      transparent: true,
      opacity,
      // Sits on the plane it belongs to, but must never hide a model standing
      // on that plane, so it writes no depth and still tests against it.
      depthWrite: false,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -3,
    }),
  );
  label.name = "WorkplaneLabel";
  // Lies flat, reading along +x with its top towards the far edge, which is
  // upright from the default camera, and tucked into the near left corner.
  label.rotation.x = -Math.PI / 2;
  // The printer sits in the near right corner, mirrored from the design name.
  label.position.set(align === "right" ? -layout.lateralOffset : layout.lateralOffset, WORKPLANE_LINE_ELEVATION + 0.01, layout.depthOffset);
  label.renderOrder = 2;
  return label;
}

export function createGridLines(
  width = WORKPLANE_WIDTH,
  depth = WORKPLANE_DEPTH,
  layout: WorkplaneGridLayout = workplaneGridLayout(DEFAULT_WORKSPACE),
  theme: ResolvedAppTheme = "light",
  gridColor = DEFAULT_WORKSPACE.gridColor,
  paletteName: AppThemePalette = "default",
  outlineOnly = false,
  majorColor = "",
  linesGrow = true,
  round = false,
  /** The zero lines in the axis arrows' colours, red along X and green along Y (Discussion #1714); a greyed plate keeps one colour. */
  colouredAxes = false,
) {
  const group = new THREE.Group();
  // On a round plate (#1024) each line runs from rim to rim: half its length either side of the middle.
  const radius = width / 2;
  const across = (coordinate: number, half: number) => (round ? Math.sqrt(Math.max(0, radius * radius - coordinate * coordinate)) : half);
  const palette = workplaneThemePalette(theme, DEFAULT_WORKSPACE.background, gridColor, paletteName, undefined, majorColor).grid;
  const minor = new THREE.LineBasicMaterial({ ...palette.minor, transparent: true, depthWrite: false });
  const major = new THREE.LineBasicMaterial({ ...palette.major, transparent: true, depthWrite: false });
  // The line across the plate's width at Y = 0 is the X axis, the one along its depth at X = 0 the Y axis.
  const axisColourX = colouredAxes ? { ...palette.axis, color: AXIS_ARROW_COLORS.x } : palette.axis;
  const axisColourY = colouredAxes ? { ...palette.axis, color: AXIS_ARROW_COLORS.y } : palette.axis;
  const axisX = new THREE.LineBasicMaterial({ ...axisColourX, transparent: true, depthWrite: false });
  const axisY = new THREE.LineBasicMaterial({ ...axisColourY, transparent: true, depthWrite: false });
  const minorPoints: number[] = [];
  const majorPoints: number[] = [];
  const axisPointsX: number[] = [];
  const axisPointsY: number[] = [];
  const borderPoints: number[] = [];
  const pushLine = (points: number[], from: [number, number, number], to: [number, number, number]) => {
    points.push(...from, ...to);
  };
  const pointsFor = (kind: "axis" | "major" | "minor", along: "depth" | "width") => (kind === "axis" ? (along === "depth" ? axisPointsY : axisPointsX) : kind === "major" ? majorPoints : minorPoints);
  // Every fine and darker line also gets a band on the plate, growing as you zoom in (#143).
  const minorBands: Array<[number, number, number, number]> = [];
  const majorBands: Array<[number, number, number, number]> = [];
  const bandsFor = (kind: "axis" | "major" | "minor") => (kind === "major" ? majorBands : kind === "minor" ? minorBands : null);
  for (const { coordinate: centeredX, kind } of outlineOnly ? [] : workplaneGridLines(width, layout)) {
    const half = across(centeredX, depth / 2);
    if (half <= 0) continue;
    pushLine(pointsFor(kind, "depth"), [centeredX, WORKPLANE_LINE_ELEVATION, -half], [centeredX, WORKPLANE_LINE_ELEVATION, half]);
    bandsFor(kind)?.push([centeredX, -half, centeredX, half]);
  }

  for (const { coordinate: centeredZ, kind } of outlineOnly ? [] : workplaneGridLines(depth, layout)) {
    const half = across(centeredZ, width / 2);
    if (half <= 0) continue;
    pushLine(pointsFor(kind, "width"), [-half, WORKPLANE_LINE_ELEVATION, centeredZ], [half, WORKPLANE_LINE_ELEVATION, centeredZ]);
    bandsFor(kind)?.push([-half, centeredZ, half, centeredZ]);
  }

  const border = new THREE.LineBasicMaterial({ ...palette.border, transparent: true, depthWrite: false });
  // The rim of a round plate as many short pieces, at `inset` inside it.
  const rim = (inset: number) => Array.from({ length: ROUND_PLATE_SEGMENTS }, (_, index): [number, number, number, number] => {
    const from = (index / ROUND_PLATE_SEGMENTS) * Math.PI * 2;
    const to = ((index + 1) / ROUND_PLATE_SEGMENTS) * Math.PI * 2;
    const r = radius - inset;
    return [Math.cos(from) * r, Math.sin(from) * r, Math.cos(to) * r, Math.sin(to) * r];
  });
  if (round) {
    for (const [x1, z1, x2, z2] of rim(0)) pushLine(borderPoints, [x1, WORKPLANE_LINE_ELEVATION, z1], [x2, WORKPLANE_LINE_ELEVATION, z2]);
  } else {
    pushLine(borderPoints, [-width / 2, WORKPLANE_LINE_ELEVATION, -depth / 2], [width / 2, WORKPLANE_LINE_ELEVATION, -depth / 2]);
    pushLine(borderPoints, [width / 2, WORKPLANE_LINE_ELEVATION, -depth / 2], [width / 2, WORKPLANE_LINE_ELEVATION, depth / 2]);
    pushLine(borderPoints, [width / 2, WORKPLANE_LINE_ELEVATION, depth / 2], [-width / 2, WORKPLANE_LINE_ELEVATION, depth / 2]);
    pushLine(borderPoints, [-width / 2, WORKPLANE_LINE_ELEVATION, depth / 2], [-width / 2, WORKPLANE_LINE_ELEVATION, -depth / 2]);
  }

  group.add(linesFromPoints(minorPoints, minor));
  group.add(linesFromPoints(majorPoints, major));
  group.add(linesFromPoints(axisPointsX, axisX));
  group.add(linesFromPoints(axisPointsY, axisY));
  group.add(linesFromPoints(borderPoints, border));
  // Switched off (#240), every line stays one pixel wide whatever the zoom, as in the sketch.
  if (!linesGrow) return group;
  const gridBands = workplaneGridBandWidths(layout.step);
  // The darker lines first, so they stay whole where a fine line crosses them.
  if (majorBands.length) group.add(bandsFromSegments(majorBands, gridBands.major, palette.major, { order: 1 }));
  if (minorBands.length) group.add(bandsFromSegments(minorBands, gridBands.minor, palette.minor, { order: 1.5 }));

  // A line is one pixel wide whatever the zoom, so the centre cross and the border also get
  // a narrow band on the plate: stronger, and growing as you zoom in, as in similar tools (#143).
  const axisBand = THREE.MathUtils.clamp(Math.min(width, depth) * 0.0012, 0.15, 1);
  const borderBand = axisBand * 2;
  // Zoomed out, the cross no longer shrinks with the plate below AXIS_MIN_PIXELS, or it is lost among the darker
  // lines (Discussion #1666): each arm is a band 1 mm wide, stretched across before every frame.
  if (!outlineOnly) {
    group.add(
      axisCrossArm(bandsFromSegments([[0, -depth / 2, 0, depth / 2]], 1, axisColourY), "x", axisBand),
      axisCrossArm(bandsFromSegments([[-width / 2, 0, width / 2, 0]], 1, axisColourX), "z", axisBand),
    );
  }
  // The border band lies inside the plate, so the plate keeps its size.
  const inset = borderBand / 2;
  group.add(bandsFromSegments(round ? rim(inset) : [
    [-width / 2, -depth / 2 + inset, width / 2, -depth / 2 + inset],
    [-width / 2, depth / 2 - inset, width / 2, depth / 2 - inset],
    [-width / 2 + inset, -depth / 2, -width / 2 + inset, depth / 2],
    [width / 2 - inset, -depth / 2, width / 2 - inset, depth / 2],
  ], borderBand, palette.border));

  return group;
}

/** Flat bands of a width in millimetres along segments (x1, z1, x2, z2) on the plate. */
/**
 * `crossings`: where bands cross, each pixel is drawn once instead of the see-through colour
 * twice, which would leave a darker dot at every crossing of the grid. The band writes depth and
 * the next one at the same depth gives way; `order` decides which kind is drawn first and so
 * wins at a crossing.
 */
export function bandsFromSegments(segments: Array<[number, number, number, number]>, bandWidth: number, look: { color: string; opacity: number }, crossings?: { order: number }) {
  const positions: number[] = [];
  for (const [x1, z1, x2, z2] of segments) {
    const length = Math.hypot(x2 - x1, z2 - z1) || 1;
    const nx = (-(z2 - z1) / length) * (bandWidth / 2);
    const nz = ((x2 - x1) / length) * (bandWidth / 2);
    const y = WORKPLANE_LINE_ELEVATION;
    positions.push(
      x1 - nx, y, z1 - nz, x2 - nx, y, z2 - nz, x2 + nx, y, z2 + nz,
      x1 - nx, y, z1 - nz, x2 + nx, y, z2 + nz, x1 + nx, y, z1 + nz,
    );
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  const bands = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({
    color: look.color,
    opacity: look.opacity,
    transparent: true,
    depthWrite: Boolean(crossings),
    depthFunc: crossings ? THREE.LessDepth : THREE.LessEqualDepth,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -3,
  }));
  bands.renderOrder = crossings?.order ?? 1;
  return bands;
}

const crossCentre = new THREE.Vector3();
const crossLook = new THREE.Vector3();
const crossViewport = new THREE.Vector2();

/**
 * An arm of the centre cross (a band 1 mm wide, see bandsFromSegments), stretched along `across` to `bandWidth` mm - or
 * wider, so that it stays AXIS_MIN_PIXELS wide on the screen at the plate's middle (Discussion #1666). Set before every
 * frame: the matrix is taken over right after, so it holds for the frame being drawn.
 */
function axisCrossArm(arm: THREE.Mesh, across: "x" | "z", bandWidth: number) {
  arm.scale[across] = bandWidth;
  arm.onBeforeRender = (renderer, _scene, camera) => {
    renderer.getSize(crossViewport);
    let perPixel = Number.NaN;
    if ((camera as THREE.PerspectiveCamera).isPerspectiveCamera) {
      arm.getWorldPosition(crossCentre);
      camera.getWorldDirection(crossLook);
      const depth = crossCentre.sub(camera.getWorldPosition(new THREE.Vector3())).dot(crossLook);
      perPixel = mmPerScreenPixel({ perspective: true, fovDegrees: (camera as THREE.PerspectiveCamera).fov }, depth, crossViewport.y);
    } else if ((camera as THREE.OrthographicCamera).isOrthographicCamera) {
      const ortho = camera as THREE.OrthographicCamera;
      perPixel = mmPerScreenPixel({ perspective: false, top: ortho.top, bottom: ortho.bottom, zoom: ortho.zoom }, 0, crossViewport.y);
    }
    const next = axisCrossWidth(bandWidth, perPixel);
    if (Math.abs(arm.scale[across] - next) <= 1e-9) return;
    arm.scale[across] = next;
    arm.updateMatrix();
    arm.updateMatrixWorld();
  };
  return arm;
}

export function linesFromPoints(points: number[], material: THREE.LineBasicMaterial) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
  const lines = new THREE.LineSegments(geometry, material);
  lines.renderOrder = 1;
  return lines;
}

export function updateSectionPlaneHelper(
  state: ThreeState,
  settings: SectionPlaneSettings,
  workspace: WorkspaceSettings,
) {
  if (!settings.enabled || !settings.showPlane) {
    if (state.sectionPlaneHelper) {
      state.scene.remove(state.sectionPlaneHelper);
      disposeObject(state.sectionPlaneHelper);
      state.sectionPlaneHelper = null;
      state.needsRender = true;
    }
    return;
  }

  const bounds = new THREE.Box3();
  state.shapeRecords.forEach((record) => {
    if (!record.shape.hidden) bounds.expandByObject(record.object);
  });

  const center = bounds.isEmpty()
    ? new THREE.Vector3(0, 20, 0)
    : bounds.getCenter(new THREE.Vector3());
  const size = bounds.isEmpty()
    ? new THREE.Vector3(workspace.width, 40, workspace.depth)
    : bounds.getSize(new THREE.Vector3());

  const spanX = Math.max(size.x * 1.3, workspace.width * 0.85, 80);
  const spanY = Math.max(size.y * 1.3, 50);
  const spanZ = Math.max(size.z * 1.3, workspace.depth * 0.85, 80);

  let helper = state.sectionPlaneHelper;
  if (!helper) {
    helper = new THREE.Group();
    helper.name = "SectionPlaneHelper";

    const quadGeom = new THREE.PlaneGeometry(1, 1);
    const quadMat = new THREE.MeshBasicMaterial({
      color: "#00b4d8",
      transparent: true,
      opacity: 0.15,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const quad = new THREE.Mesh(quadGeom, quadMat);
    quad.name = "SectionPlaneQuad";
    // Always after see-through bodies (0), FlushHatch (1), and selected edges (2), so its tint does not flip with the view.
    quad.renderOrder = 3;

    const borderGeom = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(-0.5, -0.5, 0),
      new THREE.Vector3(0.5, -0.5, 0),
      new THREE.Vector3(0.5, 0.5, 0),
      new THREE.Vector3(-0.5, 0.5, 0),
    ]);
    const borderMat = new THREE.LineBasicMaterial({
      color: "#00b4d8",
      transparent: true,
      opacity: 0.85,
      linewidth: 1.5,
      depthWrite: false,
    });
    const border = new THREE.LineLoop(borderGeom, borderMat);
    border.renderOrder = 4;
    border.name = "SectionPlaneBorder";

    helper.add(quad);
    helper.add(border);
    setObjectRenderLayer(helper, RENDER_LAYER_HELPERS);
    state.scene.add(helper);
    state.sectionPlaneHelper = helper;
  }

  const quad = helper.getObjectByName("SectionPlaneQuad") as THREE.Mesh;
  const border = helper.getObjectByName("SectionPlaneBorder") as THREE.LineLoop;

  const frame = settings.frame ?? null;
  if (frame) {
    // A turned plane (#644): laid out in the frame as below, then turned into it. The design's box does not
    // say how far it reaches across a turned plane, so the square spans its diagonal.
    const [cx, cy, cz] = sectionPointToFrame([center.x, center.y, center.z], frame);
    const span = Math.max(size.length() * 1.15, 80);
    const local = settings.axis === "x" ? [settings.offset, cy, cz] : settings.axis === "y" ? [cx, settings.offset, cz] : [cx, cy, settings.offset];
    const [px, py, pz] = sectionPointFromFrame(local as [number, number, number], frame);
    helper.position.set(px, py, pz);
    const basis = new THREE.Matrix4().makeBasis(
      new THREE.Vector3(frame.xAxis.x, frame.xAxis.y, frame.xAxis.z),
      new THREE.Vector3(frame.yAxis.x, frame.yAxis.y, frame.yAxis.z),
      new THREE.Vector3(frame.zAxis.x, frame.zAxis.y, frame.zAxis.z),
    );
    const turn = new THREE.Euler(...(settings.axis === "x" ? [0, Math.PI / 2, 0] : settings.axis === "y" ? [-Math.PI / 2, 0, 0] : [0, 0, 0]) as [number, number, number]);
    helper.quaternion.setFromRotationMatrix(basis).multiply(new THREE.Quaternion().setFromEuler(turn));
    quad.scale.set(span, span, 1);
    border.scale.set(span, span, 1);
  } else if (settings.axis === "x") {
    helper.position.set(settings.offset, center.y, center.z);
    helper.rotation.set(0, Math.PI / 2, 0);
    quad.scale.set(spanZ, spanY, 1);
    border.scale.set(spanZ, spanY, 1);
  } else if (settings.axis === "y") {
    helper.position.set(center.x, settings.offset, center.z);
    helper.rotation.set(-Math.PI / 2, 0, 0);
    quad.scale.set(spanX, spanZ, 1);
    border.scale.set(spanX, spanZ, 1);
  } else {
    helper.position.set(center.x, center.y, settings.offset);
    helper.rotation.set(0, 0, 0);
    quad.scale.set(spanX, spanY, 1);
    border.scale.set(spanX, spanY, 1);
  }

  state.needsRender = true;
}

/**
 * The line where the plane meets the bodies it will split, as pairs of points in world space (#615): the way a slicer
 * draws it, so the cut can be seen on the body and not only guessed from a translucent plane.
 */
export function splitCutOutlinePoints(state: ThreeState, plane: ModelSplitPlane, ids: readonly string[]): number[] {
  if (!ids.length) return [];
  const wanted = new Set(ids);
  const meshes: THREE.Mesh[] = [];
  state.shapeLayer.traverse((child) => {
    if (!(child instanceof THREE.Mesh) || !child.visible || child.userData.cutPreview) return;
    if (typeof child.userData.shapeId === "string" && wanted.has(child.userData.shapeId)) meshes.push(child);
  });
  return planeCrossingSegments(meshes, plane.origin, plane.normal);
}

/**
 * The middles of a split's connectors on the plane, in world space, and the radius of their holes (Discussion #832); for a
 * dovetail, the outlines of its tongues instead, each its foot and its wide top, four corners each, and `rise`, how far and
 * which way the top stands out of the plane.
 */
export type SplitConnectorMarks = {
  points: ReadonlyArray<readonly [number, number, number]>;
  /** The normal of the plane each point lies on, where the planes face different ways; otherwise the plane's normal. */
  normals?: ReadonlyArray<readonly [number, number, number]>;
  radius: number;
  /** The pin at each point as a see-through body (connectorPinGhost): its radius and how far it reaches along the plane's normal and against it. */
  pin?: { radius: number; above: number; below: number } | null;
  /** A lip's two edges on the plane, each a closed outline. */
  lips?: ReadonlyArray<ReadonlyArray<readonly [number, number, number]>>;
  tongues?: ReadonlyArray<{ foot: ReadonlyArray<readonly [number, number, number]>; top: ReadonlyArray<readonly [number, number, number]>; rise: readonly [number, number, number]; pressed?: boolean }>;
  /** Interlocking teeth as 3D wave ribbons along the cut seam. */
  teeth?: ReadonlyArray<{ front: ReadonlyArray<readonly [number, number, number]>; back: ReadonlyArray<readonly [number, number, number]> }>;
  /** The spots set by hand (Discussion #2695), on the plane: each a small cross, also where it got no connector. */
  spots?: ReadonlyArray<readonly [number, number, number]>;
};

/**
 * Screen-space dimensions of the split plane's drag arrow in CSS pixels (Discussion #2681):
 * built in pixel units and scaled each frame by mm-per-pixel so it stays readable on small parts
 * without turning into a giant arrow over long ones, keeping Issue #2429's proportions and halo.
 */
export const SPLIT_ARROW_GROUP_NAME = "SplitPlaneArrow";
export const SPLIT_ARROW_LENGTH_PX = 80;
const SPLIT_ARROW_MIN_HEAD_PX = 12;
const SPLIT_ARROW_MIN_CONE_WIDTH_PX = 10;
const SPLIT_ARROW_MIN_SHAFT_RADIUS_PX = 1.4;
const SPLIT_ARROW_MIN_HALO_GROW_PX = 1.7;
const SPLIT_ARROW_FALLBACK_MM = 12;

const splitArrowCenter = new THREE.Vector3();
const splitArrowCameraPos = new THREE.Vector3();
const splitArrowCameraLook = new THREE.Vector3();
const splitArrowViewport = new THREE.Vector2();

/**
 * Scales the split plane's drag arrow (shaft, cone, halo and hit ball) to keep SPLIT_ARROW_LENGTH_PX CSS pixels
 * long at the current camera and viewport height. Works for both perspective and orthographic cameras, and for
 * both the main 3D view and the second view.
 */
export function updateSplitPlaneArrowScale(
  container: THREE.Object3D | null | undefined,
  camera: THREE.Camera | null | undefined,
  viewportHeight: number,
) {
  if (!container || !camera) return;
  const arrowRoot = container.getObjectByName(SPLIT_ARROW_GROUP_NAME);
  if (!arrowRoot) return;
  camera.updateMatrixWorld();
  arrowRoot.getWorldPosition(splitArrowCenter);
  let worldLength = SPLIT_ARROW_FALLBACK_MM;
  if ((camera as THREE.PerspectiveCamera).isPerspectiveCamera) {
    const persp = camera as THREE.PerspectiveCamera;
    camera.getWorldPosition(splitArrowCameraPos);
    camera.getWorldDirection(splitArrowCameraLook);
    const depth = splitArrowCenter.sub(splitArrowCameraPos).dot(splitArrowCameraLook);
    worldLength = worldLengthForScreenPixels(
      { perspective: true, fovDegrees: persp.fov, zoom: persp.zoom },
      depth,
      viewportHeight,
      SPLIT_ARROW_LENGTH_PX,
      SPLIT_ARROW_FALLBACK_MM,
    );
  } else if ((camera as THREE.OrthographicCamera).isOrthographicCamera) {
    const ortho = camera as THREE.OrthographicCamera;
    worldLength = worldLengthForScreenPixels(
      { perspective: false, top: ortho.top, bottom: ortho.bottom, zoom: ortho.zoom },
      0,
      viewportHeight,
      SPLIT_ARROW_LENGTH_PX,
      SPLIT_ARROW_FALLBACK_MM,
    );
  }
  const nextScale = worldLength / SPLIT_ARROW_LENGTH_PX;
  if (Math.abs(arrowRoot.scale.x - nextScale) <= 1e-9) return;
  arrowRoot.scale.setScalar(nextScale);
  arrowRoot.updateMatrixWorld(true);
}

/** The way a connector mark faces: along the normal of the plane its point lies on, where the marks carry one. */
function splitMarkNormal(plane: ModelSplitPlane, marks: SplitConnectorMarks, index: number) {
  const own = marks.normals?.[index];
  return new THREE.Vector3(...(own ?? plane.normal)).normalize();
}

/** Half the length of each arm of the cross that marks a connector spot set by hand, in mm. */
const SPLIT_SPOT_ARM = 2;

export function syncSplitPlane(state: ThreeState | null, plane: ModelSplitPlane | null, handleActive = false, selectedIds: readonly string[] = [], connectorMarks: SplitConnectorMarks | null = null, stretchLength: number | null = null, stretchFlipped = false) {
  if (!state) return;
  const hadPlane = state.splitLayer.visible || state.splitLayer.children.length > 0;
  disposeChildren(state.splitLayer);
  if (!plane) {
    state.splitLayer.visible = false;
    if (hadPlane) state.needsRender = true;
    return;
  }

  const size = Math.max(10, plane.size);
  // The rectangle fits the part on the plane (Issue #1606); its middle carries the arrow.
  const { center, u, v, width, height } = plane.preview;
  const root = new THREE.Group();
  root.position.set(...center);
  root.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(
    new THREE.Vector3(...u),
    new THREE.Vector3(...v),
    new THREE.Vector3(...plane.normal).normalize(),
  ));

  // The part hides the plane behind and inside it, as a slicer's cut does (Issue #1606): drawn over everything, the plane,
  // its lines and the cut line on the far side piled up into a jumble when seen almost along the plane, close up. Only
  // the plane's outline shows faintly through, so it stays clear how far the plane reaches.
  const surface = new THREE.Mesh(
    new THREE.PlaneGeometry(width, height),
    new THREE.MeshBasicMaterial({
      color: "#d07313",
      transparent: true,
      opacity: 0.24,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  surface.renderOrder = 900;
  root.add(surface);

  const borderGeometry = new THREE.EdgesGeometry(surface.geometry);
  const borderBehind = new THREE.LineSegments(
    borderGeometry,
    new THREE.LineBasicMaterial({ color: "#b35f07", transparent: true, opacity: 0.3, depthTest: false }),
  );
  borderBehind.renderOrder = 900;
  root.add(borderBehind);
  const border = new THREE.LineSegments(
    borderGeometry,
    new THREE.LineBasicMaterial({ color: "#b35f07", transparent: true, opacity: 0.95 }),
  );
  border.renderOrder = 901;
  root.add(border);

  const crossGeometry = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(-width / 2, 0, 0), new THREE.Vector3(width / 2, 0, 0),
    new THREE.Vector3(0, -height / 2, 0), new THREE.Vector3(0, height / 2, 0),
  ]);
  const cross = new THREE.LineSegments(
    crossGeometry,
    new THREE.LineBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.8 }),
  );
  cross.renderOrder = 902;
  root.add(cross);

  // Into more pieces the planes stand where the count puts them (Discussion #2244), and to fit the printer where the plate
  // puts them: no arrow to drag them by.
  const evenly = Boolean(plane.fixed || plane.others?.length);
  // Stretch turned round (Discussion #2428): the arrow points to the side that moves, behind the plane.
  const side = stretchFlipped ? -1 : 1;
  // Made only where they are shown: with the planes spread evenly they were built and dropped on every update.
  if (!evenly) {
    // The arrow (Issue #2429, Discussion #2681): the orange of the other handles, with a light halo all round as the
    // rotate arrows have, so it reads on red, grey and white alike. Built in CSS-pixel units and scaled per frame by
    // updateSplitPlaneArrowScale so its size on screen stays constant regardless of the part's length or zoom.
    const arrowLength = SPLIT_ARROW_LENGTH_PX;
    const headLength = Math.max(SPLIT_ARROW_MIN_HEAD_PX, arrowLength * 0.18);
    const shaftLength = arrowLength - headLength;
    const coneWidth = Math.max(SPLIT_ARROW_MIN_CONE_WIDTH_PX, arrowLength * 0.14);
    const shaftRadius = Math.max(SPLIT_ARROW_MIN_SHAFT_RADIUS_PX, arrowLength * 0.018);
    const haloGrow = Math.max(SPLIT_ARROW_MIN_HALO_GROW_PX, arrowLength * 0.022);

    const arrowRoot = new THREE.Group();
    arrowRoot.name = SPLIT_ARROW_GROUP_NAME;
    const normalGuide = new THREE.Group();
    const arrowParts = (color: string, grow: number, order: number) => {
      const material = new THREE.MeshBasicMaterial({ color, transparent: true, depthTest: false, depthWrite: false });
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(shaftRadius + grow, shaftRadius + grow, shaftLength, 12), material);
      shaft.rotation.x = Math.PI / 2;
      shaft.position.set(0, 0, -arrowLength / 2 + shaftLength / 2);
      const cone = new THREE.Mesh(new THREE.ConeGeometry(coneWidth / 2 + grow, headLength + grow, 16), material);
      cone.rotation.x = Math.PI / 2;
      cone.position.set(0, 0, arrowLength / 2 - headLength / 2);
      shaft.renderOrder = order;
      cone.renderOrder = order;
      shaft.raycast = () => {};
      cone.raycast = () => {};
      return [shaft, cone];
    };
    normalGuide.add(...arrowParts("#fffcf7", haloGrow, 902.5), ...arrowParts(handleActive ? "#f0973a" : "#d3710c", 0, 903));
    if (stretchFlipped) normalGuide.rotation.x = Math.PI;
    arrowRoot.add(normalGuide);

    // The cone alone is a small target; this invisible ball around it (~22 px radius on screen) takes the
    // pointer for dragging the plane along its normal.
    const handleHit = new THREE.Mesh(
      new THREE.SphereGeometry(headLength * 1.5, 12, 8),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    handleHit.position.set(0, 0, side * (arrowLength / 2 - headLength / 2));
    handleHit.userData.splitPlaneHandle = true;
    arrowRoot.add(handleHit);

    arrowRoot.scale.setScalar(SPLIT_ARROW_FALLBACK_MM / arrowLength);
    root.add(arrowRoot);
  }

  // Stretch (Discussion #2235): a second, dashed outline on the arrow's side, as far from the plane as the length. Made
  // longer, the moved side's cut ends up there and the gap between the two is filled; made shorter, the slice between
  // the two comes out. It moves with the length at once, before the stretched part itself is worked out.
  if (stretchLength !== null && Math.abs(stretchLength) >= 0.001) {
    const end = new THREE.Group();
    end.name = "SplitStretchEnd";
    end.position.set(0, 0, side * Math.abs(stretchLength));
    const endFill = new THREE.Mesh(
      surface.geometry,
      new THREE.MeshBasicMaterial({ color: "#d07313", transparent: true, opacity: 0.1, side: THREE.DoubleSide, depthWrite: false }),
    );
    endFill.raycast = () => {};
    endFill.renderOrder = 900;
    end.add(endFill);
    const endBorder = new THREE.LineSegments(
      borderGeometry,
      new THREE.LineDashedMaterial({ color: "#b35f07", transparent: true, opacity: 0.95, dashSize: Math.max(1, size * 0.03), gapSize: Math.max(0.6, size * 0.02) }),
    );
    endBorder.computeLineDistances();
    endBorder.raycast = () => {};
    endBorder.renderOrder = 901;
    end.add(endBorder);
    root.add(end);
  }

  root.traverse((child) => child.layers.set(RENDER_LAYER_PREVIEWS));
  state.splitLayer.add(root);

  // The further planes of a cut into more pieces, each drawn as the first one, without the arrow.
  plane.others?.forEach((other) => {
    const { center: otherCenter, u: otherU, v: otherV, width: otherWidth, height: otherHeight } = other.preview;
    const group = new THREE.Group();
    group.name = "SplitPiecePlane";
    group.position.set(...otherCenter);
    group.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(
      new THREE.Vector3(...otherU),
      new THREE.Vector3(...otherV),
      new THREE.Vector3(...other.normal).normalize(),
    ));
    const otherSurface = new THREE.Mesh(new THREE.PlaneGeometry(otherWidth, otherHeight), surface.material);
    otherSurface.renderOrder = 900;
    const otherBorderGeometry = new THREE.EdgesGeometry(otherSurface.geometry);
    const otherBorderBehind = new THREE.LineSegments(otherBorderGeometry, borderBehind.material);
    otherBorderBehind.renderOrder = 900;
    const otherBorder = new THREE.LineSegments(otherBorderGeometry, border.material);
    otherBorder.renderOrder = 901;
    group.add(otherSurface, otherBorderBehind, otherBorder);
    group.traverse((child) => child.layers.set(RENDER_LAYER_PREVIEWS));
    state.splitLayer.add(group);
  });

  const outlinePoints = [plane, ...(plane.others ?? [])].flatMap((each) => splitCutOutlinePoints(state, each, selectedIds));
  if (outlinePoints.length) {
    const outlineGeometry = new THREE.BufferGeometry();
    outlineGeometry.setAttribute("position", new THREE.Float32BufferAttribute(outlinePoints, 3));
    // Bright where it can be seen, faint where it runs behind the part (Issue #1606): seen close up, the near and the far
    // line were equally bright, and which of them was the cut could not be told. The bright one is pulled a hair towards
    // the camera, as the edges of the edge tool are, so the face it lies on does not hide it.
    const behindMaterial = new THREE.LineBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.28, depthTest: false });
    const behind = new THREE.LineSegments(outlineGeometry, behindMaterial);
    behind.name = "SplitCutLineBehind";
    behind.renderOrder = 904;
    behind.layers.set(RENDER_LAYER_PREVIEWS);
    state.splitLayer.add(behind);
    const outlineMaterial = new THREE.LineBasicMaterial({ color: "#ffffff", transparent: true, opacity: 1 });
    pullModifierEdgeTowardCamera(outlineMaterial);
    const outline = new THREE.LineSegments(outlineGeometry, outlineMaterial);
    outline.name = "SplitCutLine";
    outline.renderOrder = 905;
    outline.layers.set(RENDER_LAYER_PREVIEWS);
    state.splitLayer.add(outline);
  }
  // Each connector as the ring of its hole on the plane, filled faintly, drawn over the bodies like the cut line.
  if (connectorMarks?.points.length && connectorMarks.radius > 0) {
    const ring = new THREE.BufferGeometry().setFromPoints(Array.from({ length: 48 }, (_, index) => {
      const angle = (index / 48) * Math.PI * 2;
      return new THREE.Vector3(Math.cos(angle) * connectorMarks.radius, Math.sin(angle) * connectorMarks.radius, 0);
    }));
    const disc = new THREE.CircleGeometry(connectorMarks.radius, 48);
    const ringMaterial = new THREE.LineBasicMaterial({ color: "#ffffff", transparent: true, opacity: 1, depthTest: false });
    const discMaterial = new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.45, side: THREE.DoubleSide, depthTest: false, depthWrite: false });
    const marks = new THREE.Group();
    marks.name = "SplitConnectorMarks";
    connectorMarks.points.forEach((point, index) => {
      const facing = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), splitMarkNormal(plane, connectorMarks, index));
      const outlineLoop = new THREE.LineLoop(ring, ringMaterial);
      const fill = new THREE.Mesh(disc, discMaterial);
      [outlineLoop, fill].forEach((mark) => {
        mark.position.set(point[0], point[1], point[2]);
        mark.quaternion.copy(facing);
        mark.renderOrder = 906;
        mark.layers.set(RENDER_LAYER_PREVIEWS);
        marks.add(mark);
      });
    });
    state.splitLayer.add(marks);
  }
  // The spots set by hand as small crosses on the plane, in the plane's orange, so one that got no connector shows as well.
  if (connectorMarks?.spots?.length) {
    const arm = SPLIT_SPOT_ARM;
    const { u, v } = plane.preview;
    const cross = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(...u).multiplyScalar(-arm), new THREE.Vector3(...u).multiplyScalar(arm),
      new THREE.Vector3(...v).multiplyScalar(-arm), new THREE.Vector3(...v).multiplyScalar(arm),
    ]);
    const crossMaterial = new THREE.LineBasicMaterial({ color: "#ff8a00", transparent: true, opacity: 1, depthTest: false });
    const marks = new THREE.Group();
    marks.name = "SplitSpotMarks";
    connectorMarks.spots.forEach((point) => {
      const mark = new THREE.LineSegments(cross, crossMaterial);
      mark.position.set(point[0], point[1], point[2]);
      mark.renderOrder = 907;
      mark.layers.set(RENDER_LAYER_PREVIEWS);
      marks.add(mark);
    });
    state.splitLayer.add(marks);
  }
  /*
   * Each dowel, piece of filament or peg also lies through the plane as the see-through body it will be, as a dovetail's
   * tongue does (Discussion #2251): on a thin plate the cut face is seen from its edge and the rings on it are all but
   * hidden, and a hole for filament is small. Its ends are outlined, so its length reads against the body.
   */
  const pin = connectorMarks?.pin;
  if (connectorMarks?.points.length && pin && pin.radius > 0 && pin.above + pin.below > 0) {
    const length = pin.above + pin.below;
    // A cylinder is made along y: turned onto the normal, its middle moved to where the pin's middle lies.
    const body = new THREE.CylinderGeometry(pin.radius, pin.radius, length, 32);
    const bodyMaterial = new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthTest: false, depthWrite: false });
    const bodyEdgeMaterial = new THREE.LineBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.85, depthTest: false });
    const bodyEdges = new THREE.EdgesGeometry(body);
    const ghosts = new THREE.Group();
    ghosts.name = "SplitPinGhosts";
    connectorMarks.points.forEach((point, index) => {
      const normal = splitMarkNormal(plane, connectorMarks, index);
      const along = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), normal);
      [new THREE.Mesh(body, bodyMaterial), new THREE.LineSegments(bodyEdges, bodyEdgeMaterial)].forEach((ghost) => {
        ghost.position.set(point[0], point[1], point[2]).addScaledVector(normal, (pin.above - pin.below) / 2);
        ghost.quaternion.copy(along);
        ghost.renderOrder = 906;
        ghost.layers.set(RENDER_LAYER_PREVIEWS);
        ghosts.add(ghost);
      });
    });
    state.splitLayer.add(ghosts);
  }
  if (connectorMarks?.lips?.length) {
    const lipMaterial = new THREE.LineBasicMaterial({ color: "#ffffff", transparent: true, opacity: 1, depthTest: false });
    const marks = new THREE.Group();
    marks.name = "SplitLipMarks";
    connectorMarks.lips.forEach((outline) => {
      const line = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(outline.map(([x, y, z]) => new THREE.Vector3(x, y, z))), lipMaterial);
      line.renderOrder = 906;
      line.layers.set(RENDER_LAYER_PREVIEWS);
      marks.add(line);
    });
    state.splitLayer.add(marks);
  }
  /*
   * A dovetail's tongues as their outlines on the plane: the foot filled faintly like a dowel's ring, the wide top a
   * fainter line about it. Each also stands out of the plane as the see-through body it will be, and an arrow at each end
   * shows the way the halves slide together along it (Discussion #2129). Grip fins are shown the same way, without the
   * arrows: their halves are pressed straight together.
   */
  if (connectorMarks?.tongues?.length) {
    const footMaterial = new THREE.LineBasicMaterial({ color: "#ffffff", transparent: true, opacity: 1, depthTest: false });
    const topMaterial = new THREE.LineBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.6, depthTest: false });
    const fillMaterial = new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.45, side: THREE.DoubleSide, depthTest: false, depthWrite: false });
    const marks = new THREE.Group();
    marks.name = "SplitTongueMarks";
    const corners = (points: ReadonlyArray<readonly [number, number, number]>) => points.map((point) => new THREE.Vector3(point[0], point[1], point[2]));
    const bodyMaterial = new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthTest: false, depthWrite: false });
    const bodyEdgeMaterial = new THREE.LineBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.85, depthTest: false });
    const arrowColor = new THREE.Color("#ffffff");
    connectorMarks.tongues.forEach(({ foot, top, rise, pressed }) => {
      const fill = new THREE.BufferGeometry().setFromPoints(corners(foot));
      fill.setIndex([0, 1, 2, 0, 2, 3]);
      // The body: its foot on the plane, its wide top lifted out of it by the tongue's depth.
      const lifted = top.map(([x, y, z]) => [x + rise[0], y + rise[1], z + rise[2]] as const);
      const body = new THREE.BufferGeometry().setFromPoints(corners([...foot, ...lifted]));
      body.setIndex([0, 1, 2, 0, 2, 3, 4, 6, 5, 4, 7, 6, 0, 5, 1, 0, 4, 5, 1, 6, 2, 1, 5, 6, 2, 7, 3, 2, 6, 7, 3, 4, 0, 3, 7, 4]);
      const bodyEdges = new THREE.LineSegments(new THREE.EdgesGeometry(body), bodyEdgeMaterial);
      const marksOfTongue: THREE.Object3D[] = [
        new THREE.Mesh(fill, fillMaterial),
        new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(corners(foot)), footMaterial),
        // Grip fins are pressed straight in: their tip is shown where it is, on the body, not as an outline on the plane.
        ...(pressed ? [] : [new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(corners(top)), topMaterial)]),
        new THREE.Mesh(body, bodyMaterial),
        bodyEdges,
      ];
      // An arrow out of each end along the tongue, at half its depth, as long as a quarter of it (5 to 20 mm).
      const [start, end] = [corners([foot[0], foot[3]]), corners([foot[1], foot[2]])].map(([a, b]) => a.add(b).multiplyScalar(0.5));
      const along = end.clone().sub(start);
      const length = along.length();
      if (length > 1e-6 && !pressed) {
        along.normalize();
        const lift = new THREE.Vector3(rise[0], rise[1], rise[2]).multiplyScalar(0.5);
        const arrowLength = Math.min(20, Math.max(5, length / 4));
        const gap = Math.min(2, arrowLength / 4);
        [[end, along], [start, along.clone().negate()]].forEach(([from, way]) => {
          const arrow = new THREE.ArrowHelper(way, from.clone().add(lift).addScaledVector(way, gap), arrowLength, arrowColor, arrowLength * 0.35, arrowLength * 0.25);
          // three.js gives every ArrowHelper the same line and cone geometry; clearing the split layer disposes what it
          // holds, so each arrow gets copies of its own (the shared ones were only uploaded again, Antigravity round 32).
          arrow.line.geometry = arrow.line.geometry.clone();
          arrow.cone.geometry = arrow.cone.geometry.clone();
          arrow.traverse((part) => {
            const material = (part as THREE.Mesh).material as THREE.Material | undefined;
            if (material) {
              material.depthTest = false;
              material.transparent = true;
            }
          });
          marksOfTongue.push(arrow);
        });
      }
      marksOfTongue.forEach((mark) => {
        mark.traverse((part) => {
          part.renderOrder = 906;
          part.layers.set(RENDER_LAYER_PREVIEWS);
        });
        marks.add(mark);
      });
    });
    state.splitLayer.add(marks);
  }
  if (connectorMarks?.teeth?.length) {
    const edgeMaterial = new THREE.LineBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.95, depthTest: false });
    const ribMaterial = new THREE.LineBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.5, depthTest: false });
    const surfaceMaterial = new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthTest: false, depthWrite: false });
    const marks = new THREE.Group();
    marks.name = "SplitTeethMarks";
    connectorMarks.teeth.forEach(({ front, back }) => {
      if (front.length < 2 || front.length !== back.length) return;
      const frontVecs = front.map(([x, y, z]) => new THREE.Vector3(x, y, z));
      const backVecs = back.map(([x, y, z]) => new THREE.Vector3(x, y, z));
      const frontLine = new THREE.Line(new THREE.BufferGeometry().setFromPoints(frontVecs), edgeMaterial);
      const backLine = new THREE.Line(new THREE.BufferGeometry().setFromPoints(backVecs), edgeMaterial);
      const ribPoints: THREE.Vector3[] = [];
      const quadPositions: number[] = [];
      const quadIndices: number[] = [];
      for (let index = 0; index < frontVecs.length; index += 1) {
        ribPoints.push(frontVecs[index], backVecs[index]);
        quadPositions.push(frontVecs[index].x, frontVecs[index].y, frontVecs[index].z);
        quadPositions.push(backVecs[index].x, backVecs[index].y, backVecs[index].z);
        if (index + 1 < frontVecs.length) {
          const a = index * 2;
          const b = a + 1;
          const c = a + 2;
          const d = a + 3;
          quadIndices.push(a, c, b, b, c, d);
        }
      }
      const ribs = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(ribPoints), ribMaterial);
      const surfaceGeo = new THREE.BufferGeometry();
      surfaceGeo.setAttribute("position", new THREE.Float32BufferAttribute(quadPositions, 3));
      surfaceGeo.setIndex(quadIndices);
      const surface = new THREE.Mesh(surfaceGeo, surfaceMaterial);
      [surface, frontLine, backLine, ribs].forEach((part) => {
        part.renderOrder = 906;
        part.layers.set(RENDER_LAYER_PREVIEWS);
        marks.add(part);
      });
    });
    state.splitLayer.add(marks);
  }
  // The layer was rebuilt: its matrices are current at once, or a pointer move before the next frame would pick the arrow at the origin.
  state.splitLayer.updateMatrixWorld(true);
  if (state.camera && state.renderer) {
    state.renderer.getSize(splitArrowViewport);
    updateSplitPlaneArrowScale(state.splitLayer, state.camera, splitArrowViewport.y);
  }
  state.splitLayer.visible = true;
  state.needsRender = true;
}

/**
 * The view is going: whatever still hangs on the scene is disposed of, and the renderer gives its WebGL context back.
 *
 * The layers are emptied by the view itself; this takes the rest - marks, guides and highlights that were hung on the
 * scene directly - so their shared materials and geometries are counted as free again. Without forceContextLoss the
 * browser keeps the context, and all it holds on the graphics card, until the canvas is collected some time later; a
 * view is made anew for every visit to the sketcher and for every design opened.
 */
export function disposeViewportScene(scene: THREE.Object3D, renderer: Pick<THREE.WebGLRenderer, "dispose" | "forceContextLoss">) {
  [...scene.children].forEach((child) => {
    scene.remove(child);
    disposeObject(child);
  });
  unwatchCachedGeometries(scene);
  renderer.dispose();
  releaseDisposeListeners(renderer);
  renderer.forceContextLoss();
}

/**
 * Three.js OrbitControls.disconnect() removes its capture-phase keydown listener from `domElement.getRootNode()`.
 * When React runs a useEffect cleanup on unmount, `domElement` has already been detached from the document, so
 * `getRootNode()` returns the detached subtree root instead of `ownerDocument`, leaking the listener on `document`
 * and retaining the entire detached viewport/editor DOM tree. Remove from `ownerDocument` as well.
 */
export function disposeOrbitControls(controls: OrbitControls) {
  const dom = controls.domElement as HTMLElement | null;
  const doc = dom?.ownerDocument ?? null;
  const internal = controls as unknown as {
    _interceptControlDown?: EventListener;
    _interceptControlUp?: EventListener;
  };
  controls.dispose();
  if (doc) {
    if (internal._interceptControlDown) doc.removeEventListener("keydown", internal._interceptControlDown, { capture: true });
    if (internal._interceptControlUp) doc.removeEventListener("keyup", internal._interceptControlUp, { capture: true });
  }
}
