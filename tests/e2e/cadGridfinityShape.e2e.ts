import { describe, expect, it } from "vitest";
import { GRIDFINITY_LIP_HEIGHT, gridfinityPlan } from "@/lib/gridfinityGeometry";
import { gridfinityPartSolid } from "@/lib/gridfinitySolid";
import { cad, bin, plate, meshVolume, meshBounds, overlap, material, expectBuilt } from "./helpers/gridfinityHarness";

/*
 * Gridfinity bins and baseplates as exact bodies, held to the mesh the editor
 * draws, and to each other: a bin stands in the baseplate and on another bin
 * without the two overlapping, and moved a little sideways it would.
 */

describe("exact Gridfinity bodies", () => {
  it("builds bins and baseplates up to a large plate of 16 x 16 units as one valid solid with the mesh's volume and box", () => {
    for (const part of [bin(), bin({ gridfinityLip: false }), bin({ gridfinityMagnets: true }), bin({ width: 41.5, depth: 41.5, height: 7 + GRIDFINITY_LIP_HEIGHT }), bin({ width: 125.5, depth: 125.5, height: 42 + GRIDFINITY_LIP_HEIGHT, gridfinityMagnets: true }), plate(), plate({ width: 126, depth: 126 }), plate({ width: 672, depth: 672, gridfinityLargePlate: true })]) {
      const solid = gridfinityPartSolid(cad, part);
      expect(cad.isValid(solid)).toBe(true);
      const exact = Math.abs(cad.getVolume(solid));
      // The mesh draws the arcs as polygons inside them, so it is a little smaller.
      expect(Math.abs(exact - meshVolume(part)) / exact).toBeLessThan(0.002);
      const box = cad.getBoundingBox(solid);
      const { min, max } = meshBounds(part);
      [box.xmin - min[0], box.ymin - min[1], box.zmin - min[2], box.xmax - max[0], box.ymax - max[1], box.zmax - max[2]].forEach((d) => expect(Math.abs(d)).toBeLessThan(0.01));
    }
  });

  it("builds Swallowtail plates on their floor with their pockets as one valid solid with the mesh's volume and box", () => {
    for (const part of [plate({ gridfinitySwallowtail: true }), plate({ width: 42, gridfinitySwallowtail: true }), plate({ width: 136, depth: 84, gridfinityPaddingRight: 10, gridfinitySwallowtail: true }), plate({ gridfinityCornerRadius: 0, gridfinitySwallowtail: true })]) expectBuilt(part);
  });

  it("builds a Swallowtail plate of 12 x 12 units, its 48 pockets in the same cut as its sockets", () => {
    expectBuilt(plate({ width: 504, depth: 504, gridfinityLargePlate: true, gridfinitySwallowtail: true }));
  });

  it("builds plates with magnet holes as one valid solid with the mesh's volume and box (Discussion #2236)", () => {
    const magnets = (fields: Record<string, unknown> = {}) => plate({ height: 8.6, gridfinityMagnets: true, ...fields });
    for (const part of [
      magnets({ width: 42, depth: 42 }),
      magnets(),
      magnets({ width: 126, depth: 84 }),
      magnets({ gridfinitySwallowtail: true }),
      magnets({ gridfinityClipNotches: true }),
      magnets({ width: 104, depth: 62, gridfinityPaddingBack: 10, gridfinityPaddingFront: 10, gridfinityPaddingLeft: 10, gridfinityPaddingRight: 10, gridfinityCornerRadius: 0 }),
      magnets({ width: 126, depth: 126, gridfinityPaddingBack: 21, gridfinityPaddingFront: 21, gridfinityPaddingLeft: 21, gridfinityPaddingRight: 21, gridfinityHalfCells: true }),
    ]) expectBuilt(part);
    // Each hole lies where the plan has it, as the mesh draws it, on a plate that is not the same front and back: open from
    // 1.3 mm up to the socket.
    const halfRow = magnets({ depth: 63, gridfinityPaddingBack: 21, gridfinityHalfCells: true });
    const solid = expectBuilt(halfRow);
    gridfinityPlan(halfRow).magnetHoles.forEach((hole) => expect(material(solid, hole.x, hole.z, 1.3, 3.5), `${hole.x} ${hole.z}`).toBeLessThan(1e-4));
    // 84 x 42 with arcs of 4 mm on the 3.6 mm floor, less 8 round holes of 6.5 x 2.4 mm.
    const added = Math.abs(cad.getVolume(gridfinityPartSolid(cad, magnets()))) - Math.abs(cad.getVolume(gridfinityPartSolid(cad, plate())));
    expect(added).toBeCloseTo((84 * 42 - (4 - Math.PI) * 16) * 3.6 - 8 * Math.PI * 3.25 ** 2 * 2.4, 1);
  });

  it("builds a plate of 16 x 16 units with its 1024 magnet holes in the same cut as its sockets", () => {
    expectBuilt(plate({ width: 672, depth: 672, height: 8.6, gridfinityLargePlate: true, gridfinityMagnets: true }));
  });

  it("seats a bin with magnets in a plate with magnets as in a plain one, 0.25 mm up on its floor", () => {
    const b = gridfinityPartSolid(cad, bin({ gridfinityMagnets: true }));
    const p = gridfinityPartSolid(cad, plate({ height: 8.6, gridfinityMagnets: true }));
    const seated = cad.translate(b, 0, 3.6 + 0.25, 0);
    expect(overlap(seated, p)).toBeLessThan(0.01);
    expect(overlap(cad.translate(seated, 0.3, 0, 0), p)).toBeGreaterThan(1);
  });
});
