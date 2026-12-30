import { describe, expect, it } from "vitest";
import type { CadModifierGridfinityPart } from "@/lib/cadModifierTypes";
import { GRIDFINITY_LIP_HEIGHT } from "@/lib/gridfinityGeometry";
import { gridfinityPartSolid } from "@/lib/gridfinitySolid";
import { cad, bin, material } from "./helpers/gridfinityHarness";

/*
 * Gridfinity bins with dividers: hazard edge cases.
 * Split from cadGridfinityDividers.e2e.ts so CI runs the three describe blocks in parallel.
 */

describe("exact Gridfinity bins with dividers, one of each hazard", () => {
  /** One valid solid without edges under 0.01 mm (a sphere's pole is an edge of no length in any exact body). */
  const expectClean = (part: CadModifierGridfinityPart) => {
    const context = JSON.stringify(part);
    const solid = gridfinityPartSolid(cad, part);
    expect(cad.isValid(solid), context).toBe(true);
    expect(cad.isSolid(solid) ? 1 : cad.getSubShapes(solid, "solid").length, context).toBe(1);
    expect(cad.getSubShapes(solid, "edge").filter((edge) => cad.getLength(edge) > 1e-9 && cad.getLength(edge) < 0.01), context).toHaveLength(0);
    return solid;
  };
  const divided = (extra: Partial<CadModifierGridfinityPart> = {}) => bin({ gridfinityCompartmentsX: 3, gridfinityCompartmentsZ: 2, ...extra });
  /** A bin of 3 x 2 x 4 units. */
  const big = { width: 125.5, depth: 83.5, height: 28 + GRIDFINITY_LIP_HEIGHT };

  it("builds 6 x 6 compartments in a bin of 3 x 2 x 4 units with a front scoop and a label in each", () => {
    const labels = Array.from({ length: 36 }, (_, i) => ({ column: i % 6, row: Math.floor(i / 6), side: "back" as const, length: 50 }));
    expectClean(bin({ ...big, gridfinityScoopFront: true, gridfinityScoopRadius: 10.2, gridfinityCompartmentsX: 6, gridfinityCompartmentsZ: 6, gridfinityCompartmentLabels: labels }));
  });

  it("builds label ends 0.005 mm from the compartment's corner rounding and from where its end piece's edge would meet it, round and chamfered", () => {
    // The middle compartment's rounding starts at 10.4 from its middle: an end there at 20.8 / 26.4 of the side, an end
    // piece's edge there with the end at 8.4 (start, 21.6 / 26.4). Unsnapped, 0.005 mm off left edges under 0.01 mm.
    for (const corner of ["round", "chamfer"] as const) {
      expectClean(divided({ gridfinityLabelCorner: corner, gridfinityCompartmentLabels: [{ column: 1, row: 0, side: "back", length: (20.81 / 26.4) * 100 }] }));
      expectClean(divided({ gridfinityLabelCorner: corner, gridfinityCompartmentLabels: [{ column: 1, row: 0, side: "back", length: (21.605 / 26.4) * 100, align: "start" }] }));
    }
  });

  it("builds every corner size with full, half and part labels in every compartment, round and chamfered", () => {
    // Width 8: at the widest, 12.7 with a 0.5 mm corner, the shelf's underside crosses the scoop
    // 0.014 mm from the end piece's edge, which leaves edges of 0.0002 mm, as a 1.92.2 wall shelf of that width does.
    const labels = [
      { column: 0, row: 0, side: "back" as const },
      { column: 1, row: 0, side: "front" as const, length: 50 },
      { column: 2, row: 0, side: "left" as const, length: 30, align: "start" as const },
      { column: 0, row: 1, side: "right" as const, length: 50 },
      { column: 1, row: 1, side: "back" as const, length: 30, align: "start" as const },
      { column: 2, row: 1, side: "right" as const },
    ];
    for (const [size, corner] of [[0.5, "round"], [2, "chamfer"], [5, "round"], [10, "chamfer"]] as const) {
      expectClean(divided({ gridfinityLabelCornerSize: size, gridfinityLabelCorner: corner, gridfinityCompartmentLabels: labels.map((label) => ({ ...label, width: 8 })), gridfinityScoopFront: true }));
    }
  });

  it("builds labels on 6 mm compartments, the shortest of 4 mm built and 10 % of 6 mm left out", () => {
    // The back row 6 mm deep: no back label fits, a left one along 6 mm does; 70 % of it is 4.2 mm, 10 % only 0.6.
    for (const length of [100, 70, 10]) expectClean(divided({ gridfinityDividerPositionsZ: [6.6], gridfinityCompartmentLabels: [{ column: 1, row: 0, side: "left", length }] }));
  });

  it("builds bins with dividers with magnets, on the half-size grid, on a raised floor, 2 units high and without the lip", () => {
    for (const part of [
      divided({ gridfinityMagnets: true, gridfinityScoopFront: true, gridfinityCompartmentLabels: [{ column: 0, row: 0, side: "back" }] }),
      bin({ gridfinityHalfGrid: true, width: 20.5, depth: 20.5, gridfinityCompartmentsX: 2, gridfinityCompartmentsZ: 2, gridfinityScoopFront: true }),
      divided({ gridfinityFloorHeight: 10, gridfinityScoopFront: true, gridfinityCompartmentLabels: [{ column: 1, row: 1, side: "back", width: 6 }] }),
      divided({ height: 14, gridfinityLip: false, gridfinityScoopFront: true }),
      divided({ gridfinityLip: false, height: 21, gridfinityScoopFront: true, gridfinityCompartmentLabels: [{ column: 2, row: 1, side: "right", length: 50 }] }),
    ]) expectClean(part);
  });

  it("builds scoops on all four walls of every compartment, and on the back and the right without the lip", () => {
    expectClean(divided({ gridfinityScoopFront: true, gridfinityScoopBack: true, gridfinityScoopLeft: true, gridfinityScoopRight: true }));
    expectClean(divided({ gridfinityLip: false, height: 21, gridfinityScoopBack: true, gridfinityScoopRight: true }));
  });

  it("builds facing scoops in rows 6, 7.5 and 9 mm deep, leaving them out of the first two", () => {
    for (const row of [6, 7.5, 9]) {
      const solid = expectClean(bin({ gridfinityCompartmentsZ: 2, gridfinityDividerPositionsZ: [row + 0.6], gridfinityScoopFront: true, gridfinityScoopBack: true }));
      // 1.5 mm from the divider the back row is filled to 6.44 by the 3.5 mm scoop, to only 6.20 by the floor's rounding.
      const z = -19.8 + row - 1.5;
      if (row === 9) expect(material(solid, 0, z, 6, 6.44)).toBeCloseTo(0.09 * 0.44, 3);
      else expect(material(solid, 0, z, 6.4, 12)).toBe(0);
    }
  });

  it("builds adjacent scoops in a square compartment 6 mm wide, at 3.5 mm with the lip and at the bin's largest radius without", () => {
    for (const [lip, radius] of [[{}, 3.5], [{ gridfinityLip: false, height: 21 }, 14.55]] as const) {
      expectClean(bin({ ...lip, gridfinityCompartmentsX: 2, gridfinityCompartmentsZ: 2, gridfinityDividerPositionsX: [6.6], gridfinityDividerPositionsZ: [6.6], gridfinityScoopFront: true, gridfinityScoopLeft: true, gridfinityScoopRadius: radius }));
    }
  });
});
