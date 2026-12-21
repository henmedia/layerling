import { describe, expect, it } from "vitest";
import type { CadModifierGridfinityPart } from "@/lib/cadModifierTypes";
import { gridfinityPartSolid } from "@/lib/gridfinitySolid";
import { bin, cad, expectBuilt, overlap, plate } from "./helpers/gridfinityHarness";

/*
 * A Gridfinity tray with the stacking rim (Discussion #2399) as an exact body: the bin's lip within its height and a
 * hollow foot under it, held to the mesh the editor draws, and stacked on a tray of its size as bins stack.
 */

function rim(extra: Partial<CadModifierGridfinityPart> = {}): CadModifierGridfinityPart {
  return { width: 80, depth: 40, height: 20, gridfinityType: "tray", gridfinityLip: false, gridfinityMagnets: false, gridfinityTrayRim: true, ...extra };
}

describe("exact Gridfinity tray with the stacking rim", () => {
  const rimCases: Array<[string, CadModifierGridfinityPart, number | undefined]> = [
    ["default stacking rim tray", rim(), undefined],
    ["height 11.4 mm", rim({ height: 11.4 }), undefined],
    ["0.8 mm wall", rim({ gridfinityWallThickness: 0.8 }), undefined],
    ["0.97 mm wall", rim({ gridfinityWallThickness: 0.97 }), undefined],
    ["1.2 mm wall", rim({ gridfinityWallThickness: 1.2 }), undefined],
    ["1.4 mm wall", rim({ gridfinityWallThickness: 1.4 }), undefined],
    ["4 mm floor", rim({ gridfinityFloorHeight: 4 }), undefined],
    ["5.2 mm floor", rim({ gridfinityFloorHeight: 5.2 }), undefined],
    ["solid 20 mm floor", rim({ gridfinityFloorHeight: 20 }), undefined],
    ["1 mm lip chamfer", rim({ gridfinityLipChamfer: 1 }), undefined],
    ["open front", rim({ gridfinityOpenFront: true }), undefined],
    ["open front and left", rim({ gridfinityOpenFront: true, gridfinityOpenLeft: true }), undefined],
    ["open front, back and left", rim({ gridfinityOpenFront: true, gridfinityOpenBack: true, gridfinityOpenLeft: true }), undefined],
    ["front notch 30x8", rim({ gridfinityOpenFront: true, gridfinityOpenings: [{ side: "front", width: 30, depth: 8 }] }), undefined],
    ["front notch 30x14.4", rim({ gridfinityOpenFront: true, gridfinityOpenings: [{ side: "front", width: 30, depth: 14.4 }] }), undefined],
    ["3x2 compartments", rim({ gridfinityCompartmentsX: 3, gridfinityCompartmentsZ: 2 }), undefined],
    ["3x1 compartments, 4.2 mm divider height", rim({ gridfinityCompartmentsX: 3, gridfinityDividerHeight: 4.2 }), undefined],
    ["3x1 compartments, 3.95 mm divider height", rim({ gridfinityCompartmentsX: 3, gridfinityDividerHeight: 3.95 }), undefined],
    ["front notch 30x14.86", rim({ gridfinityOpenFront: true, gridfinityOpenings: [{ side: "front", width: 30, depth: 14.86 }] }), undefined],
    ["front notch 30x17.01", rim({ gridfinityOpenFront: true, gridfinityOpenings: [{ side: "front", width: 30, depth: 17.01 }] }), undefined],
    ["front notch 30x15.26", rim({ gridfinityOpenFront: true, gridfinityOpenings: [{ side: "front", width: 30, depth: 15.26 }] }), undefined],
    ["3x1 compartments, open front", rim({ gridfinityCompartmentsX: 3, gridfinityOpenFront: true }), undefined],
    ["back label shelf", rim({ gridfinityLabelBack: true }), undefined],
    ["back label shelf 20 mm wide, height 11.4 mm", rim({ gridfinityLabelBack: true, gridfinityLabelBackWidth: 20, height: 11.4 }), undefined],
    ["2x1 compartments with left label, height 11.4 mm", rim({ gridfinityCompartmentsX: 2, gridfinityCompartmentLabels: [{ column: 0, row: 0, side: "left" }], height: 11.4 }), undefined],
    ["back and left labels, open front", rim({ gridfinityLabelBack: true, gridfinityLabelLeft: true, gridfinityOpenFront: true }), undefined],
    ["3x2 compartments, left label, open front", rim({ gridfinityOpenFront: true, gridfinityCompartmentsX: 3, gridfinityCompartmentsZ: 2, gridfinityLabelLeft: true }), undefined],
    ["open left, 6 mm floor", rim({ gridfinityOpenLeft: true, gridfinityFloorHeight: 6 }), undefined],
    ["open front, 2.605 mm floor", rim({ gridfinityOpenFront: true, gridfinityFloorHeight: 2.605 }), undefined],
    ["open front, 4.745 mm floor", rim({ gridfinityOpenFront: true, gridfinityFloorHeight: 4.745 }), undefined],
    ["6 mm floor", rim({ gridfinityFloorHeight: 6 }), undefined],
    // A notch corner ending just off the foot's outer bend at 2.6 mm (Antigravity).
    ["front notch 30x18.8 with 1.39 mm rounded corner", rim({ gridfinityOpenFront: true, gridfinityOpenings: [{ side: "front", width: 30, depth: 18.8 }], gridfinityOpeningCorner: "round", gridfinityOpeningCornerSize: 1.39 }), undefined],
    ["front notch 30x18.8 with 1.39 mm chamfered corner", rim({ gridfinityOpenFront: true, gridfinityOpenings: [{ side: "front", width: 30, depth: 18.8 }], gridfinityOpeningCorner: "chamfer", gridfinityOpeningCornerSize: 1.39 }), undefined],
    // The smallest tray, its thickest wall: the mesh's polygon corners are 0.39 % of so small a body.
    ["smallest 10x10 tray with 1.4 mm wall", rim({ width: 10, depth: 10, gridfinityWallThickness: 1.4 }), 0.005],
  ];

  it.each(rimCases)("builds stacking-rim tray (%s) as one valid solid with the mesh's volume and box", (_name, part, tolerance) => {
    expectBuilt(part, tolerance);
  });

  // The rounding's last ring lies on the inner corners' centres, which would leave the cut's rings unmatched and the
  // mesh 2 to 8 % off.
  const raisedFloorCases: Array<[string, CadModifierGridfinityPart]> = [
    ["open left, 6 mm floor", rim({ gridfinityOpenLeft: true, gridfinityFloorHeight: 6 })],
    ["open front, 6 mm floor", rim({ gridfinityOpenFront: true, gridfinityFloorHeight: 6 })],
    ["open front and left, 8 mm floor", rim({ gridfinityOpenFront: true, gridfinityOpenLeft: true, gridfinityFloorHeight: 8 })],
    ["open front, 6 mm floor, 0.8 mm wall", rim({ gridfinityOpenFront: true, gridfinityFloorHeight: 6, gridfinityWallThickness: 0.8 })],
    ["open front, 6 mm floor, 1.4 mm wall", rim({ gridfinityOpenFront: true, gridfinityFloorHeight: 6, gridfinityWallThickness: 1.4 })],
    ["open front, 10 mm floor, 2x1 compartments", rim({ gridfinityOpenFront: true, gridfinityFloorHeight: 10, gridfinityCompartmentsX: 2 })],
    ["open front, 6 mm floor, 41.5x41.5", rim({ gridfinityOpenFront: true, gridfinityFloorHeight: 6, width: 41.5, depth: 41.5 })],
  ];

  it.each(raisedFloorCases)("draws an open side over a raised floor (%s) with the floor's rounding (Discussion #2766)", (_name, part) => {
    expectBuilt(part, 0.001);
  });

  it("stands in the lip of a tray of its size: it sinks 0.35 mm into it until the slopes meet, closed or open at the front", () => {
    const lower = gridfinityPartSolid(cad, rim());
    for (const upper of [gridfinityPartSolid(cad, rim()), gridfinityPartSolid(cad, rim({ gridfinityOpenFront: true })), gridfinityPartSolid(cad, rim({ gridfinityOpenFront: true, gridfinityCompartmentsX: 3, gridfinityCompartmentsZ: 2, gridfinityLabelLeft: true }))]) {
      expect(overlap(lower, cad.translate(upper, 0, 15.6 - 0.35, 0))).toBeLessThan(0.01);
      expect(overlap(lower, cad.translate(upper, 0, 15.6 - 0.5, 0))).toBeGreaterThan(1);
    }
    // On the lowest tray a side's shelf reaches down into the foot, and runs out to the open front over it.
    const low = gridfinityPartSolid(cad, rim({ height: 11.4 }));
    const shelved = gridfinityPartSolid(cad, rim({ height: 11.4, gridfinityOpenFront: true, gridfinityLabelLeft: true }));
    expect(overlap(low, cad.translate(shelved, 0, 7 - 0.35, 0))).toBeLessThan(0.01);
    expect(overlap(low, cad.translate(shelved, 0, 7 - 0.5, 0))).toBeGreaterThan(1);
  });

  it("stands in the lip of a bin of its size, 2 x 1 units, and the bin in its lip, as bins stack", () => {
    const tray = gridfinityPartSolid(cad, rim({ width: 83.5, depth: 41.5, height: 25.4 }));
    const box = gridfinityPartSolid(cad, bin());
    // Both are 21 mm to the lip's foot.
    for (const [lower, upper] of [[box, tray], [tray, box]]) {
      expect(overlap(lower, cad.translate(upper, 0, 21 - 0.35, 0))).toBeLessThan(0.01);
      expect(overlap(lower, cad.translate(upper, 0, 21 - 0.5, 0))).toBeGreaterThan(1);
    }
  });

  it("stands in a baseplate only at one unit's size, 41.5 x 41.5 mm, as a bin of one unit; larger, its one foot stands on the ridges", () => {
    const one = gridfinityPartSolid(cad, rim({ width: 41.5, depth: 41.5 }));
    const seated = cad.translate(one, 0, 0.25, 0);
    const socket = gridfinityPartSolid(cad, plate({ width: 42, depth: 42 }));
    expect(overlap(seated, socket)).toBeLessThan(0.01);
    expect(overlap(cad.translate(seated, 0.3, 0, 0), socket)).toBeGreaterThan(1);
    expect(overlap(cad.translate(gridfinityPartSolid(cad, rim({ width: 83.5, depth: 41.5 })), 0, 0.25, 0), gridfinityPartSolid(cad, plate({ width: 84, depth: 42 })))).toBeGreaterThan(1);
  });
});
