import { describe, expect, it } from "vitest";
import { GRIDFINITY_LIP_HEIGHT, gridfinityLabelOutsidePieces, gridfinityLabelWedgePatch, gridfinityPlan } from "@/lib/gridfinityGeometry";
import { gridfinityPartSolid } from "@/lib/gridfinitySolid";
import type { CadModifierGridfinityPart } from "@/lib/cadModifierTypes";
import { bin, cad, meshBounds, meshVolume } from "./helpers/gridfinityHarness";

/*
 * Wall labels of their own length and width, and on trays (Discussion #2509), in the exact body: the pockets cut and the
 * wedges joined as the mesh has them, a tray's wedges standing down to its underside or its rim foot, the part set off in
 * its box by the wedges' reach.
 */

/** A bin or tray with wall labels set, its box grown by the wedges' reach as the panel writes it. */
function labelled(part: CadModifierGridfinityPart, labels: Partial<CadModifierGridfinityPart>): CadModifierGridfinityPart {
  const patch = gridfinityLabelWedgePatch(part, labels);
  return { ...part, ...labels, width: patch.width, depth: patch.depth };
}

const tray = (extra: Partial<CadModifierGridfinityPart> = {}): CadModifierGridfinityPart => ({ width: 120, depth: 80, height: 30, gridfinityType: "tray", gridfinityLip: false, gridfinityMagnets: false, ...extra });

describe("exact Gridfinity bodies with wall labels of their own size and on trays", () => {
  const cases: Array<[string, CadModifierGridfinityPart]> = [
    ["tray: front pocket 60 x 20, right wedge 40 x 12 at 45°", labelled(tray(), { gridfinityLabelOutsideFront: "wall", gridfinityLabelOutsideLengthFront: 60, gridfinityLabelOutsideWidthFront: 20, gridfinityLabelOutsideRight: "wedge", gridfinityLabelOutsideLengthRight: 40, gridfinityLabelOutsideWidthRight: 12 })],
    ["tray: default pocket and wedge on all four walls", labelled(tray(), { gridfinityLabelOutsideBack: "wall", gridfinityLabelOutsideFront: "wedge", gridfinityLabelOutsideLeft: "wall", gridfinityLabelOutsideRight: "wedge" })],
    ["tray: wedges at 30° and 60° with a pull", labelled(tray({ gridfinityLabelWedgeAngle: 30 }), { gridfinityLabelOutsideFront: "wedge", gridfinityLabelWedgePullFront: 2 })],
    ["tray 60° with a pull", labelled(tray({ gridfinityLabelWedgeAngle: 60 }), { gridfinityLabelOutsideFront: "wedge", gridfinityLabelWedgePullFront: 1.3 })],
    ["tray with the rim, 40 mm: right wedge 40 x 12, front pocket", labelled(tray({ height: 40, gridfinityTrayRim: true }), { gridfinityLabelOutsideFront: "wall", gridfinityLabelOutsideRight: "wedge", gridfinityLabelOutsideLengthRight: 40, gridfinityLabelOutsideWidthRight: 12 })],
    ["tray with the rim, 25.4 mm: back pocket, its wall thickened inside the hollow foot", labelled(tray({ height: 25.4, gridfinityTrayRim: true }), { gridfinityLabelOutsideBack: "wall" })],
    ["tray: label shelf and swappable slot beside a pocket", labelled(tray({ gridfinityLabelBack: true, gridfinityLabelSwap: true }), { gridfinityLabelOutsideFront: "wall", gridfinityLabelOutsideWidthFront: 25 })],
    ["bin 2 x 1 x 4: front pocket 70 x 22", labelled(bin({ height: 28 + GRIDFINITY_LIP_HEIGHT }), { gridfinityLabelOutsideFront: "wall", gridfinityLabelOutsideLengthFront: 70, gridfinityLabelOutsideWidthFront: 22 })],
    ["bin 2 x 1 x 3: wedge 72.8 x 12 at full length, pocket on the left", labelled(bin(), { gridfinityLabelOutsideFront: "wedge", gridfinityLabelOutsideLengthFront: 200, gridfinityLabelOutsideWidthFront: 12, gridfinityLabelOutsideLeft: "wall", gridfinityLabelOutsideWidthLeft: 10 })],
  ];

  it.each(cases)("builds %s as one valid solid with the mesh's volume and box", (_name, part) => {
    const context = JSON.stringify(part);
    const pieces = gridfinityLabelOutsidePieces(part);
    expect((pieces?.pockets.length ?? 0) + (pieces?.labelWedges.length ?? 0), context).toBeGreaterThan(0);
    const solid = gridfinityPartSolid(cad, part);
    expect(cad.isValid(solid), context).toBe(true);
    expect(cad.isSolid(solid) ? 1 : cad.getSubShapes(solid, "solid").length, context).toBe(1);
    const exact = Math.abs(cad.getVolume(solid));
    expect(Math.abs(exact - meshVolume(part)) / exact, context).toBeLessThan(0.002);
    const { offset } = gridfinityPlan(part);
    const box = cad.getBoundingBox(solid);
    const { min, max } = meshBounds(part);
    [box.xmin - min[0] - offset.x, box.ymin - min[1], box.zmin - min[2] - offset.z, box.xmax - max[0] - offset.x, box.ymax - max[1], box.zmax - max[2] - offset.z].forEach((d) => expect(Math.abs(d), context).toBeLessThan(0.01));
    expect(cad.getSubShapes(solid, "edge").filter((edge) => cad.getLength(edge) > 1e-9 && cad.getLength(edge) < 0.01), context).toHaveLength(0);
  }, 120_000);
});
