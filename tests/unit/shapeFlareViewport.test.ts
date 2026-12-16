// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { createShapeObject, syncShapeObjectDimensions } from "@/components/workplane/viewportShapeObjects";
import type { WorkplaneShape } from "@/types/layerling";

// The 3D view of a flared shape (comment on PR #2486): its mesh is built at its size, so bringing the drawn object
// up to date with the shape's measures must not stretch it once more like a unit body.

const base = { name: "post", color: "#e0793a", x: 0, z: 0, elevation: 0, rotation: 0, rotationX: 0, rotationZ: 0 };
const post = (overrides: Partial<WorkplaneShape>) =>
  ({ ...base, id: "post", kind: "cylinder", size: 12, width: 12, depth: 12, height: 26, ...overrides }) as WorkplaneShape;

function drawnSize(shape: WorkplaneShape) {
  const object = createShapeObject(shape, false, () => undefined, false);
  syncShapeObjectDimensions(object, shape);
  object.updateMatrixWorld(true);
  return new THREE.Box3().setFromObject(object, true).getSize(new THREE.Vector3());
}

describe("a flared shape in the 3D view", () => {
  it("keeps a flared cylinder at its size plus the flare after its measures are synced", () => {
    const size = drawnSize(post({ flareBottom: 5 }));
    // 12 mm across, the foot reaching 5 mm out on each side.
    expect(size.x).toBeCloseTo(22, 0);
    expect(size.z).toBeCloseTo(22, 0);
    expect(size.y).toBeCloseTo(26, 3);
  });

  it("keeps a flared box at its size plus the flare", () => {
    const size = drawnSize(post({ kind: "box", width: 30, depth: 20, height: 10, flareTop: 2, flareChamfer: true }));
    expect(size.x).toBeCloseTo(34, 1);
    expect(size.z).toBeCloseTo(24, 1);
    expect(size.y).toBeCloseTo(10, 3);
  });

  it("still stretches a plain cylinder's unit body to its measures", () => {
    const size = drawnSize(post({}));
    expect(size.x).toBeCloseTo(12, 1);
    expect(size.y).toBeCloseTo(26, 3);
  });
});
