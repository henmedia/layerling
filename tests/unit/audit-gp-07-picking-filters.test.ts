// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { castWallHits, firstShapeHit, RENDER_LAYER_SHAPES } from "@/components/workplane/viewportPicking";
import { meshFeatureNear } from "@/components/workplane/viewportPointPick";
import type { ThreeState } from "@/components/workplane/ViewportOverlays";
import type { WorkplaneShape } from "@/types/layerling";

function makeState(sectionPlane: THREE.Plane | null = null): ThreeState {
  const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 1000);
  camera.position.set(0, 0, 100);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();
  camera.updateProjectionMatrix();

  const canvas = document.createElement("canvas");
  canvas.getBoundingClientRect = () => ({ left: 0, top: 0, width: 200, height: 200, right: 200, bottom: 200, x: 0, y: 0, toJSON: () => ({}) });

  return {
    renderer: { domElement: canvas } as unknown as THREE.WebGLRenderer,
    camera,
    raycaster: new THREE.Raycaster(),
    pointer: new THREE.Vector2(),
    shapeLayer: new THREE.Group(),
    shapeRecords: new Map(),
    sectionPlane,
  } as unknown as ThreeState;
}

function addBox(state: ThreeState, id: string, z: number, overrides: Partial<WorkplaneShape> = {}) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(20, 20, 20), new THREE.MeshStandardMaterial());
  mesh.position.set(0, 0, z);
  mesh.userData.shapeId = id;
  mesh.layers.set(RENDER_LAYER_SHAPES);
  mesh.updateMatrixWorld(true);
  const group = new THREE.Group();
  group.userData.shapeId = id;
  group.add(mesh);
  group.updateMatrixWorld(true);
  state.shapeLayer.add(group);
  const shape = { id, kind: "box", name: id, color: "#fff", x: 0, z, elevation: 0, rotation: 0, rotationX: 0, rotationZ: 0, size: 20, width: 20, depth: 20, height: 20, ...overrides } as WorkplaneShape;
  state.shapeRecords.set(id, { shape, object: group } as never);
  return { group, mesh, shape };
}

describe("audit gp-07: picking filters for locked imagePlate, previewOnly, invisible walls, and sectionPlane", () => {
  it("firstShapeHit skips locked imagePlate and previewOnly shapes to hit the body behind", () => {
    const state = makeState(null);
    addBox(state, "locked-img", 30, { imagePlate: true, locked: true });
    addBox(state, "preview", 15, { previewOnly: true });
    addBox(state, "real-body", 0);

    state.raycaster.setFromCamera(new THREE.Vector2(0, 0), state.camera);
    state.raycaster.layers.set(RENDER_LAYER_SHAPES);
    const hit = firstShapeHit(state, { needsFace: true });
    expect(hit?.object.userData.shapeId).toBe("real-body");
  });

  it("castWallHits ignores invisible shape subtrees and respects updated transforms", () => {
    const state = makeState(null);
    const { group: hiddenGroup } = addBox(state, "hidden-wall", 0);
    hiddenGroup.visible = false;

    const { mesh: movedMesh } = addBox(state, "moved-wall", 0);
    movedMesh.position.set(30, 0, 0); // matrixWorld intentionally stale until castWallHits updates it

    const hits = castWallHits(
      state,
      { minX: -10, maxX: 10, minZ: -10, maxZ: 10 },
      { min: -10, max: 10 },
      "x",
      new Set(),
    );
    expect(hits.length).toBeGreaterThan(0);
    // All hits must come from moved-wall around x = 20 or x = 40, never from hidden-wall at x = -10..10.
    expect(hits.every((hit) => hit.point.x >= 19.9)).toBe(true);
  });

  it("meshFeatureNear rejects vertices and edges cut away by sectionPlane", () => {
    const state = makeState(null);
    addBox(state, "cut-box", 0);

    // Project a known corner of the box to canvas coordinates and probe there.
    const corner = new THREE.Vector3(10, 10, 10).project(state.camera);
    const clientX = ((corner.x + 1) / 2) * 200;
    const clientY = ((1 - corner.y) / 2) * 200;

    // Without sectionPlane, the corner vertex is picked.
    expect(meshFeatureNear(state, ["cut-box"], clientX, clientY)?.kind).toBe("vertex");

    // With sectionPlane keeping only z <= -50, the entire box is cut away and must not be picked.
    state.sectionPlane = new THREE.Plane(new THREE.Vector3(0, 0, -1), -50);
    expect(meshFeatureNear(state, ["cut-box"], clientX, clientY)).toBeNull();
  });
});
