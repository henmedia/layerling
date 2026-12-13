// @vitest-environment jsdom
import * as THREE from "three";
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ViewScrollbars } from "@/components/workplane/ViewScrollbars";
import type { ThreeState } from "@/components/workplane/ViewportOverlays";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const cleanups: Array<() => void> = [];
afterEach(() => {
  while (cleanups.length) cleanups.pop()!();
  vi.restoreAllMocks();
});

class MockResizeObserver {
  static instances: MockResizeObserver[] = [];
  callback: ResizeObserverCallback;
  observed: Element[] = [];
  constructor(callback: ResizeObserverCallback) {
    this.callback = callback;
    MockResizeObserver.instances.push(this);
  }
  observe(target: Element) {
    this.observed.push(target);
  }
  unobserve(target: Element) {
    this.observed = this.observed.filter((el) => el !== target);
  }
  disconnect() {
    this.observed = [];
  }
  trigger(target: Element, width: number, height: number) {
    this.callback(
      [{ target, contentRect: { width, height } } as unknown as ResizeObserverEntry],
      this as unknown as ResizeObserver,
    );
  }
}

function makeFakeState(width = 800, height = 600) {
  const canvas = document.createElement("canvas");
  let w = width;
  let h = height;
  let sizeReads = 0;
  Object.defineProperty(canvas, "clientWidth", {
    get: () => { sizeReads += 1; return w; },
    configurable: true,
  });
  Object.defineProperty(canvas, "clientHeight", {
    get: () => { sizeReads += 1; return h; },
    configurable: true,
  });
  const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 1000);
  camera.position.set(0, 120, 200);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();
  const listeners = new Map<string, Set<() => void>>();
  const controls = {
    target: new THREE.Vector3(0, 0, 0),
    addEventListener(type: string, fn: () => void) {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type)!.add(fn);
    },
    removeEventListener(type: string, fn: () => void) {
      listeners.get(type)?.delete(fn);
    },
    dispatchEvent(event: { type: string }) {
      listeners.get(event.type)?.forEach((fn) => fn());
    },
    update() {
      this.dispatchEvent({ type: "change" });
      return true;
    },
  };
  const state = {
    renderer: { domElement: canvas },
    camera,
    controls,
    pivotLimits: { halfWidth: 110, halfDepth: 110, minY: 0, maxY: 120 },
    needsRender: false,
  } as unknown as ThreeState;
  return {
    state,
    canvas,
    controls,
    getSizeReads: () => sizeReads,
    resetSizeReads: () => { sizeReads = 0; },
    setSize: (nextW: number, nextH: number) => { w = nextW; h = nextH; },
  };
}

describe("Audit gp-20: ViewScrollbars event-driven updates (no idle rAF polling)", () => {
  it("schedules zero rAF ticks and performs zero canvas size reads while idle, updating on camera change, ResizeObserver, and pivotLimits sync", () => {
    MockResizeObserver.instances = [];
    const origRO = globalThis.ResizeObserver;
    globalThis.ResizeObserver = MockResizeObserver as unknown as typeof ResizeObserver;
    const rafSpy = vi.spyOn(window, "requestAnimationFrame").mockImplementation(() => 1);
    cleanups.push(() => { globalThis.ResizeObserver = origRO; });

    const fake = makeFakeState(800, 600);
    const threeRef = { current: fake.state };

    const stage = document.createElement("div");
    document.body.appendChild(stage);
    const root = createRoot(stage);
    act(() => root.render(createElement(ViewScrollbars, { threeRef })));
    cleanups.push(() => {
      act(() => root.unmount());
      stage.remove();
    });

    // Zero rAF calls scheduled when threeRef.current is already available.
    expect(rafSpy).not.toHaveBeenCalled();

    const thumbs = stage.querySelectorAll<HTMLDivElement>(".view-scrollbar-thumb");
    expect(thumbs.length).toBe(2);
    const initialXStart = thumbs[0].style.getPropertyValue("--scroll-start");
    const initialXSize = thumbs[0].style.getPropertyValue("--scroll-size");
    expect(initialXStart).not.toBe("");
    expect(initialXSize).not.toBe("");

    // While idle: zero size reads, zero rAF calls.
    fake.resetSizeReads();
    expect(fake.getSizeReads()).toBe(0);

    // Camera change via OrbitControls "change" updates thumbs immediately.
    fake.state.camera.position.x += 50;
    fake.controls.target.x += 50;
    fake.state.camera.updateMatrixWorld();
    fake.controls.dispatchEvent({ type: "change" });
    const shiftedXStart = thumbs[0].style.getPropertyValue("--scroll-start");
    expect(Number(shiftedXStart)).toBeGreaterThan(Number(initialXStart));
    // Cached canvas size was used without re-reading clientWidth/clientHeight.
    expect(fake.getSizeReads()).toBe(0);

    // Canvas ResizeObserver updates aspect and thumb size.
    const canvasObserver = MockResizeObserver.instances.find((inst) => inst.observed.includes(fake.canvas));
    expect(canvasObserver).toBeDefined();
    fake.setSize(1600, 600);
    canvasObserver!.trigger(fake.canvas, 1600, 600);
    const widerXSize = thumbs[0].style.getPropertyValue("--scroll-size");
    expect(Number(widerXSize)).toBeGreaterThan(Number(initialXSize));

    // pivotLimits change via onScrollbarsSync updates thumbs.
    fake.state.pivotLimits = { halfWidth: 300, halfDepth: 300, minY: 0, maxY: 300 };
    fake.state.onScrollbarsSync?.();
    const largerBoxXSize = thumbs[0].style.getPropertyValue("--scroll-size");
    expect(Number(largerBoxXSize)).toBeLessThan(Number(widerXSize));
  });
});
