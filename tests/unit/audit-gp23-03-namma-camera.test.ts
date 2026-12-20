import * as THREE from "three";
import { describe, expect, it } from "vitest";
import {
  CAMERA_FOV,
  CAMERA_MAX_DISTANCE,
  cameraMaxDistanceForSpan,
  fitCameraDepthRange,
  frameBoundsToView,
  orthographicZoomRange,
  platesSceneSpan,
  toggleCameraProjection,
  zoomCameraBy,
  type CameraRig,
} from "@/components/workplane/cameraRig";
import { platesBounds } from "@/lib/buildPlates";
import { printerPresetById } from "@/lib/printBed";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";

function makeRig(width = 1600, height = 900, position = new THREE.Vector3(118, 96, 118)): CameraRig {
  const camera = new THREE.PerspectiveCamera(CAMERA_FOV, width / height, 0.1, 6000);
  const target = new THREE.Vector3(0, 0, 0);
  camera.position.copy(position);
  camera.lookAt(target);
  const controls = { target, maxDistance: CAMERA_MAX_DISTANCE, minZoom: 0, maxZoom: Infinity, update: () => false } as unknown as CameraRig["controls"];
  const renderer = { domElement: { clientWidth: width, clientHeight: height } } as unknown as CameraRig["renderer"];
  return { renderer, camera, controls, needsRender: false, focusReach: null };
}

function allCornersInView(camera: THREE.Camera, box: THREE.Box3) {
  camera.updateMatrixWorld(true);
  for (let mask = 0; mask < 8; mask += 1) {
    const corner = new THREE.Vector3(
      mask & 1 ? box.max.x : box.min.x,
      mask & 2 ? box.max.y : box.min.y,
      mask & 4 ? box.max.z : box.min.z,
    ).project(camera);
    expect(Math.abs(corner.x)).toBeLessThanOrEqual(1);
    expect(Math.abs(corner.y)).toBeLessThanOrEqual(1);
    expect(corner.z).toBeGreaterThanOrEqual(-1);
    expect(corner.z).toBeLessThanOrEqual(1);
  }
}

describe("Audit gp23-03: Namma 600 and 1000 mm plates camera framing and far clip", () => {
  const eva1000 = printerPresetById("namma-eva-1000-3df05")!;
  const ana600 = printerPresetById("namma-ana-600x")!;

  it("frames all 12 Namma EVA 1000 plates (12,220 mm wide) inside viewport in perspective and orthographic views", () => {
    const ws12 = { ...DEFAULT_WORKPLANE_WORKSPACE, printer: eva1000.id, width: eva1000.width, depth: eva1000.depth, plates: Array(12).fill("") };
    const reach = platesBounds(ws12, 0, 11);
    const bounds = new THREE.Box3(new THREE.Vector3(reach.minX, 0, reach.minZ), new THREE.Vector3(reach.maxX, 0, reach.maxZ));

    // Perspective home angle on 16:9 and top view on 4:3
    for (const [w, h, pos] of [
      [1600, 900, new THREE.Vector3(118, 96, 118)],
      [1024, 768, new THREE.Vector3(0, 500, 0.05)],
    ] as const) {
      const rig = makeRig(w, h, pos);
      frameBoundsToView(rig, bounds);
      fitCameraDepthRange(rig.camera, rig.controls.target, platesSceneSpan(ws12));
      allCornersInView(rig.camera, bounds);
      // Toggling to orthographic and back keeps the wide view without snapping back to 9000 mm.
      const before = rig.camera.position.distanceTo(rig.controls.target);
      expect(before).toBeGreaterThan(CAMERA_MAX_DISTANCE);
      toggleCameraProjection(rig);
      toggleCameraProjection(rig);
      expect(rig.camera.position.distanceTo(rig.controls.target)).toBeCloseTo(before, 2);
      // Zooming out a step stays allowed up to the widened ceiling.
      zoomCameraBy(rig, 1.1);
      expect(rig.camera.position.distanceTo(rig.controls.target)).toBeGreaterThan(before);
    }

    // Orthographic top view on 4:3 (requires zooming further out than CAMERA_MAX_DISTANCE = 9000 allows)
    const orthoRig = makeRig(1024, 768, new THREE.Vector3(0, 500, 0.05));
    toggleCameraProjection(orthoRig);
    frameBoundsToView(orthoRig, bounds);
    fitCameraDepthRange(orthoRig.camera, orthoRig.controls.target, platesSceneSpan(ws12));
    allCornersInView(orthoRig.camera, bounds);
  });

  it("keeps far plates of 12 Namma EVA 1000 and ANA 600X beds inside camera.far when viewing Plate 1", () => {
    for (const preset of [ana600, eva1000]) {
      const ws12 = { ...DEFAULT_WORKPLANE_WORKSPACE, printer: preset.id, width: preset.width, depth: preset.depth, plates: Array(12).fill("") };
      const reach = platesBounds(ws12, 0, 11);
      const sceneSpan = platesSceneSpan(ws12);

      // Perspective camera looking across Plate 1 towards Plate 12
      const persp = new THREE.PerspectiveCamera(CAMERA_FOV, 16 / 9, 0.1, 6000);
      persp.position.set(-800, 400, 400);
      const target = new THREE.Vector3(0, 0, 0);
      persp.lookAt(target);
      fitCameraDepthRange(persp, target, sceneSpan);
      persp.updateMatrixWorld(true);
      const farCorner = new THREE.Vector3(reach.maxX, 0, 0).project(persp);
      expect(farCorner.z, `${preset.id} persp far plate`).toBeLessThan(1);

      // Orthographic camera looking from Plate 1 along +X towards Plate 12
      const ortho = new THREE.OrthographicCamera(-500, 500, 500, -500, -9000, 9000);
      ortho.position.set(-800, 400, 0);
      ortho.lookAt(target);
      fitCameraDepthRange(ortho, target, sceneSpan);
      ortho.updateMatrixWorld(true);
      const orthoFar = new THREE.Vector3(reach.maxX, 0, 0).project(ortho);
      expect(orthoFar.z, `${preset.id} ortho far plate`).toBeLessThan(1);
    }
  });

  it("keeps identical depth range and zoom limits on normal 200x140 single plate", () => {
    const normalWs = { width: 200, depth: 140 };
    const normalSpan = platesSceneSpan(normalWs);
    expect(cameraMaxDistanceForSpan(normalSpan)).toBe(CAMERA_MAX_DISTANCE);

    const persp = new THREE.PerspectiveCamera(CAMERA_FOV, 16 / 9, 0.1, 6000);
    persp.position.set(118, 96, 118);
    const target = new THREE.Vector3(0, 0, 0);
    persp.lookAt(target);
    fitCameraDepthRange(persp, target, normalSpan);
    expect(persp.far).toBe(6000);

    const ortho = new THREE.OrthographicCamera(-100, 100, 100, -100, -9000, 9000);
    ortho.position.set(118, 96, 118);
    fitCameraDepthRange(ortho, target, normalSpan);
    expect(ortho.near).toBe(-CAMERA_MAX_DISTANCE);
    expect(orthographicZoomRange(ortho).min).toBeCloseTo(100 / (CAMERA_MAX_DISTANCE * Math.tan(THREE.MathUtils.degToRad(CAMERA_FOV / 2))), 10);
  });
});
