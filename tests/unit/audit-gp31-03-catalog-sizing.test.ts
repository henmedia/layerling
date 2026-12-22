import { describe, expect, it } from "vitest";
import { libraryShapeAssets, makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { MIN_SKADIS_SNAP_HEIGHT, MIN_SKADIS_SNAP_PLATE, MIN_SKADIS_SNAP_WIDTH, skadisDepthForPlate, snapPegSize } from "@/lib/skadisGeometry";

describe("Audit gp31-03: makeShapeFromAsset sizes snapPeg and snap-lock hooks directly", () => {
  it("sizes skadisSnapPeg from snapPegSize even with custom arm/board/clearance or hook box defaults", () => {
    const pegAsset = libraryShapeAssets.find((entry) => entry.id === "skadisSnapPeg")!;
    const custom = { skadisArm: 60, skadisBoard: 8, skadisClearance: 0.5, skadisTip: 15, width: 80, height: 60, depth: 15 };
    const made = makeShapeFromAsset(pegAsset, { x: 0, z: 0 }, custom);
    const expected = snapPegSize(custom);
    expect(made.width).toBeCloseTo(expected.width, 6);
    expect(made.height).toBeCloseTo(expected.height, 6);
    expect(made.depth).toBeCloseTo(expected.depth, 6);
    expect(made.size).toBeCloseTo(Math.max(expected.width, expected.depth), 6);
  });

  it("clamps a hook created with skadisSnapLock to its tongue minimum in makeShapeFromAsset", () => {
    const hookAsset = toolbarShapeAssets.find((entry) => entry.kind === "skadis")!;
    const small = makeShapeFromAsset(hookAsset, { x: 0, z: 0 }, { skadisSnapLock: true, width: 6, height: 14, depth: skadisDepthForPlate(1, 0.2) });
    const minDepth = skadisDepthForPlate(MIN_SKADIS_SNAP_PLATE, 0.2);
    expect(small.width).toBeCloseTo(MIN_SKADIS_SNAP_WIDTH, 6);
    expect(small.height).toBeCloseTo(MIN_SKADIS_SNAP_HEIGHT, 6);
    expect(small.depth).toBeCloseTo(minDepth, 6);
    expect(small.size).toBeCloseTo(Math.max(MIN_SKADIS_SNAP_WIDTH, minDepth), 6);

    // Higher clearance with default depth also grows to keep minimum snap plate thickness.
    const wideGap = makeShapeFromAsset(hookAsset, { x: 0, z: 0 }, { skadisSnapLock: true, skadisClearance: 0.8 });
    expect(wideGap.depth).toBeCloseTo(skadisDepthForPlate(MIN_SKADIS_SNAP_PLATE, 0.8), 6);

    // A plain hook without snapLock keeps its requested small box untouched.
    const plainSmall = makeShapeFromAsset(hookAsset, { x: 0, z: 0 }, { width: 6, height: 14, depth: skadisDepthForPlate(1, 0.2) });
    expect([plainSmall.width, plainSmall.height, plainSmall.depth]).toEqual([6, 14, skadisDepthForPlate(1, 0.2)]);
  });
});
