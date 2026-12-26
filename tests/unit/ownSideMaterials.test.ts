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

describe("the faces of a see-through ruler", () => {
  const ruler = (transparent: boolean) => {
    vi.stubGlobal("document", { createElement: () => ({ getContext: () => null }) });
    const shape = plate({ kind: "ruler", width: 150, depth: 20, transparent } as Partial<WorkplaneShape>);
    const shared = sharedShapeMaterial(shape);
    return { shared, materials: createRulerMaterials(shape, shared) };
  };
  const facesHit = (materials: THREE.Material[], fromY: number) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(150, 1, 20), materials);
    mesh.updateMatrixWorld();
    return new THREE.Raycaster(new THREE.Vector3(3, fromY, 4), new THREE.Vector3(0, -Math.sign(fromY), 0)).intersectObject(mesh).map((hit) => hit.face?.materialIndex);
  };

  it("shows only the scale from above, not the inside of its underside over it, and only the underside from below", () => {
    const { shared, materials } = ruler(true);
    expect(facesHit(materials, 10)).toEqual([2]);
    expect(facesHit(materials, -10)).toEqual([3]);
    // The material other bodies are drawn with too stays as it was; all six of the ruler are its own and go with it.
    expect(shared.side).toBe(THREE.DoubleSide);
    expect(materials).not.toContain(shared);
    expect(drawnAndCleared(materials).size).toBe(6);
  });

  it("leaves a solid one as it was", () => {
    const { shared, materials } = ruler(false);
    expect(materials[0]).toBe(shared);
    materials.filter((_, index) => index !== 2).forEach((side) => expect(side.side).toBe(THREE.DoubleSide));
  });
});

/*
 * Nothing see-through writes depth. The sides of a see-through reference image were drawn from both sides, so the
 * inside of its underside was laid over the picture: a circuit board turned into a pale grey sheet.
 */
describe("the faces of a reference image", () => {
  const facesHit = (opacity: number, fromY: number, mirrored = false) => {
    const shape = plate({ imagePlate: { dataUrl: "", opacity } } as Partial<WorkplaneShape>);
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(40, 1, 30), createImagePlateMaterials(shape, sharedShapeMaterial(shape)));
    if (mirrored) mesh.scale.x = -1;
    mesh.updateMatrixWorld();
    const ray = new THREE.Raycaster(new THREE.Vector3(3, fromY, 4), new THREE.Vector3(0, -Math.sign(fromY), 0));
    return ray.intersectObject(mesh).map((hit) => hit.face?.materialIndex);
  };

  it.each([0.1, 0.6, 0.85])("shows only the picture from above and only the underside from below at opacity %s", (opacity) => {
    for (const mirrored of [false, true]) {
      expect(facesHit(opacity, 10, mirrored)).toEqual([2]);
      expect(facesHit(opacity, -10, mirrored)).toEqual([3]);
    }
  });

  it("leaves a solid one and the shared material as they were", () => {
    const shape = plate({ imagePlate: { dataUrl: "", opacity: 1 } } as Partial<WorkplaneShape>);
    const shared = sharedShapeMaterial(shape);
    const sides = createImagePlateMaterials(shape, shared).filter((_, index) => index !== 2);
    sides.forEach((side) => expect(side.side).toBe(THREE.DoubleSide));
    createImagePlateMaterials(plate({ imagePlate: { dataUrl: "", opacity: 0.6 } } as Partial<WorkplaneShape>), shared);
    expect(shared.side).toBe(THREE.DoubleSide);
    expect(shared.transparent).toBe(false);
  });

  it("keeps the plate's colour under the clear parts of a see-through picture", () => {
    const shader = (opacity: number) => {
      const shape = plate({ imagePlate: { dataUrl: "", opacity } } as Partial<WorkplaneShape>);
      const top = createImagePlateMaterials(shape, sharedShapeMaterial(shape))[2];
      const built = { uniforms: {} as Record<string, { value: unknown }>, vertexShader: "", fragmentShader: THREE.ShaderLib.standard.fragmentShader };
      top.onBeforeCompile(built as never, null as never);
      return built;
    };
    const seeThrough = shader(0.6);
    expect((seeThrough.uniforms.uPlateColor.value as THREE.Color).getHexString()).toBe("3f8fd2");
    expect(seeThrough.fragmentShader).toContain("uniform vec3 uPlateColor;");
    expect(seeThrough.fragmentShader).toContain("sampledDiffuseColor.a ) ).rgb, opacity );");
    expect(shader(1).fragmentShader).toBe(THREE.ShaderLib.standard.fragmentShader);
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
