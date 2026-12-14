// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { act, createElement, createRef } from "react";
import { createPortal } from "react-dom";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import * as THREE from "three";
import { ViewCube } from "@/components/workplane/ViewCube";
import { NoteOverlay, PointCoordinateField } from "@/components/workplane/ViewportOverlays";
import { TapeLengthField } from "@/components/workplane/TapeLengthField";
import { MoveDimensionOverlay } from "@/components/workplane/MoveDimensionOverlay";
import { TransformOverlay, type TransformOverlayState } from "@/components/workplane/TransformOverlay";
import type { CameraRig } from "@/components/workplane/cameraRig";
import { escapeWasHandled } from "@/lib/escapeHandled";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";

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

function pointerEvent(type: string, init: PointerEventInit, win: Window & typeof globalThis = window) {
  const Ctor = (win as unknown as { PointerEvent?: typeof PointerEvent; MouseEvent: typeof MouseEvent }).PointerEvent ?? win.MouseEvent;
  const event = new Ctor(type, { bubbles: true, cancelable: true, ...init });
  if (!("pointerId" in event) || (event as PointerEvent).pointerId !== (init.pointerId ?? 0)) {
    Object.defineProperty(event, "pointerId", { value: init.pointerId ?? 0 });
  }
  return event;
}

describe("audit gp2-07: popup ViewCube cleanup, overlay pointer guards, and Escape handling", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("ViewCube portaled into a SecondViewWindow popup cleans up drags on popup pointerup and popup blur", () => {
    const iframe = document.createElement("iframe");
    document.body.appendChild(iframe);
    const popupWin = iframe.contentWindow as Window & typeof globalThis;
    const popupDoc = iframe.contentDocument!;
    const popupContainer = popupDoc.createElement("div");
    popupDoc.body.appendChild(popupContainer);

    const host = document.createElement("div");
    document.body.appendChild(host);
    const rig = makeRig();
    const cubeRef = createRef<HTMLDivElement>();
    const root = createRoot(host);

    act(() => {
      root.render(createPortal(createElement(ViewCube, { getRig: () => rig, cubeRef }), popupContainer));
    });

    const cube = popupContainer.querySelector(".view-cube") as HTMLDivElement;
    expect(cube).not.toBeNull();
    cube.setPointerCapture = vi.fn();
    cube.hasPointerCapture = vi.fn(() => false);
    cube.releasePointerCapture = vi.fn();

    // Release on popup window before crossing drag threshold (main window receives nothing).
    act(() => {
      cube.dispatchEvent(pointerEvent("pointerdown", { button: 0, pointerId: 11, clientX: 40, clientY: 40 }, popupWin));
      popupWin.dispatchEvent(pointerEvent("pointerup", { button: 0, pointerId: 11, clientX: 40, clientY: 40 }, popupWin));
    });

    const before = rig.camera.position.clone();
    act(() => {
      cube.dispatchEvent(pointerEvent("pointerdown", { button: 0, pointerId: 12, clientX: 40, clientY: 40 }, popupWin));
      cube.dispatchEvent(pointerEvent("pointermove", { button: 0, pointerId: 12, clientX: 75, clientY: 55 }, popupWin));
    });
    expect(rig.camera.position.distanceTo(before)).toBeGreaterThan(0.1);
    expect(cube.classList.contains("dragging")).toBe(true);

    // Blurring the popup window clears dragging state.
    act(() => {
      popupWin.dispatchEvent(new popupWin.Event("blur"));
    });
    expect(cube.classList.contains("dragging")).toBe(false);

    act(() => root.unmount());
  });

  it("NoteOverlay reference-point card handle ignores non-primary buttons and commits on pointercancel/lostpointercapture", () => {
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    const onPointCardOffsetChange = vi.fn();

    act(() => {
      root.render(createElement(NoteOverlay, {
        overlay: {
          notes: [{
            id: "pt-1",
            index: 0,
            text: "",
            collapsed: false,
            attached: false,
            point: true,
            forAi: false,
            reply: "",
            x: 10,
            y: 0,
            z: 5,
            screenX: 120,
            screenY: 140,
            behind: false,
            flipped: false,
          }],
        },
        editingId: null,
        onPinPointerDown: vi.fn(),
        onPinPointerMove: vi.fn(),
        onPinPointerUp: vi.fn(),
        onToggle: vi.fn(),
        onTextChange: vi.fn(),
        onTextCommit: vi.fn(),
        onRemove: vi.fn(),
        onEditingIdChange: vi.fn(),
        workspace: DEFAULT_WORKPLANE_WORKSPACE,
        onPointChange: vi.fn(),
        pointCardOffset: { x: 0, y: 0 },
        pointCardOffsets: {},
        onPointCardOffsetChange,
      }));
    });

    const handle = host.querySelector(".point-card-handle") as HTMLElement;
    expect(handle).not.toBeNull();
    handle.setPointerCapture = vi.fn();
    handle.hasPointerCapture = vi.fn(() => true);
    handle.releasePointerCapture = vi.fn();

    // Right-click must not begin a card drag.
    act(() => {
      handle.dispatchEvent(pointerEvent("pointerdown", { button: 2, pointerId: 1, clientX: 100, clientY: 100 }));
      handle.dispatchEvent(pointerEvent("pointermove", { button: 2, pointerId: 1, clientX: 130, clientY: 120 }));
    });
    expect(onPointCardOffsetChange).not.toHaveBeenCalled();

    // Primary drag cancelled mid-flight commits final offset and clears drag ref.
    act(() => {
      handle.dispatchEvent(pointerEvent("pointerdown", { button: 0, pointerId: 2, clientX: 100, clientY: 100 }));
      handle.dispatchEvent(pointerEvent("pointermove", { button: 0, pointerId: 2, clientX: 115, clientY: 125 }));
      handle.dispatchEvent(pointerEvent("pointercancel", { button: 0, pointerId: 2, clientX: 115, clientY: 125 }));
    });
    expect(onPointCardOffsetChange).toHaveBeenLastCalledWith("pt-1", { x: 15, y: 25 }, true);

    onPointCardOffsetChange.mockClear();
    act(() => {
      handle.dispatchEvent(pointerEvent("pointermove", { button: 0, pointerId: 2, clientX: 160, clientY: 160 }));
    });
    expect(onPointCardOffsetChange).not.toHaveBeenCalled();

    act(() => root.unmount());
  });

  it("floating overlay inputs mark Escape as handled and preventDefault so document Escape listeners do not close active tools", () => {
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);

    const seenEscapes: Array<{ prevented: boolean; handled: boolean }> = [];
    const onDocKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        seenEscapes.push({ prevented: event.defaultPrevented, handled: escapeWasHandled(event) });
      }
    };
    document.addEventListener("keydown", onDocKeyDown);

    try {
      const overlayBox = {
        width: 400,
        height: 300,
        guides: [],
        footprint: [],
        handles: [],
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
      const onCancelDimension = vi.fn();
      act(() => {
        root.render(createElement("div", null,
          createElement(TransformOverlay, {
            box: overlayBox,
            measureKey: null,
            editingDimension: { key: "w", axis: "width", x: 50, y: 50, value: "20" },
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
            onBeginTransform: vi.fn(),
            onMoveTransform: vi.fn(),
            onFinishTransform: vi.fn(),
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
            onCancelDimensionEdit: onCancelDimension,
            onBeginRotationEdit: vi.fn(),
            onEditingRotationChange: vi.fn(),
            onCommitRotationEdit: vi.fn(),
            onCancelRotationEdit: vi.fn(),
          }),
          createElement(TapeLengthField, {
            x: 80,
            y: 80,
            length: "15",
            axes: [],
            onApply: vi.fn(),
            onCancel: vi.fn(),
          }),
          createElement(MoveDimensionOverlay, {
            overlay: { width: 400, height: 300, lines: [{ axis: "x", value: 10, label: "10", x1: 0, y1: 0, x2: 10, y2: 0, labelX: 20, labelY: 20 }], guides: [] },
            active: false,
            onCommit: vi.fn(),
          }),
          createElement(PointCoordinateField, {
            label: "X",
            value: 12,
            workspace: DEFAULT_WORKPLANE_WORKSPACE,
            onCommit: vi.fn(),
          }),
        ));
      });

      // Open MoveDimensionOverlay's input first.
      const moveBtn = host.querySelector(".move-dimension-value") as HTMLButtonElement;
      act(() => moveBtn.click());

      const inputs = Array.from(host.querySelectorAll("input"));
      expect(inputs.length).toBe(4);
      for (const input of inputs) {
        act(() => {
          input.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
        });
      }
      expect(onCancelDimension).toHaveBeenCalledTimes(1);
      // PointCoordinateField stops propagation (so document sees 3 events), and every event reaching document is marked handled.
      expect(seenEscapes.length).toBe(3);
      for (const entry of seenEscapes) {
        expect(entry.prevented).toBe(true);
        expect(entry.handled).toBe(true);
      }
    } finally {
      document.removeEventListener("keydown", onDocKeyDown);
      act(() => root.unmount());
    }
  });

  it("WorkplaneViewport guards corner-ruler handle button, clears all active drags on blur, and unmounts stale ruler inputs", () => {
    const source = readFileSync(resolve(__dirname, "../../apps/web/src/components/WorkplaneViewport.tsx"), "utf8");
    const cornerDown = source.slice(
      source.indexOf("const handleCornerRulerHandlePointerDown = useCallback("),
      source.indexOf("const handleCornerRulerHandlePointerMove = useCallback("),
    );
    expect(cornerDown).toContain("if (event.button !== 0) return;");

    const clearTouches = source.slice(
      source.indexOf("const clearTouches = () => {"),
      source.indexOf("const onVisibility = () => {"),
    );
    expect(clearTouches).toContain("cancelLongPress();");
    expect(clearTouches).toContain("cancelActiveDragRef.current();");
    expect(clearTouches).toContain("tapePointDragRef.current = null;");
    expect(clearTouches).toContain("rightPressRef.current = null;");

    expect(source).toContain("!shapes.some((shape) => shape.id === rulerDimensionEditing.rulerId && !shape.hidden)");
    expect(source).toContain("!cornerRulerModelRef.current.some((ruler) => ruler.id === rulerCoordinateEditing.rulerId)");

    const secondViewSource = readFileSync(resolve(__dirname, "../../apps/web/src/components/workplane/SecondViewWindow.tsx"), "utf8");
    expect(secondViewSource).toContain('popup.addEventListener("resize", resize);');
    expect(secondViewSource).toContain('popup.removeEventListener("resize", resize);');
    expect(secondViewSource).toContain("viewPixelRatioFor(state, popup.devicePixelRatio || 1)");
  });
});
