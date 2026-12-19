import { describe, expect, it } from "vitest";
import { sectionMeasureShapesChanged } from "@/lib/sectionMeasure";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

describe("audit gp15-12: section measurement stays after canonicalizeShape on recolour, rename or lock", () => {
  it("keeps the measurement for a revolved body whose sketchRevolve object is rebuilt by canonicalizeShape", () => {
    const revolved = canonicalizeShape({
      id: "rev-1",
      name: "Vase",
      kind: "box",
      color: "#78b96b",
      x: 0,
      z: 0,
      elevation: 0,
      size: 40,
      width: 40,
      depth: 40,
      height: 50,
      rotation: 0,
      sketchOperation: "revolve",
      sketchRevolve: { startAngle: 0, sweepAngle: 360, sides: 48, quality: "standard" },
    } as WorkplaneShape);
    const recoloured = canonicalizeShape({ ...revolved, color: "#0055ff" });
    const renamed = canonicalizeShape({ ...revolved, name: "Cup" });
    const locked = canonicalizeShape({ ...revolved, locked: true });
    expect(sectionMeasureShapesChanged([revolved], [recoloured])).toBe(false);
    expect(sectionMeasureShapesChanged([revolved], [renamed])).toBe(false);
    expect(sectionMeasureShapesChanged([revolved], [locked])).toBe(false);

    // Changing a real geometry field still clears the measurement.
    const swept = canonicalizeShape({
      ...revolved,
      sketchRevolve: { startAngle: 0, sweepAngle: 180, sides: 48, quality: "standard" },
    });
    expect(sectionMeasureShapesChanged([revolved], [swept])).toBe(true);
  });

  it("keeps the measurement for a Gridfinity part whose puzzle sides or strip are normalized anew", () => {
    const baseplate = canonicalizeShape({
      id: "gf-1",
      name: "Baseplate",
      kind: "gridfinity",
      color: "#888888",
      x: 0,
      z: 0,
      elevation: 0,
      size: 42,
      width: 42,
      depth: 42,
      height: 7,
      rotation: 0,
      gridfinityType: "baseplate",
      gridfinityUnitsX: 1,
      gridfinityUnitsZ: 1,
      gridfinityPuzzleSides: ["front", "right"],
    } as WorkplaneShape);
    const recoloured = canonicalizeShape({ ...baseplate, color: "#222222" });
    expect(sectionMeasureShapesChanged([baseplate], [recoloured])).toBe(false);

    const changedSides = canonicalizeShape({ ...baseplate, gridfinityPuzzleSides: ["front"] });
    expect(sectionMeasureShapesChanged([baseplate], [changedSides])).toBe(true);
  });
});
