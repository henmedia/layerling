import { describe, expect, it } from "vitest";
import { LYL_MAX_DIMENSION } from "@/lib/lylConstants";
import { typedSizeCeiling } from "@/lib/selectionSizes";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { threadCounterpartShape } from "@/lib/threadCounterpart";
import { threadNaturalFootprint, threadSettings } from "@/lib/threadGeometry";
import { POSITION_TYPED_LIMIT } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

const asset = toolbarShapeAssets.find((entry) => entry.kind === "thread")!;
function thread(fields: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const shape = { ...makeShapeFromAsset(asset, { x: 0, z: 0 }), ...fields } as WorkplaneShape;
  const size = threadNaturalFootprint(threadSettings(shape));
  return { ...shape, width: size.width, depth: size.depth, size: size.width, hole: shape.threadRole === "bore" };
}

describe("threadCounterpartShape length above 160 mm (GP56-06)", () => {
  it("matches source threads taller than 160 mm instead of capping at 160 mm", () => {
    expect(threadCounterpartShape(thread({ threadRole: "bore", height: 220 })).height).toBe(220);
    expect(threadCounterpartShape(thread({ threadRole: "nut", height: 70 })).height).toBe(210);
    // Custom 250 mm diameter rod: nutHeight = 250 * 0.85 = 212.5 mm.
    expect(threadCounterpartShape(thread({ threadRole: "rod", threadDiameter: 250, threadPitch: 4, height: 300 })).height).toBeCloseTo(212.5, 6);
  });

  it("caps extreme counterpart lengths at POSITION_TYPED_LIMIT so properties, MCP, and .lyl open keep them intact", () => {
    const propertyCeiling = typedSizeCeiling("threadLength", 160);
    expect(propertyCeiling).toBe(POSITION_TYPED_LIMIT);
    expect(POSITION_TYPED_LIMIT).toBeLessThanOrEqual(LYL_MAX_DIMENSION);

    const hugeNut = thread({ threadRole: "nut", height: 50_000 });
    expect(threadCounterpartShape(hugeNut).height).toBe(POSITION_TYPED_LIMIT);
  });

  it("keeps small threads unchanged", () => {
    expect(threadCounterpartShape(thread({ threadRole: "bore", height: 22 })).height).toBe(22);
    expect(threadCounterpartShape(thread({ threadRole: "nut", height: 12 })).height).toBe(36);
    expect(threadCounterpartShape(thread({ threadRole: "rod", height: 20 })).height).toBeCloseTo(5.2, 6);
    expect(threadCounterpartShape(thread({ threadRole: "bore", height: 0.3 })).height).toBe(1);
  });
});
