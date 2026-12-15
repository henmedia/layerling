import { describe, expect, it } from "vitest";
import { GRIDFINITY_LIP_HEIGHT, gridfinityLabelOutsidePieces } from "@/lib/gridfinityGeometry";
import { gridfinityPartSolid } from "@/lib/gridfinitySolid";
import { bin, cad, expectBuilt, material } from "./helpers/gridfinityHarness";

/*
 * Labels in a bin's outside wall (Discussion #2509) in the exact body: each pocket cut and padded as the mesh has it.
 * The probes are for a bin of 2 x 1 x 3 units with the front pocket: its outer face at z = 20.75, the pocket from 15.4 mm
 * left of the middle to as far right, 1.8 mm deep under lips 1 mm long and 0.6 mm thick, its floor at 6 mm, the pad
 * 2.6 mm in from the outer face, and the lip cut away over the pocket down to the bin's top at 21 mm.
 */

/** A 0.3 mm column's volume when full of material from y0 to y1. */
const full = (y0: number, y1: number) => 0.09 * (y1 - y0);
const face = 20.75;

describe("exact Gridfinity bodies with labels in their walls", () => {
  it("cuts the pockets as one valid solid with the mesh's volume and box", () => {
    for (const part of [
      bin({ gridfinityLabelOutsideFront: "wall" }),
      bin({ width: 83.5, depth: 83.5, gridfinityLabelOutsideBack: "wall", gridfinityLabelOutsideFront: "wall", gridfinityLabelOutsideLeft: "wall", gridfinityLabelOutsideRight: "wall" }),
      bin({ gridfinityLabelOutsideFront: "wall", gridfinityLip: false, height: 21 }),
      // Without the lip the floor can be raised to the wall's top, which leaves no room for a pad behind the pocket.
      bin({ gridfinityLabelOutsideFront: "wall", gridfinityLip: false, height: 21, gridfinityFloorHeight: 21 }),
      // A thick wall under a floor just below the top would leave a pad too small to join, and one with room does join.
      bin({ gridfinityLabelOutsideFront: "wall", gridfinityLip: false, height: 21, gridfinityWallThickness: 2.5, gridfinityFloorHeight: 20.9 }),
      bin({ gridfinityLabelOutsideFront: "wall", gridfinityLip: false, height: 21, gridfinityWallThickness: 2.4, gridfinityFloorHeight: 20.5 }),
      // A scoop on the wall, and a shelf on the next, fill most of the room behind the pocket: a wall thicker than 2.5 keeps
      // its thickness, and one of 2.5 is thickened.
      bin({ width: 20.5, gridfinityHalfGrid: true, gridfinityBinCornerRadius: 3.25, gridfinityLabelOutsideFront: "wall", gridfinityLip: false, height: 21, gridfinityWallThickness: 2.54, gridfinityFloorHeight: 17, gridfinityScoopFront: true }),
      bin({ width: 20.5, gridfinityHalfGrid: true, gridfinityBinCornerRadius: 3.25, gridfinityLabelOutsideFront: "wall", gridfinityLip: false, height: 21, gridfinityWallThickness: 2.549, gridfinityFloorHeight: 17, gridfinityScoopFront: true }),
      bin({ width: 20.5, gridfinityHalfGrid: true, gridfinityBinCornerRadius: 3.65, gridfinityLabelOutsideFront: "wall", gridfinityLip: false, height: 21, gridfinityWallThickness: 2.5, gridfinityScoopFront: true, gridfinityScoopRadius: 100, gridfinityLabelLeft: true, gridfinityLabelLeftWidth: 100, gridfinityLabelCornerSize: 0 }),
      // A floor a few thousandths under where the pad stands on it.
      bin({ gridfinityLabelOutsideFront: "wall", height: 28 + GRIDFINITY_LIP_HEIGHT, gridfinityFloorHeight: 12.195 }),
      bin({ gridfinityLabelOutsideFront: "wall", height: 42 + GRIDFINITY_LIP_HEIGHT }),
      bin({ gridfinityLabelOutsideFront: "wall", gridfinityWallThickness: 2 }),
      bin({ gridfinityLabelOutsideFront: "wall", gridfinityWallThickness: 2.8 }),
      bin({ gridfinityLabelOutsideFront: "wall", gridfinityMagnets: true, gridfinityScoopFront: true }),
      bin({ gridfinityLabelOutsideFront: "wall", gridfinityLabelBack: true, gridfinityLabelBackText: "M3", gridfinityLabelSwap: true }),
      bin({ gridfinityLabelOutsideFront: "wall", gridfinityCompartmentsX: 2 }),
      bin({ gridfinityLabelOutsideLeft: "wall", gridfinityLabelOutsideRight: "wall", gridfinityOverhangBack: 10 }),
      bin({ gridfinityLabelOutsideFront: "wall", gridfinityOverhangBack: 10, gridfinityOverhangSolid: true }),
    ]) {
      expect(gridfinityLabelOutsidePieces(part), JSON.stringify(part)).not.toBeNull();
      expectBuilt(part);
    }
  });

  it("leaves the window open between the lips, the pocket empty behind them, and the wall 2.6 mm thick behind it", () => {
    const solid = gridfinityPartSolid(cad, bin({ gridfinityLabelOutsideFront: "wall" }));
    // The window between the lips, and the pocket behind it from its floor up past the lip.
    expect(material(solid, 0, face - 0.3, 6.1, 20.9)).toBeLessThan(1e-6);
    expect(material(solid, 0, face - 1.2, 6.05, 21 + GRIDFINITY_LIP_HEIGHT)).toBeLessThan(1e-6);
    // The pocket's floor, and the lip over the pocket's end standing to the bin's top.
    expect(material(solid, 0, face - 1.2, 5.5, 5.95)).toBeCloseTo(full(5.5, 5.95), 6);
    expect(material(solid, 14.9, face - 0.3, 6.5, 20.9)).toBeCloseTo(full(6.5, 20.9), 6);
    // 0.8 mm of wall behind the pocket, and nothing in front of the pad's inner face.
    expect(material(solid, 0, face - 2.2, 6.5, 20.9)).toBeCloseTo(full(6.5, 20.9), 6);
    expect(material(solid, 0, face - 2.9, 6.5, 20.9)).toBeLessThan(1e-6);
    // The stacking lip is cut away over the pocket and stands beside it.
    expect(material(solid, 10, face - 2.2, 21.05, 21 + GRIDFINITY_LIP_HEIGHT)).toBeLessThan(1e-6);
    expect(material(solid, 17, face - 0.5, 21.05, 22)).toBeCloseTo(full(21.05, 22), 6);
  });
});
