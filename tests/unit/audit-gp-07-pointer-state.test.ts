// @vitest-environment jsdom
import { act, createElement, createRef } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import * as THREE from "three";
import { ViewCube } from "@/components/workplane/ViewCube";
import { TransformOverlay, type TransformOverlayState } from "@/components/workplane/TransformOverlay";
import type { CameraRig } from "@/components/workplane/cameraRig";

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function makeRig(): CameraRig {
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 6000);
  camera.position.set(100, 100, 100);
  const target = new THREE.Vector3(0, 0, 0);
  camera.lookAt(target);
  return {
    renderer: { domElement: document.createElement("canvas") } as unknown as THREE.WebGLRenderer,
    camera,
    controls: { target, update: vi.fn(), minZoom: 0.1, maxZoom: 100 } as unknown as CameraRig["controls"],
    needsRender: false,
    focusReach: null,
  };
}

function pointerEvent(type: string, init: PointerEventInit) {
  // jsdom does not always implement PointerEvent; fall back to MouseEvent with pointerId attached.
  const Ctor = typeof PointerEvent === "function" ? PointerEvent : MouseEvent;
  const event = new Ctor(type, { bubbles: true, cancelable: true, ...init });
  if (!("pointerId" in event) || (event as PointerEvent).pointerId !== (init.pointerId ?? 0)) {
    Object.defineProperty(event, "pointerId", { value: init.pointerId ?? 0 });
  }
  return event;
}

describe("audit gp-07: pointer state cleanup on blur and lost capture", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("ViewCube clears drag state on window pointerup before capture and on window blur", () => {
    const host = document.createElement("div");
    document.body.appendChild(host);
    const rig = makeRig();
    const cubeRef = createRef<HTMLDivElement>();
    const root = createRoot(host);

    act(() => {
      root.render(createElement(ViewCube, { getRig: () => rig, cubeRef }));
    });

    const cube = host.querySelector(".view-cube") as HTMLDivElement;
    expect(cube).not.toBeNull();
    cube.setPointerCapture = vi.fn();
    cube.hasPointerCapture = vi.fn(() => false);
    cube.releasePointerCapture = vi.fn();

    // Press down on the cube, then release outside on window before crossing drag threshold (no capture yet).
    act(() => {
      cube.dispatchEvent(pointerEvent("pointerdown", { button: 0, pointerId: 1, clientX: 50, clientY: 50 }));
      window.dispatchEvent(pointerEvent("pointerup", { button: 0, pointerId: 1, clientX: 50, clientY: 50 }));
    });

    // A second pointer must be able to start dragging the cube.
    const posBefore = rig.camera.position.clone();
    act(() => {
      cube.dispatchEvent(pointerEvent("pointerdown", { button: 0, pointerId: 2, clientX: 50, clientY: 50 }));
      cube.dispatchEvent(pointerEvent("pointermove", { button: 0, pointerId: 2, clientX: 80, clientY: 60 }));
    });
    expect(rig.camera.position.distanceTo(posBefore)).toBeGreaterThan(0.1);
    expect(cube.classList.contains("dragging")).toBe(true);

    // Losing window focus mid-drag must clear dragging state and allow a third pointer.
    act(() => {
      window.dispatchEvent(new Event("blur"));
    });
    expect(cube.classList.contains("dragging")).toBe(false);

    const posAfterBlur = rig.camera.position.clone();
    act(() => {
      cube.dispatchEvent(pointerEvent("pointerdown", { button: 0, pointerId: 3, clientX: 50, clientY: 50 }));
      cube.dispatchEvent(pointerEvent("pointermove", { button: 0, pointerId: 3, clientX: 20, clientY: 40 }));
    });
    expect(rig.camera.position.distanceTo(posAfterBlur)).toBeGreaterThan(0.1);

    act(() => root.unmount());
  });

  it("TransformOverlay clears dragPointerRef on window blur so another pointerId can drag handles", () => {
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    const onMoveTransform = vi.fn();
    const onFinishTransform = vi.fn();
    const onBeginTransform = vi.fn((_kind, _key, event: { preventDefault: () => void }) => {
      event.preventDefault();
    });

    const box = {
      width: 400,
      height: 300,
      guides: [],
      footprint: [],
      handles: [{ key: "ne", kind: "scale", className: "corner", x: 100, y: 100, label: "ne" }],
      rotateHandles: [],
      slideHandles: [],
      cornerHandles: [],
      rotationPlanes: { x: null, y: null, z: null },
      rotationWheels: { x: null, y: null, z: null },
      rotationWheel: null,
      dimensions: {},
      alwaysVisibleDimensionKeys: [],
      pinnedDimensionKeys: [],
      pivot: null,
    } as unknown as TransformOverlayState;

    act(() => {
      root.render(createElement(TransformOverlay, {
        box,
        measureKey: null,
        editingDimension: null,
        editingCorner: null,
        editingRotation: null,
        rotationReadout: null,
        showRotationWheel: false,
        hideSelectionChrome: false,
        hideDimensionMarks: false,
        rotationWheelAxis: "y",
        pinnedRotationWheelView: null,
        onBeginCameraDrag: vi.fn(),
        onCameraWheel: vi.fn(),
        onBeginPivotDrag: vi.fn(),
        onBeginTransform,
        onMoveTransform,
        onFinishTransform,
        onHoverMeasure: vi.fn(),
        onPinMeasure: vi.fn(),
        onBeginDimensionEdit: vi.fn(),
        pinnedAxes: new Set(),
        onTogglePin: vi.fn(),
        onBeginLiftEdit: vi.fn(),
        onBeginCornerEdit: vi.fn(),
        onEditingCornerChange: vi.fn(),
        onCommitCornerEdit: vi.fn(),
        onCancelCornerEdit: vi.fn(),
        onEditingDimensionChange: vi.fn(),
        onCommitDimensionEdit: vi.fn(),
        onTabDimensionEdit: vi.fn(),
        onCancelDimensionEdit: vi.fn(),
        onBeginRotationEdit: vi.fn(),
        onEditingRotationChange: vi.fn(),
        onCommitRotationEdit: vi.fn(),
        onCancelRotationEdit: vi.fn(),
      }));
    });

    const handle = host.querySelector("button.transform-handle") as HTMLButtonElement;
    expect(handle).not.toBeNull();

    // Pointer 1 begins a handle drag, then window blurs (pointerup never fires inside window).
    act(() => {
      handle.dispatchEvent(pointerEvent("pointerdown", { button: 0, pointerId: 1, clientX: 100, clientY: 0 }));
      window.dispatchEvent(new Event("blur"));
    });

    // Pointer 2 moves on the handle; without blur cleanup, foreignPointer rejected pointer 2 forever.
    act(() => {
      handle.dispatchEvent(pointerEvent("pointermove", { button: 0, pointerId: 2, clientX: 120, clientY: 10 }));
    });
    expect(onMoveTransform).toHaveBeenCalledTimes(1);

    act(() => root.unmount());
  });
});
