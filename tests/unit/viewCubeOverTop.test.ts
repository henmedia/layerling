import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { createNavlibCameraModel } from "@/lib/navlibCamera";
import { viewCubeTurn } from "@/lib/viewCubeDrag";

const rad = THREE.MathUtils.degToRad;

/** The cube as its CSS `rotateX(-pitch) rotateY(-yaw)` draws it; CSS runs y downwards, so both turn the other way in the world. */
const drawn = ({ pitch, yaw }: { pitch: number; yaw: number }) =>
  new THREE.Quaternion().setFromEuler(new THREE.Euler(rad(pitch), 0, 0)).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rad(-yaw), 0)));

describe("the view cube while the 3D mouse tilts over the top (#3225)", () => {
  it.each([[-3, 0], [3, 0], [-3, 1], [-2, 2], [2, -4]])("stands as the view does and never jumps (tilt %s, twist %s a step)", (tilt, twist) => {
    const camera = new THREE.PerspectiveCamera(38, 1.5, 0.1, 6000);
    camera.position.set(0, 0, 300);
    camera.updateMatrixWorld();
    const target = new THREE.Vector3();
    const model = createNavlibCameraModel({
      camera: () => camera, target: () => target, zoomRange: () => ({ min: 0.1, max: 10 }), minDistance: () => 3, modelBox: () => null, selectionBox: () => null,
      hitTest: () => null, pointer: () => null, changed: () => undefined, showPivot: () => undefined, moving: () => undefined,
    });
    const own = new THREE.Quaternion();
    model.read("view.affine");
    model.write("motion", true);
    let shown = viewCubeTurn(camera.position.clone().sub(target), false);
    let upsideDown = 0;
    for (let step = 0; step < 400; step += 1) {
      const view = camera.quaternion.clone();
      own.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(rad(tilt), rad(twist), 0)));
      model.write("view.affine", new THREE.Matrix4().compose(new THREE.Vector3(0, 0, 300).applyQuaternion(own), own, new THREE.Vector3(1, 1, 1)).toArray());
      const next = viewCubeTurn(camera.position.clone().sub(target), camera.up.y < 0, shown);
      // No angle moves further than the view itself turned, so the cube's transition has nothing to spin through.
      const turned = THREE.MathUtils.radToDeg(camera.quaternion.angleTo(view));
      expect(Math.abs(next.pitch - shown.pitch)).toBeLessThan(turned + 0.3);
      expect(Math.abs(next.yaw - shown.yaw)).toBeLessThan(turned + 0.3);
      expect(THREE.MathUtils.radToDeg(drawn(next).angleTo(camera.quaternion.clone().invert()))).toBeLessThan(0.1);
      shown = next;
      if (camera.up.y < 0) upsideDown += 1;
    }
    expect(upsideDown).toBeGreaterThan(50);
  });

  it("takes an upright view as before", () => {
    expect(viewCubeTurn(new THREE.Vector3(0, 0, 10), false)).toEqual({ pitch: 0, yaw: 0 });
    expect(viewCubeTurn(new THREE.Vector3(0, 10, 10), false).pitch).toBeCloseTo(45, 9);
  });
});
