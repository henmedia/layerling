import { describe, expect, it } from "vitest";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { shelfConnectorPlan, shelfConnectorFieldsOf } from "@/lib/shelfConnector";

const scAsset = () => {
  const asset = toolbarShapeAssets.find((entry) => entry.id === "shelfConnector");
  if (!asset) throw new Error("shelfConnector asset missing");
  return asset;
};

describe("Audit gp43-01: shelfConnector makeShapeFromAsset (corner3d)", () => {
  it("enables per-arm boards when shelfConnectorBoardBottom or shelfConnectorBoardSide is passed without shelfConnectorPerArm", () => {
    const byBottom = makeShapeFromAsset(scAsset(), { x: 0, z: 0 }, {
      shelfConnectorType: "corner3d",
      shelfConnectorBoardBottom: 24,
    });
    expect(byBottom.shelfConnectorPerArm).toBe(true);
    expect(byBottom.shelfConnectorBoardBottom).toBe(24);
    expect(byBottom.shelfConnectorBoardSide).toBe(18);
    expect(byBottom.shelfConnectorBoardBack).toBe(18);

    const bySide = makeShapeFromAsset(scAsset(), { x: 0, z: 0 }, {
      shelfConnectorType: "corner3d",
      shelfConnectorBoardSide: 12,
    });
    expect(bySide.shelfConnectorPerArm).toBe(true);
    expect(bySide.shelfConnectorBoardSide).toBe(12);
    expect(bySide.shelfConnectorBoardBottom).toBe(18);
  });

  it("derives exact corner3d armLength from requested width, depth, or height on creation", () => {
    const byWidth = makeShapeFromAsset(scAsset(), { x: 0, z: 0 }, {
      shelfConnectorType: "corner3d",
      width: 100,
    });
    expect(byWidth.width).toBeCloseTo(100, 1);

    const byDepth = makeShapeFromAsset(scAsset(), { x: 0, z: 0 }, {
      shelfConnectorType: "corner3d",
      depth: 110,
    });
    expect(byDepth.depth).toBeCloseTo(110, 1);

    const byHeight = makeShapeFromAsset(scAsset(), { x: 0, z: 0 }, {
      shelfConnectorType: "corner3d",
      height: 90,
    });
    expect(byHeight.height).toBeCloseTo(90, 1);
    const plan = shelfConnectorPlan(shelfConnectorFieldsOf(byHeight));
    expect(plan.totalHeight).toBeCloseTo(90, 1);

    // Axis-parallel corner3d (standOnCorner = false) honours width too
    const flat3d = makeShapeFromAsset(scAsset(), { x: 0, z: 0 }, {
      shelfConnectorType: "corner3d",
      shelfConnectorStandOnCorner: false,
      width: 80,
    });
    expect(flat3d.width).toBeCloseTo(80, 1);
  });

  it("still preserves explicit armLength and flat-type box creation unchanged", () => {
    const explicitArm = makeShapeFromAsset(scAsset(), { x: 0, z: 0 }, {
      shelfConnectorType: "corner3d",
      shelfConnectorArmLength: 42,
      height: 90,
    });
    expect(explicitArm.shelfConnectorArmLength).toBe(42);

    const flatCorner = makeShapeFromAsset(scAsset(), { x: 0, z: 0 }, {
      shelfConnectorType: "corner",
      width: 74.4,
      height: 38,
    });
    expect(flatCorner.width).toBeCloseTo(74.4, 2);
    expect(flatCorner.height).toBeCloseTo(38, 2);
    expect(flatCorner.shelfConnectorArmLength).toBeCloseTo(50, 2);
    expect(flatCorner.shelfConnectorGripDepth).toBeCloseTo(35, 2);
  });
});
