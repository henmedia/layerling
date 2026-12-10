import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { quaternionForShape, rotationPatchFromQuaternion } from "@/lib/geometryRotation";

const viewport = readFileSync(fileURLToPath(new URL("../../apps/web/src/components/WorkplaneViewport.tsx", import.meta.url)), "utf8")
  .replace(/\/\/.*$/gm, "")
  .replace(/\s+/g, " ");

describe("a typed angle at a rotation arrow turns about the arrow's axis (#2579)", () => {
  it("differs from setting the Euler field for a body already turned about Z", () => {
    const start = { rotation: 0, rotationX: 0, rotationZ: -90 };
    const frameX = new THREE.Vector3(1, 0, 0).applyQuaternion(quaternionForShape(start)).normalize();
    const delta = new THREE.Quaternion().setFromAxisAngle(frameX, THREE.MathUtils.degToRad(45));
    const viaFrame = delta.multiply(quaternionForShape(start));
    const viaEuler = quaternionForShape({ ...start, rotationX: 45 });
    expect(viaFrame.angleTo(viaEuler)).toBeGreaterThan(0.1);
    // The patch of the frame turn describes exactly that turn.
    const patch = rotationPatchFromQuaternion(viaFrame);
    const back = quaternionForShape({ rotation: patch.rotation ?? 0, rotationX: patch.rotationX, rotationZ: patch.rotationZ });
    expect(back.angleTo(viaFrame)).toBeLessThan(1e-6);
  });

  it("is what the commit does for a single body without a pivot", () => {
    const start = viewport.indexOf("const commitRotationEdit = useCallback(");
    const commit = viewport.slice(start, viewport.indexOf("useEffect(", start));
    expect(commit).toMatch(/!pivot && shape && turned\.length === 1/);
    expect(commit).toMatch(/rotationAxisVectorForFrame\(edit\.handleKey, frame\)/);
  });
});
