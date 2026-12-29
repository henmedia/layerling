import { describe, expect, it } from "vitest";
import type { ShapeHandle } from "occt-wasm";
import type { WorkplaneShape } from "@/types/layerling";
import type { CadModifierProfilePart } from "@/lib/cadModifierTypes";
import { cadModifierProfileForShape } from "@/lib/cadProfileExtrusion";
import { cadProfileSolidMismatch, profileArea } from "@/lib/cadProfileSolid";
import { shellSolid } from "@/lib/cadShell";
import { shapeTaperDimensions } from "@/lib/workplaneShapes";
import { body, cad, shape, taperedVolume, trueBounds } from "./helpers/taperedBodiesHarness";

/*
 * Twisted shapes (boxes, polygons, stars, tubes, circles, ellipses) as exact smooth lofts, plus edge treatments and shells.
 * Kept in its own file so it runs in parallel with cadTaperedBodies.e2e.ts and cadTaperedOutlines.e2e.ts.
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

  const twistPlacement = { x: 12.5, z: -7, elevation: 4, rotation: 33, rotationX: 90, mirrorX: true };
  const twistPlacements: Array<[string, string, WorkplaneShape]> = twistCases.flatMap(([name, source]) => [
    [name, "where the display mesh stands", source],
    [name, "turned and mirrored", { ...source, ...twistPlacement }],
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

  // A circle or an ellipse has no corner the loft through closed sections could hold on to. Measured on occt-wasm
  // 5.22.1 before these were lofted in quarters: the ellipse 20 x 10 x 30 twisted 30 degrees had 1035 instead of
  // 4712 mm³ (a valid solid, and so it went into a STEP file), twisted 180 degrees the loft failed, and a twisted
  // round tube was never a valid solid.
  const roundTwistCases: Array<[string, WorkplaneShape, number]> = [
    // [name, shape, area of the undeformed section]
    ["an ellipse twisted 30 degrees", shape("ellipse", { width: 20, depth: 10, height: 30, extrudeTwist: 30 }), Math.PI * 10 * 5],
    ["an ellipse twisted 45 degrees", shape("ellipse", { width: 20, depth: 10, height: 30, extrudeTwist: 45 }), Math.PI * 10 * 5],
    ["an ellipse twisted half a turn", shape("ellipse", { width: 20, depth: 10, height: 30, extrudeTwist: 180 }), Math.PI * 10 * 5],
    ["an ellipse twisted the other way", shape("ellipse", { width: 20, depth: 10, height: 30, extrudeTwist: -90 }), Math.PI * 10 * 5],
    ["a round cylinder twisted", shape("cylinder", { width: 20, depth: 20, height: 30, extrudeTwist: 90 }), Math.PI * 10 * 10],
    ["an ellipse twisted, tapered and leaning", shape("ellipse", { width: 20, depth: 10, height: 30, extrudeTwist: 45, taperTopWidth: 12, taperTopDepth: 8, extrudeTopOffsetX: 4 }), Math.PI * 10 * 5],
    ["a cylinder twisted and tapered to an oval long across", shape("cylinder", { width: 20, depth: 20, height: 20, extrudeTwist: 45, taperTopWidth: 14, taperTopDepth: 4, extrudeTopOffsetZ: -6 }), Math.PI * 10 * 10],
    ["a twisted round tube", shape("tube", { width: 30, depth: 30, height: 20, bevel: 3, extrudeTwist: 90 }), Math.PI * (15 * 15 - 12 * 12)],
    ["a twisted oval tube", shape("tube", { width: 20, depth: 10, height: 30, bevel: 2, extrudeTwist: 45 }), Math.PI * (10 * 5 - 8 * 3)],
  ];

  // Share the unplaced 45° twisted ellipse loft across the STEP, fillet, chamfer, and shell tests below.
  let cachedTwistedEllipse45: ReturnType<typeof body> | null = null;
  const twistedEllipse45 = () => (cachedTwistedEllipse45 ??= body(roundTwistCases[1][1]));

  const roundTwistPlacements: Array<[string, string, WorkplaneShape, WorkplaneShape, number]> = roundTwistCases.flatMap(([name, source, area]) => [
    [name, "where the display mesh stands", source, source, area],
    [name, "turned and mirrored", source, { ...source, ...twistPlacement }, area],
  ]);

  it.each(roundTwistPlacements)("builds %s with the volume its slices have, %s", (_name, _place, source, placed, area) => {
    const taper = shapeTaperDimensions(source);
    const exact = taperedVolume(area, source.height, taper.bottomWidth / source.width, taper.bottomDepth / source.depth, taper.topWidth / source.width, taper.topDepth / source.depth);
    const { solid, expected } = placed === roundTwistCases[1][1] ? twistedEllipse45() : body(placed);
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

  const twistedEllipseTopRim = (solid: ShapeHandle) => {
    const top = cad.getSubShapes(solid, "face").reduce((best, face) => (cad.getBoundingBox(face).ymin > cad.getBoundingBox(best).ymin ? face : best));
    const rim = cad.getSubShapes(top, "edge");
    expect(rim).toHaveLength(4);
    return rim;
  };

  it("takes a fillet on a twisted ellipse's rim", () => {
    const { solid } = twistedEllipse45();
    const treated = cad.fillet(solid, twistedEllipseTopRim(solid), 1);
    expect(cad.isValid(treated)).toBe(true);
    expect(cad.getVolume(treated)).toBeLessThan(cad.getVolume(solid));
    expect(cad.getVolume(treated)).toBeGreaterThan(cad.getVolume(solid) * 0.9);
  }, 300_000);

  it("takes a chamfer on a twisted ellipse's rim", () => {
    const { solid } = twistedEllipse45();
    const treated = cad.chamfer(solid, twistedEllipseTopRim(solid), 1);
    expect(cad.isValid(treated)).toBe(true);
    expect(cad.getVolume(treated)).toBeLessThan(cad.getVolume(solid));
    expect(cad.getVolume(treated)).toBeGreaterThan(cad.getVolume(solid) * 0.9);
  }, 300_000);

  it("takes a fillet on a twisted ellipse's seams and rims", () => {
    const { solid } = twistedEllipse45();
    const treated = cad.fillet(solid, cad.getSubShapes(solid, "edge"), 0.5);
    expect(cad.isValid(treated)).toBe(true);
    expect(cad.getVolume(treated)).toBeLessThan(cad.getVolume(solid));
    expect(cad.getVolume(treated)).toBeGreaterThan(cad.getVolume(solid) * 0.9);
  }, 300_000);

  it("takes a shell on a twisted ellipse", () => {
    const { solid } = twistedEllipse45();
    const shelled = shellSolid(cad, solid, 1.5, "top");
    expect(cad.isValid(shelled)).toBe(true);
    expect(cad.getVolume(shelled)).toBeLessThan(cad.getVolume(solid) * 0.7);
  }, 300_000);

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
