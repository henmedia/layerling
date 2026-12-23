import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { constrainCamera, freePlacementPoint } from "@/components/WorkplaneViewport";
import type { ShapeRenderRecord, ThreeState } from "@/components/workplane/ViewportOverlays";
import {
  CAMERA_FOV,
  CAMERA_MAX_DISTANCE,
  CAMERA_MIN_DISTANCE,
  cameraSceneSpanOf,
  fitCameraDepthRange,
  frameBounds,
  frameObjects,
  keepCameraSound,
  panCameraTo,
  pictureBounds,
  reportSoundMovesOnly,
  selectionBounds,
  setCameraToViewDirection,
  toggleCameraProjection,
  viewDistanceOf,
} from "@/components/workplane/cameraRig";
import { setPickRayFromCamera } from "@/lib/cameraRay";
import { horizontalPlacementWorkplane } from "@/lib/placementWorkplane";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

type Listener = (event: unknown) => void;

function canvasStub(width: number, height: number) {
  const listeners = new Map<string, Set<Listener>>();
  const add = (type: string, fn: Listener) => { listeners.set(type, (listeners.get(type) ?? new Set()).add(fn)); };
  const remove = (type: string, fn: Listener) => { listeners.get(type)?.delete(fn); };
  const ownerDocument = { addEventListener: add, removeEventListener: remove };
  return {
    clientWidth: width,
    clientHeight: height,
    style: {},
    ownerDocument,
    getRootNode: () => ownerDocument,
    getBoundingClientRect: () => ({ left: 0, top: 0, width, height, right: width, bottom: height }),
    addEventListener: add,
    removeEventListener: remove,
    setPointerCapture() {},
    releasePointerCapture() {},
    emit(type: string, event: Record<string, unknown>) { listeners.get(type)?.forEach((fn) => fn({ preventDefault() {}, stopPropagation() {}, ...event })); },
  };
}

function box(id: string, place: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return { id, name: id, kind: "box", color: "#3b82f6", x: 0, z: 0, elevation: 0, size: 20, width: 20, depth: 20, height: 20, rotation: 0, ...place } as WorkplaneShape;
}

/** The editor's camera and controls as createThreeScene sets them up, with bodies drawn where they stand. */
function view(shapes: readonly WorkplaneShape[] = [], width = 1600, height = 1000) {
  const canvas = canvasStub(width, height);
  const camera = new THREE.PerspectiveCamera(CAMERA_FOV, width / height, 0.1, 6000);
  camera.position.set(118, 96, 118);
  camera.lookAt(0, 0, 0);
  const controls = new OrbitControls(camera, canvas as unknown as HTMLElement);
  reportSoundMovesOnly(controls);
  controls.enableDamping = true;
  controls.dampingFactor = 0.14;
  controls.screenSpacePanning = true;
  controls.zoomToCursor = true;
  controls.minDistance = CAMERA_MIN_DISTANCE;
  controls.maxDistance = CAMERA_MAX_DISTANCE;
  controls.update();
  const shapeRecords = new Map(shapes.map((shape) => {
    const object = new THREE.Mesh(new THREE.BoxGeometry(shape.width, shape.height, shape.depth));
    object.position.set(shape.x, (shape.elevation ?? 0) + shape.height / 2, shape.z);
    object.updateMatrixWorld(true);
    return [shape.id, { object, shape } as unknown as ShapeRenderRecord];
  }));
  const state = { renderer: { domElement: canvas }, scene: new THREE.Scene(), camera, controls, shapeRecords, officialShapeLayerActive: false, needsRender: false, focusReach: null } as unknown as ThreeState;
  return { state, controls, canvas };
}

const WORKSPACE = DEFAULT_WORKPLANE_WORKSPACE;
const PLATE = horizontalPlacementWorkplane();
/** Where the tube of the report stood: set down in the flat front view, 0.17 light years behind the plate. */
const LOST = box("lost", { z: -1.67e17, x: 60 });

function frame(state: ThreeState) {
  state.controls.update();
  keepCameraSound(state);
  fitCameraDepthRange(state.camera, state.controls.target, cameraSceneSpanOf(state));
  constrainCamera(state, WORKSPACE);
  state.camera.updateMatrixWorld();
}

function cameraNumbers(state: ThreeState) {
  return [...state.camera.position.toArray(), ...state.camera.quaternion.toArray(), ...state.controls.target.toArray(), state.camera.zoom] as number[];
}

/** The ray and the point as the viewport's callback makes them. */
function placedAt(state: ThreeState, ndcX: number, ndcY: number, step = 1) {
  state.camera.updateMatrixWorld();
  const raycaster = new THREE.Raycaster();
  setPickRayFromCamera(raycaster, new THREE.Vector2(ndcX, ndcY), state.camera);
  const plain = raycaster.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), new THREE.Vector3());
  return { plain, point: freePlacementPoint({ ...state, raycaster }, PLATE, step) };
}

describe("Audit gp33-03: a shape set down beside the model in a flat side view", () => {
  it.each([["front", new THREE.Vector3(0, 0, 1), "x", "z"], ["right", new THREE.Vector3(1, 0, 0), "z", "x"]] as const)("lies beside the model, not 10^17 mm behind it (%s)", (_name, direction, across, depth) => {
    const { state } = view();
    toggleCameraProjection(state);
    setCameraToViewDirection(state, direction, false);
    let missed = 0;
    for (const [ndcX, ndcY] of [[0.125, 0.04], [-0.4, 0.3], [0.6, -0.2], [0.02, 0]]) {
      const { plain, point } = placedAt(state, ndcX, ndcY);
      // What the plain ray made of it: nothing, or a place out of this world.
      if (!plain || Math.abs(plain[depth]) > 1e9) missed += 1;
      expect(point).not.toBeNull();
      expect(Math.abs(point![depth])).toBeLessThanOrEqual(1);
      // On the grid under the pointer: the flat view shows 2 * 0.344 * 192.4 * 1.6 mm across.
      const shown = viewDistanceOf(state.camera, state.controls.target) * Math.tan(THREE.MathUtils.degToRad(CAMERA_FOV / 2)) * 1.6 * ndcX;
      expect(Math.abs(Math.abs(point![across]) - Math.abs(shown))).toBeLessThanOrEqual(1);
    }
    expect(missed).toBeGreaterThan(0);
  });

  it("goes one way in the viewport, and so does a point of the protractor", () => {
    const source = readFileSync(path.resolve("apps/web/src/components/WorkplaneViewport.tsx"), "utf8").replace(/\r\n/g, "\n");
    const body = (name: string) => {
      const start = source.indexOf(`const ${name} = useCallback(`);
      expect(start).toBeGreaterThan(-1);
      return source.slice(start, source.indexOf("\n  }, [", start));
    };
    expect(body("toFreePlacementWorkplanePoint")).toContain("freePlacementPoint(state, workplane, ");
    expect(body("toFreePlacementWorkplanePoint")).not.toContain("toRawPlanePoint(");
    expect(body("resolveProtractorPoint")).toContain("toFreePlacementWorkplanePoint(");
    expect(body("resolveProtractorPoint")).not.toContain("toRawPlanePoint(");
    expect(source).toContain("const controlsChanged = state.controls.update();\n      if (!keepCameraSound(state)) state.needsRender = true;");
  });
});

describe("Audit gp33-03: a design that holds a body 10^17 mm away", () => {
  it("keeps the view on the rest through the wheel", () => {
    const { state, canvas } = view([box("a"), LOST]);
    frame(state);
    frame(state);
    for (let notch = 0; notch < 12; notch += 1) {
      canvas.emit("wheel", { deltaY: notch < 6 ? -120 : 120, deltaMode: 0, clientX: 797, clientY: 657, ctrlKey: false });
      // Before the frame's own guard: the numbers are right on their own.
      expect(cameraNumbers(state).every(Number.isFinite), `notch ${notch}`).toBe(true);
      frame(state);
    }
    expect(state.controls.target.length()).toBeLessThan(400);
    expect(state.camera.position.length()).toBeLessThan(1000);
  });

  it("fits the camera's limits to the others alone, and to a body MCP may place as before", () => {
    const limits = (shapes: WorkplaneShape[]) => {
      const { state } = view(shapes);
      constrainCamera(state, WORKSPACE);
      return { pivot: state.pivotLimits, span: cameraSceneSpanOf(state), far: state.controls.maxDistance };
    };
    for (const lost of [LOST, box("lost", { x: 3e9 }), box("lost", { elevation: Number.NaN })]) {
      expect(limits([box("a", { x: 400 }), lost])).toEqual(limits([box("a", { x: 400 })]));
    }
    expect(limits([box("far", { x: 1e6 })]).pivot?.halfWidth).toBe(1e6 + 10);
    expect(limits([box("far", { x: 1e6 })]).far).toBeGreaterThan(1e6);
  });

  it("frames, pictures and turns round the others", () => {
    const { state } = view([box("a", { x: 40 }), LOST]);
    const own = new THREE.Box3(new THREE.Vector3(30, 0, -10), new THREE.Vector3(50, 20, 10));
    expect(selectionBounds(state, ["a", "lost"])).toEqual(own);
    expect(selectionBounds(state, ["lost"])).toBeNull();
    expect(pictureBounds(state)).toEqual(own);
    expect(frameObjects(state)).toEqual(own);
    const before = cameraNumbers(state);
    frameBounds(state, new THREE.Box3().setFromObject(state.shapeRecords.get("lost")!.object));
    panCameraTo(state, new THREE.Vector3(0, 0, -1.67e17), false);
    panCameraTo(state, new THREE.Vector3(0, Number.NaN, 0), false);
    expect(cameraNumbers(state)).toEqual(before);
    expect(state.focusReach?.max.z ?? 0).toBeLessThan(1e6);
  });
});

describe("Audit gp33-03: a camera without numbers", () => {
  it("goes back to where it last stood, and the controls go on reporting", () => {
    const { state, controls } = view();
    expect(keepCameraSound(state)).toBe(true);
    const before = cameraNumbers(state);
    state.camera.position.setScalar(Number.NaN);
    controls.target.x = Number.POSITIVE_INFINITY;
    // A pan without a number that the damping would carry on, and the pose the controls last reported.
    const inner = controls as unknown as { _panOffset: THREE.Vector3; _lastPosition: THREE.Vector3 };
    inner._panOffset.setScalar(Number.NaN);
    inner._lastPosition.setScalar(Number.NaN);
    expect(keepCameraSound(state)).toBe(false);
    expect(cameraNumbers(state)).toEqual(before);
    expect(controls.enableDamping).toBe(true);
    for (let index = 0; index < 5; index += 1) controls.update();
    cameraNumbers(state).forEach((value, index) => expect(value).toBeCloseTo(before[index], 6));
    let changes = 0;
    controls.addEventListener("change", () => { changes += 1; });
    state.camera.position.x += 10;
    expect(controls.update()).toBe(true);
    expect(changes).toBe(1);
  });

  it.each([["normal", false], ["flat", true]] as const)("reports no place without numbers, neither in the update nor while it goes back (%s view)", (_name, flat) => {
    const { state, controls } = view();
    if (flat) toggleCameraProjection(state);
    state.controls.update();
    expect(keepCameraSound(state)).toBe(true);
    const before = cameraNumbers(state);
    const reported: boolean[] = [];
    controls.addEventListener("change", () => { reported.push(cameraNumbers(state).every(Number.isFinite)); });
    const inner = controls as unknown as { _sphericalDelta: THREE.Spherical; _panOffset: THREE.Vector3; _scale: number; _performCursorZoom: boolean };
    // The names this writes to are the ones the installed controls read.
    expect([inner._sphericalDelta instanceof THREE.Spherical, inner._panOffset.isVector3, inner._scale, inner._performCursorZoom]).toEqual([true, true, 1, false]);
    for (const spoil of [
      () => state.camera.position.setScalar(Number.NaN),
      () => { inner._sphericalDelta.theta = Number.NaN; },
      () => { inner._panOffset.set(0, Number.NaN, 0); },
      () => { inner._scale = Number.NaN; },
      () => { controls.target.z = Number.POSITIVE_INFINITY; },
    ]) {
      spoil();
      controls.update();
      expect(keepCameraSound(state)).toBe(false);
      expect(cameraNumbers(state)).toEqual(before);
      controls.update();
      expect(keepCameraSound(state)).toBe(true);
      cameraNumbers(state).forEach((value, index) => expect(value).toBeCloseTo(before[index], 6));
    }
    expect(reported.filter((sound) => !sound)).toEqual([]);
    state.camera.position.x += 10;
    controls.update();
    expect(reported.at(-1)).toBe(true);
  });

  it("does not take a zoom of 0 for a view", () => {
    const { state } = view();
    toggleCameraProjection(state);
    state.camera.zoom = 1.5;
    expect(keepCameraSound(state)).toBe(true);
    for (const zoom of [0, -1, Number.NaN]) {
      state.camera.zoom = zoom;
      expect(keepCameraSound(state)).toBe(false);
      expect(state.camera.zoom).toBe(1.5);
      expect(state.camera.projectionMatrix.elements.every(Number.isFinite)).toBe(true);
    }
  });

  it("is guarded in the main view and in the second one", () => {
    for (const file of ["viewportScene.ts", "SecondViewWindow.tsx"]) {
      const source = readFileSync(path.resolve("apps/web/src/components/workplane", file), "utf8");
      expect(source, file).toMatch(/installDragZoom\(controls\);\s+reportSoundMovesOnly\(controls\);/);
    }
  });

  it("goes to the standard view when it never stood anywhere", () => {
    const { state } = view();
    state.camera.position.setScalar(Number.NaN);
    expect(keepCameraSound(state)).toBe(false);
    expect(cameraNumbers(state).every(Number.isFinite)).toBe(true);
    expect(state.camera.position.toArray()).toEqual([118, 96, 118]);
  });
});
