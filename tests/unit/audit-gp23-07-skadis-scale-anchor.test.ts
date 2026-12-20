import { describe, expect, it } from "vitest";
import { scaleShapesByPercent, worldBoxOfShapes } from "@/lib/scaleByPercent";
import { libraryShapeAssets, makeShapeFromAsset } from "@/lib/shapeCatalog";
import { canonicalizeShape, shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

function makeOpenPatternBoard(overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const asset = libraryShapeAssets.find((entry) => entry.id === "skadisBoard")!;
  const raw = canonicalizeShape({
    ...makeShapeFromAsset(asset, 0, 0),
    id: "skadis-board-1",
    x: 0,
    z: 0,
    elevation: 0,
    width: 160,
    height: 120,
    depth: 13,
    size: 160,
    skadisBoard: 5,
    skadisBoardPattern: "voronoi",
    skadisPatternRib: 2.5,
    ...overrides,
  });
  return raw;
}

function grounded(shape: WorkplaneShape, targetMinY = 0): WorkplaneShape {
  const minY = worldBoxOfShapes([shape]).min.y;
  return canonicalizeShape({ ...shape, elevation: (shape.elevation ?? 0) + (targetMinY - minY) });
}

describe("Audit gp23-07: scaleShapesByPercent keeps Wall-System board bottom anchored when clamped", () => {
  it("keeps a flat open-pattern board on the build plate when depth clamps to board thickness (30%)", () => {
    const start = grounded(makeOpenPatternBoard({ rotationX: 90 }), 0);
    expect(worldBoxOfShapes([start]).min.y).toBeCloseTo(0, 5);

    // 30% asks for 48x36x3.9 -> depth clamps to skadisBoard (5 mm); without re-anchoring it sank to -0.55 mm.
    const res = scaleShapesByPercent([start], 30, "each", () => 2000);
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    const after = canonicalizeShape({ ...start, ...res.patches[0].patch });
    expect(shapeWidth(after)).toBeCloseTo(48, 5);
    expect(after.height).toBeCloseTo(36, 5);
    expect(shapeDepth(after)).toBeCloseTo(5, 5);
    expect(worldBoxOfShapes([after]).min.y).toBeCloseTo(0, 4);
  });

  it("keeps flat and tilted open-pattern boards anchored on Plate 1 and Plate 2 when hitting 30x30 minimum (10%)", () => {
    for (const overrides of [
      { rotationX: 90, x: 0, z: 0 },
      { rotationX: 45, x: 0, z: 0 },
      { rotationX: 90, x: 276, z: 0, skadisBoardPattern: "mesh" as const },
      { rotationX: 90, x: 276, z: 276, skadisBoardPattern: "octagon" as const },
    ]) {
      const start = grounded(makeOpenPatternBoard(overrides), 0);
      const res = scaleShapesByPercent([start], 10, "each", () => 2000);
      expect(res.ok).toBe(true);
      if (!res.ok) return;

      const after = canonicalizeShape({ ...start, ...res.patches[0].patch });
      expect(shapeWidth(after)).toBeCloseTo(30, 5);
      expect(after.height).toBeCloseTo(30, 5);
      expect(shapeDepth(after)).toBeCloseTo(5, 5);
      expect(worldBoxOfShapes([after]).min.y).toBeCloseTo(0, 4);
      expect(after.x).toBeCloseTo(start.x, 4);
      expect(after.z).toBeCloseTo(start.z, 4);
    }
  });

  it("keeps the scaled bottom offset in 'together' mode when a flat open-pattern board hits its minimum size", () => {
    const baseBox = canonicalizeShape({
      id: "base-box",
      name: "Box",
      kind: "box",
      color: "#3b82f6",
      x: -100,
      z: 0,
      elevation: 0,
      width: 40,
      height: 100,
      depth: 40,
      size: 40,
      rotation: 0,
    });
    const topBoard = grounded(makeOpenPatternBoard({ rotationX: 90, x: 0, z: 0 }), 100);
    const res = scaleShapesByPercent([baseBox, topBoard], 10, "together", () => 2000);
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    const patch = res.patches.find((entry) => entry.id === topBoard.id)!.patch;
    const after = canonicalizeShape({ ...topBoard, ...patch });
    expect(worldBoxOfShapes([after]).min.y).toBeCloseTo(10, 4);
  });

  it("leaves unclamped open-pattern board scaling bit-identical (control case)", () => {
    const start = grounded(makeOpenPatternBoard({ rotationX: 90, x: 15, z: -10 }), 0);
    const res = scaleShapesByPercent([start], 150, "each", () => 2000);
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    const after = canonicalizeShape({ ...start, ...res.patches[0].patch });
    expect(shapeWidth(after)).toBeCloseTo(240, 5);
    expect(after.height).toBeCloseTo(180, 5);
    expect(shapeDepth(after)).toBeCloseTo(19.5, 5);
    expect(worldBoxOfShapes([after]).min.y).toBeCloseTo(0, 4);
    expect(after.x).toBeCloseTo(15, 5);
    expect(after.z).toBeCloseTo(-10, 5);
  });
});
