// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import * as THREE from "three";
import { afterEach, describe, expect, it } from "vitest";
import { restoreLayerViewCamera, saveLayerViewCamera, useLayerViewFocus, type LayerView } from "@/components/workplane/LayerViewOverlay";
import type { ThreeState } from "@/components/workplane/ViewportOverlays";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/** A camera close to (80, 0, 0), as after zooming to one of two parts. */
function closeState() {
  const camera = new THREE.PerspectiveCamera(36, 1.6, 0.1, 5000);
  camera.position.set(110, 30, 30);
  const controls = { target: new THREE.Vector3(80, 5, 0), maxDistance: 2000, minDistance: 1, update: () => {} };
  camera.lookAt(controls.target);
  const canvas = document.createElement("canvas");
  Object.defineProperties(canvas, { clientWidth: { value: 1600 }, clientHeight: { value: 1000 } });
  return { camera, controls, renderer: { domElement: canvas }, scene: new THREE.Scene(), sceneSpan: 200, needsRender: false } as unknown as ThreeState;
}

const view = (patch: Partial<LayerView>): LayerView => ({ top: 2.2, bottom: null, cap: null, marks: [], ghost: [], focus: { min: [-1, 2, -1], max: [1, 2.2, 1] }, request: 1, ...patch });

describe("GP33-40: a finding clicked in the print analysis brings the camera to its place", () => {
  let root: Root | null = null;
  afterEach(() => {
    act(() => root?.unmount());
    root = null;
  });

  function mount(state: ThreeState) {
    const stateRef = { current: state };
    const cubeRef = { current: null };
    const Probe = ({ shown }: { shown: LayerView | null }) => {
      useLayerViewFocus(stateRef, cubeRef, shown);
      return null;
    };
    root = createRoot(document.createElement("div"));
    return (shown: LayerView | null) => act(() => root!.render(createElement(Probe, { shown })));
  }

  it("goes to the place on each click and stays put while the layers are moved through", () => {
    const state = closeState();
    const show = mount(state);
    show(null);
    expect(state.controls.target.x).toBe(80);
    // Opened by its button, without a finding.
    show(view({ focus: null, request: 0 }));
    expect(state.controls.target.x).toBe(80);
    show(view({}));
    expect(state.controls.target.x).toBeCloseTo(0, 6);
    expect(state.controls.target.y).toBeCloseTo(2.1, 6);
    // The view turned by hand, then another layer: it stays.
    state.controls.target.set(80, 5, 0);
    show(view({ top: 3 }));
    expect(state.controls.target.x).toBe(80);
    // The same finding once more.
    show(view({ request: 2 }));
    expect(state.controls.target.x).toBeCloseTo(0, 6);
  });

  it("stays put when the layer view is opened again with the last finding still active", () => {
    const state = closeState();
    const show = mount(state);
    show(view({}));
    show(null);
    state.controls.target.set(80, 5, 0);
    show(view({}));
    expect(state.controls.target.x).toBe(80);
    show(view({ request: 2 }));
    expect(state.controls.target.x).toBeCloseTo(0, 6);
  });

  it("goes back to the camera from before the first click when the layer view closes", () => {
    const state = closeState();
    const show = mount(state);
    saveLayerViewCamera(state);
    show(view({}));
    expect(state.camera.position.x).not.toBeCloseTo(110, 3);
    restoreLayerViewCamera(state);
    expect(state.camera.position.toArray()).toEqual([110, 30, 30]);
    expect(state.controls.target.toArray()).toEqual([80, 5, 0]);
  });

  it("is used by the 3D view, after the camera to go back to is kept", () => {
    const source = readFileSync(resolve(process.cwd(), "apps/web/src/components/WorkplaneViewport.tsx"), "utf8");
    const kept = source.indexOf("saveLayerViewCamera(state);");
    expect(kept).toBeGreaterThan(0);
    expect(source.indexOf("useLayerViewFocus(threeRef, viewCubeRef, layerView);")).toBeGreaterThan(kept);
  });
});
