import { describe, expect, it } from "vitest";
import type { WorkplaneShape } from "@/types/layerling";
import { cadProfileSolidMismatch } from "@/lib/cadProfileSolid";
import { shapeTaperDimensions } from "@/lib/workplaneShapes";
import { body, cad, taperedVolume, trueBounds } from "./helpers/taperedBodiesHarness";
import { ROUND_TWIST_CASES, TWIST_PLACEMENT, twistedEllipse45 } from "./helpers/taperedTwistsHarness";

/*
 * Twisted round shapes (circles, ellipses, round/oval tubes) lofted in quarters and STEP round-trip.
 * Kept in its own file so it runs in parallel with cadTaperedTwists.e2e.ts and cadTaperedTwistsEllipseOps.e2e.ts.
 */

describe("twisted round shapes: exact quarter lofts", () => {
  const roundTwistPlacements: Array<[string, string, WorkplaneShape, WorkplaneShape, number]> = ROUND_TWIST_CASES.flatMap(([name, source, area]) => [
    [name, "where the display mesh stands", source, source, area],
    [name, "turned and mirrored", source, { ...source, ...TWIST_PLACEMENT }, area],
  ]);

  it.each(roundTwistPlacements)("builds %s with the volume its slices have, %s", (_name, _place, source, placed, area) => {
    const taper = shapeTaperDimensions(source);
    const exact = taperedVolume(area, source.height, taper.bottomWidth / source.width, taper.bottomDepth / source.depth, taper.topWidth / source.width, taper.topDepth / source.depth);
    const { solid, expected } = placed === ROUND_TWIST_CASES[1][1] ? twistedEllipse45() : body(placed);
    expect(cad.getVolume(solid) / exact).toBeCloseTo(1, 4);
    expect(cadProfileSolidMismatch(cad, solid, expected)).toBeNull();
    trueBounds(solid).forEach((value, index) => expect(Math.abs(value - expected.bounds[index])).toBeLessThan(0.2));
  });

  it("builds a twisted ellipse as two flat ends and four quarters, read back from a STEP file as the same solid", () => {
    const { solid } = twistedEllipse45();
    const faces = cad.getSubShapes(solid, "face");
    expect(faces).toHaveLength(6);
    expect(faces.filter((face) => cad.surfaceType(face) === "plane")).toHaveLength(2);
    expect(cad.getSubShapes(solid, "edge")).toHaveLength(12);
    const back = cad.importStep(cad.exportStep(solid));
    expect(cad.isValid(back)).toBe(true);
    expect(cad.getVolume(back) / (Math.PI * 10 * 5 * 30)).toBeCloseTo(1, 4);
  });
});
