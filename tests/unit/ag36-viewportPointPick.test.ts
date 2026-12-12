import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { meshFeatureNear } from "@/components/workplane/viewportPointPick";
import { opaqueShapeSurfaces, worldPointHidden, type ThreeState } from "@/components/workplane/ViewportOverlays";

// Round 36, points 19 and 25: the corner snap skips meshes whose box is out of reach on the screen and casts the
// hiding ray once per corner; see-through bodies are left out before the ray. The results must stay as they were.

const WIDTH = 800;
const HEIGHT = 600;

function sceneWith(boxes: { id: string; at: [number, number, number]; transparent?: boolean }[]) {
  const camera = new THREE.PerspectiveCamera(50, WIDTH / HEIGHT, 0.1, 1000);
  camera.position.set(0, 0, 100);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();
  const shapeLayer = new THREE.Group();
  const shapeRecords = new Map<string, { object: THREE.Object3D }>();
  boxes.forEach((box) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(10, 10, 10), new THREE.MeshBasicMaterial({ transparent: box.transparent ?? false }));
    mesh.position.set(...box.at);
    mesh.layers.enable(1);
    mesh.userData.shapeId = box.id;
    shapeLayer.add(mesh);
    shapeRecords.set(box.id, { object: mesh });
  });
  shapeLayer.updateMatrixWorld(true);
  const state = {
    camera,
    raycaster: new THREE.Raycaster(),
    shapeLayer,
    shapeRecords,
    sectionPlane: null,
    renderer: { domElement: { getBoundingClientRect: () => ({ left: 0, top: 0, width: WIDTH, height: HEIGHT }) } },
  } as unknown as ThreeState;
  return state;
}

function screenOf(state: ThreeState, point: THREE.Vector3) {
  const projected = point.clone().project(state.camera);
  return { x: ((projected.x + 1) / 2) * WIDTH, y: ((1 - projected.y) / 2) * HEIGHT };
}

describe("corner snap (round 36)", () => {
  it("finds the near corner of the box under the pointer and of a box far to the side", () => {
    const state = sceneWith([{ id: "a", at: [0, 0, 0] }, { id: "b", at: [30, 0, 0] }]);
    const cornerA = new THREE.Vector3(5, 5, 5);
    const atA = screenOf(state, cornerA);
    const foundA = meshFeatureNear(state, ["a", "b"], atA.x + 2, atA.y + 1);
    expect(foundA?.kind).toBe("vertex");
    expect(foundA?.shapeId).toBe("a");
    expect(foundA?.point.distanceTo(cornerA)).toBeLessThan(1e-9);
    const cornerB = new THREE.Vector3(35, -5, 5);
    const atB = screenOf(state, cornerB);
    const foundB = meshFeatureNear(state, ["a", "b"], atB.x - 1, atB.y);
    expect(foundB?.shapeId).toBe("b");
    expect(foundB?.point.distanceTo(cornerB)).toBeLessThan(1e-9);
  });

  it("gives an edge point between corners and nothing far from every box", () => {
    const state = sceneWith([{ id: "a", at: [0, 0, 0] }]);
    const middle = screenOf(state, new THREE.Vector3(0, 5, 5));
    const edge = meshFeatureNear(state, ["a"], middle.x, middle.y + 2);
    expect(edge?.kind).toBe("edge");
    expect(edge?.point.y).toBeCloseTo(5, 6);
    expect(meshFeatureNear(state, ["a"], 5, 5)).toBeNull();
  });

  it("lets an opaque body hide a point and a see-through one not, with or without the surfaces handed in", () => {
    const behind = new THREE.Vector3(0, 0, -30);
    const opaque = sceneWith([{ id: "front", at: [0, 0, 0] }]);
    expect(worldPointHidden(behind, opaque)).toBe(true);
    expect(worldPointHidden(behind, opaque, undefined, opaqueShapeSurfaces(opaque))).toBe(true);
    expect(worldPointHidden(behind, opaque, "front")).toBe(false);
    const glass = sceneWith([{ id: "front", at: [0, 0, 0], transparent: true }]);
    expect(opaqueShapeSurfaces(glass)).toHaveLength(0);
    expect(worldPointHidden(behind, glass)).toBe(false);
  });
});
