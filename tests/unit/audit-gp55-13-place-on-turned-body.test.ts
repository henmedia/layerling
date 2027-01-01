import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { carriedOntoFace } from "@/lib/carryOntoFace";
import { quaternionForShape } from "@/lib/geometryRotation";
import { placementWorkplaneFromSurface } from "@/lib/placementWorkplane";
import { libraryShapeAssets, makeShapeFromAsset } from "@/lib/shapeCatalog";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * An AI sets a part down on a body (place_on_face) as the C key does: on a body turned on the plate the part is turned
 * with it, its edges along the body's.
 */
const box = (id: string, fields: Partial<WorkplaneShape> = {}) =>
  canonicalizeShape({ ...makeShapeFromAsset(libraryShapeAssets.find((entry) => entry.id === "box")!, { x: 0, z: 0, elevation: 0 }), width: 30, depth: 20, size: 30, height: 10, ...fields, id } as WorkplaneShape);
const turnOf = (shape: WorkplaneShape) => new THREE.Vector3(1, 0, 0).applyQuaternion(quaternionForShape(shape));
const point = { x: 5, y: 10, z: 3 };
const normal = { x: 0, y: 1, z: 0 };
const placed = (part: WorkplaneShape, target: Parameters<typeof carriedOntoFace>[2]) => ({ ...part, ...carriedOntoFace([part], [part.id], target).get(part.id)! }) as WorkplaneShape;

describe("a part set down on a turned body", () => {
  it.each([0, 30, -40, 75, 120, 200])("lies along it at %i degrees, as with the C key", (rotation) => {
    const body = box("body", { rotation, x: 5, z: 3 });
    const along = turnOf(body);
    const x = along.x < 0 ? along.clone().negate() : along;
    const byKey = placed(box("part", { x: 60 }), { point, normal, workplane: placementWorkplaneFromSurface(point, normal, x, false, true) });
    const byAi = placed(box("part", { x: 60 }), { point, normal, on: body });
    expect(turnOf(byAi).distanceTo(turnOf(byKey))).toBeLessThan(1e-3);
    expect(Math.abs(turnOf(byAi).dot(along))).toBeCloseTo(1, 5);
    for (const field of ["x", "z", "elevation"] as const) expect(byAi[field]).toBeCloseTo(byKey[field]!, 3);
  });

  it("keeps the part's own turn on it", () => {
    const part = placed(box("part", { rotation: 15 }), { point, normal, on: box("body", { rotation: 30 }) });
    expect(part.rotation).toBeCloseTo(45, 2);
  });
});
