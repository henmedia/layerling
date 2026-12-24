import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { quaternionForShape } from "@/lib/geometryRotation";
import { groupedShape } from "@/lib/editorBooleans";
import { ungroupedParts } from "@/lib/ungroupAllLevels";
import { mirroredShapePatch } from "@/lib/mirrorPivot";
import { canonicalizeShape, cloneWorkplaneShapesWithFreshIds } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Audit gp34-62: a turn of a fraction of a degree (Discussion #3012) is kept through saving, copying, grouping and
 * ungrouping, about each axis and in a group that is itself turned by a fraction.
 */
const box = (id: string, turn: Partial<WorkplaneShape>, x = 0) => canonicalizeShape({
  id, name: id, kind: "box", color: "#d11", x, z: 0, elevation: 0, size: 20, width: 20, depth: 10, height: 6, rotation: 0, ...turn,
} as WorkplaneShape);
const off = (a: WorkplaneShape, b: THREE.Quaternion) => THREE.MathUtils.radToDeg(quaternionForShape(a).angleTo(b));

describe("a turn of a fraction of a degree", () => {
  for (const degrees of [0.06, 0.1, 0.3, 359.7, 90.1]) for (const field of ["rotation", "rotationX", "rotationZ"] as const) {
    it(`${field} ${degrees}`, () => {
      const shape = box("a", { [field]: degrees });
      const turn = quaternionForShape({ rotation: 0, [field]: degrees });
      expect(shape[field]).toBeCloseTo(degrees, 6);
      expect(canonicalizeShape(JSON.parse(JSON.stringify(shape)) as WorkplaneShape)[field]).toBeCloseTo(degrees, 6);
      expect(cloneWorkplaneShapesWithFreshIds([shape], "copy")[0][field]).toBeCloseTo(degrees, 6);

      // Mirrored it leans the other way by the same fraction, or stays about the axis it is mirrored at; twice it is back.
      for (const axis of ["x", "y", "z"] as const) {
        const once = canonicalizeShape({ ...shape, ...mirroredShapePatch(shape, axis, 0) });
        const about = { x: "rotationX", y: "rotation", z: "rotationZ" }[axis];
        expect(once[field] ?? 0, axis).toBeCloseTo(about === field ? degrees : 360 - degrees, 6);
        expect(canonicalizeShape({ ...once, ...mirroredShapePatch(once, axis, 0) })[field], axis).toBeCloseTo(degrees, 6);
      }

      const group = groupedShape([shape, box("b", {}, 40)])!;
      const [part, straight] = ungroupedParts(canonicalizeShape(JSON.parse(JSON.stringify(group)) as WorkplaneShape));
      expect(off(part, turn)).toBeLessThan(0.02);
      expect(off(straight, new THREE.Quaternion())).toBeLessThan(0.001);

      // The group turned by a fraction itself: the parts take it over.
      const [turned, other] = ungroupedParts(canonicalizeShape({ ...group, rotation: 0.3 }));
      const own = quaternionForShape({ rotation: 0.3 });
      expect(off(turned, own.clone().multiply(turn))).toBeLessThan(0.03);
      expect(off(other, own)).toBeLessThan(0.02);
    });
  }
});
