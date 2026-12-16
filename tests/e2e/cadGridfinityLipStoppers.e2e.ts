import { describe, expect, it } from "vitest";
import { GRIDFINITY_LIP_HEIGHT, gridfinityLipStoppers, gridfinityPlan } from "@/lib/gridfinityGeometry";
import { gridfinityPartSolid } from "@/lib/gridfinitySolid";
import { bin, cad, expectBuilt, material, meshVolume } from "./helpers/gridfinityHarness";

/*
 * Lip stoppers (Discussion #2724) in the exact body: fused before the lip's chamfer is cut, as the mesh has them. The
 * probes are for a bin of 2 x 1 x 3 units: its back wall's outer face at z = -20.75, the stopper at x = 0 from the lip's
 * lower slope at 2.55 mm from the outer face up to 0.3 mm under the lip's top at 25.4 mm, or 0.1 mm under the inner edge
 * of its chamfer where that is lower (gridfinityLipStoppers.test.ts).
 */

describe("exact Gridfinity bodies with lip stoppers", () => {
  it("joins the stoppers as one valid solid with the mesh's volume and box", () => {
    for (const part of [
      bin({ gridfinityLipStoppers: true }),
      bin({ gridfinityLipStoppers: true, width: 83.5, depth: 83.5, gridfinityMagnets: true }),
      // Each wall's first stopper is built and moved along it to the others' lines.
      bin({ gridfinityLipStoppers: true, width: 125.5, depth: 125.5, height: 42 + GRIDFINITY_LIP_HEIGHT }),
      bin({ gridfinityLipStoppers: true, width: 62.5, depth: 41.5, gridfinityHalfGrid: true }),
      // The chamfer is cut after them; their top stays under it.
      ...[0.1, 0.25, 0.5, 0.75, 1].map((chamfer) => bin({ gridfinityLipStoppers: true, gridfinityLipChamfer: chamfer })),
      // A thick wall stops at a ledge under the lip, a solid bin's walls meet, a low bin has no straight wall inside.
      bin({ gridfinityLipStoppers: true, gridfinityWallThickness: 2 }),
      bin({ gridfinityLipStoppers: true, width: 83.5, depth: 41.5, gridfinityWallThickness: 20.5 }),
      bin({ gridfinityLipStoppers: true, height: 7 + GRIDFINITY_LIP_HEIGHT }),
      bin({ gridfinityLipStoppers: true, gridfinityFloorHeight: 20 }),
      // Beside a partial opening, a label pocket on another wall, shelves and dividers; beside a wedge in its own test.
      bin({ gridfinityLipStoppers: true, width: 125.5, gridfinityOpenFront: true, gridfinityOpenings: [{ side: "front", width: 20, depth: 10 }] }),
      // Its top corners rounded or chamfered, which reach further along the lip than the opening.
      ...[{ gridfinityOpeningCornerSize: 10 }, { gridfinityOpeningCornerSize: 5, gridfinityOpeningCorner: "chamfer" as const }, { gridfinityOpeningCornerSize: 2 }].map((corner) => bin({ gridfinityLipStoppers: true, width: 125.5, gridfinityOpenFront: true, gridfinityOpenings: [{ side: "front", width: 30, depth: 10 }], ...corner })),
      bin({ gridfinityLipStoppers: true, width: 125.5, gridfinityLabelOutsideBack: "wall" }),
      bin({ gridfinityLipStoppers: true, gridfinityLabelBack: true, gridfinityCompartmentsX: 2, gridfinityScoopFront: true }),
      bin({ gridfinityLipStoppers: true, gridfinityOpenLeft: true }),
      // An overhang: on the other sides, and on its own with the lip kept on the grid.
      bin({ gridfinityLipStoppers: true, width: 83.5, depth: 83.5 + 10.25, gridfinityOverhangFront: 10 }),
      bin({ gridfinityLipStoppers: true, width: 83.5, depth: 83.5 + 10.25, gridfinityOverhangFront: 10, gridfinityOverhangSolid: true, gridfinityLipChamfer: 0.5 }),
      bin({ gridfinityLipStoppers: true, width: 83.5, depth: 83.5 + 10.25, gridfinityOverhangFront: 10, gridfinityOverhangLipOnGrid: true }),
    ]) {
      expect(gridfinityLipStoppers(part)?.stoppers.length, JSON.stringify(part)).toBeGreaterThan(0);
      expectBuilt(part);
    }
  });

  it("joins them beside a wedge, the bin set off in its box by the wedge's reach", () => {
    // The box grown by the wedge's reach, 10.8 mm at 45 degrees, as the panel writes it.
    const part = bin({ gridfinityLipStoppers: true, gridfinityLabelOutsideBack: "wedge", depth: 41.5 + 10.8 });
    expect(gridfinityLipStoppers(part)?.stoppers.length).toBe(2);
    const solid = gridfinityPartSolid(cad, part);
    expect(cad.isValid(solid)).toBe(true);
    expect(cad.isSolid(solid) ? 1 : cad.getSubShapes(solid, "solid").length).toBe(1);
    const exact = Math.abs(cad.getVolume(solid));
    expect(Math.abs(exact - meshVolume(part)) / exact).toBeLessThan(0.002);
    const { offset } = gridfinityPlan(part);
    expect(material(solid, offset.x, offset.z - 20.75 + 2.3, 24, 24.3)).toBeCloseTo(0.027, 4);
    expect(material(solid, offset.x, offset.z + 20.75 - 2.3, 24, 24.3)).toBeCloseTo(0.027, 4);
  });

  it("stands where the mesh has it, and nowhere else along the wall", () => {
    const solid = gridfinityPartSolid(cad, bin({ gridfinityLipStoppers: true }));
    const plain = gridfinityPartSolid(cad, bin());
    // A 0.3 mm column 2.3 mm in from the back wall at x = 0, from 3 to 3.3 mm over the lip's base: the lip's face is at 1.4 mm.
    expect(material(solid, 0, -20.75 + 2.3, 24, 24.3)).toBeCloseTo(0.027, 4);
    expect(material(plain, 0, -20.75 + 2.3, 24, 24.3)).toBeLessThan(1e-6);
    expect(material(solid, 10, -20.75 + 2.3, 24, 24.3)).toBeLessThan(1e-6);
    // Its inner face at 2.55 mm, its top 0.3 mm under the lip's.
    expect(material(solid, 0, -20.75 + 2.75, 22, 24)).toBeLessThan(1e-6);
    expect(material(solid, 0, -20.75 + 2, 25.12, 25.3)).toBeLessThan(1e-6);
    expect(material(solid, 0, -20.75 + 2, 24.8, 25.08)).toBeGreaterThan(0.02);
  });

  it("leaves room for the feet of a bin stacked on it", () => {
    // On 2 x 2 units, 2 mm along the back wall from the stopper's middle and 2.3 mm in, 3.3 to 3.6 mm over the lip's base:
    // inside the stopper's outline, and inside the foot of the cell beside it, whose rounded corner is 2.95 mm there.
    const solid = gridfinityPartSolid(cad, bin({ gridfinityLipStoppers: true, width: 83.5, depth: 83.5 }));
    expect(material(solid, 0, -41.75 + 2.3, 24.3, 24.6)).toBeCloseTo(0.027, 4);
    expect(material(solid, 2, -41.75 + 2.3, 24.3, 24.6)).toBeLessThan(1e-6);
    expect(material(solid, -2, -41.75 + 2.3, 24.3, 24.6)).toBeLessThan(1e-6);
  });

  it("builds none where an opening's top corner reaches within 3 mm of a line", () => {
    const solid = gridfinityPartSolid(cad, bin({ gridfinityLipStoppers: true, width: 125.5, gridfinityOpenFront: true, gridfinityOpenings: [{ side: "front", width: 30, depth: 10 }], gridfinityOpeningCornerSize: 10 }));
    expect(material(solid, -21, -20.75 + 2.3, 24, 24.3)).toBeCloseTo(0.027, 4);
    expect(material(solid, 21, 20.75 - 2.3, 24, 24.3)).toBeLessThan(1e-6);
    expect(material(solid, -21, 20.75 - 2.3, 24, 24.3)).toBeLessThan(1e-6);
  });
});
