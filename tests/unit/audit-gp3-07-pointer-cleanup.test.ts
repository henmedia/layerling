// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import * as THREE from "three";
import { ViewScrollbars } from "@/components/workplane/ViewScrollbars";
import type { ThreeState } from "@/components/workplane/ViewportOverlays";

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function pointerEvent(type: string, init: PointerEventInit = {}) {
  const Ctor = (window as unknown as { PointerEvent?: typeof PointerEvent; MouseEvent: typeof MouseEvent }).PointerEvent ?? window.MouseEvent;
  const event = new Ctor(type, { bubbles: true, cancelable: true, ...init });
  if (!("pointerId" in event) || (event as PointerEvent).pointerId !== (init.pointerId ?? 0)) {
    Object.defineProperty(event, "pointerId", { value: init.pointerId ?? 0 });
  }
  return event;
}

describe("Audit gp3-07: pointer, drag, and blur cleanup", () => {
  afterEach(() => {
    vi.useRealTimers();
    document.body.innerHTML = "";
  });

  it("ViewScrollbars stops arrow auto-repeat when the window loses focus (blur)", () => {
    vi.useFakeTimers();
    const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 6000);
    camera.position.set(0, 100, 100);
    const target = new THREE.Vector3(0, 0, 0);
    camera.lookAt(target);
    camera.updateMatrixWorld();
    const canvas = document.createElement("canvas");
    Object.defineProperty(canvas, "clientWidth", { value: 800 });
    Object.defineProperty(canvas, "clientHeight", { value: 600 });
    const update = vi.fn();
    const state = {
      renderer: { domElement: canvas },
      camera,
      controls: { target, update },
      pivotLimits: { halfWidth: 200, halfDepth: 200, minY: -50, maxY: 100 },
      contentBounds: { minX: -200, maxX: 200, minY: 0, maxY: 100, minZ: -200, maxZ: 200 },
      cameraTurn: null,
      needsRender: false,
    } as unknown as ThreeState;

    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    act(() => {
      root.render(createElement(ViewScrollbars, { threeRef: { current: state } }));
    });

    const arrow = host.querySelector<HTMLButtonElement>(".view-scrollbar-arrow");
    expect(arrow).not.toBeNull();

    act(() => {
      arrow!.dispatchEvent(pointerEvent("pointerdown", { button: 0, pointerId: 1 }));
    });
    const afterPress = update.mock.calls.length;
    expect(afterPress).toBeGreaterThan(0);

    // Advance past repeat delay + a few interval ticks: auto-repeat is running.
    vi.advanceTimersByTime(450);
    const duringRepeat = update.mock.calls.length;
    expect(duringRepeat).toBeGreaterThan(afterPress);

    // Window loses focus without pointerup/pointerleave: auto-repeat must stop.
    window.dispatchEvent(new Event("blur"));
    vi.advanceTimersByTime(300);
    expect(update.mock.calls.length).toBe(duringRepeat);

    act(() => {
      root.unmount();
    });
  });

  it("ViewportOverlays wires onLostPointerCapture for tape point, ruler duplicate, and corner ruler drags", () => {
    const source = readFileSync(resolve(process.cwd(), "apps/web/src/components/workplane/ViewportOverlays.tsx"), "utf8");
    expect(source).toContain("onLostPointerCapture={(event) => onPointPointerUp(event, point.id)}");
    expect(source).toContain("onLostPointerCapture={onHandlePointerUp}");
    expect(source).toContain("onLostPointerCapture={(event) => onHandlePointerUp(event, item.id)}");
    expect(source).toContain("onLostPointerCapture={(event) => onArmEndPointerUp(event, item.id, arm)}");
  });

  it("WorkplaneViewport treats lostpointercapture as cancel, guards behind-camera/zero-canvas, and cleans up section fine slider drag", () => {
    const source = readFileSync(resolve(process.cwd(), "apps/web/src/components/WorkplaneViewport.tsx"), "utf8");
    expect(source).toContain('if (event.type === "pointercancel" || event.type === "lostpointercapture") return;');
    expect(source).toContain('if (event.type === "pointercancel" || event.type === "lostpointercapture" || drag.moved) return;');
    expect(source).toContain("const preview = projectToScreenInFront(new THREE.Vector3(target.x, drag.planeY, target.z), state);");
    expect(source).toContain("onPointerCancel={finishFine}");
    expect(source).toContain("sectionFineCleanupRef.current?.();");
  });
});
