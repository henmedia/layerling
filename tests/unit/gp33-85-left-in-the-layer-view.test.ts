// @vitest-environment jsdom
import * as THREE from "three";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { frameBounds, toggleCameraProjection } from "@/components/workplane/cameraRig";
import { rememberCameraView, saveViewInSlot, useDesignViews } from "@/components/workplane/cameraViews";
import { restoreLayerViewCamera, saveLayerViewCamera } from "@/components/workplane/LayerViewOverlay";
import type { ThreeState } from "@/components/workplane/ViewportOverlays";
import { readDesignView, readSavedViews } from "@/lib/designView";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/*
 * The layer view brings the camera close to a finding and puts it back when it closes. A design left meanwhile, or the
 * page closed, kept the view from inside the layer view: it opened there again, with the layer view gone.
 */
const ID = "gp33-85";
const finding = new THREE.Box3(new THREE.Vector3(39, 2, 39), new THREE.Vector3(41, 2.2, 41));
let root: Root;
let host: HTMLElement;
let state: ThreeState;

function camera() {
  const doc = { addEventListener() {}, removeEventListener() {} };
  const canvas = { ...doc, clientWidth: 1000, clientHeight: 700, style: { touchAction: "" }, ownerDocument: doc, getRootNode: () => doc, setPointerCapture() {}, releasePointerCapture() {} };
  const look = new THREE.PerspectiveCamera(36, 1000 / 700, 0.1, 6000);
  look.position.set(118, 96, 118);
  const controls = new OrbitControls(look, canvas as unknown as HTMLElement);
  controls.target.set(10, 5, -4);
  controls.update();
  return { camera: look, controls, renderer: { domElement: canvas }, scene: new THREE.Scene(), sceneSpan: 200, focusReach: null, needsRender: false } as unknown as ThreeState;
}
function View({ flat }: { flat: boolean }) {
  useDesignViews({ threeRef: { current: state }, projectIdRef: { current: ID }, viewCubeRef: { current: null }, designViewRestoredRef: { current: false }, orthographicView: flat, setOrthographicView: () => {} });
  return null;
}
const show = (flat = false) => act(() => root.render(createElement(View, { flat })));
const kept = () => readDesignView(ID)!;
const outside = { position: [118, 96, 118], target: [10, 5, -4] };
function expectOutside() {
  outside.position.forEach((value, axis) => expect(kept().position[axis]).toBeCloseTo(value, 4));
  outside.target.forEach((value, axis) => expect(kept().target[axis]).toBeCloseTo(value, 4));
  expect(kept().orthographic).toBe(false);
}

beforeEach(() => {
  vi.useFakeTimers();
  window.localStorage.clear();
  state = camera();
  host = document.body.appendChild(document.createElement("div"));
  root = createRoot(host);
  show();
  saveLayerViewCamera(state);
  act(() => frameBounds(state, finding));
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.useRealTimers();
});

describe("Package 85: a design left while the layer view is open", () => {
  it("opens where it was looked at before the layer view", () => {
    act(() => root.unmount());
    expectOutside();
    root = createRoot(host);
  });
  it("also when the page is closed or stands there for a while", () => {
    act(() => vi.advanceTimersByTime(1000));
    act(() => window.dispatchEvent(new Event("pagehide")));
    expectOutside();
  });
  it("also with the projection switched meanwhile", () => {
    toggleCameraProjection(state);
    show(true);
    expectOutside();
  });
  it("also when a sketch opens from there", () => {
    rememberCameraView(ID, state);
    act(() => root.unmount());
    state = camera();
    state.camera.position.set(1, 2, 3);
    root = createRoot(host);
    show();
    expect(state.camera.position.toArray().map(Math.round)).toEqual(outside.position);
  });
  it("closed first, it keeps where the camera is, and a view saved by hand is the one on screen", () => {
    saveViewInSlot(ID, state, 0);
    expect(readSavedViews(ID)[0]!.target[0]).toBeCloseTo(40, 0);
    restoreLayerViewCamera(state);
    state.camera.position.set(60, 70, 80);
    act(() => root.unmount());
    expect(kept().position.map(Math.round)).toEqual([60, 70, 80]);
    root = createRoot(host);
  });
});
