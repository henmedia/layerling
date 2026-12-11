import { describe, expect, it } from "vitest";
import { patchWithUniformHeightScale, selectionWorldYBounds } from "@/components/workplane/viewportResize";
import { selectionFrameForShapes } from "@/components/workplane/viewportShapeObjects";
import type { WorkplaneShape } from "@/types/layerling";

const lying = { id: "c", name: "Zylinder", kind: "cylinder", color: "#d97813", x: 0, z: 0, elevation: 0, size: 20, width: 20, depth: 20, height: 20, rotation: 0, rotationX: 90, rotationZ: 0, locked: false, hidden: false } as WorkplaneShape;

function bottom(shape: WorkplaneShape) {
  return selectionWorldYBounds(selectionFrameForShapes([shape], [shape.id])!).min;
}

describe("a body lying on its side with kept proportions stays on its base (Discussion #2624)", () => {
  it("shrinking to 0.01 mm and growing back leaves the lowest point on the plate", () => {
    let shape = lying;
    for (const diameter of [10, 1, 0.01, 1, 10, 23.5]) {
      const factor = diameter / shape.width;
      const from = bottom(shape);
      const patch = patchWithUniformHeightScale(shape, { width: diameter, depth: diameter, size: diameter }, factor, from, from);
      shape = { ...shape, ...patch } as WorkplaneShape;
      expect(bottom(shape)).toBeCloseTo(0, 6);
      expect(shape.height).toBeCloseTo(diameter, 6);
    }
  });
});
