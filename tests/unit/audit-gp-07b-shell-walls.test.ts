// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import * as THREE from "three";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ShellWallsOverlay, shellWallsSource, type ShellWallsOverlayState } from "@/components/workplane/ShellWallsOverlay";
import type { ThreeState } from "@/components/workplane/ViewportOverlays";
import type { WorkplaneShape } from "@/types/layerling";

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function pointerEvent(type: string, init: PointerEventInit) {
  const Ctor = typeof PointerEvent === "function" ? PointerEvent : MouseEvent;
  const event = new Ctor(type, { bubbles: true, cancelable: true, ...init });
  if (!("pointerId" in event) || (event as PointerEvent).pointerId !== (init.pointerId ?? 0)) {
    Object.defineProperty(event, "pointerId", { value: init.pointerId ?? 0 });
  }
  return event;
}

function makeThreeState(shapeId: string): ThreeState {
  const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 1000);
  camera.position.set(0, 120, 0.01);
  camera.lookAt(0, 10, 0);
  camera.updateMatrixWorld();
  camera.updateProjectionMatrix();

  const canvas = document.createElement("canvas");
  canvas.getBoundingClientRect = () => ({
    left: 0,
    top: 0,
    right: 200,
    bottom: 200,
    width: 200,
    height: 200,
    x: 0,
    y: 0,
    toJSON: () => ({}),
  });

  const mesh = new THREE.Mesh(new THREE.BoxGeometry(60, 20, 40));
  mesh.position.set(0, 10, 0);
  mesh.userData.shapeSurface = true;
  mesh.updateMatrixWorld(true);
  const group = new THREE.Group();
  group.add(mesh);
  group.updateMatrixWorld(true);

  return {
    renderer: { domElement: canvas } as unknown as THREE.WebGLRenderer,
    camera,
    shapeRecords: new Map([[shapeId, { object: group }]]),
  } as unknown as ThreeState;
}

const SHAPE = {
  id: "box-1",
  name: "Box",
  kind: "box",
  x: 0,
  z: 0,
  width: 60,
  depth: 40,
  height: 20,
  rotation: 0,
  color: "#4a90e2",
} as WorkplaneShape;

const WALLS = [
  { dir: "z" as const, at: 20, from: 0, to: 36 },
  { dir: "z" as const, at: 40, from: 0, to: 36 },
];

const OVERLAY: ShellWallsOverlayState = {
  shapeId: SHAPE.id,
  walls: [
    { index: 0, dir: "z", from: { x: 80, y: 60 }, to: { x: 80, y: 140 }, middle: { x: 80, y: 100 } },
    { index: 1, dir: "z", from: { x: 120, y: 60 }, to: { x: 120, y: 140 }, middle: { x: 120, y: 100 } },
  ],
  compartments: [],
  manual: true,
  scoops: false,
  full: false,
  signature: "sig-1",
};

describe("audit gp-07b: ShellWallsOverlay pointer capture and unmount cleanup", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("ends drag on lostpointercapture and ignores subsequent pointermove", () => {
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    const threeRef = { current: makeThreeState(SHAPE.id) };
    const source = shellWallsSource(56, 36, { x: 0, z: 0, thickness: 2, manual: true, walls: WALLS });
    const onWallsChange = vi.fn();
    const onDragActiveChange = vi.fn();

    act(() => {
      root.render(createElement(ShellWallsOverlay, {
        overlay: OVERLAY,
        shape: SHAPE,
        source,
        pick: null,
        threeRef,
        onPick: vi.fn(),
        onWallsChange,
        onScoopsChange: vi.fn(),
        onDragActiveChange,
      }));
    });

    const grips = host.querySelectorAll<HTMLButtonElement>('[data-testid="shell-walls-overlay-grip"]');
    expect(grips.length).toBe(2);
    const grip0 = grips[0];
    const grip1 = grips[1];
    grip0.setPointerCapture = vi.fn();
    grip0.releasePointerCapture = vi.fn();
    grip1.setPointerCapture = vi.fn();
    grip1.releasePointerCapture = vi.fn();

    act(() => {
      grip0.dispatchEvent(pointerEvent("pointerdown", { button: 0, pointerId: 1, clientX: 100, clientY: 100 }));
    });
    expect(onDragActiveChange).toHaveBeenCalledWith(true);

    // A second pointer pressing another grip must not hijack the active drag.
    act(() => {
      grip1.dispatchEvent(pointerEvent("pointerdown", { button: 0, pointerId: 2, clientX: 120, clientY: 100 }));
    });
    expect(grip1.setPointerCapture).not.toHaveBeenCalled();

    // Losing capture ends the drag cleanly.
    act(() => {
      grip0.dispatchEvent(pointerEvent("lostpointercapture", { pointerId: 1 }));
    });
    expect(onDragActiveChange).toHaveBeenLastCalledWith(false);

    onWallsChange.mockClear();
    act(() => {
      grip0.dispatchEvent(pointerEvent("pointermove", { pointerId: 1, clientX: 130, clientY: 100 }));
    });
    expect(onWallsChange).not.toHaveBeenCalled();

    act(() => root.unmount());
  });

  it("releases pointer capture and resets drag state when unmounted mid-drag", () => {
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    const threeRef = { current: makeThreeState(SHAPE.id) };
    const source = shellWallsSource(56, 36, { x: 0, z: 0, thickness: 2, manual: true, walls: WALLS });
    const onDragActiveChange = vi.fn();

    act(() => {
      root.render(createElement(ShellWallsOverlay, {
        overlay: OVERLAY,
        shape: SHAPE,
        source,
        pick: null,
        threeRef,
        onPick: vi.fn(),
        onWallsChange: vi.fn(),
        onScoopsChange: vi.fn(),
        onDragActiveChange,
      }));
    });

    const grip0 = host.querySelector<HTMLButtonElement>('[data-testid="shell-walls-overlay-grip"]')!;
    grip0.setPointerCapture = vi.fn();
    grip0.releasePointerCapture = vi.fn();

    act(() => {
      grip0.dispatchEvent(pointerEvent("pointerdown", { button: 0, pointerId: 7, clientX: 100, clientY: 100 }));
    });
    expect(onDragActiveChange).toHaveBeenLastCalledWith(true);

    act(() => root.unmount());
    expect(grip0.releasePointerCapture).toHaveBeenCalledWith(7);
    expect(onDragActiveChange).toHaveBeenLastCalledWith(false);
  });
});
