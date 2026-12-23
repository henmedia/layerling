// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { describe, expect, it } from "vitest";
import { frameBounds, orthoHalfHeight, setCameraToViewFace, stepCameraTurn, toggleCameraProjection, zoomCameraBy } from "@/components/workplane/cameraRig";
import { showViewInSlot } from "@/components/workplane/cameraViews";
import { restoreLayerViewCamera, saveLayerViewCamera } from "@/components/workplane/LayerViewOverlay";
import type { ThreeState } from "@/components/workplane/ViewportOverlays";
import { writeSavedViews } from "@/lib/designView";

/** The view with real OrbitControls that glide, on an element that hands on the events it is sent. */
function view() {
  const listeners = new Map<string, Set<(event: unknown) => void>>();
  const doc = {
    addEventListener: (type: string, fn: (event: unknown) => void) => { listeners.set(type, (listeners.get(type) ?? new Set()).add(fn)); },
    removeEventListener: (type: string, fn: (event: unknown) => void) => { listeners.get(type)?.delete(fn); },
  };
  const canvas = { ...doc, clientWidth: 1000, clientHeight: 700, style: { touchAction: "" }, ownerDocument: doc, getRootNode: () => doc, setPointerCapture() {}, releasePointerCapture() {} };
  const camera = new THREE.PerspectiveCamera(36, 1000 / 700, 0.1, 6000);
  camera.position.set(118, 96, 118);
  const controls = new OrbitControls(camera, canvas as unknown as HTMLElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.14;
  controls.target.set(10, 5, -4);
  controls.update();
  const state = { camera, controls, renderer: { domElement: canvas }, scene: new THREE.Scene(), sceneSpan: 200, focusReach: null, needsRender: false } as unknown as ThreeState;
  const send = (type: string, x: number, y: number) => [...(listeners.get(type) ?? [])].forEach((fn) => fn({ pointerType: "mouse", pointerId: 1, button: 0, clientX: x, clientY: y, ctrlKey: false, metaKey: false, shiftKey: false, preventDefault() {} }));
  /** Turned with a flick: the view glides on after the button is let go. */
  const flick = () => {
    send("pointerdown", 400, 300);
    send("pointermove", 640, 220);
    send("pointerup", 640, 220);
  };
  const frames = (count = 40) => { for (let frame = 0; frame < count; frame += 1) state.controls.update(); };
  return { state, flick, frames };
}

const looks = (state: ThreeState) => ({
  flat: state.camera instanceof THREE.OrthographicCamera,
  halfHeight: orthoHalfHeight(state.camera),
  zoom: state.camera.zoom,
  position: state.camera.position.toArray(),
  target: state.controls.target.toArray(),
  up: state.camera.up.toArray(),
});
function expectSameLook(state: ThreeState, before: ReturnType<typeof looks>) {
  const now = looks(state);
  expect(now.flat).toBe(before.flat);
  if (before.halfHeight === null) expect(now.halfHeight).toBeNull();
  else expect(now.halfHeight).toBeCloseTo(before.halfHeight, 6);
  expect(now.zoom).toBeCloseTo(before.zoom, 8);
  for (const key of ["position", "target", "up"] as const) now[key].forEach((value, axis) => expect(value, `${key} ${axis}`).toBeCloseTo(before[key][axis], 5));
}
const finding = new THREE.Box3(new THREE.Vector3(39, 2, 39), new THREE.Vector3(41, 2.2, 41));

describe("Audit gp33-54: closing the layer view brings back exactly the view from before it", () => {
  it("while the view still glides from a flick", () => {
    const { state, flick, frames } = view();
    const before = looks(state);
    saveLayerViewCamera(state);
    flick();
    frames(2);
    restoreLayerViewCamera(state);
    frames();
    expectSameLook(state, before);
    expect(state.controls.enableDamping).toBe(true);
  });

  it.each([["normal", false], ["flat", true]] as const)("with the projection switched meanwhile, from the %s view", (_, flat) => {
    const { state, frames } = view();
    if (flat) {
      toggleCameraProjection(state);
      zoomCameraBy(state, 0.4);
    }
    frames();
    const before = looks(state);
    expect(before.flat).toBe(flat);
    saveLayerViewCamera(state);
    toggleCameraProjection(state);
    frameBounds(state, finding);
    restoreLayerViewCamera(state);
    frames();
    expectSameLook(state, before);
  });

  it("with a saved view shown meanwhile, flat and looking elsewhere", () => {
    const { state, frames } = view();
    const views = [null, null, null, null] as Parameters<typeof writeSavedViews>[1];
    views[1] = { orthographic: true, position: [0, 300, 0.01], target: [0, 0, 0], up: [0, 1, 0], zoom: 3 };
    writeSavedViews("gp33-54", views);
    const before = looks(state);
    saveLayerViewCamera(state);
    expect(showViewInSlot("gp33-54", state, 1)).toBeNull();
    expect(looks(state).flat).toBe(true);
    restoreLayerViewCamera(state);
    frames();
    expectSameLook(state, before);
  });

  it("with only the zoom changed in the flat view, and tells those who follow the view", () => {
    const { state } = view();
    toggleCameraProjection(state);
    const before = looks(state);
    saveLayerViewCamera(state);
    zoomCameraBy(state, 0.5);
    let told = 0;
    state.controls.addEventListener("change", () => { told += 1; });
    restoreLayerViewCamera(state);
    expectSameLook(state, before);
    expect(told).toBeGreaterThan(0);
  });

  it("where a turn of the view cube was heading when the layer view opened", () => {
    const { state, frames } = view();
    setCameraToViewFace(state, "front");
    expect(state.cameraTurn).toBeTruthy();
    stepCameraTurn(state, performance.now() + 20);
    saveLayerViewCamera(state);
    const direction = () => state.camera.position.clone().sub(state.controls.target).normalize();
    expect(direction().z).toBeCloseTo(1, 4);
    const before = looks(state);
    frameBounds(state, finding);
    restoreLayerViewCamera(state);
    frames();
    expectSameLook(state, before);
  });

  it("and the 3D view's switch, its lock to one side and the view cube go along", () => {
    const source = readFileSync(resolve(process.cwd(), "apps/web/src/components/WorkplaneViewport.tsx"), "utf8");
    const from = source.indexOf("saveLayerViewCamera(state);");
    const body = source.slice(from, source.indexOf("}, [layerViewOpen, letGoOfHeldView, syncSectionClippingState]);", from));
    expect(body.length).toBeLessThan(1500);
    const at = (text: string) => { const found = body.indexOf(text); expect(found, text).toBeGreaterThan(-1); return found; };
    const back = at("restoreLayerViewCamera(state);");
    expect(at("if (threeRef.current !== state) return;")).toBeLessThan(back);
    expect(at("if (heldAnew) letGoOfHeldView();")).toBeLessThan(back);
    expect(at("heldViewRef.current = held;")).toBeGreaterThan(back);
    expect(at("setOrthographicView(state.camera instanceof THREE.OrthographicCamera);")).toBeGreaterThan(back);
    expect(at("syncViewCube(state, viewCubeRef.current);")).toBeGreaterThan(back);
  });
});
