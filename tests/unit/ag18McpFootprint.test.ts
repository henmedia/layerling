import { describe, expect, it } from "vitest";
import { mcpFootprintSizePatch } from "@/lib/mcpShapeSettings";
import { libraryShapeAssets, makeShapeFromAsset } from "@/lib/shapeCatalog";
import { canonicalizeShape, shapeDepth, shapeTaperDimensions, shapeWidth } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

// Round 18, point 6: update_object with only a depth on a round body, and only a top radius on a cone on its tip.
function made(kind: string, overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const asset = libraryShapeAssets.find((entry) => entry.kind === kind)!;
  return canonicalizeShape({ ...makeShapeFromAsset(asset, { x: 0, z: 0 }), id: kind, x: 0, z: 0, elevation: 0, ...overrides } as WorkplaneShape);
}

/** As update_object merges and canonicalizes the patch. */
function updated(target: WorkplaneShape, params: Partial<WorkplaneShape>): WorkplaneShape {
  const patch: Partial<WorkplaneShape> = { ...params };
  Object.assign(patch, mcpFootprintSizePatch(target, patch, params as Record<string, unknown>));
  const merged = { ...target, ...patch } as WorkplaneShape;
  return canonicalizeShape({ ...merged, size: Math.max(shapeWidth(merged), shapeDepth(merged)) });
}

describe("update_object on a round body with only a depth", () => {
  it("grows a plain cylinder both ways", () => {
    const grown = updated(made("cylinder", { width: 20, depth: 20, size: 20 }), { depth: 40 });
    expect([shapeWidth(grown), shapeDepth(grown)]).toEqual([40, 40]);
  });

  it("grows a tapered cylinder with its taper, as a width does", () => {
    const tapered = made("cylinder", { width: 20, depth: 20, size: 20, taperBottomWidth: 20, taperBottomDepth: 20, taperTopWidth: 10, taperTopDepth: 10 });
    const byDepth = updated(tapered, { depth: 40 });
    const byWidth = updated(tapered, { width: 40 });
    expect([shapeWidth(byDepth), shapeDepth(byDepth)]).toEqual([40, 40]);
    expect(shapeTaperDimensions(byDepth)).toEqual({ topWidth: 20, topDepth: 20, bottomWidth: 40, bottomDepth: 40 });
    expect(shapeTaperDimensions(byDepth)).toEqual(shapeTaperDimensions(byWidth));
  });

  it("leaves a width-only call and a box as they were", () => {
    const cylinder = made("cylinder", { width: 20, depth: 20, size: 20 });
    expect(mcpFootprintSizePatch(cylinder, { width: 40, size: 40 }, { width: 40 })).toEqual({});
    const box = made("box", { width: 20, depth: 20, size: 20 });
    expect(mcpFootprintSizePatch(box, { depth: 40 }, { depth: 40 })).toEqual({});
  });
});

describe("update_object on a cone on its tip with only a top radius", () => {
  it("sets the box from the top radius", () => {
    const onTip = made("cone", { width: 20, depth: 20, size: 20, baseRadius: 0, topRadius: 10 });
    const grown = updated(onTip, { topRadius: 20 });
    expect([shapeWidth(grown), shapeDepth(grown), grown.topRadius, grown.baseRadius]).toEqual([40, 40, 20, 0]);
  });

  it("leaves an upright cone's box when only its top radius is given", () => {
    const cone = made("cone", { width: 20, depth: 20, size: 20, baseRadius: 10, topRadius: 4 });
    expect(mcpFootprintSizePatch(cone, { topRadius: 6 }, { topRadius: 6 })).toEqual({});
  });
});
