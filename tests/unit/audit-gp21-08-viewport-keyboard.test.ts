// @vitest-environment jsdom
import * as THREE from "three";
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useViewportKeyboardHooks } from "@/components/workplane/viewportKeyboard";
import type { ThreeState } from "@/components/workplane/ViewportOverlays";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function Harness({ threeRef }: { threeRef: React.RefObject<ThreeState | null> }) {
  useViewportKeyboardHooks(threeRef);
  return null;
}

function makeState(camera: THREE.Camera, boxPos: [number, number, number]): ThreeState {
  const canvas = document.createElement("canvas");
  Object.defineProperty(canvas, "clientWidth", { value: 800, configurable: true });
  Object.defineProperty(canvas, "clientHeight", { value: 600, configurable: true });
  canvas.getBoundingClientRect = () => ({ left: 0, top: 0, right: 800, bottom: 600, width: 800, height: 600, x: 0, y: 0, toJSON: () => ({}) });

  const mesh = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2));
  mesh.position.set(...boxPos);
  mesh.userData = { shapeId: "shape-1" };
  mesh.updateMatrixWorld(true);

  const shapeLayer = new THREE.Group();
  shapeLayer.add(mesh);
  shapeLayer.updateMatrixWorld(true);

  const target = new THREE.Vector3(0, 0, 0);
  const controls = {
    target,
    update: vi.fn(() => {
      camera.lookAt(target);
    }),
  };

  return {
    camera,
    renderer: { domElement: canvas },
    controls,
    shapeLayer,
    shapeRecords: new Map([["shape-1", { object: mesh }]]),
    needsRender: false,
  } as unknown as ThreeState;
}

describe("Audit gp21-08: viewportKeyboard layerlingFollowMove", () => {
  let host: HTMLDivElement | null = null;
  let root: ReturnType<typeof createRoot> | null = null;

  afterEach(() => {
    if (root) {
      act(() => {
        root!.unmount();
      });
      root = null;
    }
    host?.remove();
    host = null;
  });

  function mount(state: ThreeState) {
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
    const threeRef = { current: state };
    act(() => {
      root!.render(React.createElement(Harness, { threeRef }));
    });
  }

  it("does not follow a body that is behind the near plane in orthographic view", () => {
    const camera = new THREE.OrthographicCamera(-50, 50, 50, -50, 10, 500);
    camera.position.set(0, 0, 100);
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld(true);
    // Box at z = 95 is only 5 units in front of camera (closer than near = 10 -> clipped, NDC z < -1).
    const state = makeState(camera, [0, 0, 95]);
    mount(state);

    window.layerlingFollowMove?.(["shape-1"], { x: 100, y: 0, z: 0 });
    expect(camera.position.x).toBe(0);
    expect(state.needsRender).toBe(false);
  });

  it("follows a visible body leaving the picture and updates camera matrixWorld before projecting", () => {
    const camera = new THREE.OrthographicCamera(-50, 50, 50, -50, 10, 500);
    camera.position.set(0, 0, 100);
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld(true);
    // Move camera without calling updateMatrixWorld (as happens after controls.update() before next rAF):
    // Camera is now centered at x = 100, so a box at x = 100 is inside the picture and moving +60 pushes it out.
    camera.position.set(100, 0, 100);
    const state = makeState(camera, [100, 0, 0]);
    state.controls.target.set(100, 0, 0);
    mount(state);

    window.layerlingFollowMove?.(["shape-1"], { x: 60, y: 0, z: 0 });
    expect(camera.position.x).toBe(160);
    expect(state.controls.target.x).toBe(160);
    expect(state.needsRender).toBe(true);
  });

  it("does not move the camera when a visible body stays inside the picture", () => {
    const camera = new THREE.OrthographicCamera(-50, 50, 50, -50, 10, 500);
    camera.position.set(0, 0, 100);
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld(true);
    const state = makeState(camera, [0, 0, 0]);
    mount(state);

    window.layerlingFollowMove?.(["shape-1"], { x: 10, y: 0, z: 0 });
    expect(camera.position.x).toBe(0);
    expect(state.needsRender).toBe(false);
  });
});
