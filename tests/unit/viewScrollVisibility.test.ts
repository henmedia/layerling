// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import * as THREE from "three";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SketchScrollbars } from "@/components/SketchScrollbars";
import { ViewScrollbars } from "@/components/workplane/ViewScrollbars";
import type { ThreeState } from "@/components/workplane/ViewportOverlays";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLDivElement;
let root: Root;
let held: Map<number, Element>;
let rafQueue: FrameRequestCallback[];
let rafId: number;

function flushFrame() {
  const callbacks = rafQueue.splice(0, rafQueue.length);
  act(() => {
    for (const cb of callbacks) cb(performance.now());
  });
}

function pointerEvent(type: string, init: { pointerId?: number; pointerType?: string; button?: number; clientX?: number; clientY?: number } = {}) {
  const event = new MouseEvent(type, {
    bubbles: true,
    cancelable: true,
    button: init.button ?? 0,
    clientX: init.clientX ?? 0,
    clientY: init.clientY ?? 0,
  });
  Object.defineProperty(event, "pointerId", { value: init.pointerId ?? 1 });
  Object.defineProperty(event, "pointerType", { value: init.pointerType ?? "mouse" });
  return event;
}

function makeThreeState(
  halfHeight: number,
  contentBounds?: ThreeState["contentBounds"],
): ThreeState {
  const aspect = 4 / 3;
  const camera = new THREE.OrthographicCamera(-halfHeight * aspect, halfHeight * aspect, halfHeight, -halfHeight, -9000, 9000);
  camera.position.set(0, 200, 0);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();
  const canvas = document.createElement("canvas");
  Object.defineProperty(canvas, "clientWidth", { value: 800, configurable: true });
  Object.defineProperty(canvas, "clientHeight", { value: 600, configurable: true });
  return {
    renderer: { domElement: canvas },
    camera,
    controls: { target: new THREE.Vector3(), update: () => undefined },
    pivotLimits: { halfWidth: 200, halfDepth: 200, minY: -50, maxY: 120 },
    contentBounds,
    cameraTurn: null,
    needsRender: false,
  } as unknown as ThreeState;
}

beforeEach(() => {
  held = new Map();
  rafQueue = [];
  rafId = 1;
  Element.prototype.setPointerCapture = function (id: number) { held.set(id, this); };
  Element.prototype.hasPointerCapture = function (id: number) { return held.get(id) === this; };
  Element.prototype.releasePointerCapture = function (id: number) { if (held.get(id) === this) held.delete(id); };
  vi.spyOn(window, "requestAnimationFrame").mockImplementation((cb) => {
    rafQueue.push(cb);
    return rafId++;
  });
  vi.spyOn(window, "cancelAnimationFrame").mockImplementation(() => undefined);
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.useRealTimers();
  vi.restoreAllMocks();
  for (const name of ["setPointerCapture", "hasPointerCapture", "releasePointerCapture"] as const) {
    delete (Element.prototype as Partial<Element>)[name];
  }
});

describe("ViewScrollbars auto-visibility", () => {
  it("keeps bars hidden before contentBounds exist and hides hidden bars via display: none while keeping the root mounted", () => {
    const css = readFileSync(resolve(process.cwd(), "apps/web/src/app/viewScrollbars.css"), "utf8");
    expect(css).toMatch(/\.view-scrollbar\[hidden\]\s*\{\s*display:\s*none;\s*\}/);

    const state = makeThreeState(50, undefined);
    act(() => root.render(createElement(ViewScrollbars, { threeRef: { current: state } })));
    const barsRoot = host.querySelector<HTMLElement>(".view-scrollbars");
    const barX = host.querySelector<HTMLElement>(".view-scrollbar-x")!;
    const barY = host.querySelector<HTMLElement>(".view-scrollbar-y")!;
    expect(barsRoot).not.toBeNull();
    expect(barX.hidden).toBe(true);
    expect(barY.hidden).toBe(true);
  });

  it("re-decides when contentBounds change while the camera stands still", () => {
    const state = makeThreeState(140, { minX: -80, maxX: 80, minY: 0, maxY: 0, minZ: -60, maxZ: 60 });
    act(() => root.render(createElement(ViewScrollbars, { threeRef: { current: state } })));
    const barX = host.querySelector<HTMLElement>(".view-scrollbar-x")!;
    const barY = host.querySelector<HTMLElement>(".view-scrollbar-y")!;
    expect(barX.hidden).toBe(true);
    expect(barY.hidden).toBe(true);

    // A wide body is added while the camera stands still: horizontal bar appears, vertical stays hidden.
    state.contentBounds = { minX: -240, maxX: 240, minY: 0, maxY: 20, minZ: -60, maxZ: 60 };
    flushFrame();
    expect(barX.hidden).toBe(false);
    expect(barY.hidden).toBe(true);

    // Body deleted: bar hides again.
    state.contentBounds = { minX: -80, maxX: 80, minY: 0, maxY: 0, minZ: -60, maxZ: 60 };
    flushFrame();
    expect(barX.hidden).toBe(true);
    expect(barY.hidden).toBe(true);
  });

  it("never hides a bar while hovered, dragged, or holding an arrow, and re-decides once use ends", () => {
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({
      left: 0, top: 0, width: 100, height: 100, right: 100, bottom: 100, x: 0, y: 0, toJSON: () => ({}),
    } as DOMRect);
    const state = makeThreeState(60, { minX: -120, maxX: 120, minY: 0, maxY: 0, minZ: -100, maxZ: 100 });
    act(() => root.render(createElement(ViewScrollbars, { threeRef: { current: state } })));
    const barX = host.querySelector<HTMLElement>(".view-scrollbar-x")!;
    const barY = host.querySelector<HTMLElement>(".view-scrollbar-y")!;
    const trackX = barX.querySelector<HTMLElement>(".view-scrollbar-track")!;
    const arrowY = barY.querySelector<HTMLButtonElement>(".view-scrollbar-arrow")!;
    expect(barX.hidden).toBe(false);
    expect(barY.hidden).toBe(false);

    // Hover horizontal bar and hold an arrow on vertical bar.
    act(() => {
      barX.dispatchEvent(pointerEvent("pointerover", { pointerType: "mouse" }));
      arrowY.dispatchEvent(pointerEvent("pointerdown", { pointerType: "touch", button: 0 }));
    });

    // Shrink content so both bars would fit; both must stay visible while in use.
    state.contentBounds = { minX: -20, maxX: 20, minY: 0, maxY: 0, minZ: -20, maxZ: 20 };
    flushFrame();
    expect(barX.hidden).toBe(false);
    expect(barY.hidden).toBe(false);

    // Start dragging thumb on X, then leave hover: drag still keeps X visible.
    act(() => {
      trackX.dispatchEvent(pointerEvent("pointerdown", { pointerId: 1, clientX: 50, clientY: 50 }));
      barX.dispatchEvent(pointerEvent("pointerout", { pointerType: "mouse" }));
    });
    expect(barX.hidden).toBe(false);

    // End drag on X and release arrow on Y with no further camera/bounds changes: both must hide immediately.
    act(() => {
      trackX.dispatchEvent(pointerEvent("pointerup", { pointerId: 1, clientX: 50, clientY: 50 }));
      arrowY.dispatchEvent(pointerEvent("pointerup", { pointerType: "touch", button: 0 }));
    });
    expect(barX.hidden).toBe(true);
    expect(barY.hidden).toBe(true);
  });
});

describe("SketchScrollbars auto-visibility", () => {
  it("hides bars that fit, shows each axis independently, and never hides a bar in use", () => {
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({
      left: 0, top: 0, width: 100, height: 100, right: 100, bottom: 100, x: 0, y: 0, toJSON: () => ({}),
    } as DOMRect);
    const render = (props: { pan?: { x: number; z: number }; shown: { width: number; depth: number } }) =>
      act(() => root.render(createElement(SketchScrollbars, {
        pan: props.pan ?? { x: 0, z: 0 },
        board: { width: 200, depth: 140 },
        shown: props.shown,
        viewPx: { width: 800, height: 600 },
        onSlide: () => undefined,
      })));

    // Fits completely -> both bars hidden, root stays mounted.
    render({ shown: { width: 240, depth: 140 } });
    const barX = host.querySelector<HTMLElement>(".view-scrollbar-x")!;
    const barZ = host.querySelector<HTMLElement>(".view-scrollbar-y")!;
    expect(host.querySelector(".view-scrollbars")).not.toBeNull();
    expect(barX.hidden).toBe(true);
    expect(barZ.hidden).toBe(true);

    // Only Z overflows when zoomed slightly -> only vertical bar shows.
    render({ shown: { width: 210, depth: 120 } });
    expect(barX.hidden).toBe(true);
    expect(barZ.hidden).toBe(false);

    // Hover vertical bar, then zoom out so it fits -> stays shown until pointer leaves.
    act(() => {
      barZ.dispatchEvent(pointerEvent("pointerover", { pointerType: "mouse" }));
    });
    render({ shown: { width: 300, depth: 200 } });
    expect(barZ.hidden).toBe(false);

    act(() => {
      barZ.dispatchEvent(pointerEvent("pointerout", { pointerType: "mouse" }));
    });
    expect(barZ.hidden).toBe(true);
  });
});
