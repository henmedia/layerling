import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { quaternionForShape, rotationPatchFromQuaternion, typedTurnBase, typedTurnChange } from "@/lib/geometryRotation";

const viewport = readFileSync(fileURLToPath(new URL("../../apps/web/src/components/WorkplaneViewport.tsx", import.meta.url)), "utf8")
  .replace(/\/\/.*$/gm, "")
  .replace(/\s+/g, " ");

describe("a typed angle at a rotation arrow turns about the arrow's axis (#2579)", () => {
  it("differs from setting the Euler field for a body already turned about Z", () => {
    // The editor's "Z -90°" is the body's own turn about the vertical axis.
    const start = { rotation: -90, rotationX: 0, rotationZ: 0 };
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

  it("starts the field at 0 for a body turned about another axis, else at its own angle", () => {
    expect(typedTurnBase({ rotation: -90, rotationX: 0, rotationZ: 0 }, "x")).toBe(0);
    expect(typedTurnBase({ rotation: 0, rotationX: 30, rotationZ: 0 }, "x")).toBe(30);
    expect(typedTurnBase({ rotation: 0, rotationX: 90, rotationZ: 315 }, "z")).toBe(0);
    expect(typedTurnBase({ rotation: 20, rotationX: 0, rotationZ: 0 }, "y")).toBe(20);
    // A side-face workplane has its own axes: relative turn.
    expect(typedTurnBase({ rotation: 90, rotationX: 0, rotationZ: 0 }, "y", false)).toBe(0);
  });

  it("turns nothing when the shown value is left as it is", () => {
    expect(typedTurnChange(33.33, 33.333)).toBe(0);
    expect(typedTurnChange(0.3, 0.31)).toBeCloseTo(-0.01, 5);
    expect(typedTurnChange(40, 33.33)).toBeCloseTo(6.67, 5);
    expect(typedTurnChange(45, 0)).toBe(45);
  });

  it("is what the commit does for a single body without a pivot", () => {
    const start = viewport.indexOf("const commitRotationEdit = useCallback(");
    const commit = viewport.slice(start, viewport.indexOf("useEffect(", start));
    expect(commit).toMatch(/if \(shape && turned\.length === 1\) \{/);
    expect(commit).toMatch(/rotatedGeometryShapePatch\(shape, delta, pivot\)/);
    expect(commit).toMatch(/rotationAxisVectorForFrame\(edit\.handleKey, frame\)/);
  });
});
