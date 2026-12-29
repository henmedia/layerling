// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import type { DirectionalLight, Mesh, Scene } from "three";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

// No WebGL in jsdom: a renderer that keeps count, drawing nothing, on the canvas it was given or one of its own.
const made: FakeRenderer[] = [];
class FakeRenderer {
  domElement: HTMLCanvasElement;
  renders = 0;
  drawn: Scene | null = null;
  disposed = false;
  lost = false;
  shadowMap = { enabled: false, type: 0 };
  outputColorSpace = "";
  localClippingEnabled = false;
  info = { render: { frame: 0 } };
  constructor(options: { canvas?: HTMLCanvasElement } = {}) {
    this.domElement = options.canvas ?? document.createElement("canvas");
    made.push(this);
  }
  setPixelRatio() {}
  getPixelRatio() { return 1; }
  setSize() {}
  setViewport() {}
  setScissor() {}
  setScissorTest() {}
  setClearColor() {}
  render(scene: Scene) {
    this.renders += 1;
    this.drawn = scene;
  }
  dispose() { this.disposed = true; }
  forceContextLoss() { this.lost = true; }
  getContext() { return { isContextLost: () => false }; }
}
vi.mock("three", async (importOriginal) => ({ ...(await importOriginal<typeof import("three")>()), WebGLRenderer: FakeRenderer }));

const { SketchRevolvePreview } = await import("@/components/SketchRevolvePreview");
const { createThreeScene } = await import("@/components/workplane/viewportScene");

/** A closed box of triangles `size` across, as the preview's positions. */
function box(size: number) {
  const s = size / 2;
  const c = [[-s, -s, -s], [s, -s, -s], [s, s, -s], [-s, s, -s], [-s, -s, s], [s, -s, s], [s, s, s], [-s, s, s]];
  const faces = [[0, 2, 1], [0, 3, 2], [4, 5, 6], [4, 6, 7], [0, 1, 5], [0, 5, 4], [2, 3, 7], [2, 7, 6], [1, 2, 6], [1, 6, 5], [0, 4, 7], [0, 7, 3]];
  return faces.flatMap((face) => face.flatMap((index) => c[index]));
}

describe("AG round 21: WebGL views", () => {
  let host: HTMLDivElement;
  let root: Root;
  beforeEach(() => {
    made.length = 0;
    vi.stubGlobal("ResizeObserver", class { observe() {} disconnect() {} unobserve() {} });
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
  });
  afterEach(() => {
    act(() => root.unmount());
    host.remove();
    vi.unstubAllGlobals();
  });

  it("the revolve preview keeps one renderer while the sketch changes and swaps only the geometry", () => {
    act(() => root.render(createElement(SketchRevolvePreview, { positions: box(10) })));
    expect(made).toHaveLength(1);
    const renderer = made[0];
    const canvas = host.querySelector("canvas")!;
    expect(renderer.domElement).toBe(canvas);
    const drawn = renderer.renders;
    expect(drawn).toBeGreaterThan(0);
    act(() => root.render(createElement(SketchRevolvePreview, { positions: box(12) })));
    act(() => root.render(createElement(SketchRevolvePreview, { positions: box(14) })));
    // Before: a renderer of its own for every change, its shaders built again each time.
    expect(made).toHaveLength(1);
    expect(renderer.disposed).toBe(false);
    expect(renderer.renders).toBeGreaterThan(drawn);
    // A context lost and given back draws the preview again.
    const before = renderer.renders;
    canvas.dispatchEvent(new Event("webglcontextrestored"));
    expect(renderer.renders).toBe(before + 1);
  });

  it("the revolve preview gives its context up when the shape goes, and starts again when it comes back", () => {
    act(() => root.render(createElement(SketchRevolvePreview, { positions: box(10) })));
    act(() => root.render(createElement(SketchRevolvePreview, { positions: null })));
    expect(made[0].disposed).toBe(true);
    expect(made[0].lost).toBe(true);
    expect(host.querySelector("canvas")).toBeNull();
    act(() => root.render(createElement(SketchRevolvePreview, { positions: box(10) })));
    expect(made).toHaveLength(2);
    expect(made[1].renders).toBeGreaterThan(0);
  });

  it("the revolve preview casts no shadows, so none is cut off across a body larger than the light's shadow camera (Issue #3180)", () => {
    act(() => root.render(createElement(SketchRevolvePreview, { positions: box(28) })));
    const renderer = made[0];
    expect(renderer.shadowMap.enabled).toBe(false);
    const meshes: Mesh[] = [];
    const lights: DirectionalLight[] = [];
    renderer.drawn!.traverse((object) => {
      if ((object as Mesh).isMesh) meshes.push(object as Mesh);
      if ((object as DirectionalLight).isDirectionalLight) lights.push(object as DirectionalLight);
    });
    expect(meshes).toHaveLength(1);
    expect([meshes[0].castShadow, meshes[0].receiveShadow]).toEqual([false, false]);
    // Still lit from two sides, so the faces differ by how they stand to the light.
    expect(lights).toHaveLength(2);
    expect(lights.some((light) => light.castShadow)).toBe(false);
  });

  it("the 3D view asks for a frame when its lost context comes back", () => {
    const state = createThreeScene(host);
    state.needsRender = false;
    state.renderer.domElement.dispatchEvent(new Event("webglcontextrestored"));
    expect(state.needsRender).toBe(true);
    state.disposeInteractionListeners?.();
    state.needsRender = false;
    state.renderer.domElement.dispatchEvent(new Event("webglcontextrestored"));
    expect(state.needsRender).toBe(false);
  });
});
