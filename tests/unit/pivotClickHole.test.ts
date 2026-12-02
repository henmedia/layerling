import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { createShapeObject } from "@/components/workplane/viewportShapeObjects";
import { pickRotationPivot, RENDER_LAYER_SHAPES } from "@/components/workplane/viewportPicking";
import type { ThreeState } from "@/components/workplane/ViewportOverlays";
import type { WorkplaneShape } from "@/types/layerling";

/* The pivot tool takes the axis of a hole when its wall is clicked, not the clicked spot on it (Discussion #2338). */

function plate() {
  const outline = new THREE.Shape([new THREE.Vector2(-20, -20), new THREE.Vector2(20, -20), new THREE.Vector2(20, 20), new THREE.Vector2(-20, 20)]);
  const hole = new THREE.Path();
  hole.absarc(8, 6, 5, 0, Math.PI * 2, true);
  outline.holes.push(hole);
  const geometry = new THREE.ExtrudeGeometry(outline, { depth: 6, bevelEnabled: false, curveSegments: 24 }).rotateX(-Math.PI / 2);
  return Array.from(geometry.getAttribute("position").array);
}

function sceneState() {
  const positions = plate();
  const shape = {
    id: "plate", name: "Plate", kind: "mesh", color: "#d41721", x: 0, z: 0, elevation: 0, size: 40, width: 40, depth: 40, height: 6, rotation: 0,
    importedMesh: { positions, baseWidth: 40, baseDepth: 40, baseHeight: 6, triangleCount: positions.length / 9, sourceFormat: "json" },
  } as WorkplaneShape;
  const shapeLayer = new THREE.Group();
  shapeLayer.add(createShapeObject(shape, false));
  shapeLayer.updateMatrixWorld(true);
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 2000);
  camera.position.set(8, 30, 20);
  camera.up.set(0, 1, 0);
  camera.lookAt(8, 3, -6);
  camera.updateMatrixWorld(true);
  return {
    camera,
    state: {
      renderer: { domElement: { getBoundingClientRect: () => ({ left: 0, top: 0, width: 400, height: 400 }) } },
      pointer: new THREE.Vector2(),
      raycaster: new THREE.Raycaster(),
      camera,
      scene: new THREE.Scene(),
      shapeLayer,
      shapeRecords: new Map(),
      sectionPlane: null,
    } as unknown as ThreeState,
  };
}

function screenOf(camera: THREE.Camera, point: THREE.Vector3) {
  const p = point.clone().project(camera);
  return { x: ((p.x + 1) / 2) * 400, y: ((1 - p.y) / 2) * 400 };
}

describe("pivot click on a hole", () => {
  it("takes the hole's axis from its wall, and the face centre from the flat top", () => {
    const { state, camera } = sceneState();
    void RENDER_LAYER_SHAPES;
    const wall = screenOf(camera, new THREE.Vector3(8, 3, -11));
    const onWall = pickRotationPivot(state, wall.x, wall.y);
    expect(onWall).not.toBeNull();
    expect(onWall!.point.x).toBeCloseTo(8, 1);
    expect(onWall!.point.z).toBeCloseTo(-6, 1);
    expect(onWall!.face).toBeNull();
    const top = screenOf(camera, new THREE.Vector3(-12, 6, 12));
    const onTop = pickRotationPivot(state, top.x, top.y);
    expect(onTop).not.toBeNull();
    expect(onTop!.face).not.toBeNull();
  });
});
