import { describe, expect, it } from "vitest";
import type { ShapeHandle } from "occt-wasm";
import type { WorkplaneShape } from "@/types/layerling";
import type { CadModifierProfilePart } from "@/lib/cadModifierTypes";
import { cadModifierProfileForShape } from "@/lib/cadProfileExtrusion";
import { cadProfileSolidMismatch, profileArea } from "@/lib/cadProfileSolid";
import { shellSolid } from "@/lib/cadShell";
import { body, cad, shape, trueBounds } from "./helpers/taperedBodiesHarness";
import { TWIST_PLACEMENT } from "./helpers/taperedTwistsHarness";

/*
 * Twisted shapes (boxes, polygons, stars, tubes) as exact smooth lofts, plus box edge treatments/shell and cornered outlines.
 * Split from round-loft and twisted-ellipse op checks so all three run in parallel.
 */

describe("twisted shapes: exact lofts", () => {
  // #184: a twist is a smooth loft through sections 7.5 degrees apart; against the display mesh,
  // now cut into bands and short edges, place and volume agree closely.
  const twistCases: Array<[string, WorkplaneShape]> = [
    ["a twisted square", shape("box", { width: 20, depth: 20, height: 30, extrudeTwist: 90 })],
    ["a twisted flat bar", shape("box", { width: 30, depth: 10, height: 40, extrudeTwist: 180 })],
    ["a twisted, tapered, leaning box", shape("box", { width: 24, depth: 16, height: 30, extrudeTwist: 120, taperTopWidth: 12, taperTopDepth: 10, extrudeTopOffsetX: 5 })],
    ["a twisted star", shape("star", { width: 30, depth: 30, height: 30, extrudeTwist: 90 })],
    ["a twisted hexagon", shape("polygon", { width: 20, depth: 20, height: 25, sides: 6, extrudeTwist: 60 })],
    ["a twisted tube", shape("tube", { width: 30, depth: 30, height: 20, bevel: 3, sides: 8, extrudeTwist: 45 })],
  ];

  const twistPlacements: Array<[string, string, WorkplaneShape]> = twistCases.flatMap(([name, source]) => [
    [name, "where the display mesh stands", source],
    [name, "turned and mirrored", { ...source, ...TWIST_PLACEMENT }],
  ]);

  it.each(twistPlacements)("builds %s %s", (_name, _place, placed) => {
    const { solid, expected } = body(placed);
    expect(cadProfileSolidMismatch(cad, solid, expected)).toBeNull();
    trueBounds(solid).forEach((value, index) => expect(Math.abs(value - expected.bounds[index])).toBeLessThan(0.2));
    expect(Math.abs(cad.getVolume(solid) / expected.volume - 1)).toBeLessThan(0.01);
  });

  // Share the twisted box across the fillet, chamfer, and shell checks (OCCT ops do not mutate the input solid).
  let cachedTwistedBox: ShapeHandle | null = null;
  const twistedBox = () => (cachedTwistedBox ??= body(shape("box", { width: 20, depth: 14, height: 30, extrudeTwist: 90 })).solid);

  it("takes a fillet on every edge of a twisted box", () => {
    const solid = twistedBox();
    const edges = cad.getSubShapes(solid, "edge");
    const filleted = cad.fillet(solid, edges, 1);
    expect(cad.isValid(filleted)).toBe(true);
    expect(cad.getVolume(filleted)).toBeLessThan(cad.getVolume(solid));
  });

  it("takes a chamfer on a twisted box's rims", () => {
    const solid = twistedBox();
    const top = cad.getSubShapes(solid, "face").reduce((best, face) => (cad.getBoundingBox(face).ymin > cad.getBoundingBox(best).ymin ? face : best));
    const rims = cad.getSubShapes(top, "edge");
    const chamfered = cad.chamfer(solid, rims, 1);
    expect(cad.isValid(chamfered)).toBe(true);
  });

  it("takes a shell on a twisted box", () => {
    const solid = twistedBox();
    const shelled = shellSolid(cad, solid, 1.5, "top");
    expect(cad.isValid(shelled)).toBe(true);
    expect(cad.getVolume(shelled)).toBeLessThan(cad.getVolume(solid) * 0.6);
  });

  it("leaves a twisted outline with corners or straight sides the one loft it was: the same faces, the outline's volume", () => {
    const kept: Array<[WorkplaneShape, number]> = [
      [shape("roundedBox", { width: 40, depth: 30, height: 20, topBottomFillet: 0, extrudeTwist: 90 }), 2 + 8],
      [shape("slot", { width: 40, depth: 16, height: 20, extrudeTwist: 180 }), 2 + 4],
      [shape("crescent", { width: 30, depth: 30, height: 20, extrudeTwist: 90 }), 2 + 4],
    ];
    for (const [source, faces] of kept) {
      const profile = cadModifierProfileForShape(source) as CadModifierProfilePart;
      const { solid } = body(source);
      expect(cad.getSubShapes(solid, "face")).toHaveLength(faces);
      expect(cad.getVolume(solid) / (profileArea(profile) * source.height)).toBeCloseTo(1, 2);
    }
  });
});
