import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import * as inspector from "@/components/workplane/ShapeInspector";
import { quaternionForShape } from "@/lib/geometryRotation";
import { heightPatchKeepingBase } from "@/lib/rotationPivot";
import { shapedCylinderPatch, type ShapedCylinderFields } from "@/lib/shapedCylinder";
import type { WorkplaneShape } from "@/types/layerling";

const body = (fields: Partial<WorkplaneShape> = {}) => ({
  id: "a",
  name: "a",
  kind: "shapedCylinder",
  x: 7,
  z: -3,
  elevation: 0,
  rotation: 0,
  color: "#fff",
  size: 40,
  width: 40,
  depth: 40,
  height: 20,
  shapedTop: 4,
  shapedBottom: 2,
  shapedBottomMode: "own",
  ...fields,
}) as WorkplaneShape;

/** The middle of the face at the upper (+1) or lower (-1) end of the body's own height, in the world. */
const face = (shape: WorkplaneShape, end: 1 | -1) =>
  new THREE.Vector3(0, (end * shape.height) / 2, 0)
    .applyQuaternion(quaternionForShape(shape))
    .add(new THREE.Vector3(shape.x, (shape.elevation ?? 0) + shape.height / 2, shape.z));

describe("Audit gp35-53: Inspector bulge sliders anchor the opposite face on turned Shaped Cylinders", () => {
  it("keeps a turned-over Shaped Cylinder resting on the plate when shapedBottom increases", () => {
    const shapedInspectorBulgePatch = (inspector as {
      shapedInspectorBulgePatch?: (
        shape: WorkplaneShape,
        patch: Partial<ShapedCylinderFields>,
        side: "top" | "bottom",
        edge?: number,
      ) => Partial<WorkplaneShape>;
    }).shapedInspectorBulgePatch;
    expect(typeof shapedInspectorBulgePatch).toBe("function");

    for (const turned of [{ rotationX: 180 }, { rotationX: 90 }, { rotationX: 35, rotation: 20 }, { rotationZ: 90, mirrorY: true }, { rotationX: 180, mirrorY: true }]) {
      for (const side of ["top", "bottom"] as const) {
        for (const nextVal of [-2, 6, 9]) {
          const before = body(turned);
          const rawPatch = shapedInspectorBulgePatch!(before, side === "top" ? { shapedTop: nextVal } : { shapedBottom: nextVal }, side);
          // Simulate LayerlingEditor.tsx:1746 which passes inspector patches through heightPatchKeepingBase(base, patch).
          const finalPatch = heightPatchKeepingBase(before, rawPatch);
          const after = { ...before, ...finalPatch } as WorkplaneShape;
          expect(after.height).not.toBeCloseTo(before.height, 3);
          const upper = (side === "top") === !before.mirrorY;
          expect(face(after, upper ? -1 : 1).distanceTo(face(before, upper ? -1 : 1))).toBeLessThan(1e-3);
          expect(face(after, upper ? 1 : -1).distanceTo(face(before, upper ? 1 : -1))).toBeCloseTo(Math.abs(after.height - before.height), 3);
        }
      }
    }

    // Specific trigger from gp35-07-gegen: rotationX: 180, elevation: 0, increase shapedBottom -> must NOT sink below plate.
    const upsideDown = body({ rotationX: 180, elevation: 0, shapedBottom: 0 });
    const afterBottom = { ...upsideDown, ...heightPatchKeepingBase(upsideDown, shapedInspectorBulgePatch!(upsideDown, { shapedBottom: 6 }, "bottom")) };
    expect(afterBottom.elevation).toBeCloseTo(0, 6);
    expect(afterBottom.height).toBeGreaterThan(upsideDown.height);
  });

  it("leaves upright Shaped Cylinders identical to shapedCylinderPatch", () => {
    const shapedInspectorBulgePatch = (inspector as {
      shapedInspectorBulgePatch?: (
        shape: WorkplaneShape,
        patch: Partial<ShapedCylinderFields>,
        side: "top" | "bottom",
        edge?: number,
      ) => Partial<WorkplaneShape>;
    }).shapedInspectorBulgePatch;
    expect(typeof shapedInspectorBulgePatch).toBe("function");

    for (const fields of [{}, { rotation: 33 }, { mirrorY: true }]) {
      const before = body(fields);
      expect(shapedInspectorBulgePatch!(before, { shapedTop: 7 }, "top")).toEqual(shapedCylinderPatch(before, { shapedTop: 7 }));
      expect(shapedInspectorBulgePatch!(before, { shapedBottom: 7 }, "bottom")).toEqual(shapedCylinderPatch(before, { shapedBottom: 7 }));
    }
  });

  it("wires shapedTop, shapedBottom and shapedBottomMode in ShapeInspector through shapedInspectorBulgePatch", () => {
    const source = readFileSync(resolve(__dirname, "../../apps/web/src/components/workplane/ShapeInspector.tsx"), "utf8");
    const start = source.indexOf('if (shape.kind === "shapedCylinder") {');
    const end = source.indexOf('if (shape.kind === "curvedCone") {', start);
    expect(start).toBeGreaterThan(-1);
    const block = source.slice(start, end);
    expect(block).toContain('shapedInspectorBulgePatch(shape, { shapedTop }, "top", edge)');
    expect(block).toContain('shapedInspectorBulgePatch(shape, { shapedBottom }, "bottom", edge)');
  });
});
