import { describe, expect, it } from "vitest";
import { BRICK_LIMITS, BRICK_TYPES, brickHasFixedHeight, brickIsOneWide, brickNaturalSize, brickSettings, type BrickFields } from "@/lib/brick";
import { brickFromSize, brickSizeAlong, brickSizedPatch } from "@/lib/brickResize";
import { libraryShapeAssets, makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { canonicalizeShape, shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

function makeBrick(id: string, overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const asset = [...toolbarShapeAssets, ...libraryShapeAssets].find((entry) => entry.id === id)!;
  return canonicalizeShape({
    ...makeShapeFromAsset(asset, { x: 0, z: 0, elevation: 0 }),
    id,
    x: 0,
    z: 0,
    elevation: 0,
    ...overrides,
  } as WorkplaneShape);
}

describe("Audit gp25-08: brickFromSize axis priority and non-parametric guard", () => {
  it("resizes height in plates on slope, ridge, and center-stud axleHole without hijacking width or length", () => {
    const slope2 = makeBrick("brick-slope"); // 2x2x3, studs on back row
    expect(brickFromSize(slope2, { height: 20 })).toMatchObject({ brickLength: 2, brickWidth: 2, brickPlates: 6 });

    const slope1 = makeBrick("brick-slope", { brickWidth: 1, ...brickNaturalSize({ brickType: "slope", brickLength: 2, brickWidth: 1, brickPlates: 3 }) });
    expect(brickFromSize(slope1, { height: 20 })).toMatchObject({ brickLength: 2, brickWidth: 1, brickPlates: 6 });

    const ridge3 = makeBrick("brick-ridge"); // 2x3x3, studs on middle row
    expect(brickFromSize(ridge3, { height: 20 })).toMatchObject({ brickLength: 2, brickWidth: 3, brickPlates: 6 });

    const ridge2 = makeBrick("brick-ridge", { brickWidth: 2, ...brickNaturalSize({ brickType: "ridge", brickLength: 2, brickWidth: 2, brickPlates: 3 }) });
    expect(brickFromSize(ridge2, { height: 20 })).toMatchObject({ brickLength: 2, brickWidth: 2, brickPlates: 6 });

    const axleHoleCenter = makeBrick("brick-axleHole", {
      brickLength: 2,
      brickWidth: 2,
      brickPlates: 1,
      brickStuds: "center",
      ...brickNaturalSize({ brickType: "axleHole", brickLength: 2, brickWidth: 2, brickPlates: 1, brickStuds: "center" }),
    });
    expect(brickFromSize(axleHoleCenter, { height: 20 })).toMatchObject({ brickLength: 2, brickWidth: 2, brickPlates: 6 });
  });

  it("picks the closest plate count after width/depth toggles studs on slope", () => {
    // 1-wide slope has no studs (3 plates = 9.6 mm); widening to 2 studs adds 1.8 mm studs.
    // For height 22 mm with studs, 6 plates = 21.0 mm (off by 1.0) beats 7 plates = 24.2 mm (off by 2.2).
    const slope1: BrickFields = { brickType: "slope", brickLength: 2, brickWidth: 1, brickPlates: 3, brickStuds: "all" };
    const next = brickFromSize(slope1, { depth: 16, height: 22 });
    expect(next).toMatchObject({ brickLength: 2, brickWidth: 2, brickPlates: 6 });
    expect(Math.abs(brickNaturalSize({ ...slope1, ...next }).height - 22)).toBeCloseTo(1.0, 6);
  });

  it("handles height and footprint sizing cleanly across all 22 brick types and stays idempotent", () => {
    const pin = makeBrick("brick-pin"); // length 2 -> height 15.8, width/depth collar 6
    expect(brickFromSize(pin, { height: 24 })).toMatchObject({ brickLength: 3 });
    expect(brickSizeAlong(pin, "height", 24)).toBeCloseTo(3 * 8 - 0.2, 6);
    expect(brickSizeAlong(pin, "width", 40)).toBeCloseTo(brickNaturalSize(pin).width, 6);

    const round = makeBrick("brick-round");
    expect(brickFromSize(round, { depth: 32 })).toMatchObject({ brickLength: 4, brickWidth: 4 });
    expect(brickFromSize(round, { width: 16, depth: 40 })).toMatchObject({ brickLength: 5, brickWidth: 5 });

    const gear = makeBrick("brick-gear");
    expect(brickFromSize(gear, { width: 40, height: 10 })).toMatchObject({ brickLength: 5, brickWidth: 5, brickPlates: 3 });
    expect(brickFromSize(gear, { width: 500 })).toMatchObject({ brickLength: 6, brickWidth: 6 });

    for (const brickType of BRICK_TYPES) {
      const s = brickSettings({ brickType });
      const own = brickNaturalSize(s);
      const base = makeBrick("brick", { ...s, width: own.width, depth: own.depth, height: own.height, size: Math.max(own.width, own.depth) });

      // Resizing height on any non-fixed-height brick must change brickPlates.
      const taller = brickSizedPatch(base, { height: 30 });
      const nextS = brickSettings({ ...base, ...taller });
      const nextOwn = brickNaturalSize(nextS);
      expect(Number.isInteger(nextS.brickLength) && Number.isInteger(nextS.brickWidth) && Number.isInteger(nextS.brickPlates), brickType).toBe(true);
      expect(taller.width, `${brickType} width`).toBeCloseTo(nextOwn.width, 6);
      expect(taller.depth, `${brickType} depth`).toBeCloseTo(nextOwn.depth, 6);
      expect(taller.height, `${brickType} height`).toBeCloseTo(nextOwn.height, 6);
      if (!brickHasFixedHeight(brickType)) {
        expect(nextS.brickPlates, `${brickType} plates grow toward 30 mm`).toBeGreaterThan(s.brickPlates);
        expect(nextS.brickLength, `${brickType} length unchanged on height resize`).toBe(s.brickLength);
        expect(nextS.brickWidth, `${brickType} width unchanged on height resize`).toBe(s.brickWidth);
      }

      // Resizing width on any non-pin brick grows brickLength.
      const wider = brickSizedPatch(base, { width: 40 });
      const widerS = brickSettings({ ...base, ...wider });
      if (brickType !== "pin") {
        expect(widerS.brickLength, `${brickType} length -> 5 studs`).toBe(5);
      }

      // Resizing depth on non-one-wide bricks changes brickWidth (or brickLength for round/cone/gear/wheel).
      if (!brickIsOneWide(brickType)) {
        const deeper = brickSizedPatch(base, { depth: 32 });
        const deeperS = brickSettings({ ...base, ...deeper });
        expect(deeperS.brickWidth, `${brickType} depth -> 4 studs`).toBe(brickType === "hinge" ? 3 : 4);
      }

      // Idempotence: feeding the resulting box back gives the exact same settings and box.
      const again = brickSizedPatch({ ...base, ...taller } as WorkplaneShape, { width: taller.width, depth: taller.depth, height: taller.height });
      expect(again.width).toBeCloseTo(taller.width!, 6);
      expect(again.depth).toBeCloseTo(taller.depth!, 6);
      expect(again.height).toBeCloseTo(taller.height!, 6);
    }
  });

  it("leaves baked/imported/grouped shapes with kind brick untouched in brickSizedPatch", () => {
    const base = makeBrick("brick");
    const imported: WorkplaneShape = {
      ...base,
      importedMesh: { positions: [0, 0, 0, 1, 0, 0, 0, 1, 0], baseWidth: 31.8, baseDepth: 15.8, baseHeight: 11.4, triangleCount: 1 },
    };
    const patch = { width: 45, depth: 20, height: 15 };
    expect(brickSizedPatch(imported, patch)).toEqual(patch);
    expect(brickSizedPatch({ ...base, cadBrep: "stub" } as WorkplaneShape, patch)).toEqual(patch);
    expect(brickSizedPatch({ ...base, groupedShapes: [base] } as WorkplaneShape, patch)).toEqual(patch);
    expect(shapeWidth({ ...imported, ...brickSizedPatch(imported, patch) })).toBe(45);
    expect(shapeDepth({ ...imported, ...brickSizedPatch(imported, patch) })).toBe(20);
    expect(BRICK_LIMITS.brickLength.max).toBe(48);
  });
});
