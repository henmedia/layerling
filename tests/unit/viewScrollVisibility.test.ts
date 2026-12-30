// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import * as THREE from "three";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SketchScrollbars } from "@/components/SketchScrollbars";
import { ViewScrollbars } from "@/components/workplane/ViewScrollbars";
import type { ShapeRenderRecord, ThreeState } from "@/components/workplane/ViewportOverlays";
import * as viewScroll from "@/lib/viewScroll";
import type { WorkplaneShape } from "@/types/layerling";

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

function makeShape(over: Partial<WorkplaneShape>): WorkplaneShape {
  return {
    id: "s1",
    name: "Box",
    kind: "box",
    color: "#cc6600",
    x: 0,
    z: 0,
    elevation: 0,
    size: 20,
    width: 20,
    depth: 20,
    height: 20,
    rotation: 0,
    ...over,
  };
}

function makeRecords(shapes: readonly WorkplaneShape[]): Map<string, ShapeRenderRecord> {
  return new Map(
    shapes.map((shape) => [
      shape.id,
      {
        object: new THREE.Group(),
        shape,
        transformSignature: "",
        materialSignature: "",
        geometrySignature: "",
        selected: false,
      },
    ]),
  );
}

function makeThreeState(
  halfHeight: number,
  plateWorkspace?: ThreeState["plateWorkspace"],
  shapes: readonly WorkplaneShape[] = [],
  camera?: THREE.PerspectiveCamera | THREE.OrthographicCamera,
): ThreeState {
  const aspect = 4 / 3;
  const activeCamera = camera ?? (() => {
    const ortho = new THREE.OrthographicCamera(-halfHeight * aspect, halfHeight * aspect, halfHeight, -halfHeight, -9000, 9000);
    ortho.position.set(0, 200, 0);
    ortho.lookAt(0, 0, 0);
    ortho.updateMatrixWorld();
    return ortho;
  })();
  const canvas = document.createElement("canvas");
  Object.defineProperty(canvas, "clientWidth", { value: 800, configurable: true });
  Object.defineProperty(canvas, "clientHeight", { value: 600, configurable: true });
  return {
    renderer: { domElement: canvas },
    camera: activeCamera,
    controls: { target: new THREE.Vector3(), update: () => undefined },
    pivotLimits: { halfWidth: 200, halfDepth: 200, minY: -50, maxY: 120 },
    plateWorkspace,
    shapeRecords: makeRecords(shapes),
    officialShapeLayerActive: false,
    scrollContentRevision: 0,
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
  it("keeps bars hidden before plateWorkspace exists and hides hidden bars via display: none while keeping the root mounted", () => {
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

  it("re-decides when a body changes while the camera stands still, including a move inside the same union box", () => {
    // 200 x 200 plate and a tall narrow 20 x 20 x 120 pillar at the centre, viewed with a 42 deg perspective camera at 370 mm.
    const cam = new THREE.PerspectiveCamera(42, 4 / 3, 0.1, 6000);
    const el = THREE.MathUtils.degToRad(30);
    const az = THREE.MathUtils.degToRad(45);
    cam.position.set(370 * Math.cos(el) * Math.sin(az), 370 * Math.sin(el), 370 * Math.cos(el) * Math.cos(az));
    cam.lookAt(0, 0, 0);
    cam.updateMatrixWorld();

    const pillar = makeShape({ id: "pillar", x: 0, z: 0, width: 20, depth: 20, height: 120 });
    const mover = makeShape({ id: "mover", x: 0, z: 0, elevation: 100, width: 20, depth: 20, height: 20 });
    const state = makeThreeState(140, { width: 200, depth: 200 }, [pillar, mover], cam);

    act(() => root.render(createElement(ViewScrollbars, { threeRef: { current: state } })));
    const barX = host.querySelector<HTMLElement>(".view-scrollbar-x")!;
    const barY = host.querySelector<HTMLElement>(".view-scrollbar-y")!;
    expect(barX.hidden).toBe(true);
    expect(barY.hidden).toBe(true);

    // Move the elevated cube to the back plate corner (still inside the same [-100, 100] x [0, 120] x [-100, 100]
    // union box) while the camera and pivotLimits stand completely still: only its own corners cross the top edge.
    state.shapeRecords.get("mover")!.shape = { ...mover, x: -90, z: -90 };
    state.scrollContentRevision = (state.scrollContentRevision ?? 0) + 1;
    flushFrame();
    expect(barX.hidden).toBe(true);
    expect(barY.hidden).toBe(false);

    // Move it back to the centre: vertical bar hides again.
    state.shapeRecords.get("mover")!.shape = mover;
    state.scrollContentRevision = (state.scrollContentRevision ?? 0) + 1;
    flushFrame();
    expect(barX.hidden).toBe(true);
    expect(barY.hidden).toBe(true);
  });

  it("does not rebuild content corners when only the camera moves", () => {
    const buildSpy = vi.spyOn(viewScroll, "buildScrollContentCorners");
    const state = makeThreeState(140, { width: 200, depth: 140 }, [makeShape({ id: "a", height: 40 })]);
    act(() => root.render(createElement(ViewScrollbars, { threeRef: { current: state } })));
    expect(buildSpy).toHaveBeenCalledTimes(1);

    // Orbit/pan camera over multiple frames without changing bodies or plates.
    state.camera.position.set(10, 200, 10);
    state.camera.lookAt(0, 0, 0);
    flushFrame();
    state.camera.position.set(25, 190, 25);
    state.camera.lookAt(0, 0, 0);
    flushFrame();
    expect(buildSpy).toHaveBeenCalledTimes(1);

    // Changing a body rebuilds corners once.
    state.shapeRecords.get("a")!.shape = makeShape({ id: "a", x: 50, height: 40 });
    state.scrollContentRevision = (state.scrollContentRevision ?? 0) + 1;
    flushFrame();
    expect(buildSpy).toHaveBeenCalledTimes(2);
  });

  it("never hides a bar while hovered, dragged, or holding an arrow, and re-decides once use ends", () => {
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({
      left: 0, top: 0, width: 100, height: 100, right: 100, bottom: 100, x: 0, y: 0, toJSON: () => ({}),
    } as DOMRect);
    const state = makeThreeState(60, { width: 240, depth: 200 });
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

    // Shrink plate so both bars would fit; both must stay visible while in use.
    state.plateWorkspace = { width: 40, depth: 40 };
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
