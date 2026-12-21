// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import type * as THREE_TYPES from "three";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ThreeState } from "@/components/workplane/ViewportOverlays";
import { setLanguage, t } from "@/lib/i18n";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const made: FakeRenderer[] = [];
class FakeRenderer {
  domElement: HTMLCanvasElement;
  renders = 0;
  disposed = false;
  lost = false;
  shadowMap = { enabled: false, type: 0 };
  outputColorSpace = "";
  localClippingEnabled = false;
  clippingPlanes: THREE_TYPES.Plane[] = [];
  info = { render: { frame: 0 } };
  private pixelRatio = 1;
  constructor(options: { canvas?: HTMLCanvasElement } = {}) {
    this.domElement = options.canvas ?? document.createElement("canvas");
    made.push(this);
  }
  setPixelRatio(r: number) { this.pixelRatio = r; }
  getPixelRatio() { return this.pixelRatio; }
  setSize() {}
  getSize(target: THREE_TYPES.Vector2) { return target.set(400, 300); }
  getDrawingBufferSize(target: THREE_TYPES.Vector2) { return target.set(400, 300); }
  getRenderTarget() { return null; }
  setRenderTarget() {}
  clear() {}
  render() { this.renders += 1; }
  dispose() { this.disposed = true; }
  forceContextLoss() { this.lost = true; }
  getContext() { return { isContextLost: () => false }; }
}

vi.mock("three", async (importOriginal) => ({
  ...(await importOriginal<typeof import("three")>()),
  WebGLRenderer: FakeRenderer,
}));

const THREE = await import("three");
const { SecondViewWindow } = await import("@/components/workplane/SecondViewWindow");

function makeFakePopup(ready: boolean) {
  const doc = document.implementation.createHTMLDocument("Second View");
  Object.defineProperty(doc, "readyState", {
    configurable: true,
    get: () => (ready ? "complete" : "loading"),
  });
  const listeners = new Map<string, Set<EventListenerOrEventListenerObject>>();
  let closed = false;
  let rafId = 1;
  const rafs = new Map<number, FrameRequestCallback>();
  const popup = {
    document: doc,
    location: { pathname: ready ? "/view.html" : "blank" },
    devicePixelRatio: 1,
    outerWidth: 640,
    outerHeight: 480,
    screenX: 100,
    screenY: 100,
    get closed() { return closed; },
    close: vi.fn(() => { closed = true; }),
    ResizeObserver: class {
      observe() {}
      disconnect() {}
      unobserve() {}
    },
    requestAnimationFrame(cb: FrameRequestCallback) {
      const id = rafId++;
      rafs.set(id, cb);
      return id;
    },
    cancelAnimationFrame(id: number) {
      rafs.delete(id);
    },
    addEventListener(type: string, listener: EventListenerOrEventListenerObject) {
      let set = listeners.get(type);
      if (!set) {
        set = new Set();
        listeners.set(type, set);
      }
      set.add(listener);
    },
    removeEventListener(type: string, listener: EventListenerOrEventListenerObject) {
      listeners.get(type)?.delete(listener);
    },
    dispatchEvent(event: Event) {
      for (const listener of [...(listeners.get(event.type) ?? [])]) {
        if (typeof listener === "function") listener(event);
        else listener.handleEvent(event);
      }
      return true;
    },
  };
  return {
    popup: popup as unknown as Window,
    doc,
    setReady(next: boolean) {
      ready = next;
      popup.location.pathname = next ? "/view.html" : "blank";
    },
    listenerCount(type?: string) {
      if (type) return listeners.get(type)?.size ?? 0;
      let total = 0;
      for (const set of listeners.values()) total += set.size;
      return total;
    },
    pendingRafCount() { return rafs.size; },
    stepRaf() {
      const entries = [...rafs.entries()];
      rafs.clear();
      for (const [, cb] of entries) cb(performance.now());
    },
    closeMock: popup.close,
  };
}

function makeMainThreeState(): ThreeState {
  const scene = new THREE.Scene();
  const shapeLayer = new THREE.Group();
  const workplaneLayer = new THREE.Group();
  scene.add(shapeLayer, workplaneLayer);
  const camera = new THREE.PerspectiveCamera(45, 4 / 3, 0.1, 1000);
  camera.position.set(100, 100, 100);
  const renderer = new FakeRenderer();
  return {
    renderer: renderer as unknown as THREE.WebGLRenderer,
    scene,
    camera,
    controls: {
      target: new THREE.Vector3(),
      enableDamping: true,
      rotateSpeed: 1,
      zoomSpeed: 1,
      panSpeed: 1,
      screenSpacePanning: true,
      zoomToCursor: false,
      minDistance: 5,
      maxDistance: 5000,
      minPolarAngle: 0,
      maxPolarAngle: Math.PI,
      minZoom: 0.25,
      maxZoom: 40,
    },
    mouseScheme: "layerling",
    shapeLayer,
    workplaneLayer,
    shapeRecords: new Map(),
    sectionPlane: null,
  } as unknown as ThreeState;
}

describe("Audit gp14-12: SecondViewWindow lifecycle and sync", () => {
  let host: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    vi.useFakeTimers();
    made.length = 0;
    setLanguage("en");
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
  });

  afterEach(() => {
    act(() => root.unmount());
    host.remove();
    setLanguage("en");
    vi.useRealTimers();
  });

  it("updates popup.document.title when the editor language changes while open", () => {
    const fake = makeFakePopup(true);
    const threeRef = { current: makeMainThreeState() };
    act(() => {
      root.render(createElement(SecondViewWindow, {
        popup: fake.popup,
        threeRef,
        projectId: "proj-1",
        getSelectedIds: () => [],
        onClosed: vi.fn(),
      }));
    });
    act(() => {
      vi.advanceTimersByTime(50);
    });
    expect(fake.doc.title).toBe(t("secondView.title"));

    act(() => {
      setLanguage("de");
    });
    expect(fake.doc.title).toBe(t("secondView.title"));
  });

  it("closes the popup on editor pagehide even before /view.html finishes loading", () => {
    const fake = makeFakePopup(false);
    const threeRef = { current: makeMainThreeState() };
    act(() => {
      root.render(createElement(SecondViewWindow, {
        popup: fake.popup,
        threeRef,
        projectId: "proj-1",
        getSelectedIds: () => [],
        onClosed: vi.fn(),
      }));
    });
    expect(fake.closeMock).not.toHaveBeenCalled();

    window.dispatchEvent(new Event("pagehide"));
    expect(fake.closeMock).toHaveBeenCalledTimes(1);
  });

  it("does not close a rapidly reopened popup that reuses the same Window", () => {
    const fake = makeFakePopup(true);
    const threeRef = { current: makeMainThreeState() };
    const props = {
      popup: fake.popup,
      threeRef,
      projectId: "proj-1",
      getSelectedIds: () => [],
      onClosed: vi.fn(),
    };
    act(() => {
      root.render(createElement(SecondViewWindow, props));
    });
    act(() => {
      vi.advanceTimersByTime(50);
    });
    // Close (unmount) and reopen with the same popup before setTimeout(..., 0) fires.
    act(() => {
      root.render(null);
    });
    act(() => {
      root.render(createElement(SecondViewWindow, props));
    });
    act(() => {
      vi.advanceTimersByTime(50);
    });
    expect(fake.closeMock).not.toHaveBeenCalled();
  });

  it("disposes renderers, cancels rAFs, and removes listeners cleanly across 5 open-close cycles", () => {
    const threeRef = { current: makeMainThreeState() };
    const initialRenderers = made.length;

    for (let cycle = 0; cycle < 5; cycle += 1) {
      const fake = makeFakePopup(true);
      act(() => {
        root.render(createElement(SecondViewWindow, {
          popup: fake.popup,
          threeRef,
          projectId: "proj-1",
          getSelectedIds: () => [],
          onClosed: vi.fn(),
        }));
      });
      act(() => {
        vi.advanceTimersByTime(50);
      });
      const currentRenderer = made[made.length - 1];
      expect(currentRenderer.disposed).toBe(false);
      // Verify webglcontextrestored triggers a render on the next frame.
      fake.stepRaf();
      const rendersBeforeRestore = currentRenderer.renders;
      currentRenderer.domElement.dispatchEvent(new Event("webglcontextrestored"));
      fake.stepRaf();
      expect(currentRenderer.renders).toBeGreaterThan(rendersBeforeRestore);

      act(() => {
        root.render(null);
      });
      act(() => {
        vi.advanceTimersByTime(50);
      });
      expect(currentRenderer.disposed).toBe(true);
      expect(currentRenderer.lost).toBe(true);
      expect(fake.listenerCount()).toBe(0);
      expect(fake.pendingRafCount()).toBe(0);
      expect(fake.closeMock).toHaveBeenCalledTimes(1);
    }

    expect(made.length - initialRenderers).toBe(5);
    expect(made.slice(initialRenderers).every((r) => r.disposed && r.lost)).toBe(true);
  });
});
