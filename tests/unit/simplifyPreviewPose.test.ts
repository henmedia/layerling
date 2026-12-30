import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { quaternionForShape } from "@/lib/geometryRotation";
import { simplifyPreviewPose } from "@/lib/simplifiedMeshShape";

/** A point of the stored mesh in the preview, as the group of that pose draws it. */
function shown(pose: ReturnType<typeof simplifyPreviewPose>, point: THREE.Vector3) {
  return point.clone().applyMatrix4(new THREE.Matrix4().compose(pose.position, pose.quaternion, pose.scale));
}

function expectAt(actual: THREE.Vector3, expected: THREE.Vector3) {
  expect(actual.distanceTo(expected)).toBeLessThan(1e-9);
}

describe("Simplify mesh shows the body as it lies on the workplane (#3238)", () => {
  // The stored mesh stands on y = 0.
  const center = new THREE.Vector3(0, 2.5, 0);
  const top = new THREE.Vector3(3, 5, 1);

  it("leaves an upright body as its mesh is stored", () => {
    expectAt(shown(simplifyPreviewPose({ rotation: 0 }, [1, 1, 1], center), top), new THREE.Vector3(3, 2.5, 1));
  });

  it("turns a body mirrored top to bottom over", () => {
    const pose = simplifyPreviewPose({ rotation: 0, mirrorY: true }, [1, 1, 1], center);
    expectAt(shown(pose, top), new THREE.Vector3(3, -2.5, 1));
    expectAt(shown(pose, center), new THREE.Vector3());
  });

  it("stretches, mirrors and then turns, in the order of the workplane", () => {
    const shape = { rotation: 30, rotationX: 90, rotationZ: -20, mirrorX: true, mirrorZ: true };
    const pose = simplifyPreviewPose(shape, [2, 3, 4], center);
    expectAt(shown(pose, top), new THREE.Vector3(-6, 7.5, -4).applyQuaternion(quaternionForShape(shape)));
    expectAt(shown(pose, center), new THREE.Vector3());
  });
});
