// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { acceleratedRaycast, computeBoundsTree } from "three-mesh-bvh";
import { firstShapeHit, pickShapeAt, RENDER_LAYER_SHAPES, shapesUnderPointer } from "@/components/workplane/viewportPicking";
import { opaqueShapeSurfaces, worldPointHidden, type ThreeState } from "@/components/workplane/ViewportOverlays";
import type { WorkplaneShape } from "@/types/layerling";

function makeState(sectionPlane: THREE.Plane | null = null): ThreeState {
  const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 1000);
  camera.position.set(0, 0, 100);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();
  camera.updateProjectionMatrix();

  const canvas = document.createElement("canvas");
  canvas.getBoundingClientRect = () => ({ left: 0, top: 0, width: 200, height: 200, right: 200, bottom: 200, x: 0, y: 0, toJSON: () => ({}) });

  const raycaster = new THREE.Raycaster() as THREE.Raycaster & { firstHitOnly?: boolean };
  raycaster.firstHitOnly = true;

  return {
    renderer: { domElement: canvas } as unknown as THREE.WebGLRenderer,
    camera,
    raycaster,
    pointer: new THREE.Vector2(),
    shapeLayer: new THREE.Group(),
    shapeRecords: new Map(),
    sectionPlane,
  } as unknown as ThreeState;
}

function makeBvhBox(shapeId: string, material: THREE.Material | THREE.Material[]) {
  const geometry = new THREE.BoxGeometry(20, 20, 20);
  computeBoundsTree.call(geometry, { indirect: true });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.raycast = acceleratedRaycast;
  mesh.userData.shapeId = shapeId;
  mesh.layers.set(RENDER_LAYER_SHAPES);
  mesh.updateMatrixWorld(true);
  return mesh;
}

describe("audit gp-07: BVH section-view picking and multi-material occlusion", () => {
  it("picks and occludes through the cut-away front face of a BVH mesh when sectionPlane is active", () => {
    // Keep z <= 0 (front face at z = +10 is cut away; back face at z = -10 is visible).
    const sectionPlane = new THREE.Plane(new THREE.Vector3(0, 0, -1), 0);
    const state = makeState(sectionPlane);
    const mesh = makeBvhBox("box-1", new THREE.MeshStandardMaterial({ side: THREE.DoubleSide }));
    state.shapeLayer.add(mesh);

    const shape = { id: "box-1", kind: "box", name: "Box", color: "#fff", x: 0, z: 0, elevation: 0, rotation: 0, rotationX: 0, rotationZ: 0, size: 20, width: 20, depth: 20, height: 20 } as WorkplaneShape;

    // Clicking the center of the canvas (100, 100) must hit the visible back wall at z = -10.
    expect(pickShapeAt(state, [shape], 100, 100)).toBe("box-1");
    expect(shapesUnderPointer(state, [shape], 100, 100)).toEqual(["box-1"]);

    // firstShapeHit must also find the back wall and restore raycaster.firstHitOnly = true.
    state.raycaster.setFromCamera(new THREE.Vector2(0, 0), state.camera);
    state.raycaster.layers.set(RENDER_LAYER_SHAPES);
    const hit = firstShapeHit(state, { needsFace: true });
    expect(hit?.object.userData.shapeId).toBe("box-1");
    expect((state.raycaster as THREE.Raycaster & { firstHitOnly?: boolean }).firstHitOnly).toBe(true);

    // A point behind the visible back wall (z = -20) must be reported as hidden by the BVH mesh.
    expect(worldPointHidden(new THREE.Vector3(0, 0, -20), state)).toBe(true);
    expect((state.raycaster as THREE.Raycaster & { firstHitOnly?: boolean }).firstHitOnly).toBe(true);
  });

  it("treats multi-material transparent meshes (like see-through image plates) as non-opaque", () => {
    const state = makeState(null);
    const transparentMaterials = Array.from({ length: 6 }, () => new THREE.MeshStandardMaterial({ transparent: true, opacity: 0.4 }));
    const plate = makeBvhBox("img-1", transparentMaterials);
    state.shapeLayer.add(plate);

    expect(opaqueShapeSurfaces(state)).toEqual([]);
    expect(worldPointHidden(new THREE.Vector3(0, 0, -20), state)).toBe(false);
  });
});
