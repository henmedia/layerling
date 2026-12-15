import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { acceleratedRaycast, computeBoundsTree } from "three-mesh-bvh";
import { pickMoldOpening, syncMoldPreviewOverlay } from "@/components/workplane/MoldPreviewOverlay";
import { movePivotToDepthUnder } from "@/components/workplane/viewportScene";
import { meshFeatureNear } from "@/components/workplane/viewportPointPick";
import { RENDER_LAYER_SHAPES } from "@/components/workplane/viewportPicking";
import { RENDER_LAYER_HELPERS, type ThreeState } from "@/components/workplane/ViewportOverlays";

function makeViewportState(width = 800, height = 600): ThreeState {
  const scene = new THREE.Scene();
  const shapeLayer = new THREE.Group();
  scene.add(shapeLayer);
  const camera = new THREE.PerspectiveCamera(45, Math.max(1, width) / Math.max(1, height), 0.1, 1000);
  camera.position.set(0, 0, 100);
  camera.lookAt(0, 0, 0);
  camera.layers.enable(RENDER_LAYER_SHAPES);
  camera.layers.enable(RENDER_LAYER_HELPERS);
  camera.updateMatrixWorld();
  camera.updateProjectionMatrix();

  const raycaster = new THREE.Raycaster();
  (raycaster as THREE.Raycaster & { firstHitOnly?: boolean }).firstHitOnly = true;

  return {
    scene,
    camera,
    shapeLayer,
    shapeRecords: new Map(),
    pointer: new THREE.Vector2(),
    raycaster,
    sectionPlane: null,
    controls: { target: new THREE.Vector3(0, 0, 0) },
    pivotLimits: null,
    needsRender: false,
    renderer: {
      domElement: {
        getBoundingClientRect: () => ({ left: 0, top: 0, width, height, right: width, bottom: height, x: 0, y: 0, toJSON: () => ({}) }),
      },
    },
  } as unknown as ThreeState;
}

describe("Audit gp3-07: picking and section-view raycasting", () => {
  it("pickMoldOpening hits the wider invisible target cylinder around a thin opening post", () => {
    const state = makeViewportState(800, 600);
    // Size = 100 -> sprue/vent visible marker radius = 2.0 or 1.0, invisible target radius = 4.0.
    // Vent marker has radius = max(0.5, 100 * 0.01) = 1.0 mm, target has radius = max(2, 100 * 0.04) = 4.0 mm.
    syncMoldPreviewOverlay(state, {
      partingCorners: [[-50, 0, -50], [50, 0, -50], [50, 0, 50], [-50, 0, 50]],
      highPoints: [{ point: [0, 0, 0], vented: true, sprue: false, opening: 7 }],
      up: [0, 1, 0],
      openingPick: { ids: ["m1"] },
    });

    // Project a point 2.5 mm to the right of the post axis (outside the 1 mm visible marker, inside the 4 mm hit target).
    const probe = new THREE.Vector3(2.5, 10, 0).project(state.camera);
    const clientX = ((probe.x + 1) / 2) * 800;
    const clientY = ((1 - probe.y) / 2) * 600;

    expect(pickMoldOpening(state, clientX, clientY, ["m1"], ["m1"])).toEqual({ remove: 7 });

    // Confirm the wider hit cylinder itself is not rendered (material.visible === false, object.visible === true).
    const group = state.scene.getObjectByName("MoldPreview")!;
    const hitMeshes = group.children.filter((child) => child.userData.moldOpening === 7) as THREE.Mesh[];
    expect(hitMeshes.length).toBe(2);
    expect(hitMeshes.some((mesh) => mesh.visible && !(mesh.material as THREE.Material).visible)).toBe(true);
  });

  it("movePivotToDepthUnder disables BVH firstHitOnly under an active section plane so zoom lands on the visible back face", () => {
    const state = makeViewportState(800, 600);
    // Camera at (0, 0, 100) looking toward (0, 0, 0).
    // A 20x20x40 box centered at (0, 0, 0) has front face at z = +20 and back face at z = -20.
    const geometry = new THREE.BoxGeometry(20, 20, 40);
    computeBoundsTree.call(geometry, { targetLeafSize: 4, indirect: true });
    const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ side: THREE.DoubleSide }));
    mesh.raycast = acceleratedRaycast;
    mesh.layers.set(RENDER_LAYER_SHAPES);
    mesh.userData.shapeId = "box1";
    mesh.updateMatrixWorld(true);
    state.shapeLayer.add(mesh);

    // Section plane keeps z <= 0 (normal = (0, 0, -1), constant = 0), cutting away the front face at z = +20.
    state.sectionPlane = new THREE.Plane(new THREE.Vector3(0, 0, -1), 0);

    movePivotToDepthUnder(state, 0, 0);

    // Without disabling firstHitOnly, BVH only returned the cut-away z = +20 hit and missed the z = -20 back face.
    expect(state.controls.target.z).toBeCloseTo(-20, 2);
    expect((state.raycaster as THREE.Raycaster & { firstHitOnly?: boolean }).firstHitOnly).toBe(true);
  });

  it("meshFeatureNear returns null immediately when the canvas has zero size", () => {
    const state = makeViewportState(0, 0);
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(10, 10, 10), new THREE.MeshBasicMaterial());
    mesh.layers.set(RENDER_LAYER_SHAPES);
    mesh.userData.shapeId = "b1";
    state.shapeLayer.add(mesh);
    state.shapeRecords.set("b1", { shape: { id: "b1" } as never, object: mesh as unknown as THREE.Group });

    expect(meshFeatureNear(state, ["b1"], 0, 0)).toBeNull();
  });
});
