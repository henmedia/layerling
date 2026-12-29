import { describe, expect, it } from "vitest";
import {
  GRIDFINITY_LIP_HEIGHT,
  gridfinityLabelOutsideMaxLength,
  gridfinityLabelOutsideMaxWidth,
  gridfinityLabelWedgePatch,
  gridfinityPlan,
} from "@/lib/gridfinityGeometry";
import { gridfinityPartSolid } from "@/lib/gridfinitySolid";
import type { CadModifierGridfinityPart } from "@/lib/cadModifierTypes";
import { cad, meshBounds, meshVolume } from "./helpers/gridfinityHarness";

function labelled(part: CadModifierGridfinityPart, labels: Partial<CadModifierGridfinityPart>): CadModifierGridfinityPart {
  const patch = gridfinityLabelWedgePatch(part, labels);
  return { ...part, ...labels, width: patch.width, depth: patch.depth };
}

describe("GP43-04: Gridfinity wall labels at max width on uneven and half grids", () => {
  it("builds valid exact solids with no sub-0.01 mm sliver edges when a bin wedge meets the foot top within 0.01 mm", () => {
    const unevenBase: CadModifierGridfinityPart = {
      width: 41.5,
      depth: 4 * 42 - 0.5,
      height: 5 * 7 + GRIDFINITY_LIP_HEIGHT,
      gridfinityType: "bin",
      gridfinityLip: true,
      gridfinityMagnets: false,
      gridfinityLabelWedgeAngle: 30,
    };
    const unevenPlan = gridfinityPlan(unevenBase);
    const uneven = labelled(unevenBase, {
      gridfinityLabelOutsideLeft: "wedge",
      gridfinityLabelOutsideLengthLeft: gridfinityLabelOutsideMaxLength(unevenPlan, "left"),
      gridfinityLabelOutsideWidthLeft: gridfinityLabelOutsideMaxWidth({ ...unevenBase, gridfinityLabelOutsideLeft: "wedge" }, unevenPlan, "left"),
      gridfinityLabelOutsideBack: "wall",
      gridfinityLabelOutsideLengthBack: 10,
      gridfinityLabelOutsideWidthBack: 6,
    });

    const halfBase: CadModifierGridfinityPart = {
      width: 1.5 * 42 - 0.5,
      depth: 2.5 * 42 - 0.5,
      height: 5 * 7 + GRIDFINITY_LIP_HEIGHT,
      gridfinityType: "bin",
      gridfinityLip: true,
      gridfinityMagnets: false,
      gridfinityHalfGrid: true,
      gridfinityLabelWedgeAngle: 60,
    };
    const halfPlan = gridfinityPlan(halfBase);
    const half = labelled(halfBase, {
      gridfinityLabelOutsideFront: "wedge",
      gridfinityLabelOutsideLengthFront: gridfinityLabelOutsideMaxLength(halfPlan, "front"),
      gridfinityLabelOutsideWidthFront: gridfinityLabelOutsideMaxWidth({ ...halfBase, gridfinityLabelOutsideFront: "wedge" }, halfPlan, "front"),
      gridfinityLabelOutsideLeft: "wall",
      gridfinityLabelOutsideLengthLeft: gridfinityLabelOutsideMaxLength(halfPlan, "left"),
      gridfinityLabelOutsideWidthLeft: gridfinityLabelOutsideMaxWidth({ ...halfBase, gridfinityLabelOutsideLeft: "wall" }, halfPlan, "left"),
    });

    for (const part of [uneven, half]) {
      const solid = gridfinityPartSolid(cad, part);
      expect(cad.isValid(solid)).toBe(true);
      expect(cad.isSolid(solid) ? 1 : cad.getSubShapes(solid, "solid").length).toBe(1);
      const exact = Math.abs(cad.getVolume(solid));
      expect(Math.abs(exact - meshVolume(part)) / exact).toBeLessThan(0.002);
      const { offset } = gridfinityPlan(part);
      const box = cad.getBoundingBox(solid);
      const { min, max } = meshBounds(part);
      [
        box.xmin - min[0] - offset.x,
        box.ymin - min[1],
        box.zmin - min[2] - offset.z,
        box.xmax - max[0] - offset.x,
        box.ymax - max[1],
        box.zmax - max[2] - offset.z,
      ].forEach((d) => expect(Math.abs(d)).toBeLessThan(0.01));
      const slivers = cad.getSubShapes(solid, "edge").filter((edge) => {
        const len = cad.getLength(edge);
        return len > 1e-9 && len < 0.01;
      });
      expect(slivers).toHaveLength(0);
    }
  }, 120_000);
});
