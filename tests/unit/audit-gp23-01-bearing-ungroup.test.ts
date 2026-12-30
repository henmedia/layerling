import { describe, expect, it } from "vitest";
import { groupedShape, restoreGroupedChildren } from "@/lib/editorBooleans";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { canonicalizeShape, shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

function makeBearing(overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const asset = toolbarShapeAssets.find((entry) => entry.kind === "bearing")!;
  return canonicalizeShape({
    ...makeShapeFromAsset(asset, { x: 0, z: 0, elevation: 0 }),
    id: "bearing-1",
    ...overrides,
  });
}

function makeBox(overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const asset = toolbarShapeAssets.find((entry) => entry.kind === "box")!;
  return canonicalizeShape({
    ...makeShapeFromAsset(asset, { x: 0, z: 0, elevation: 0 }),
    id: "box-1",
    ...overrides,
  });
}

describe("Audit gp23-01: bearing ungroup from resized group", () => {
  it("preserves resized bearing outer diameter, width, and center when ungrouping a scaled group", () => {
    const box = makeBox({ width: 20, depth: 20, height: 10, elevation: 0 });
    const bearing = makeBearing({ elevation: 10 }); // center y = 13.5
    const group = groupedShape([box, bearing]);
    if (!group) throw new Error("failed to group");

    const doubled: WorkplaneShape = {
      ...group,
      width: shapeWidth(group) * 2,
      depth: shapeDepth(group) * 2,
      size: group.size * 2,
      height: group.height * 2,
    };
    const parts = restoreGroupedChildren(doubled);
    const restored = parts.find((part) => part.kind === "bearing");
    expect(restored).toBeDefined();
    expect(restored?.bearingOuterDiameter).toBeCloseTo(44, 4);
    expect(restored?.bearingWidth).toBeCloseTo(14, 4);
    expect(restored?.width).toBeCloseTo(44, 4);
    expect(restored?.depth).toBeCloseTo(44, 4);
    expect(restored?.height).toBeCloseTo(14, 4);
    // Group scaled 2x from y=0 -> box takes y=0..20, bearing takes y=20..34 (center 27).
    expect((restored?.elevation ?? 0) + (restored?.height ?? 0) / 2).toBeCloseTo(27, 4);
  });

  it("keeps the bearing standing on what it stood on when ungrouping a group shrunk past bearing minimum width", () => {
    const box = makeBox({ width: 20, depth: 20, height: 10, elevation: 0 });
    const bearing = makeBearing({ elevation: 10 }); // sits on top of box at y = 10..17
    const group = groupedShape([box, bearing]);
    if (!group) throw new Error("failed to group");

    // 25% scale: box takes y = 0..2.5; requested bearing OD = 5.5 -> clamped to 8, height = 1.75 -> clamped to 2.
    const shrunk: WorkplaneShape = {
      ...group,
      width: shapeWidth(group) * 0.25,
      depth: shapeDepth(group) * 0.25,
      size: group.size * 0.25,
      height: group.height * 0.25,
    };
    const restored = restoreGroupedChildren(shrunk).find((part) => part.kind === "bearing");
    expect(restored).toBeDefined();
    expect(restored?.bearingOuterDiameter).toBe(8);
    expect(restored?.bearingWidth).toBe(2);
    expect(restored?.height).toBe(2);
    // Bearing stays standing on top of the box at y = 2.5 rather than sinking 0.125 mm into it.
    expect(restored?.elevation ?? 0).toBeCloseTo(2.5, 4);
  });

  it("leaves an unscaled grouped bearing unchanged", () => {
    const group = groupedShape([makeBox(), makeBearing({ elevation: 20 })]);
    if (!group) throw new Error("failed to group");
    const restored = restoreGroupedChildren(group).find((part) => part.kind === "bearing");
    expect(restored?.bearingOuterDiameter).toBe(22);
    expect(restored?.bearingWidth).toBe(7);
    expect(restored?.elevation).toBeCloseTo(20, 4);
  });
});
