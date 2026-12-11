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

describe("the length typed with the proportions kept leaves a turned body on its base too (Antigravity round 1)", () => {
  it("20 -> 40 and 20 -> 0.01 keep the bottom of a lying cylinder at 0", async () => {
    const { turnedLengthKeepingBottom } = await import("@/components/workplane/viewportResize");
    for (const height of [40, 0.01, 7]) {
      const f = height / lying.height;
      const patch = turnedLengthKeepingBottom(lying, { height, width: 20 * f, depth: 20 * f, size: 20 * f });
      const after = { ...lying, ...patch } as WorkplaneShape;
      expect(bottom(after)).toBeCloseTo(0, 6);
    }
  });
});

describe("the held side survives the length with proportions kept (Antigravity round 2)", () => {
  it("an upright body turned about the vertical is left to the held-side rule", async () => {
    const { turnedLengthKeepingBottom } = await import("@/components/workplane/viewportResize");
    const patch = { height: 40, width: 40 };
    expect(turnedLengthKeepingBottom({ ...lying, rotationX: 0, rotation: 45 } as WorkplaneShape, patch, "top")).toBe(patch);
  });
  it("a lying body holds its top and moves its base when the top is the side to keep", async () => {
    const { turnedLengthKeepingBottom } = await import("@/components/workplane/viewportResize");
    const base = turnedLengthKeepingBottom(lying, { height: 40, width: 40, depth: 40, size: 40 }, "base");
    const top = turnedLengthKeepingBottom(lying, { height: 40, width: 40, depth: 40, size: 40 }, "top");
    expect(bottom({ ...lying, ...base } as WorkplaneShape)).toBeCloseTo(0, 6);
    expect(bottom({ ...lying, ...top } as WorkplaneShape)).toBeCloseTo(0, 6);
    expect(top.z).not.toBeCloseTo(base.z as number, 3);
  });
});
