import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { frameBoundsToView, setCameraToViewFace, toggleCameraProjection, type CameraRig } from "@/components/workplane/cameraRig";
import {
  CAMERA_FRAMING_PADDING,
  orthographicBoxFramingZoom,
  orthographicFramingZoom,
  perspectiveBoxFramingDistance,
  perspectiveFramingDistance,
} from "@/lib/cameraFraming";

const FOV = 38;

// Half of the selection sphere as seen from the camera, in the vertical axis.
function verticalHalfAngle(radius: number, distance: number) {
  return Math.asin(radius / distance);
}

describe("perspective framing distance", () => {
  it("keeps the selection inside the vertical field of view on a wide viewport", () => {
    const radius = 30;
    const distance = perspectiveFramingDistance(radius, FOV, 16 / 9);

    // Wide viewports are limited by their height, so the sphere has to sit inside
    // half the vertical field of view, with the padding to spare.
    expect(verticalHalfAngle(radius, distance)).toBeLessThan((FOV / 2) * (Math.PI / 180));
    expect(distance).toBeCloseTo((radius / Math.sin((FOV / 2) * (Math.PI / 180))) * CAMERA_FRAMING_PADDING, 6);
  });

  it("backs further away on a tall viewport, where width is the limit", () => {
    const radius = 30;
    const wide = perspectiveFramingDistance(radius, FOV, 16 / 9);
    const tall = perspectiveFramingDistance(radius, FOV, 0.5);

    expect(tall).toBeGreaterThan(wide);
  });

  it("scales linearly with the size of the selection", () => {
    const small = perspectiveFramingDistance(10, FOV, 1.5);
    const large = perspectiveFramingDistance(40, FOV, 1.5);

    expect(large / small).toBeCloseTo(4, 10);
  });

  it("returns no distance for a selection without measurable size", () => {
    expect(perspectiveFramingDistance(0, FOV, 1.5)).toBe(0);
    expect(perspectiveFramingDistance(Number.NaN, FOV, 1.5)).toBe(0);
  });
});

describe("orthographic framing zoom", () => {
  it("fits the selection into the frustum with padding to spare", () => {
    const radius = 25;
    const halfHeight = 100;
    const zoom = orthographicFramingZoom(radius, halfHeight, 1.6) as number;

    // Visible half height shrinks with zoom; the sphere has to stay inside it.
    expect(halfHeight / zoom).toBeGreaterThan(radius);
    expect(zoom).toBeCloseTo(halfHeight / (radius * CAMERA_FRAMING_PADDING), 10);
  });

  it("uses the width when the viewport is taller than it is wide", () => {
    const radius = 25;
    const halfHeight = 100;
    const zoom = orthographicFramingZoom(radius, halfHeight, 0.5) as number;

    expect(zoom).toBeCloseTo((halfHeight * 0.5) / (radius * CAMERA_FRAMING_PADDING), 10);
  });

  it("refuses to zoom on unusable input instead of returning Infinity", () => {
    expect(orthographicFramingZoom(0, 100, 1.5)).toBeNull();
    expect(orthographicFramingZoom(25, 0, 1.5)).toBeNull();
    expect(orthographicFramingZoom(25, Number.NaN, 1.5)).toBeNull();
  });
});

function makeRig(width = 1600, height = 900, position = new THREE.Vector3(118, 96, 118)): CameraRig {
  const camera = new THREE.PerspectiveCamera(FOV, width / height, 0.1, 20_000);
  const target = new THREE.Vector3(0, 0, 0);
  camera.position.copy(position);
  camera.lookAt(target);
  const controls = { target, update: () => false } as unknown as CameraRig["controls"];
  const renderer = { domElement: { clientWidth: width, clientHeight: height } } as unknown as CameraRig["renderer"];
  return { renderer, camera, controls, needsRender: false, focusReach: null };
}

function projectedSpan(camera: THREE.Camera, box: THREE.Box3) {
  camera.updateMatrixWorld(true);
  let maxX = 0;
  let maxY = 0;
  for (let mask = 0; mask < 8; mask += 1) {
    const corner = new THREE.Vector3(
      mask & 1 ? box.max.x : box.min.x,
      mask & 2 ? box.max.y : box.min.y,
      mask & 4 ? box.max.z : box.min.z,
    ).project(camera);
    expect(Math.abs(corner.x)).toBeLessThanOrEqual(1);
    expect(Math.abs(corner.y)).toBeLessThanOrEqual(1);
    maxX = Math.max(maxX, Math.abs(corner.x));
    maxY = Math.max(maxY, Math.abs(corner.y));
  }
  return { maxX, maxY };
}

describe("aspect-aware box framing for build plates", () => {
  it("zooms a 4x2 plate grid in top view to fill a 16:9 viewport instead of fitting a sphere to the height", () => {
    // 4 x 2 plates of 256 mm with 20 mm gaps: 1084 mm wide (X) by 532 mm deep (Z).
    const plates = new THREE.Box3(new THREE.Vector3(-128, 0, -128), new THREE.Vector3(956, 0, 404));
    const rig = makeRig(1600, 900, new THREE.Vector3(0, 500, 0.05));
    frameBoundsToView(rig, plates);

    const { maxX, maxY } = projectedSpan(rig.camera, plates);
    expect(maxX).toBeCloseTo(1 / CAMERA_FRAMING_PADDING, 3);
    expect(maxY).toBeGreaterThan(0.7);

    // Works identically in the flat (orthographic) view.
    toggleCameraProjection(rig);
    frameBoundsToView(rig, plates);
    const flat = projectedSpan(rig.camera, plates);
    expect(flat.maxX).toBeCloseTo(1 / CAMERA_FRAMING_PADDING, 3);
    expect(flat.maxY).toBeGreaterThan(0.7);
  });

  it("keeps every corner inside the viewport from angled, edge-on, 90-degree-turned and portrait views", () => {
    const plates = new THREE.Box3(new THREE.Vector3(-128, 0, -128), new THREE.Vector3(956, 0, 404));
    const views: Array<[number, number, THREE.Vector3]> = [
      [1600, 900, new THREE.Vector3(118, 96, 118)],
      [1600, 900, new THREE.Vector3(0, 140, 160)],
      [1600, 900, new THREE.Vector3(0, 0, 300)],
      // Top view rotated by 90 degrees (+X axis runs vertically on screen).
      [1600, 900, new THREE.Vector3(0.05, 500, 0)],
      [900, 1600, new THREE.Vector3(0, 500, 0.05)],
    ];
    for (const [w, h, pos] of views) {
      const rig = makeRig(w, h, pos);
      frameBoundsToView(rig, plates);
      const { maxX, maxY } = projectedSpan(rig.camera, plates);
      expect(Math.max(maxX, maxY)).toBeCloseTo(1 / CAMERA_FRAMING_PADDING, 2);
    }
  });

  it("finishes an in-progress view-cube turn to Top before framing all plates", () => {
    const plates = new THREE.Box3(new THREE.Vector3(-128, 0, -128), new THREE.Vector3(956, 0, 404));
    const rig = makeRig(1600, 900, new THREE.Vector3(118, 96, 118));
    setCameraToViewFace(rig, "top");
    frameBoundsToView(rig, plates);
    expect(rig.cameraTurn).toBeNull();
    const dir = rig.camera.position.clone().sub(rig.controls.target).normalize();
    expect(dir.y).toBeGreaterThan(0.999);
    const { maxX } = projectedSpan(rig.camera, plates);
    expect(maxX).toBeCloseTo(1 / CAMERA_FRAMING_PADDING, 3);
  });

  it("handles zero-size and invalid box inputs safely", () => {
    const basis = { right: [1, 0, 0], up: [0, 0, -1], forward: [0, 1, 0] } as const;
    expect(perspectiveBoxFramingDistance([0, 0, 0], basis, FOV, 16 / 9)).toBe(0);
    expect(orthographicBoxFramingZoom([0, 0, 0], basis, 100, 16 / 9)).toBeNull();
  });
});
