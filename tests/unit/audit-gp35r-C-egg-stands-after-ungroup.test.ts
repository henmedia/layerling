import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { eggSize, type EggParts } from "@/lib/eggPlan";
import { restoreGroupedChildren } from "@/lib/editorBooleans";
import { restoreShapeBeforeEdgeTreatment } from "@/lib/edgeTreatmentHistory";
import { quaternionForShape } from "@/lib/geometryRotation";
import { makeShapeFromAsset } from "@/lib/shapeCatalog";
import { shapeDefaultsAsset } from "@/lib/shapeDefaults";
import { canonicalizeShape, shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import type { EdgeTreatmentHistoryEntry, WorkplaneShape } from "@/types/layerling";

/** An egg whose lower half with its neck is the taller one, so its box does not grow by the scale's factor. */
const egg = (eggParts: EggParts, over: Partial<WorkplaneShape> = {}) => canonicalizeShape({
  ...makeShapeFromAsset(shapeDefaultsAsset("egg")!, { x: 0, z: 0, elevation: 0 }), id: "egg", eggParts, eggWidest: 0.55, eggNeck: 8, ...over,
} as WorkplaneShape);

/** The middle of the plane the halves stand on, in the world. */
const foot = (shape: WorkplaneShape) => new THREE.Vector3(0, ((shape.mirrorY ? 1 : -1) * shape.height) / 2, 0)
  .applyQuaternion(quaternionForShape(shape))
  .add(new THREE.Vector3(shape.x, (shape.elevation ?? 0) + shape.height / 2, shape.z));

const PARTS: EggParts[] = ["slip", "click", "screw", "broken"];
const POSES: Array<Partial<WorkplaneShape>> = [{}, { rotationX: 90 }, { rotationX: 30, rotation: 20 }, { mirrorY: true }, { mirrorY: true, rotationZ: 90 }];

describe("Audit gp35r-C: the halves of an evenly scaled egg stay on the plane they stood on", () => {
  for (const eggParts of PARTS) for (const factor of [0.75, 2]) {
    it(`taken out of a group, and with its edges taken back (${eggParts}, x ${factor})`, () => {
      for (const pose of POSES) {
        const child = egg(eggParts);
        const group = {
          id: "group", name: "Group", kind: "box", color: "#cccccc", x: 3, z: 4, elevation: 6, rotation: 0, groupOperation: "bundle", groupedShapes: [child],
          width: shapeWidth(child) * factor, depth: shapeDepth(child) * factor, height: child.height * factor, size: shapeWidth(child) * factor,
          groupedBaseWidth: shapeWidth(child), groupedBaseDepth: shapeDepth(child), groupedBaseHeight: child.height, ...pose,
        } as WorkplaneShape;
        const [out] = restoreGroupedChildren(group);
        expect(eggSize(out)).toEqual({ width: 45 * factor, height: 60 * factor });
        expect(foot(out).distanceTo(foot(group)), JSON.stringify(pose)).toBeLessThan(1e-3);

        const before = egg(eggParts);
        const entry = {
          id: "fillet", before, feature: { id: "fillet", kind: "fillet" },
          appliedFrame: { x: 0, z: 0, elevation: 0, width: shapeWidth(before), depth: shapeDepth(before), height: before.height, rotation: 0, rotationX: 0, rotationZ: 0 },
        } as unknown as EdgeTreatmentHistoryEntry;
        const treated = {
          ...before, x: 3, z: 4, elevation: 6, cadBrep: "body", edgeTreatmentHistory: [entry],
          width: shapeWidth(before) * factor, depth: shapeDepth(before) * factor, height: before.height * factor, ...pose,
        } as WorkplaneShape;
        const undone = restoreShapeBeforeEdgeTreatment(treated, entry);
        expect(eggSize(undone)).toEqual({ width: 45 * factor, height: 60 * factor });
        expect(foot(undone).distanceTo(foot(treated)), JSON.stringify(pose)).toBeLessThan(1e-3);
      }
    });
  }
});
