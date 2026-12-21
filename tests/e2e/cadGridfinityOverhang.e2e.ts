import { describe, expect, it } from "vitest";
import { gridfinityPartSolid } from "@/lib/gridfinitySolid";
import { cad, bin, plate, material, overlap, expectBuilt } from "./helpers/gridfinityHarness";

/*
 * A bin's overhang as an exact body, held to the mesh the editor draws, and standing in a baseplate padded as much
 * on that side: the overhang rests on the padding and ends flush with the plate.
 */

/** 2 x 1 x 3 with the lip, overhung 19.75 mm on the right. */
const right = (extra: Parameters<typeof bin>[0] = {}) => bin({ width: 103.5, gridfinityOverhangRight: 19.75, ...extra });

describe("exact Gridfinity bins with an overhang", { timeout: 300_000 }, () => {
  const back = { depth: 82.75, height: 53.4, gridfinityHalfGrid: true, gridfinityOverhangBack: 41 };
  const overhangCases: Array<[string, ReturnType<typeof bin>]> = [
    ["hollow right overhang", right()],
    ["solid right overhang", right({ gridfinityOverhangSolid: true })],
    ["right overhang with lip on grid", right({ gridfinityOverhangLipOnGrid: true })],
    ["hollow right overhang, 20 mm chamfer", right({ height: 32.4, gridfinityOverhangChamfer: 20 })],
    ["solid right overhang, 20 mm chamfer", right({ gridfinityOverhangSolid: true, height: 32.4, gridfinityOverhangChamfer: 20 })],
    ["solid right overhang, max chamfer", right({ gridfinityOverhangSolid: true, gridfinityOverhangChamfer: 99 })],
    ["right overhang with lip on grid, max chamfer", right({ gridfinityOverhangLipOnGrid: true, gridfinityOverhangChamfer: 99 })],
    ["narrow right overhang, max chamfer and lip chamfer", bin({ width: 90.55, gridfinityOverhangRight: 6.8, gridfinityOverhangChamfer: 99, gridfinityLipChamfer: 1 })],
    ["half-grid solid back overhang 41 mm, lip and max chamfer", bin({ depth: 82.75, height: 53.4, gridfinityHalfGrid: true, gridfinityOverhangBack: 41, gridfinityOverhangSolid: true, gridfinityLipChamfer: 1, gridfinityOverhangChamfer: 99 })],
    ["solid right overhang with open right side", right({ gridfinityOverhangSolid: true, gridfinityOpenRight: true })],
    ["solid right overhang, 0.5 mm lip chamfer", right({ gridfinityOverhangSolid: true, gridfinityLipChamfer: 0.5 })],
    // The lip's chamfer run on round the overhang's outer edge; at the back, with a chamfer under it, low and to the top.
    ["solid right overhang, 1 mm lip chamfer", right({ gridfinityOverhangSolid: true, gridfinityLipChamfer: 1 })],
    ["half-grid solid back overhang 15.6 mm, 13.8 mm chamfer", bin({ depth: 57.35, height: 53.4, gridfinityHalfGrid: true, gridfinityOverhangBack: 15.6, gridfinityOverhangSolid: true, gridfinityLipChamfer: 1, gridfinityOverhangChamfer: 13.8 })],
    ["half-grid solid back overhang 15.6 mm, max chamfer", bin({ depth: 57.35, height: 53.4, gridfinityHalfGrid: true, gridfinityOverhangBack: 15.6, gridfinityOverhangSolid: true, gridfinityLipChamfer: 1, gridfinityOverhangChamfer: 99 })],
    // 41 mm at the back from the foot line: solid almost to the lip's top, and low, hollow and solid.
    ["half-grid solid back overhang 41 mm, max chamfer", bin({ ...back, gridfinityOverhangSolid: true, gridfinityOverhangChamfer: 99 })],
    ["half-grid hollow back overhang 41 mm, 5 mm chamfer", bin({ ...back, gridfinityOverhangChamfer: 5 })],
    ["half-grid solid back overhang 41 mm, 5 mm chamfer", bin({ ...back, gridfinityOverhangSolid: true, gridfinityOverhangChamfer: 5 })],
    ["solid left and right overhangs", bin({ width: 124, gridfinityOverhangLeft: 20, gridfinityOverhangRight: 20, gridfinityOverhangSolid: true })],
    // A steep chamfer, its skin lifted more than the floor is thick.
    ["steep chamfer lifting skin above floor", bin({ width: 90.55, gridfinityOverhangRight: 6.8, gridfinityOverhangChamfer: 13.8 })],
    // Three sides of different reach rising as high, each at its own angle.
    ["three chamfered overhangs of different reach", bin({ width: 104, depth: 57.35, gridfinityOverhangFront: 15.6, gridfinityOverhangLeft: 13.2, gridfinityOverhangRight: 6.8, gridfinityOverhangChamfer: 13.8 })],
    // Two sides of the same reach rising as high, meeting on the corner's diagonal.
    ["two equal chamfered overhangs meeting on diagonal", bin({ width: 102.5, depth: 60.5, height: 32.4, gridfinityOverhangRight: 18.75, gridfinityOverhangBack: 18.75, gridfinityOverhangChamfer: 10 })],
    // Two sides at a corner, each chamfered.
    ["two chamfered overhangs at a corner", bin({ width: 103.5, depth: 60.5, height: 32.4, gridfinityOverhangRight: 19.75, gridfinityOverhangBack: 18.75, gridfinityOverhangChamfer: 18 })],
  ];

  it.each(overhangCases)("builds overhang (%s) as one solid with the mesh's volume and box", (_name, part) => {
    expectBuilt(part);
  });

  const secondReviewCases: Array<[string, ReturnType<typeof bin>]> = [
    // Corners rounded less than 3.75 mm, the grid off the box's middle.
    ["1 mm corner radius, 5 mm right overhang", bin({ width: 88.75, gridfinityBinCornerRadius: 1, gridfinityOverhangRight: 5 })],
    ["1 mm corner radius, back 30 mm and left 2 mm overhang", bin({ width: 85.75, depth: 71.75, gridfinityBinCornerRadius: 1, gridfinityOverhangBack: 30, gridfinityOverhangLeft: 2 })],
    // A small overhang at the highest chamfer, and a solid overhang at the back of a bin without a lip.
    ["1 mm right overhang at max chamfer", bin({ width: 84.75, gridfinityOverhangRight: 1, gridfinityOverhangChamfer: 99 })],
    ["solid back overhang without lip", bin({ depth: 61.25, height: 21, gridfinityLip: false, gridfinityOverhangBack: 19.5, gridfinityOverhangSolid: true })],
  ];

  it.each(secondReviewCases)("builds second-review case (%s), matching the mesh", (_name, part) => {
    expectBuilt(part);
  });

  it("builds a solid chamfered overhang on an open side keeping its floor out to the outline", () => {
    // A solid, chamfered overhang on a side switched open keeps its floor over the slope, out to the outline.
    const open = bin({ width: 103.5, depth: 83.5, height: 46.4, gridfinityOpenRight: true, gridfinityOverhangRight: 19.75, gridfinityOverhangSolid: true, gridfinityOverhangChamfer: 10 });
    expectBuilt(open);
    const box = cad.getBoundingBox(gridfinityPartSolid(cad, open));
    expect(box.xmax - box.xmin).toBeCloseTo(103.5, 4);
  });

  const allSides = { gridfinityOverhangBack: 5, gridfinityOverhangFront: 5, gridfinityOverhangLeft: 5, gridfinityOverhangRight: 5 };
  const fourFaceEdgeCases: Array<[string, ReturnType<typeof bin>]> = [
    ["four-sided solid chamfered overhang with open right", bin({ width: 94, depth: 94, height: 46.4, ...allSides, gridfinityOverhangSolid: true, gridfinityOverhangChamfer: 10, gridfinityOpenRight: true })],
    ["square corners with solid right overhang", bin({ width: 103.5, gridfinityBinCornerRadius: 0, gridfinityOverhangRight: 19.75, gridfinityOverhangSolid: true })],
    ["square corners with lip-on-grid right overhang", bin({ width: 103.5, gridfinityBinCornerRadius: 0, gridfinityOverhangRight: 19.75, gridfinityOverhangLipOnGrid: true })],
    ["square corners with four-sided overhang and open right", bin({ width: 94, depth: 94, height: 46.4, ...allSides, gridfinityBinCornerRadius: 0, gridfinityOpenRight: true })],
  ];

  it.each(fourFaceEdgeCases)("builds four-face edge case (%s) as one solid matching the mesh (mlugo-apx, after #1542)", (_name, part) => {
    expectBuilt(part);
  });

  it("builds a chamfered overhang with compartments, a scoop and a shelf on the overhung wall", () => {
    expectBuilt(right({ height: 32.4, gridfinityOverhangChamfer: 20, gridfinityCompartmentsX: 3, gridfinityScoopRight: true, gridfinityLabelRight: true }));
  });

  it("stands in a baseplate padded as much on that side, resting on the padding and flush with the plate", () => {
    const padded = gridfinityPartSolid(cad, plate({ width: 103.75, gridfinityPaddingRight: 19.75 }));
    // The plate's cells are 9.875 mm left of its middle, the bin's 10: seated 0.25 mm up and 0.125 mm right.
    const seated = cad.translate(gridfinityPartSolid(cad, right()), 0.125, 0.25, 0);
    expect(overlap(seated, padded)).toBeLessThan(0.01);
    const box = cad.getBoundingBox(seated);
    expect(box.xmax).toBeCloseTo(cad.getBoundingBox(padded).xmax, 6);
    // Over the padding, the plate's top and the overhang's underside meet at 5 mm.
    expect(material(padded, 45, 0, 4.9, 5)).toBeGreaterThan(0.008);
    expect(material(seated, 45, 0, 5, 5.1)).toBeGreaterThan(0.008);
  });
});
