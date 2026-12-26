import * as THREE from "three";
import { describe, expect, it, vi } from "vitest";
import { disposeViewportScene } from "@/components/workplane/viewportScene";
import { releaseDisposeListeners, trackDisposeListeners } from "@/components/workplane/rendererListeners";
import { readFileSync } from "node:fs";

/*
 * Audit gp37 (26.12.2026, C1): a renderer that is gone left its "dispose" listeners on every shared material and cached
 * geometry it had drawn, and hung on them with all it held. Only its own may go: the second view's window draws with the
 * same ones. Drawn here by the real WebGLRenderer, on a WebGL that takes every call and does nothing.
 */

function deafCanvas() {
  const answers: Record<string, (...args: number[]) => unknown> = {
    getContextAttributes: () => ({ alpha: true, depth: true, stencil: true, antialias: true }),
    getExtension: () => null,
    getSupportedExtensions: () => [],
    getParameter: (name) => (name === 1 ? "WebGL 2.0" : name === 2 ? "WebGL GLSL ES 3.00" : name === 3 || name === 4 ? new Int32Array([0, 0, 100, 100]) : 16),
    getShaderPrecisionFormat: () => ({ precision: 23, rangeMin: 127, rangeMax: 127 }),
    // One uniform, the picture of the material, so that it is sent too.
    getProgramParameter: (_program, name) => (name === 5 ? 1 : name === 6 ? 0 : true),
    getActiveUniform: () => ({ name: "map", type: 0x8b5e, size: 1 }),
    getUniformLocation: () => ({}),
    getShaderParameter: () => true,
    getProgramInfoLog: () => "",
    getShaderInfoLog: () => "",
    getShaderSource: () => "",
    getError: () => 0,
    checkFramebufferStatus: () => 7,
    isContextLost: () => false,
    getUniformBlockIndex: () => 0,
  };
  const named: Record<string, number> = { VERSION: 1, SHADING_LANGUAGE_VERSION: 2, SCISSOR_BOX: 3, VIEWPORT: 4, ACTIVE_UNIFORMS: 5, ACTIVE_ATTRIBUTES: 6, FRAMEBUFFER_COMPLETE: 7 };
  let next = 100;
  const gl = new Proxy({} as Record<string, unknown>, {
    get(made, key: string) {
      if (!(key in made)) made[key] = key in answers ? answers[key] : key in named ? named[key] : /^[A-Z0-9_]+$/.test(key) ? (next += 1) : /^create/.test(key) ? () => ({}) : () => undefined;
      return made[key];
    },
  });
  return { width: 100, height: 100, style: {}, addEventListener() {}, removeEventListener() {}, getContext: (kind: string) => (kind === "webgl2" ? gl : null) } as unknown as HTMLCanvasElement;
}

const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 100);
camera.position.z = 5;
const listeners = (target: object) => ((target as { _listeners?: { dispose?: unknown[] } })._listeners?.dispose ?? []).length;
const view = () => {
  const renderer = new THREE.WebGLRenderer({ canvas: deafCanvas() });
  renderer.shadowMap.enabled = true;
  trackDisposeListeners(renderer);
  return renderer;
};
/** What outlives a view, and a scene that shows it. */
function shared() {
  const texture = new THREE.DataTexture(new Uint8Array(4), 1, 1);
  texture.needsUpdate = true;
  const material = new THREE.MeshStandardMaterial({ map: texture });
  const geometry = new THREE.BoxGeometry(1, 1, 1);
  const own = vi.fn();
  for (const target of [texture, material, geometry]) target.addEventListener("dispose", own);
  const scene = () => {
    const made = new THREE.Scene();
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    const light = new THREE.DirectionalLight();
    light.castShadow = true;
    made.add(mesh, light);
    return made;
  };
  return { all: [texture, material, geometry], own, scene };
}

describe("the dispose listeners of a renderer", () => {
  it("go with it, and those of the view still open stay", () => {
    const { all, own, scene } = shared();
    const [first, second] = [view(), view()];
    first.render(scene(), camera);
    const one = all.map(listeners);
    // Three.js hung its own beside the one of this test.
    expect(Math.min(...one)).toBeGreaterThan(1);
    second.render(scene(), camera);
    expect(all.map(listeners)).toEqual(one.map((count) => 2 * count - 1));
    first.dispose();
    releaseDisposeListeners(first);
    expect(all.map(listeners)).toEqual(one);
    // The open view still frees what it holds.
    expect(second.info.memory).toMatchObject({ geometries: 1 });
    all.forEach((target) => target.dispose());
    expect(own).toHaveBeenCalledTimes(3);
    expect(second.info.memory.geometries).toBe(0);
    second.dispose();
    releaseDisposeListeners(second);
    expect(all.map(listeners)).toEqual([1, 1, 1]);
  });

  it("do not pile up from view to view", () => {
    const { all, scene } = shared();
    for (let visit = 0; visit < 4; visit += 1) {
      const renderer = view();
      // Emptied first, as the view does with its layers: what is shared outlives it.
      const drawn = scene();
      renderer.render(drawn, camera);
      drawn.clear();
      disposeViewportScene(drawn, renderer);
    }
    expect(all.map(listeners)).toEqual([1, 1, 1]);
  });

  it("are taken off again after a material was freed and drawn anew, and through thousands of others", () => {
    const hang = vi.fn();
    const targets = Array.from({ length: 5000 }, () => new THREE.Material());
    const renderer = { render: () => { targets.forEach((target) => target.addEventListener("dispose", hang)); } };
    trackDisposeListeners(renderer as unknown as THREE.WebGLRenderer);
    const draw = () => (renderer.render as () => void)();
    draw();
    targets.forEach((target) => target.removeEventListener("dispose", hang));
    draw();
    // Not while it draws: not its own.
    const other = vi.fn();
    targets[0].addEventListener("dispose", other);
    releaseDisposeListeners(renderer);
    expect(targets.reduce((sum, target) => sum + listeners(target), 0)).toBe(1);
    expect(targets[0].hasEventListener("dispose", other)).toBe(true);
  });

  it("are noted and released by both views", () => {
    for (const file of ["viewportScene.ts", "SecondViewWindow.tsx"]) {
      const source = readFileSync(`apps/web/src/components/workplane/${file}`, "utf8");
      expect(/new THREE\.WebGLRenderer\([\s\S]{0,300}trackDisposeListeners\(renderer\);/.test(source), file).toBe(true);
      expect(/renderer\.dispose\(\);\s+releaseDisposeListeners\(renderer\);/.test(source), file).toBe(true);
    }
  });
});
