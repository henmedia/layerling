import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { groupedShape, rotationFromQuaternion } from "@/lib/editorBooleans";
import { quaternionForShape } from "@/lib/geometryRotation";
import { mirroredShapePatch } from "@/lib/mirrorPivot";
import { ungroupedParts } from "@/lib/ungroupAllLevels";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Audit gp34-62: every turn has two sets of angles. Grouping and ungrouping a part turned by 120 degrees, or mirroring
 * it, wrote the odd set: X 180, 60, 180 stood in the fields instead of 120, and the body no longer counted as upright.
 */
const box = (id: string, rotation: number, x = 0) => canonicalizeShape({
  id, name: id, kind: "box", color: "#d11", x, z: 0, elevation: 0, size: 20, width: 20, depth: 10, height: 6, rotation,
} as WorkplaneShape);
const angles = (shape: WorkplaneShape) => [shape.rotationX ?? 0, shape.rotation, shape.rotationZ ?? 0];

describe("the angles of a part turned by more than a quarter", () => {
  for (const turn of [30, 90, 100.5, 120, 180, 225, 269.7, 315]) {
    it(`${turn} degrees stay upright when it is ungrouped or mirrored`, () => {
      const group = groupedShape([box("a", turn), box("b", 0, 40)])!;
      expect(angles(ungroupedParts(group)[0])).toEqual([0, turn, 0]);
      for (const axis of ["x", "z"] as const) {
        const [x, y, z] = angles(canonicalizeShape({ ...box("a", turn), ...mirroredShapePatch(box("a", turn), axis, 0) }));
        expect([x, z], axis).toEqual([0, 0]);
        expect(y, axis).toBeCloseTo((360 - turn) % 360, 6);
      }
      expect(angles(canonicalizeShape({ ...box("a", turn), ...mirroredShapePatch(box("a", turn), "y", 0) }))).toEqual([0, turn, 0]);
    });
  }

  it("describe the same turn as before, however the body lies", () => {
    for (const x of [0, 40, 90, 170, 300]) for (const y of [0, 0.3, 89.7, 120, 200, 270]) for (const z of [0, 45, 180, 333]) {
      const turn = quaternionForShape({ rotationX: x, rotation: y, rotationZ: z });
      expect(THREE.MathUtils.radToDeg(quaternionForShape(rotationFromQuaternion(turn)).angleTo(turn)), `${x}/${y}/${z}`).toBeLessThan(0.03);
    }
  });
});
