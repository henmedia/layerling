import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { frameBounds, frameBoundsToView, orthographicZoomRange, resetCamera, restorePresentationCamera, zoomCameraBy, type CameraRig, type PresentationCameraSnapshot } from "@/components/workplane/cameraRig";

type Listener = (event: unknown) => void;

function makeStubDomElement(width = 1000, height = 700) {
  const elListeners = new Map<string, Set<Listener>>();
  const docListeners = new Map<string, Set<Listener>>();
  const add = (map: Map<string, Set<Listener>>) => (type: string, fn: Listener) => {
    let set = map.get(type);
    if (!set) {
      set = new Set();
      map.set(type, set);
    }
    set.add(fn);
  };
  const remove = (map: Map<string, Set<Listener>>) => (type: string, fn: Listener) => {
    map.get(type)?.delete(fn);
  };
  const emit = (map: Map<string, Set<Listener>>, type: string, event: Record<string, unknown>) => {
    map.get(type)?.forEach((fn) => fn(event));
  };
  const ownerDocument = {
    addEventListener: add(docListeners),
    removeEventListener: remove(docListeners),
  };
  const element = {
    clientWidth: width,
    clientHeight: height,
    style: { touchAction: "" },
    ownerDocument,
    getRootNode() {
      return ownerDocument;
    },
    addEventListener: add(elListeners),
    removeEventListener: remove(elListeners),
    setPointerCapture() {},
    releasePointerCapture() {},
    emitElement(type: string, event: Record<string, unknown>) {
      emit(elListeners, type, event);
    },
    emitDocument(type: string, event: Record<string, unknown>) {
      emit(docListeners, type, event);
    },
  };
  return element as unknown as HTMLCanvasElement & {
    emitElement: (type: string, event: Record<string, unknown>) => void;
    emitDocument: (type: string, event: Record<string, unknown>) => void;
  };
}

function makePerspectiveRig() {
  const canvas = makeStubDomElement();
  const camera = new THREE.PerspectiveCamera(38, 1000 / 700, 0.1, 6000);
  camera.position.set(118, 96, 118);
  camera.lookAt(0, 0, 0);
  camera.updateProjectionMatrix();
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.14;
  controls.target.set(0, 0, 0);
  controls.update();
  const rig: CameraRig = {
    renderer: { domElement: canvas } as THREE.WebGLRenderer,
    camera,
    controls,
    needsRender: false,
    focusReach: null,
    sceneSpan: 200,
  };
  return { rig, controls, camera, canvas };
}

function flickOrbit(canvas: ReturnType<typeof makeStubDomElement>) {
  canvas.emitElement("pointerdown", {
    pointerType: "mouse",
    pointerId: 1,
    button: 0,
    clientX: 400,
    clientY: 300,
    ctrlKey: false,
    metaKey: false,
    shiftKey: false,
    preventDefault() {},
  });
  canvas.emitDocument("pointermove", {
    pointerType: "mouse",
    pointerId: 1,
    clientX: 640,
    clientY: 220,
    preventDefault() {},
  });
  canvas.emitDocument("pointerup", {
    pointerType: "mouse",
    pointerId: 1,
    preventDefault() {},
  });
}

function makeOrthoRig(): { rig: CameraRig; controls: OrbitControls; camera: THREE.OrthographicCamera } {
  const canvas = makeStubDomElement();
  const camera = new THREE.OrthographicCamera(-100, 100, 70, -70, -9000, 9000);
  camera.position.set(118, 96, 118);
  camera.lookAt(0, 0, 0);
  camera.zoom = 1;
  camera.updateProjectionMatrix();
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.14;
  controls.target.set(0, 0, 0);
  controls.update();
  const rig: CameraRig = {
    renderer: { domElement: canvas } as THREE.WebGLRenderer,
    camera,
    controls,
    needsRender: false,
    focusReach: null,
    sceneSpan: 200,
  };
  return { rig, controls, camera };
}

describe("Audit gp33-03: orthographic zoom/frustum changes notify OrbitControls listeners", () => {
  it("dispatches a change event when zoomCameraBy zooms an OrthographicCamera", () => {
    const { rig, controls, camera } = makeOrthoRig();
    let changes = 0;
    controls.addEventListener("change", () => { changes += 1; });

    const beforeZoom = camera.zoom;
    zoomCameraBy(rig, 0.8);
    expect(camera.zoom).toBeGreaterThan(beforeZoom);
    expect(changes).toBe(1);

    // A zoom step clamped at the limit (same zoom) must not emit a spurious change event.
    const range = orthographicZoomRange(camera);
    camera.zoom = range.max;
    camera.updateProjectionMatrix();
    controls.update();
    changes = 0;
    zoomCameraBy(rig, 0.1);
    expect(camera.zoom).toBe(range.max);
    expect(changes).toBe(0);
  });

  it("dispatches a change event when frameBounds / frameBoundsToView / resetCamera change only orthographic zoom or frustum", () => {
    const { rig, controls, camera } = makeOrthoRig();
    let changes = 0;
    controls.addEventListener("change", () => { changes += 1; });

    // Frame a small box already centred at the current target from the same camera position:
    // position/quaternion/target stay identical, only camera.zoom changes.
    const smallBox = new THREE.Box3(new THREE.Vector3(-5, -5, -5), new THREE.Vector3(5, 5, 5));
    frameBounds(rig, smallBox);
    expect(camera.zoom).not.toBe(1);
    expect(changes).toBeGreaterThanOrEqual(1);

    changes = 0;
    const wideBox = new THREE.Box3(new THREE.Vector3(-40, -10, -40), new THREE.Vector3(40, 10, 40));
    frameBoundsToView(rig, wideBox);
    expect(changes).toBeGreaterThanOrEqual(1);

    // resetCamera at the same HOME position & TARGET but restoring zoom back to 1 and frustum height.
    changes = 0;
    resetCamera(rig);
    expect(camera.zoom).toBe(1);
    expect(changes).toBeGreaterThanOrEqual(1);
  });

  it("flushes residual OrbitControls damping velocity in restorePresentationCamera so the restored view does not drift", () => {
    // Counter-proof: without flushing damping before restoring, a flick-orbit's leftover velocity pulls
    // the restored camera far away over subsequent frames.
    const unfixed = makePerspectiveRig();
    const savedBefore: PresentationCameraSnapshot = {
      halfHeight: null,
      position: unfixed.camera.position.clone(),
      up: unfixed.camera.up.clone(),
      target: unfixed.controls.target.clone(),
      zoom: unfixed.camera.zoom,
      reach: null,
    };
    flickOrbit(unfixed.canvas);
    unfixed.camera.position.copy(savedBefore.position);
    unfixed.camera.up.copy(savedBefore.up);
    unfixed.controls.target.copy(savedBefore.target);
    unfixed.controls.update();
    for (let frame = 0; frame < 20; frame += 1) unfixed.controls.update();
    expect(unfixed.camera.position.distanceTo(savedBefore.position)).toBeGreaterThan(20);

    // Fix: restorePresentationCamera drains residual damping velocity and keeps enableDamping enabled.
    const fixed = makePerspectiveRig();
    const saved: PresentationCameraSnapshot = {
      halfHeight: null,
      position: fixed.camera.position.clone(),
      up: fixed.camera.up.clone(),
      target: fixed.controls.target.clone(),
      zoom: fixed.camera.zoom,
      reach: null,
    };
    flickOrbit(fixed.canvas);
    restorePresentationCamera(fixed.rig, saved);
    expect(fixed.controls.enableDamping).toBe(true);
    for (let frame = 0; frame < 20; frame += 1) fixed.controls.update();
    expect(fixed.camera.position.distanceTo(saved.position)).toBeLessThan(1e-6);
    expect(fixed.controls.target.distanceTo(saved.target)).toBeLessThan(1e-6);
  });

  it("notifies change listeners when restorePresentationCamera restores an orthographic zoom-only change", () => {
    const { rig, controls, camera } = makeOrthoRig();
    const saved: PresentationCameraSnapshot = {
      halfHeight: (camera.top - camera.bottom) / 2,
      position: camera.position.clone(),
      up: camera.up.clone(),
      target: controls.target.clone(),
      zoom: camera.zoom,
      reach: null,
    };
    // Zoom in during presentation mode without orbiting or panning.
    zoomCameraBy(rig, 0.5);
    expect(camera.zoom).not.toBe(saved.zoom);

    let changes = 0;
    controls.addEventListener("change", () => { changes += 1; });
    restorePresentationCamera(rig, saved);
    expect(camera.zoom).toBeCloseTo(saved.zoom, 10);
    expect(changes).toBeGreaterThanOrEqual(1);
  });
});
