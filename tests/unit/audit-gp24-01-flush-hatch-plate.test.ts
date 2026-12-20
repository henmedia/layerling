import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { buildFlushHatchMesh, computeFlushHatch, type FlushHatchBodyInput } from "@/lib/flushHatch";
import { showFaceMarksThroughPlates } from "@/components/workplane/renderFrame";

function boxBody(id: string, width: number, height: number, depth: number, pos: [number, number, number]): FlushHatchBodyInput {
  const geometry = new THREE.BoxGeometry(width, height, depth);
  const matrixWorld = new THREE.Matrix4().makeTranslation(...pos);
  return { id, meshes: [{ geometry, matrixWorld }] };
}

function makeSceneWithPlate(plateName: "WorkplaneBase" | "WorkplaneBaseReference" = "WorkplaneBase", plateY = 0) {
  const root = new THREE.Scene();
  const plate = new THREE.Mesh(
    new THREE.PlaneGeometry(200, 200),
    new THREE.MeshStandardMaterial({ transparent: true, opacity: 0.9, depthWrite: true }),
  );
  plate.name = plateName;
  plate.position.y = plateY;
  plate.rotation.x = -Math.PI / 2;
  root.add(plate);
  return { root, plate: plate.material };
}

function addFlushHatchLayer(root: THREE.Object3D, a: FlushHatchBodyInput, b: FlushHatchBodyInput) {
  const layer = new THREE.Group();
  layer.name = "FlushHatch";
  const result = computeFlushHatch([a, b], [a.id]);
  expect(result.triangleCount).toBeGreaterThan(0);
  const mesh = buildFlushHatchMesh(result);
  expect(mesh).not.toBeNull();
  layer.add(mesh!);
  root.add(layer);
  return layer;
}

function perspectiveCameraAt(y: number) {
  const camera = new THREE.PerspectiveCamera();
  camera.position.set(30, y, 40);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();
  return camera;
}

function orthoCameraLookingUpFromBelow() {
  const camera = new THREE.OrthographicCamera(-100, 100, 100, -100, 0.1, 1000);
  camera.position.set(0, -60, 0);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();
  return camera;
}

describe("audit gp24-01: FlushHatch visibility through workplane plates", () => {
  it("opens WorkplaneBase depthWrite when FlushHatch lies above the plate and is viewed from below (perspective and ortho)", () => {
    const { root, plate } = makeSceneWithPlate("WorkplaneBase", 0);
    // Two flush boxes lifted at y in [5, 15] -> hatch at y=5 and y=15, behind the plate from below.
    addFlushHatchLayer(root, boxBody("a", 20, 10, 20, [0, 10, 0]), boxBody("b", 10, 10, 10, [0, 10, 0]));

    for (const camera of [perspectiveCameraAt(-60), orthoCameraLookingUpFromBelow()]) {
      const undo = showFaceMarksThroughPlates(root, camera);
      expect(undo).not.toBeNull();
      expect(plate.depthWrite).toBe(false);
      undo?.();
      expect(plate.depthWrite).toBe(true);
    }
  });

  it("opens WorkplaneBase depthWrite when FlushHatch lies below the plate and is viewed from above", () => {
    const { root, plate } = makeSceneWithPlate("WorkplaneBase", 0);
    // Two flush boxes below the plate at y in [-15, -5] -> hatch behind the plate from above.
    addFlushHatchLayer(root, boxBody("a", 20, 10, 20, [0, -10, 0]), boxBody("b", 10, 10, 10, [0, -10, 0]));

    const undo = showFaceMarksThroughPlates(root, perspectiveCameraAt(60));
    expect(undo).not.toBeNull();
    expect(plate.depthWrite).toBe(false);
    undo?.();
    expect(plate.depthWrite).toBe(true);
  });

  it("opens WorkplaneBaseReference depthWrite when FlushHatch is behind the muted reference plate", () => {
    const { root, plate } = makeSceneWithPlate("WorkplaneBaseReference", 0);
    addFlushHatchLayer(root, boxBody("a", 20, 10, 20, [0, 10, 0]), boxBody("b", 10, 10, 10, [0, 10, 0]));

    const undo = showFaceMarksThroughPlates(root, perspectiveCameraAt(-60));
    expect(undo).not.toBeNull();
    expect(plate.depthWrite).toBe(false);
    undo?.();
    expect(plate.depthWrite).toBe(true);
  });

  it("keeps WorkplaneBase depthWrite enabled when FlushHatch is on the camera side, resting on the plate, or hidden", () => {
    // Above plate viewed from above -> camera side, no change.
    const above = makeSceneWithPlate("WorkplaneBase", 0);
    const layer = addFlushHatchLayer(above.root, boxBody("a", 20, 10, 20, [0, 5, 0]), boxBody("b", 10, 10, 10, [0, 5, 0]));
    expect(showFaceMarksThroughPlates(above.root, perspectiveCameraAt(60))).toBeNull();
    expect(above.plate.depthWrite).toBe(true);

    // Hidden layer viewed from below -> no change.
    layer.visible = false;
    expect(showFaceMarksThroughPlates(above.root, perspectiveCameraAt(-60))).toBeNull();
    expect(above.plate.depthWrite).toBe(true);

    // Coplanar only on the plate surface (y=0: one box above [0,10], one below [-10,0]) viewed from below -> not behind plate.
    const onPlate = makeSceneWithPlate("WorkplaneBase", 0);
    addFlushHatchLayer(onPlate.root, boxBody("top", 20, 10, 20, [0, 5, 0]), boxBody("bottom", 10, 10, 10, [0, -5, 0]));
    expect(showFaceMarksThroughPlates(onPlate.root, perspectiveCameraAt(-60))).toBeNull();
    expect(onPlate.plate.depthWrite).toBe(true);
  });
});
