import { describe, expect, it } from "vitest";
import { gridfinityMagnetHole, gridfinityShapePatch } from "@/lib/gridfinityGeometry";
import { gridfinityPartSolid } from "@/lib/gridfinitySolid";
import { bin, cad, expectBuilt, material, plate } from "./helpers/gridfinityHarness";

/*
 * Magnets of other sizes (Discussion #2987) in the exact body: the holes as wide, deep and six-sided as in the mesh, in
 * bins and baseplates with every way a plate is built. A hole is 13 mm from its cell's middle both ways.
 */

const MAGNETS = [
  { gridfinityMagnetGap: 0.5 },
  { gridfinityMagnetDiameter: 5, gridfinityMagnetHeight: 3 },
  { gridfinityMagnetShape: "hex" as const },
  // Wider and taller than fits: as wide and, in a bin, as deep as it can be.
  { gridfinityMagnetDiameter: 12, gridfinityMagnetHeight: 10 },
  { gridfinityMagnetDiameter: 12, gridfinityMagnetHeight: 10, gridfinityMagnetShape: "hex" as const },
];
/** A plate as the panel writes it, its height following the hole. */
const magnetPlate = (fields: Parameters<typeof plate>[0]) => {
  const part = plate({ gridfinityMagnets: true, ...fields });
  return { ...part, height: gridfinityShapePatch(part, { magnets: true }).height };
};

describe("exact Gridfinity bodies with magnets of other sizes", () => {
  it.each(MAGNETS)("builds a bin with %o as one valid solid with the mesh's volume", (magnet) => {
    expectBuilt(bin({ gridfinityMagnets: true, ...magnet }));
    expectBuilt(bin({ gridfinityMagnets: true, gridfinityHalfGrid: true, width: 62.5, depth: 41.5, ...magnet }));
  });

  it.each(MAGNETS)("builds baseplates with %o, plain, with Swallowtail, half cells and padding", (magnet) => {
    expectBuilt(magnetPlate(magnet));
    expectBuilt(magnetPlate({ ...magnet, gridfinitySwallowtail: true }));
    expectBuilt(magnetPlate({ ...magnet, width: 84 + 21, gridfinityPaddingRight: 21, gridfinityHalfCells: true }));
    expectBuilt(magnetPlate({ ...magnet, width: 84 + 21, gridfinityPaddingRight: 21, gridfinityHalfCells: true, gridfinitySwallowtail: true }));
  });

  it("turns a six-sided hole's corner towards +x, as the mesh does", () => {
    const part = bin({ gridfinityMagnets: true, width: 41.5, depth: 41.5, gridfinityMagnetShape: "hex" });
    const { widest, width } = gridfinityMagnetHole(part);
    const solid = gridfinityPartSolid(cad, part);
    // Columns of 0.3 mm inside and outside the corner in x, and outside the flat side in z; the hole is 2.4 mm deep.
    expect(material(solid, 13 + widest / 2 - 0.4, 13, 0.5, 1.5)).toBeCloseTo(0, 4);
    expect(material(solid, 13 + widest / 2 + 0.2, 13, 0.5, 1.5)).toBeCloseTo(0.09, 4);
    expect(material(solid, 13, 13 + width / 2 + 0.2, 0.5, 1.5)).toBeCloseTo(0.09, 4);
  });
});
