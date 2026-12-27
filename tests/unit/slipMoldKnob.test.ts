import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { moldHandleDirection } from "@/components/workplane/MoldPreviewOverlay";

/** A slip mold's knob goes round a level ring (PR #3108): the drag has to stay under the pointer, seen from above and from the side. */
const handle = { centre: [0, 40, 0] as [number, number, number], reach: 50, oneWay: true };
const RADIUS = 80;

function angleUnderPointer(camera: THREE.PerspectiveCamera, degrees: number) {
  const state = {
    camera, pointer: new THREE.Vector2(), raycaster: new THREE.Raycaster(),
    renderer: { domElement: { getBoundingClientRect: () => ({ left: 0, top: 0, width: 1000, height: 1000 }) } },
  };
  const a = (degrees * Math.PI) / 180;
  const spot = new THREE.Vector3(RADIUS * Math.cos(a), 40, -RADIUS * Math.sin(a)).project(camera);
  const direction = moldHandleDirection(state as never, (spot.x + 1) * 500, (1 - spot.y) * 500, handle)!;
  return ((Math.atan2(-direction.z, direction.x) * 180) / Math.PI + 360) % 360;
}
function cameraAt(x: number, y: number, z: number) {
  const camera = new THREE.PerspectiveCamera(45, 1, 1, 5000);
  camera.position.set(x, y, z);
  camera.lookAt(0, 40, 0);
  camera.updateMatrixWorld(true);
  return camera;
}

describe("the knob on a slip mold's seam", () => {
  it("stays under the pointer all round the ring, the far half too", () => {
    const camera = cameraAt(150, 250, 300);
    for (let degrees = 5; degrees < 360; degrees += 25) expect(angleUnderPointer(camera, degrees), String(degrees)).toBeCloseTo(degrees, 1);
  });

  it("follows the near half in a view from the side, level with the ring", () => {
    const camera = cameraAt(0, 40, 400);
    for (const degrees of [210, 240, 270, 300, 330]) expect(angleUnderPointer(camera, degrees), String(degrees)).toBeCloseTo(degrees, 0);
  });
});
