import { describe, expect, it } from "vitest";
import { scaleShapesByPercent, worldBoxOfShapes } from "@/lib/scaleByPercent";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

function makeBearing(overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const asset = toolbarShapeAssets.find((entry) => entry.kind === "bearing")!;
  return canonicalizeShape({
    ...makeShapeFromAsset(asset, { x: 0, z: 0, elevation: 0 }),
    id: "bearing-1",
    ...overrides,
  });
}

describe("Audit gp23-01: bearing scaleByPercent bottom anchor", () => {
  it("keeps a lying bearing on the build plate when scaling hits min outer diameter and width", () => {
    // 608 bearing (22 x 22 x 7) lying on its side (rotationX: 90): center at y = 11, elevation = 11 - 3.5 = 7.5, bottom = 0.
    const lying = makeBearing({ rotationX: 90, elevation: 7.5 });
    expect(worldBoxOfShapes([lying]).min.y).toBeCloseTo(0, 4);

    // 25% asks for OD = 5.5 (clamped to 8) and width = 1.75 (clamped to 2).
    const scaled = scaleShapesByPercent([lying], 25, "each", () => 500);
    expect(scaled.ok).toBe(true);
    if (!scaled.ok) return;
    const after = canonicalizeShape({ ...lying, ...scaled.patches[0].patch });
    expect(after.bearingOuterDiameter).toBe(8);
    expect(after.bearingWidth).toBe(2);
    expect(worldBoxOfShapes([after]).min.y).toBeCloseTo(0, 4);
  });

  it("keeps a lying bearing on the build plate when scaling hits max outer diameter", () => {
    // OD = 200, width = 7, lying on its side (rotationX: 90): center at y = 100, elevation = 96.5, bottom = 0.
    const lying = makeBearing({ bearingOuterDiameter: 200, width: 200, depth: 200, size: 200, rotationX: 90, elevation: 96.5 });
    expect(worldBoxOfShapes([lying]).min.y).toBeCloseTo(0, 4);

    // 200% asks for OD = 400 (clamped to 300); without bottom alignment the bearing floated 50 mm above the plate.
    const scaled = scaleShapesByPercent([lying], 200, "each", () => 500);
    expect(scaled.ok).toBe(true);
    if (!scaled.ok) return;
    const after = canonicalizeShape({ ...lying, ...scaled.patches[0].patch });
    expect(after.bearingOuterDiameter).toBe(300);
    expect(worldBoxOfShapes([after]).min.y).toBeCloseTo(0, 4);
  });

  it("leaves in-range scaling identical", () => {
    const standing = makeBearing({ elevation: 0 });
    const scaled = scaleShapesByPercent([standing], 200, "each", () => 500);
    expect(scaled.ok).toBe(true);
    if (!scaled.ok) return;
    const after = canonicalizeShape({ ...standing, ...scaled.patches[0].patch });
    expect(after.bearingOuterDiameter).toBe(44);
    expect(after.bearingWidth).toBe(14);
    expect(after.width).toBe(44);
    expect(after.depth).toBe(44);
    expect(after.height).toBe(14);
    expect(after.elevation).toBeCloseTo(0, 4);
  });
});
