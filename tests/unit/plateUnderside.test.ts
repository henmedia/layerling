import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { thinPlateFromBelow } from "@/components/workplane/renderFrame";
import { normalizeWorkspaceSettings, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";

function plate(opacity = 0.9) {
  const surface = new THREE.Mesh(new THREE.PlaneGeometry(10, 10), new THREE.MeshStandardMaterial({ transparent: true, opacity }));
  surface.rotation.x = -Math.PI / 2;
  surface.updateMatrixWorld(true);
  return surface;
}

function cameraAt(y: number, orthographic = false) {
  const camera = orthographic ? new THREE.OrthographicCamera() : new THREE.PerspectiveCamera();
  camera.position.set(3, y, 7);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld(true);
  return camera;
}

describe("workplane seen from below (#2962)", () => {
  const draw = (surface: THREE.Mesh, camera: THREE.Camera) => {
    surface.onBeforeRender(null as never, null as never, camera, null as never, null as never, null as never);
    const material = surface.material as THREE.MeshStandardMaterial;
    const drawn = { opacity: material.opacity, depthWrite: material.depthWrite };
    surface.onAfterRender(null as never, null as never, camera, null as never, null as never, null as never);
    return drawn;
  };

  it("thins the plate for a camera below only, and puts it back after the draw", () => {
    for (const orthographic of [false, true]) {
      const surface = plate();
      thinPlateFromBelow(surface, 50);
      const below = draw(surface, cameraAt(-20, orthographic));
      expect(below.opacity).toBeCloseTo(0.45);
      expect(below.depthWrite).toBe(false);
      expect(surface.material.opacity).toBeCloseTo(0.9);
      expect(surface.material.depthWrite).toBe(true);
      const above = draw(surface, cameraAt(20, orthographic));
      expect(above.opacity).toBeCloseTo(0.9);
      expect(above.depthWrite).toBe(true);
    }
  });

  it("keeps the depth write off that the face marks took from a plate seen from above", () => {
    const surface = plate();
    thinPlateFromBelow(surface, 0);
    surface.material.depthWrite = false;
    expect(draw(surface, cameraAt(20)).depthWrite).toBe(false);
    expect(surface.material.depthWrite).toBe(false);
  });

  it("leaves the plate alone at 100 percent", () => {
    const surface = plate();
    const before = surface.onBeforeRender;
    thinPlateFromBelow(surface, 100);
    expect(surface.onBeforeRender).toBe(before);
  });

  it("keeps the setting between 0 and 100, 100 by default", () => {
    const normalize = (value?: number) => normalizeWorkspaceSettings({ surfaceOpacityBelow: value } as never).surfaceOpacityBelow;
    expect(DEFAULT_WORKPLANE_WORKSPACE.surfaceOpacityBelow).toBe(100);
    expect(normalize(undefined)).toBe(100);
    expect(normalize(-5)).toBe(0);
    expect(normalize(140)).toBe(100);
    expect(normalize(35)).toBe(35);
  });
});
