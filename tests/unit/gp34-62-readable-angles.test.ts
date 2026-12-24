import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { groupedShape, restoreGroupedChildren } from "@/lib/editorBooleans";
import { meshForShape } from "@/lib/editorMeshCore";
import { quaternionForShape, withReadableAngles } from "@/lib/geometryRotation";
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
    for (const x of [0, 40, 90, 170, 180, 300]) for (const y of [0, 0.3, 60, 89.7, 120, 200, 270]) for (const z of [0, 45, 180, 333]) {
      const stored = { rotationX: x, rotation: y, rotationZ: z };
      expect(THREE.MathUtils.radToDeg(quaternionForShape(withReadableAngles(stored)).angleTo(quaternionForShape(stored))), `${x}/${y}/${z}`).toBeLessThan(0.03);
    }
    // Readable already: the same object, nothing rounded anew.
    const plain = { rotationX: 25, rotation: 120, rotationZ: 0 };
    expect(withReadableAngles(plain)).toBe(plain);
  });

  it("are not touched where a saved group is built from its parts: a standing cylinder's seam stays where it was", () => {
    const cylinder = canonicalizeShape({ ...box("a", 120), kind: "cylinder", width: 20, depth: 20 } as WorkplaneShape);
    const [part] = restoreGroupedChildren(groupedShape([cylinder, box("b", 0, 40)])!);
    expect(angles(part)).toEqual([180, 60, 180]);
    const vertex = (shape: WorkplaneShape) => meshForShape({ ...shape, x: 0, z: 0, elevation: 0 }).vertices[0];
    const readable = vertex(withReadableAngles(part));
    expect(Math.max(...vertex(part).map((value, index) => Math.abs(value - readable[index])))).toBeGreaterThan(1);
  });

  it("are written by a repeated duplicate too", () => {
    const editor = readFileSync("apps/web/src/components/LayerlingEditor.tsx", "utf8");
    const apply = editor.indexOf("function applyShapeMoveDelta(");
    expect(editor.slice(apply, editor.indexOf("\n}", apply))).toContain("...rotationPatchFromQuaternion(delta.rotationDelta.clone().multiply(quaternionForShape(moved)))");
  });
});
