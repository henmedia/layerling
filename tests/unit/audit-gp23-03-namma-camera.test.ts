import * as THREE from "three";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { constrainCamera } from "@/components/WorkplaneViewport";
import type { ShapeRenderRecord, ThreeState } from "@/components/workplane/ViewportOverlays";
import {
  CAMERA_FOV,
  CAMERA_MAX_DISTANCE,
  CAMERA_MIN_DISTANCE,
  cameraMaxDistanceForSpan,
  cameraSceneSpanOf,
  fitCameraDepthRange,
  frameBounds,
  frameBoundsToView,
  orthographicZoomRange,
  platesSceneSpan,
  sceneReachSpan,
  toggleCameraProjection,
  zoomCameraBy,
} from "@/components/workplane/cameraRig";
import { saveViewInSlot, showViewInSlot } from "@/components/workplane/cameraViews";
import { goBackFromHeldView, holdView } from "@/components/workplane/viewLock";
import { rebuildWorkplane } from "@/components/workplane/viewportScene";
import { platesBounds } from "@/lib/buildPlates";
import { printerPresetById } from "@/lib/printBed";
import { moveCameraBySpaceMouse, SPACE_MOUSE_NO_INVERT, SPACE_MOUSE_REST } from "@/lib/spaceMouse";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape, WorkplaneWorkspaceSettings } from "@/types/layerling";

function memoryStorage() {
  const items = new Map<string, string>();
  return {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
    removeItem: (key: string) => void items.delete(key),
  };
}

function makeShape(overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return {
    id: overrides.id ?? "box-1",
    name: overrides.name ?? "Box",
    kind: "box",
    color: "#3b82f6",
    x: 0,
    z: 0,
    elevation: 0,
    size: 20,
    width: 20,
    depth: 20,
    height: 20,
    rotation: 0,
    ...overrides,
  };
}

function makeState(
  width = 1600,
  height = 900,
  position = new THREE.Vector3(118, 96, 118),
  shapes: readonly WorkplaneShape[] = [],
): ThreeState {
  const camera = new THREE.PerspectiveCamera(CAMERA_FOV, width / height, 0.1, 6000);
  const target = new THREE.Vector3(0, 0, 0);
  camera.position.copy(position);
  camera.lookAt(target);
  const controls = {
    target,
    object: camera,
    minDistance: CAMERA_MIN_DISTANCE,
    maxDistance: CAMERA_MAX_DISTANCE,
    minZoom: 0,
    maxZoom: Infinity,
    enableDamping: true,
    enableRotate: true,
    zoomSpeed: 1,
    panSpeed: 1,
    mouseButtons: {},
    update: () => false,
  } as unknown as ThreeState["controls"];
  const renderer = {
    domElement: { clientWidth: width, clientHeight: height },
    shadowMap: { enabled: true },
    getPixelRatio: () => 1,
    setPixelRatio: () => {},
  } as unknown as ThreeState["renderer"];
  const shapeRecords = new Map<string, ShapeRenderRecord>();
  for (const shape of shapes) {
    shapeRecords.set(shape.id, {
      object: new THREE.Group(),
      shape,
      transformSignature: "",
      materialSignature: "",
      geometrySignature: "",
      selected: false,
    });
  }
  const lights = {
    ambient: new THREE.HemisphereLight(),
    key: new THREE.DirectionalLight(),
    fill: new THREE.DirectionalLight(),
    head: new THREE.DirectionalLight(),
  };
  return {
    renderer,
    scene: new THREE.Scene(),
    camera,
    controls,
    workplaneLayer: new THREE.Group(),
    lights,
    shapeRecords,
    officialShapeLayerActive: false,
    needsRender: false,
    focusReach: null,
  } as unknown as ThreeState;
}

function allCornersInView(camera: THREE.Camera, box: THREE.Box3) {
  camera.updateMatrixWorld(true);
  for (let mask = 0; mask < 8; mask += 1) {
    const corner = new THREE.Vector3(
      mask & 1 ? box.max.x : box.min.x,
      mask & 2 ? box.max.y : box.min.y,
      mask & 4 ? box.max.z : box.min.z,
    ).project(camera);
    expect(Math.abs(corner.x)).toBeLessThanOrEqual(1);
    expect(Math.abs(corner.y)).toBeLessThanOrEqual(1);
    expect(corner.z).toBeGreaterThanOrEqual(-1);
    expect(corner.z).toBeLessThanOrEqual(1);
  }
}

/** Exact near/far formulas from main (before camera reach widening). */
function mainPerspectiveDepth(distance: number) {
  return {
    near: Math.min(5, Math.max(0.01, distance / 2000)),
    far: Math.max(6000, distance * 2 + 3000),
  };
}

function mainOrthographicDepth(distance: number) {
  return { near: -CAMERA_MAX_DISTANCE, far: distance + CAMERA_MAX_DISTANCE };
}

function mainOrthographicZoomRange(camera: THREE.OrthographicCamera) {
  const halfHeight = Math.max(0.001, (camera.top - camera.bottom) / 2);
  const tanHalf = Math.tan(THREE.MathUtils.degToRad(CAMERA_FOV / 2));
  return {
    min: halfHeight / (CAMERA_MAX_DISTANCE * tanHalf),
    max: halfHeight / (CAMERA_MIN_DISTANCE * tanHalf),
  };
}

describe("Audit gp23-03: camera reach for wide beds and tall scenes", () => {
  const eva1000 = printerPresetById("namma-eva-1000-3df05")!;
  const ana600 = printerPresetById("namma-ana-600x")!;

  beforeEach(() => {
    vi.stubGlobal("window", { devicePixelRatio: 1, localStorage: memoryStorage() });
    vi.stubGlobal("document", { createElement: () => ({ width: 0, height: 0, getContext: () => null }) });
    vi.stubGlobal("matchMedia", () => ({ matches: true }));
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("keeps maxDistance, min/maxZoom, near and far bit-identical to main through rebuildWorkplane and constrainCamera on normal scenes", () => {
    const cases: Array<{ label: string; workspace: WorkplaneWorkspaceSettings; shapes: WorkplaneShape[] }> = [
      {
        label: "single 256 mm plate",
        workspace: { ...DEFAULT_WORKPLANE_WORKSPACE, width: 256, depth: 256, plates: [""] },
        shapes: [],
      },
      {
        label: "2 x 350 mm plates",
        workspace: { ...DEFAULT_WORKPLANE_WORKSPACE, width: 350, depth: 350, plates: ["", ""] },
        shapes: [],
      },
      {
        label: "3 x 1000 x 1000 mm plates",
        workspace: { ...DEFAULT_WORKPLANE_WORKSPACE, width: 1000, depth: 1000, plates: ["", "", ""] },
        shapes: [],
      },
      {
        label: "3 x 1000 x 500 mm Namma EVA 1000 plates",
        workspace: { ...DEFAULT_WORKPLANE_WORKSPACE, printer: eva1000.id, width: eva1000.width, depth: eva1000.depth, plates: ["", "", ""] },
        shapes: [],
      },
      {
        label: "single 256 mm plate with body parked 2 m away (+X)",
        workspace: { ...DEFAULT_WORKPLANE_WORKSPACE, width: 256, depth: 256, plates: [""] },
        shapes: [makeShape({ id: "far-x", x: 2000, z: 0, width: 40, depth: 40, height: 40 })],
      },
      {
        label: "single 256 mm plate with body parked 2 m away (diagonal)",
        workspace: { ...DEFAULT_WORKPLANE_WORKSPACE, width: 256, depth: 256, plates: [""] },
        shapes: [makeShape({ id: "far-diag", x: 1414.21356, z: 1414.21356, width: 40, depth: 40, height: 40 })],
      },
    ];

    for (const entry of cases) {
      const span = sceneReachSpan(entry.workspace, entry.shapes);
      expect(span, `${entry.label} span <= 3600`).toBeLessThanOrEqual(3600);

      // Perspective camera across near, mid, kink (1500 mm) and far distances.
      for (const distance of [191.5, 500, 1500, 3000]) {
        const state = makeState(1600, 900, new THREE.Vector3(0, distance, 0), entry.shapes);
        // Reset near/far away from expected so fitCameraDepthRange's 5% hysteresis always updates.
        state.camera.near = 100;
        state.camera.far = 101;

        rebuildWorkplane(state, entry.workspace);
        expect(state.controls.maxDistance, `${entry.label} rebuildWorkplane maxDistance`).toBe(CAMERA_MAX_DISTANCE);
        constrainCamera(state, entry.workspace);
        expect(state.controls.maxDistance, `${entry.label} constrainCamera maxDistance`).toBe(CAMERA_MAX_DISTANCE);
        expect(state.sceneSpan, `${entry.label} unified span`).toBeCloseTo(span, 6);

        fitCameraDepthRange(state.camera, state.controls.target, cameraSceneSpanOf(state));
        const expectedPersp = mainPerspectiveDepth(distance);
        expect(state.camera.near, `${entry.label} persp near @ d=${distance}`).toBe(expectedPersp.near);
        expect(state.camera.far, `${entry.label} persp far @ d=${distance}`).toBe(expectedPersp.far);
      }

      // Orthographic camera: rebuildWorkplane + constrainCamera + fitCameraDepthRange.
      const orthoState = makeState(1600, 900, new THREE.Vector3(118, 96, 118), entry.shapes);
      const distance = orthoState.camera.position.distanceTo(orthoState.controls.target);
      toggleCameraProjection(orthoState);
      const ortho = orthoState.camera as THREE.OrthographicCamera;
      ortho.near = -10;
      ortho.far = 10;

      rebuildWorkplane(orthoState, entry.workspace);
      const expectedZoom = mainOrthographicZoomRange(ortho);
      expect(orthoState.controls.maxDistance, `${entry.label} ortho rebuildWorkplane maxDistance`).toBe(CAMERA_MAX_DISTANCE);
      expect(orthoState.controls.minZoom, `${entry.label} ortho rebuildWorkplane minZoom`).toBe(expectedZoom.min);
      expect(orthoState.controls.maxZoom, `${entry.label} ortho rebuildWorkplane maxZoom`).toBe(expectedZoom.max);

      constrainCamera(orthoState, entry.workspace);
      expect(orthoState.controls.maxDistance, `${entry.label} ortho constrainCamera maxDistance`).toBe(CAMERA_MAX_DISTANCE);
      expect(orthoState.controls.minZoom, `${entry.label} ortho constrainCamera minZoom`).toBe(expectedZoom.min);
      expect(orthoState.controls.maxZoom, `${entry.label} ortho constrainCamera maxZoom`).toBe(expectedZoom.max);

      fitCameraDepthRange(ortho, orthoState.controls.target, cameraSceneSpanOf(orthoState));
      const expectedOrtho = mainOrthographicDepth(distance);
      expect(ortho.near, `${entry.label} ortho near`).toBe(expectedOrtho.near);
      expect(ortho.far, `${entry.label} ortho far`).toBe(expectedOrtho.far);
    }
  });

  it("frames all 12 Namma EVA 1000 plates through constrainCamera + frameBoundsToView + constrainCamera without pulling back", () => {
    const ws12: WorkplaneWorkspaceSettings = {
      ...DEFAULT_WORKPLANE_WORKSPACE,
      printer: eva1000.id,
      width: eva1000.width,
      depth: eva1000.depth,
      plates: Array(12).fill(""),
      showPlateLabels: false,
    };
    const reach = platesBounds(ws12, 0, 11);
    const bounds = new THREE.Box3(new THREE.Vector3(reach.minX, 0, reach.minZ), new THREE.Vector3(reach.maxX, 0, reach.maxZ));
    const expectedSpan = platesSceneSpan(ws12);
    const expectedMaxDistance = cameraMaxDistanceForSpan(expectedSpan);

    // Perspective home angle on 16:9 and top view on 4:3 (exact layerlingFramePlates wiring order)
    for (const [w, h, pos] of [
      [1600, 900, new THREE.Vector3(118, 96, 118)],
      [1024, 768, new THREE.Vector3(0, 500, 0.05)],
    ] as const) {
      const state = makeState(w, h, pos);
      rebuildWorkplane(state, ws12);
      expect(state.controls.maxDistance).toBeCloseTo(expectedMaxDistance, 6);
      constrainCamera(state, ws12);
      frameBoundsToView(state, bounds);
      constrainCamera(state, ws12);
      fitCameraDepthRange(state.camera, state.controls.target, cameraSceneSpanOf(state));

      const dist = state.camera.position.distanceTo(state.controls.target);
      expect(dist).toBeGreaterThan(CAMERA_MAX_DISTANCE);
      expect(dist).toBeLessThanOrEqual(state.controls.maxDistance);
      expect(state.controls.maxDistance).toBeCloseTo(expectedMaxDistance, 6);
      allCornersInView(state.camera, bounds);

      // Toggling to orthographic and back keeps the wide view AND the widened depth range immediately.
      toggleCameraProjection(state);
      expect(state.camera.near).toBeLessThan(-CAMERA_MAX_DISTANCE);
      toggleCameraProjection(state);
      expect(state.camera.position.distanceTo(state.controls.target)).toBeCloseTo(dist, 2);
      expect(state.camera.far).toBeGreaterThan(dist + expectedSpan);

      // Zooming out a step stays allowed up to the widened ceiling.
      zoomCameraBy(state, 1.1);
      expect(state.camera.position.distanceTo(state.controls.target)).toBeGreaterThan(dist);
    }

    // Orthographic top view on 4:3 (requires zooming further out than CAMERA_MAX_DISTANCE = 9000 allows)
    const orthoState = makeState(1024, 768, new THREE.Vector3(0, 500, 0.05));
    rebuildWorkplane(orthoState, ws12);
    toggleCameraProjection(orthoState);
    constrainCamera(orthoState, ws12);
    frameBoundsToView(orthoState, bounds);
    constrainCamera(orthoState, ws12);
    fitCameraDepthRange(orthoState.camera, orthoState.controls.target, cameraSceneSpanOf(orthoState));
    expect(orthoState.camera.zoom).toBeGreaterThanOrEqual(orthoState.controls.minZoom);
    allCornersInView(orthoState.camera, bounds);
  });

  it("keeps framed tall scenes in agreement across frameBounds, constrainCamera and rebuildWorkplane", () => {
    const ws256: WorkplaneWorkspaceSettings = { ...DEFAULT_WORKPLANE_WORKSPACE, width: 256, depth: 256, plates: [""] };
    const tower = makeShape({ id: "tower", x: 0, z: 0, elevation: 0, width: 100, depth: 100, height: 6000 });
    const towerBounds = new THREE.Box3(new THREE.Vector3(-50, 0, -50), new THREE.Vector3(50, 6000, 50));

    // Perspective: framing the 6 m tower requires > 9000 mm distance; constrainCamera and rebuildWorkplane must not pull it in.
    const perspState = makeState(1600, 900, new THREE.Vector3(118, 96, 118), [tower]);
    frameBounds(perspState, towerBounds);
    const framedDistance = perspState.camera.position.distanceTo(perspState.controls.target);
    expect(framedDistance).toBeGreaterThan(CAMERA_MAX_DISTANCE);
    expect(perspState.controls.maxDistance).toBeGreaterThanOrEqual(framedDistance);

    constrainCamera(perspState, ws256);
    expect(perspState.controls.maxDistance).toBeGreaterThanOrEqual(framedDistance);
    rebuildWorkplane(perspState, ws256);
    expect(perspState.controls.maxDistance).toBeGreaterThanOrEqual(framedDistance);

    // Also when framing a tall box not backed by shapeRecords (e.g. preview/clearance bounds): focusReach keeps them in agreement.
    const previewState = makeState(1600, 900, new THREE.Vector3(118, 96, 118), []);
    frameBounds(previewState, towerBounds);
    const previewDist = previewState.camera.position.distanceTo(previewState.controls.target);
    constrainCamera(previewState, ws256);
    expect(previewState.controls.maxDistance).toBeGreaterThanOrEqual(previewDist);
    rebuildWorkplane(previewState, ws256);
    expect(previewState.controls.maxDistance).toBeGreaterThanOrEqual(previewDist);

    // Orthographic: framing the 6 m tower lowers minZoom below the 9000 mm default, and constrainCamera + rebuildWorkplane agree.
    const orthoState = makeState(1600, 900, new THREE.Vector3(118, 96, 118), [tower]);
    toggleCameraProjection(orthoState);
    const ortho = orthoState.camera as THREE.OrthographicCamera;
    const defaultMinZoom = orthographicZoomRange(ortho, CAMERA_MAX_DISTANCE).min;
    frameBounds(orthoState, towerBounds);
    expect(ortho.zoom).toBeLessThan(defaultMinZoom);
    expect(orthoState.controls.minZoom).toBeLessThanOrEqual(ortho.zoom);
    constrainCamera(orthoState, ws256);
    expect(orthoState.controls.minZoom).toBeLessThanOrEqual(ortho.zoom);
    expect(orthoState.controls.maxDistance).toBeGreaterThan(CAMERA_MAX_DISTANCE);
    rebuildWorkplane(orthoState, ws256);
    expect(orthoState.controls.minZoom).toBeLessThanOrEqual(ortho.zoom);
    expect(orthoState.controls.maxDistance).toBeGreaterThan(CAMERA_MAX_DISTANCE);
  });

  it("keeps wide-bed reach and depth range in toggleCameraProjection, saved views, viewLock and SpaceMouse", () => {
    const ws12: WorkplaneWorkspaceSettings = {
      ...DEFAULT_WORKPLANE_WORKSPACE,
      printer: eva1000.id,
      width: eva1000.width,
      depth: eva1000.depth,
      plates: Array(12).fill(""),
      showPlateLabels: false,
    };
    const reach = platesBounds(ws12, 0, 11);
    const farPoint = new THREE.Vector3(reach.maxX, 0, 0);

    // 1. toggleCameraProjection preserves far clip on Plate 1 looking toward Plate 12 without an external fitCameraDepthRange call.
    const state = makeState(1600, 900, new THREE.Vector3(-800, 400, 0));
    state.camera.lookAt(0, 0, 0);
    rebuildWorkplane(state, ws12);
    constrainCamera(state, ws12);
    toggleCameraProjection(state); // Persp -> Ortho
    state.camera.updateMatrixWorld(true);
    expect(farPoint.clone().project(state.camera).z).toBeLessThan(1);
    toggleCameraProjection(state); // Ortho -> Persp
    state.camera.updateMatrixWorld(true);
    expect(farPoint.clone().project(state.camera).z).toBeLessThan(1);

    // 2. cameraViews.showViewInSlot (applyCameraView) preserves far clip immediately.
    saveViewInSlot("wide-eva12", state, 0);
    state.camera.near = 0.1;
    state.camera.far = 1000;
    expect(showViewInSlot("wide-eva12", state, 0)).toBeNull();
    state.camera.updateMatrixWorld(true);
    expect(farPoint.clone().project(state.camera).z).toBeLessThan(1);

    // 3. viewLock.goBackFromHeldView keeps widened orthographic minZoom on wide beds.
    const orthoState = makeState(1024, 768, new THREE.Vector3(0, 500, 0.05));
    rebuildWorkplane(orthoState, ws12);
    toggleCameraProjection(orthoState);
    constrainCamera(orthoState, ws12);
    const allPlates = new THREE.Box3(new THREE.Vector3(reach.minX, 0, reach.minZ), new THREE.Vector3(reach.maxX, 0, reach.maxZ));
    frameBoundsToView(orthoState, allPlates);
    const orthoBefore = orthoState.camera as THREE.OrthographicCamera;
    const wideZoom = orthoBefore.zoom;
    const defaultMin = orthographicZoomRange(orthoBefore, CAMERA_MAX_DISTANCE).min;
    expect(wideZoom).toBeLessThan(defaultMin);

    const held = holdView(orthoState, null, "front");
    goBackFromHeldView(orthoState, held);
    const orthoAfter = orthoState.camera as THREE.OrthographicCamera;
    expect(orthoState.controls.minZoom).toBeCloseTo(orthographicZoomRange(orthoAfter, orthoState.controls.maxDistance).min, 10);
    expect(orthoAfter.zoom).toBeGreaterThanOrEqual(orthoState.controls.minZoom);
    expect(orthoAfter.zoom).toBeCloseTo(wideZoom, 10);

    // 4. SpaceMouse in the flat view does not clamp a wide-bed zoom inwards to the 9000 mm floor.
    const beforePushZoom = orthoAfter.zoom;
    expect(
      moveCameraBySpaceMouse(
        orthoAfter,
        orthoState.controls.target,
        { ...SPACE_MOUSE_REST, tx: 120 },
        0.05,
        SPACE_MOUSE_NO_INVERT,
        1,
        orthoState.controls.maxDistance,
      ),
    ).toBe(true);
    expect(orthoAfter.zoom).toBeCloseTo(beforePushZoom, 10);
    expect(orthoAfter.zoom).toBeLessThan(orthographicZoomRange(orthoAfter, CAMERA_MAX_DISTANCE).min);
  });

  it("keeps far plates of 12 Namma ANA 600X and EVA 1000 beds inside camera.far when viewing Plate 1", () => {
    for (const preset of [ana600, eva1000]) {
      const ws12: WorkplaneWorkspaceSettings = {
        ...DEFAULT_WORKPLANE_WORKSPACE,
        printer: preset.id,
        width: preset.width,
        depth: preset.depth,
        plates: Array(12).fill(""),
        showPlateLabels: false,
      };
      const reach = platesBounds(ws12, 0, 11);

      const perspState = makeState(1600, 900, new THREE.Vector3(-800, 400, 400));
      rebuildWorkplane(perspState, ws12);
      constrainCamera(perspState, ws12);
      fitCameraDepthRange(perspState.camera, perspState.controls.target, cameraSceneSpanOf(perspState));
      perspState.camera.updateMatrixWorld(true);
      const farCorner = new THREE.Vector3(reach.maxX, 0, 0).project(perspState.camera);
      expect(farCorner.z, `${preset.id} persp far plate`).toBeLessThan(1);

      const orthoState = makeState(1600, 900, new THREE.Vector3(-800, 400, 0));
      rebuildWorkplane(orthoState, ws12);
      toggleCameraProjection(orthoState);
      constrainCamera(orthoState, ws12);
      fitCameraDepthRange(orthoState.camera, orthoState.controls.target, cameraSceneSpanOf(orthoState));
      orthoState.camera.updateMatrixWorld(true);
      const orthoFar = new THREE.Vector3(reach.maxX, 0, 0).project(orthoState.camera);
      expect(orthoFar.z, `${preset.id} ortho far plate`).toBeLessThan(1);
    }
  });
});
