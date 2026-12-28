import { describe, expect, it } from "vitest";
import type { ShapeHandle } from "occt-wasm";
import type { WorkplaneShape } from "@/types/layerling";
import { cad, stepBody } from "./exactBodyChecks";
import { eggFootprint, type EggParts } from "@/lib/eggPlan";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { shapeDefaultsAsset } from "@/lib/shapeDefaults";
import { canonicalizeShape } from "@/lib/workplaneShapes";

/** An egg (Discussion #3018) as a hole, loose on the plate and in a group: a STEP file loses exactly the egg, by true faces. */
const egg = (eggParts: EggParts, patch: Partial<WorkplaneShape> = {}) =>
  canonicalizeShape({ ...makeShapeFromAsset(shapeDefaultsAsset("egg")!, { x: 0, z: 0, elevation: 0 }), id: `egg-${eggParts}`, ...patch, eggParts, ...eggFootprint({ eggParts }) } as WorkplaneShape);
const block = { ...makeShapeFromAsset(toolbarShapeAssets.find((asset) => asset.kind === "box")!, { x: 0, z: 0, elevation: 0 }), id: "block", hole: false, x: 0, z: 0, elevation: 0, width: 120, depth: 80, height: 80 } as WorkplaneShape;

/** Measured on a fine mesh of the body: getVolume is up to 2 % off for an elliptic outline turned round once it is read back. */
function drawnVolume(body: ShapeHandle) {
  const { positions, indices } = cad.tessellate(body, { linearDeflection: 0.02, angularDeflection: 0.2 });
  const at = (corner: number, axis: number) => positions[indices[corner] * 3 + axis];
  let volume = 0;
  for (let i = 0; i < indices.length; i += 3) {
    const [x, y, z] = [0, 1, 2].map((axis) => [at(i, axis), at(i + 1, axis), at(i + 2, axis)]);
    volume += (x[0] * (y[1] * z[2] - z[1] * y[2]) - y[0] * (x[1] * z[2] - z[1] * x[2]) + z[0] * (x[1] * y[2] - y[1] * x[2])) / 6;
  }
  return volume;
}

describe("the egg as a hole in a STEP file", () => {
  it.each(["whole", "slip", "click", "screw", "hinge"] as const)("%s", { timeout: 120000 }, async (parts) => {
    const hole = egg(parts, { elevation: 10, hole: true });
    const own = await stepBody([egg(parts, { elevation: 10 })]);
    const group = { ...block, id: "group", kind: "mesh", name: "Group", groupedShapes: [block, hole] } as WorkplaneShape;
    for (const design of [[block, hole], [group]]) {
      const body = await stepBody(design);
      expect(cad.isValid(body)).toBe(true);
      expect(Math.abs(120 * 80 * 80 - drawnVolume(body) - drawnVolume(own))).toBeLessThan(drawnVolume(own) * 0.001);
      // Facets would be hundreds of plane faces; the six of the block and the seams of the halves are all there are.
      const planes = cad.getSubShapes(body, "face").filter((face) => String(cad.surfaceType(face)).toLowerCase() === "plane");
      expect(planes.length).toBeLessThan(parts === "hinge" ? 45 : 20);
    }
  });
});
