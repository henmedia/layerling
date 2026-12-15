import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { acceleratedRaycast, computeBoundsTree } from "three-mesh-bvh";
import { aimPickRay, firstShapeHit, pickShapeAt, RENDER_LAYER_SHAPES, shapesUnderPointer } from "@/components/workplane/viewportPicking";
import { movePivotToDepthUnder } from "@/components/workplane/viewportScene";
import { meshFeatureNear } from "@/components/workplane/viewportPointPick";
import { pointCutAway, worldPointHidden, type ThreeState } from "@/components/workplane/ViewportOverlays";
import type { WorkplaneShape } from "@/types/layerling";

function makeBox(id: string, x: number, y: number, z: number, width = 20, height = 10, depth = 20): { mesh: THREE.Mesh; shape: WorkplaneShape } {
  const geometry = new THREE.BoxGeometry(width, height, depth);
  computeBoundsTree.call(geometry, { targetLeafSize: 4, indirect: true });
  const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ side: THREE.DoubleSide }));
  mesh.raycast = acceleratedRaycast;
  mesh.layers.set(RENDER_LAYER_SHAPES);
  mesh.position.set(x, y, z);
  mesh.userData.shapeId = id;
  mesh.updateMatrixWorld(true);
  const shape = { id, x, y, z, width, height, depth } as unknown as WorkplaneShape;
  return { mesh, shape };
}

function makeState(clippingPlanes: THREE.Plane[] = [], sectionPlane: THREE.Plane | null = null): ThreeState {
  const scene = new THREE.Scene();
  const shapeLayer = new THREE.Group();
  scene.add(shapeLayer);
  const camera = new THREE.PerspectiveCamera(45, 800 / 600, 0.1, 1000);
  // Look straight down from above so a lower box sits under a higher box along the same ray,
  // or look from the side at y = 10 toward y = 5 so a box at y = 5 (z = +20) sits in front of a box at y = 15 (z = -20).
  camera.position.set(0, 10, 100);
  camera.lookAt(0, 10, 0);
  camera.layers.enable(RENDER_LAYER_SHAPES);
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
    sectionPlane,
    controls: { target: new THREE.Vector3(0, 10, 0) },
    pivotLimits: null,
    needsRender: false,
    renderer: {
      clippingPlanes,
      domElement: {
        getBoundingClientRect: () => ({ left: 0, top: 0, width: 800, height: 600, right: 800, bottom: 600, x: 0, y: 0, toJSON: () => ({}) }),
      },
    },
  } as unknown as ThreeState;
}

function screenPointOf(state: ThreeState, point: THREE.Vector3) {
  const projected = point.clone().project(state.camera);
  return {
    clientX: ((projected.x + 1) / 2) * 800,
    clientY: ((1 - projected.y) / 2) * 600,
  };
}

describe("Audit gp4-07: layer view lower clipping plane (renderer.clippingPlanes) in picking and occlusion", () => {
  // Simulates layer view "only this layer" showing y in [10, 12]:
  // - sectionPlane cuts away y > 12 (normal (0, -1, 0), constant = 12 + 1e-4)
  // - renderer.clippingPlanes[0] cuts away y < 10 (normal (0, 1, 0), constant = -10 + 1e-4)
  const makeLayerPlanes = (bottom = 10, top = 12) => ({
    sectionPlane: new THREE.Plane(new THREE.Vector3(0, -1, 0), top + 1e-4),
    lowerPlane: new THREE.Plane(new THREE.Vector3(0, 1, 0), -bottom + 1e-4),
  });

  it("pointCutAway honours both sectionPlane and renderer.clippingPlanes", () => {
    const { sectionPlane, lowerPlane } = makeLayerPlanes(10, 12);
    const state = makeState([lowerPlane], sectionPlane);
    expect(pointCutAway(state, new THREE.Vector3(0, 5, 0))).toBe(true);
    expect(pointCutAway(state, new THREE.Vector3(0, 11, 0))).toBe(false);
    expect(pointCutAway(state, new THREE.Vector3(0, 15, 0))).toBe(true);
  });

  it("pickShapeAt, shapesUnderPointer, and firstShapeHit ignore bodies cut away below the active layer", () => {
    const { sectionPlane, lowerPlane } = makeLayerPlanes(10, 12);
    const state = makeState([lowerPlane], sectionPlane);
    // Camera at (0, 20, 100) looking down at (0, 5, 0):
    // A lower box at y in [0, 8], z = 20 is in front of the ray, completely below bottom = 10.
    // A visible box at y in [10, 12], z = 0 is in the active layer.
    state.camera.position.set(0, 5, 100);
    state.camera.lookAt(0, 5, 0);
    state.camera.updateMatrixWorld();

    const below = makeBox("below", 0, 5, 20, 30, 8, 10); // y in [1, 9] -> completely below y = 10
    const visible = makeBox("visible", 0, 11, 0, 30, 2, 10); // y in [10, 12] -> inside active layer
    state.shapeLayer.add(below.mesh, visible.mesh);
    state.shapeRecords.set("below", { shape: below.shape, object: below.mesh as unknown as THREE.Group });
    state.shapeRecords.set("visible", { shape: visible.shape, object: visible.mesh as unknown as THREE.Group });

    // Click right on the clipped-away lower box: nothing should be picked.
    const onBelow = screenPointOf(state, new THREE.Vector3(0, 5, 25));
    expect(pickShapeAt(state, [below.shape, visible.shape], onBelow.clientX, onBelow.clientY)).toBeNull();
    expect(shapesUnderPointer(state, [below.shape, visible.shape], onBelow.clientX, onBelow.clientY)).toEqual([]);
    aimPickRay(state, onBelow.clientX, onBelow.clientY, RENDER_LAYER_SHAPES);
    expect(firstShapeHit(state)).toBeUndefined();

    // Click on the visible box in the active layer: it should be picked.
    const onVisible = screenPointOf(state, new THREE.Vector3(0, 11, 5));
    expect(pickShapeAt(state, [below.shape, visible.shape], onVisible.clientX, onVisible.clientY)).toBe("visible");
    expect(shapesUnderPointer(state, [below.shape, visible.shape], onVisible.clientX, onVisible.clientY)).toEqual(["visible"]);
  });

  it("pickShapeAt disables BVH firstHitOnly when only renderer.clippingPlanes is set and picks the visible face behind", () => {
    const lowerPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -10 + 1e-4);
    const state = makeState([lowerPlane], null);
    // Camera at (0, 0, 100) looking slightly up through (0, 5, 20) toward (0, 11, -100)
    state.camera.position.set(0, 0, 100);
    state.camera.lookAt(0, 10, -100);
    state.camera.updateMatrixWorld();

    // One tall box spanning y in [0, 20] at z = 0: its lower half (y < 10) is clipped away;
    // ray from (0,0,100) through (0, 5, 0) hits the clipped front at y=5, z=10 and exits through visible back at y=11 if angled.
    // Simpler: two boxes along the same ray — front box completely below y = 10, back box above y = 10.
    const front = makeBox("front", 0, 4, 20, 20, 6, 10); // y in [1, 7]
    const back = makeBox("back", 0, 12, -100, 30, 10, 10); // y in [7, 17]
    state.shapeLayer.add(front.mesh, back.mesh);
    state.shapeRecords.set("front", { shape: front.shape, object: front.mesh as unknown as THREE.Group });
    state.shapeRecords.set("back", { shape: back.shape, object: back.mesh as unknown as THREE.Group });

    const aim = screenPointOf(state, new THREE.Vector3(0, 11, -95));
    expect(pickShapeAt(state, [front.shape, back.shape], aim.clientX, aim.clientY)).toBe("back");
    expect((state.raycaster as THREE.Raycaster & { firstHitOnly?: boolean }).firstHitOnly).toBe(true);
  });

  it("worldPointHidden does not treat a clipped-away body below the layer as occluding a visible point", () => {
    const { sectionPlane, lowerPlane } = makeLayerPlanes(10, 12);
    const state = makeState([lowerPlane], sectionPlane);
    state.camera.position.set(0, 0, 100);
    state.camera.lookAt(0, 11, -100);
    state.camera.updateMatrixWorld();

    // Front blocker sits at y in [2, 8], z = 20 (clipped away by lowerPlane y >= 10), directly along the ray to (0, 11, -100).
    const blocker = makeBox("blocker", 0, 5, 20, 20, 6, 10);
    state.shapeLayer.add(blocker.mesh);
    state.shapeRecords.set("blocker", { shape: blocker.shape, object: blocker.mesh as unknown as THREE.Group });

    expect(worldPointHidden(new THREE.Vector3(0, 11, -100), state)).toBe(false);
  });

  it("movePivotToDepthUnder ignores a body cut away by renderer.clippingPlanes", () => {
    const { sectionPlane, lowerPlane } = makeLayerPlanes(10, 12);
    const state = makeState([lowerPlane], sectionPlane);
    state.camera.position.set(0, 0, 100);
    state.camera.lookAt(0, 11, -100);
    state.camera.updateMatrixWorld();

    const clipped = makeBox("clipped", 0, 5, 20, 20, 6, 10); // y in [2, 8] -> clipped
    const visible = makeBox("visible", 0, 11, -100, 30, 4, 10); // y in [9, 13], front face at z = -95
    state.shapeLayer.add(clipped.mesh, visible.mesh);

    movePivotToDepthUnder(state, 0, 0);
    // Should land on the visible box's front face (z = -95), not the clipped box (z = 25).
    expect(state.controls.target.z).toBeCloseTo(-95, 1);
  });

  it("meshFeatureNear ignores vertices and edges below renderer.clippingPlanes", () => {
    const { sectionPlane, lowerPlane } = makeLayerPlanes(10, 12);
    const state = makeState([lowerPlane], sectionPlane);
    state.camera.position.set(0, 5, 100);
    state.camera.lookAt(0, 5, 0);
    state.camera.updateMatrixWorld();

    const below = makeBox("below", 0, 5, 0, 20, 6, 20); // y in [2, 8] -> all vertices below y = 10
    state.shapeLayer.add(below.mesh);
    state.shapeRecords.set("below", { shape: below.shape, object: below.mesh as unknown as THREE.Group });

    const corner = screenPointOf(state, new THREE.Vector3(10, 8, 10));
    expect(meshFeatureNear(state, ["below"], corner.clientX, corner.clientY)).toBeNull();
  });
});
