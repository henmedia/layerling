import { describe, expect, it } from "vitest";
import { GRIDFINITY_LIP_HEIGHT, gridfinityLabelOutsidePieces, gridfinityLabelWedgePatch, gridfinityOverhangPatch, gridfinityPlan } from "@/lib/gridfinityGeometry";
import { cadModifierGridfinityForShape } from "@/lib/cadProfileExtrusion";
import { gridfinityPartSolid } from "@/lib/gridfinitySolid";
import type { CadModifierGridfinityPart } from "@/lib/cadModifierTypes";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";
import { bin, cad, material, meshBounds, meshVolume } from "./helpers/gridfinityHarness";

/*
 * Labels on a wedge outside a bin's wall (Discussion #2509) in the exact body: the wedges joined and their channels cut
 * as the mesh has them, the bin set off in its box by the wedges' reach. The probes are for a bin of 2 x 1 x 3 units with
 * the front wedge at 45 degrees: its wall's outer face at z = 20.75 in the bin's own frame, the wedge's top at 25 mm, its
 * block 3.5 mm deep and its slope 10.31 mm long; the whole set 5.4 mm towards the back in the box, which is 10.8 mm deeper.
 */

/** A bin with wedges set, its box grown by their reach as the panel writes it. */
function wedged(fields: Partial<CadModifierGridfinityPart>, wedges: Partial<CadModifierGridfinityPart>): CadModifierGridfinityPart {
  const plain = bin(fields);
  const patch = gridfinityLabelWedgePatch(plain, wedges);
  return { ...plain, ...wedges, width: patch.width, depth: patch.depth };
}

/** One valid solid with the mesh's volume, and the mesh's box set off as the bin is in its box. */
function expectBuiltInBox(part: CadModifierGridfinityPart) {
  const context = JSON.stringify(part);
  const solid = gridfinityPartSolid(cad, part);
  expect(cad.isValid(solid), context).toBe(true);
  expect(cad.isSolid(solid) ? 1 : cad.getSubShapes(solid, "solid").length, context).toBe(1);
  const exact = Math.abs(cad.getVolume(solid));
  expect(Math.abs(exact - meshVolume(part)) / exact, context).toBeLessThan(0.002);
  const { offset, box: planned } = gridfinityPlan(part);
  const box = cad.getBoundingBox(solid);
  const { min, max } = meshBounds(part);
  [box.xmin - min[0] - offset.x, box.ymin - min[1], box.zmin - min[2] - offset.z, box.xmax - max[0] - offset.x, box.ymax - max[1], box.zmax - max[2] - offset.z].forEach((d) => expect(Math.abs(d), context).toBeLessThan(0.01));
  // Within the box, which it fills on the wedges' sides.
  expect(box.zmin, context).toBeGreaterThan(-planned.depth / 2 - 0.01);
  expect(box.zmax, context).toBeLessThan(planned.depth / 2 + 0.01);
  expect(cad.getSubShapes(solid, "edge").filter((edge) => cad.getLength(edge) > 1e-9 && cad.getLength(edge) < 0.01), context).toHaveLength(0);
  return solid;
}

describe("exact Gridfinity bodies with labels on wedges", () => {
  const wedgeCases: Array<[string, CadModifierGridfinityPart]> = [
    ...[30, 35, 40, 45, 50, 55, 60].map((angle): [string, CadModifierGridfinityPart] => [
      `front wedge ${angle}°`,
      wedged({}, { gridfinityLabelOutsideFront: "wedge", gridfinityLabelWedgeAngle: angle }),
    ]),
    // The pull stands on the slope below the stop up to 50 degrees and roofs the channel's end from 55; 0.4 mm high its
    // top meets the slope, and 1.3 mm high at 55 and 60 degrees it meets it just past the stop, its roof running on.
    ...[30, 35, 40, 45, 50, 55, 60].flatMap((angle) =>
      [0.4, 1.3, 2].map((pull): [string, CadModifierGridfinityPart] => [
        `front wedge ${angle}° with pull ${pull} mm`,
        wedged({}, { gridfinityLabelOutsideFront: "wedge", gridfinityLabelWedgeAngle: angle, gridfinityLabelWedgePullFront: pull }),
      ]),
    ),
    ["four-sided wedges with left/right pulls", wedged({ width: 83.5, depth: 83.5 }, { gridfinityLabelOutsideBack: "wedge", gridfinityLabelOutsideFront: "wedge", gridfinityLabelOutsideLeft: "wedge", gridfinityLabelOutsideRight: "wedge", gridfinityLabelWedgePullLeft: 2, gridfinityLabelWedgePullRight: 0.7 })],
    // A pocket in one wall and a wedge on another.
    ["wall pocket back and wedge front", wedged({ gridfinityLabelOutsideBack: "wall" }, { gridfinityLabelOutsideFront: "wedge" })],
    ["height 28 mm without lip", wedged({ height: 28 }, { gridfinityLabelOutsideFront: "wedge" })],
    ["height 28 mm + lip with 1 mm lip chamfer", wedged({ height: 28 + GRIDFINITY_LIP_HEIGHT, gridfinityLipChamfer: 1 }, { gridfinityLabelOutsideFront: "wedge" })],
    ["height 42 mm + lip", wedged({ height: 42 + GRIDFINITY_LIP_HEIGHT }, { gridfinityLabelOutsideFront: "wedge" })],
    // A solid bin, a label shelf on the same wall, and an overhang on another side.
    ["solid bin with front wedge", wedged({ width: 41.5, gridfinityWallThickness: 20.5 }, { gridfinityLabelOutsideFront: "wedge" })],
    ["swappable front label shelf with front wedge", wedged({ gridfinityLabelFront: true, gridfinityLabelFrontText: "M3", gridfinityLabelSwap: true }, { gridfinityLabelOutsideFront: "wedge" })],
    ["hollow back overhang with front wedge", wedged({ gridfinityOverhangBack: 10 }, { gridfinityLabelOutsideFront: "wedge" })],
    ["solid back overhang with front wedge", wedged({ gridfinityOverhangBack: 10, gridfinityOverhangSolid: true }, { gridfinityLabelOutsideFront: "wedge" })],
    ["magnets, front scoop, 2 mm wall with front wedge", wedged({ gridfinityMagnets: true, gridfinityScoopFront: true, gridfinityWallThickness: 2 }, { gridfinityLabelOutsideFront: "wedge" })],
  ];

  it.each(wedgeCases)("joins the wedges and cuts their channels (%s) as one valid solid with the mesh's volume and box", (_name, part) => {
    expect(gridfinityLabelOutsidePieces(part)?.labelWedges.length, JSON.stringify(part)).toBeGreaterThan(0);
    expectBuiltInBox(part);
  });

  // Antigravity on #2767: on a short wall the lowest pull is under 1 mm³, which was taken for one the kernel lost.
  it("joins the small pull of a short wall", () => {
    for (const corner of [0, 2, 3.5]) {
      // Valid is what is asked here: at a corner radius of 3.5 two edges under 0.01 mm remain.
      expect(cad.isValid(gridfinityPartSolid(cad, wedged({ width: 20.5, gridfinityHalfGrid: true, gridfinityBinCornerRadius: corner }, { gridfinityLabelOutsideFront: "wedge", gridfinityLabelWedgeAngle: 60, gridfinityLabelWedgePullFront: 0.4 }))), `${corner}`).toBe(true);
    }
  });

  it("builds a bin whose wedges' sides are switched open on its own units, without their room", () => {
    const plain = { id: "g", name: "bin", kind: "gridfinity", x: 0, z: 0, elevation: 0, size: 41.5, rotation: 0, color: "#4f7fa8", ...bin({ width: 41.5 }) } as WorkplaneShape;
    for (const angle of [30, 45, 60]) {
      const sides = gridfinityLabelWedgePatch(plain, { gridfinityLabelOutsideLeft: "wedge", gridfinityLabelOutsideRight: "wedge", gridfinityLabelWedgeAngle: angle });
      const wide = { ...plain, ...sides.fields, width: sides.width };
      const opened = gridfinityLabelWedgePatch(wide, { gridfinityOpenLeft: true, gridfinityOpenRight: true });
      const part = cadModifierGridfinityForShape(canonicalizeShape({ ...wide, ...opened.fields, width: opened.width }))!;
      const box = cad.getBoundingBox(gridfinityPartSolid(cad, part));
      expect(box.xmin, `${angle}`).toBeCloseTo(-20.75, 2);
      expect(box.xmax, `${angle}`).toBeCloseTo(20.75, 2);
    }
  });

  const overhangWedgeCases: Array<[string, Partial<CadModifierGridfinityPart>, number]> = ([
    ["0.1 mm lip chamfer", { gridfinityLipChamfer: 0.1 }],
    ["height 28 mm + lip, 1 mm lip chamfer", { height: 28 + GRIDFINITY_LIP_HEIGHT, gridfinityLipChamfer: 1 }],
  ] as Array<[string, Partial<CadModifierGridfinityPart>]>).flatMap(([name, fields]) =>
    [0, 2].map((pull): [string, Partial<CadModifierGridfinityPart>, number] => [`${name}, pull ${pull} mm`, fields, pull]),
  );

  it.each(overhangWedgeCases)("keeps the wedge beside a solid overhang trimmed under the lip's chamfer (%s)", (_name, fields, pull) => {
    const part = wedged({ ...fields, gridfinityOverhangBack: 10, gridfinityOverhangSolid: true }, { gridfinityLabelOutsideFront: "wedge", gridfinityLabelWedgePullFront: pull });
    const context = JSON.stringify(part);
    const solid = expectBuiltInBox(part);
    // The wedge's foot reaches the box's front, to the 0.01 mm its reach is rounded up to.
    const { depth } = gridfinityPlan(part).box;
    expect(cad.getBoundingBox(solid).zmax, context).toBeGreaterThan(depth / 2 - 0.02);
  });

  it("cuts a wedge in front of a chamfered overhang along the slope as the mesh does, its whole reach", () => {
    // A 1-unit bin grown 30 mm to the left, the slope 7.67 mm high 12 mm left of the middle (gridfinityLabelWedge.test.ts).
    const overhung = gridfinityOverhangPatch(bin({ width: 41.5, gridfinityOverhangChamfer: 30 }), { left: 30 });
    const part = wedged({ ...overhung.fields, width: overhung.width, gridfinityOverhangChamfer: 30 }, { gridfinityLabelOutsideFront: "wedge" });
    const solid = expectBuiltInBox(part);
    const { offset } = gridfinityPlan(part);
    for (const z of [21.25, 22.25]) {
      expect(material(solid, -12 + offset.x, z + offset.z, 7.77, 7.97), `${z}`).toBeCloseTo(0.018, 4);
      expect(material(solid, -12 + offset.x, z + offset.z, 7.37, 7.57), `${z}`).toBeLessThan(1e-6);
    }
  });

  it("roofs the channel's end under a steep wedge's pull at least 0.4 mm up the slope, not in a sliver, low or high", () => {
    for (const [angle, pull] of [[55, 1.3], [55, 2], [60, 1.3], [60, 2]]) {
      const part = wedged({}, { gridfinityLabelOutsideFront: "wedge", gridfinityLabelWedgeAngle: angle, gridfinityLabelWedgePullFront: pull });
      const { channel } = gridfinityLabelOutsidePieces(part)!.labelWedges[0];
      const { offset } = gridfinityPlan(part);
      const solid = gridfinityPartSolid(cad, part);
      // 0.2 mm up the slope from the stop and 0.3 mm in from the face, in the middle of the window.
      const point = [0, 1, 2].map((k) => channel.origin[k] + channel.down[k] * (channel.length - 0.2) - channel.out[k] * 0.3);
      expect(material(solid, point[0] + offset.x, point[2] + offset.z, point[1] - 0.15, point[1] + 0.15), `${angle} ${pull}`).toBeGreaterThan(0.026);
    }
  });

  it("leaves the channel empty down to its stop and the lips standing over the label's ends", () => {
    const part = wedged({}, { gridfinityLabelOutsideFront: "wedge" });
    const solid = gridfinityPartSolid(cad, part);
    const { offset } = gridfinityPlan(part);
    const r = Math.PI / 4;
    /** A point of the slope in the box: u down it from its top edge, t out of its face. */
    const at = (u: number, t: number) => ({ z: 20.75 + 3.5 + u * Math.cos(r) + t * Math.sin(r) + offset.z, y: 25 - u * Math.sin(r) + t * Math.cos(r) });
    // A 0.3 mm column at a point, 0.3 mm high.
    const probe = (x: number, u: number, t: number) => {
      const { y, z } = at(u, t);
      return material(solid, x, z, y - 0.15, y + 0.15);
    };
    for (let u = 0.5; u < 8.5; u += 1) {
      expect(probe(0, u, -1.3)).toBeLessThan(1e-6);
      expect(probe(14.6, u, -1.3)).toBeLessThan(1e-6);
    }
    // The stop under the label's lower end, the lip over its ends and the wedge behind the channel's floor.
    expect(probe(0, 9.6, -1.3)).toBeCloseTo(0.027, 4);
    expect(probe(15, 5, -0.3)).toBeCloseTo(0.027, 4);
    expect(probe(0, 5, -2.3)).toBeCloseTo(0.027, 4);
    // The window between the lips is open to the face.
    expect(probe(0, 5, -0.3)).toBeLessThan(1e-6);
  });
});
