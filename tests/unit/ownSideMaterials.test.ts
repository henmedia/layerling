import * as THREE from "three";
import { afterEach, describe, expect, it, vi } from "vitest";
import { disposeObject } from "@/components/workplane/ViewportOverlays";
import { cloneOwnMaterial, createImagePlateMaterials, createRulerMaterials, sharedShapeMaterial } from "@/components/workplane/viewportShapeObjects";
import { disposeViewportScene } from "@/components/workplane/viewportScene";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * A ruler and a reference image draw their thin sides with copies of the body's shared material. clone() copies
 * userData, and with it the marks of the shared cache; the copies then counted as cached and were never disposed
 * of when the object was drawn again (the opacity slider of a reference image, a ruler's size or colour).
 */

const plate = (extra: Partial<WorkplaneShape> = {}) => ({ id: "plate", kind: "box", name: "Plate", x: 0, z: 0, width: 40, depth: 30, height: 1, color: "#3f8fd2", ...extra }) as unknown as WorkplaneShape;

function watchDisposal(materials: THREE.Material[]) {
  const disposed = new Set<THREE.Material>();
  materials.forEach((material) => material.addEventListener("dispose", () => disposed.add(material)));
  return disposed;
}

function drawnAndCleared(materials: THREE.Material[]) {
  const disposed = watchDisposal(materials);
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), materials);
  disposeObject(mesh);
  return disposed;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("the side materials of a ruler and a reference image", () => {
  it("copies a shared material without the marks of the cache", () => {
    const shared = sharedShapeMaterial(plate());
    expect(shared.userData.cached).toBe(true);
    const copy = cloneOwnMaterial(shared);
    expect(copy).not.toBe(shared);
    expect(copy.userData.cached).toBeUndefined();
    expect(copy.userData.sharedShapeMaterialKey).toBeUndefined();
    // The shared one keeps them.
    expect(shared.userData.cached).toBe(true);
    expect(shared.userData.sharedShapeMaterialKey).toBeTruthy();
  });

  it("disposes of a reference image's own materials and leaves the shared one", () => {
    const shape = plate({ imagePlate: { dataUrl: "", opacity: 1 } } as Partial<WorkplaneShape>);
    const shared = sharedShapeMaterial(shape);
    const materials = createImagePlateMaterials(shape, shared);
    expect(materials).toHaveLength(6);
    const own = materials.filter((material) => material !== shared);
    expect(own).toHaveLength(5);
    const disposed = drawnAndCleared(materials);
    own.forEach((material) => expect(disposed.has(material)).toBe(true));
    expect(disposed.has(shared)).toBe(false);
  });

  it("disposes of all six materials of a see-through reference image, where the first side is a copy too", () => {
    const shape = plate({ imagePlate: { dataUrl: "", opacity: 0.4 } } as Partial<WorkplaneShape>);
    const shared = sharedShapeMaterial(shape);
    const materials = createImagePlateMaterials(shape, shared);
    expect(materials).not.toContain(shared);
    expect(shared.opacity).toBe(1);
    const disposed = drawnAndCleared(materials);
    expect(disposed.size).toBe(6);
  });

  it("disposes of a ruler's own materials and leaves the shared one", () => {
    // No canvas here: the ruler is drawn without its ticks.
    vi.stubGlobal("document", { createElement: () => ({ getContext: () => null }) });
    const shape = plate({ kind: "ruler", width: 150, depth: 20 } as Partial<WorkplaneShape>);
    const shared = sharedShapeMaterial(shape);
    const materials = createRulerMaterials(shape, shared);
    const own = materials.filter((material) => material !== shared);
    expect(own).toHaveLength(5);
    const disposed = drawnAndCleared(materials);
    own.forEach((material) => expect(disposed.has(material)).toBe(true));
    expect(disposed.has(shared)).toBe(false);
  });
});

describe("a view that goes away", () => {
  it("disposes of what still hangs on the scene, then gives the WebGL context back", () => {
    const scene = new THREE.Scene();
    const layer = new THREE.Group();
    const geometry = new THREE.BufferGeometry();
    const material = new THREE.MeshBasicMaterial();
    const shared = sharedShapeMaterial(plate());
    const gone: string[] = [];
    geometry.addEventListener("dispose", () => gone.push("geometry"));
    material.addEventListener("dispose", () => gone.push("material"));
    shared.addEventListener("dispose", () => gone.push("shared"));
    // A highlight hung on the scene directly, and a mark inside a group of its own.
    const mark = new THREE.Group();
    mark.add(new THREE.Mesh(geometry, material));
    scene.add(layer, mark, new THREE.Mesh(new THREE.BufferGeometry(), shared), new THREE.AmbientLight());
    const calls: string[] = [];
    disposeViewportScene(scene, { dispose: () => calls.push("dispose"), forceContextLoss: () => calls.push("forceContextLoss") });
    expect(scene.children).toHaveLength(0);
    expect(gone.sort()).toEqual(["geometry", "material"]);
    expect(calls).toEqual(["dispose", "forceContextLoss"]);
  });
});
