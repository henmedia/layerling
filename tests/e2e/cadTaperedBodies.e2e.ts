import { describe, expect, it } from "vitest";
import type { WorkplaneShape } from "@/types/layerling";
import { cadModifierProfileForShape } from "@/lib/cadProfileExtrusion";
import { cadProfileSolidMismatch } from "@/lib/cadProfileSolid";
import { shapeTaperDimensions } from "@/lib/workplaneShapes";
import { body, cad, shape, taperedVolume, trueBounds } from "./helpers/taperedBodiesHarness";

/*
 * Tapered and leaning basic shapes as ruled lofts between their bottom and top section.
 * Split across cadTaperedBodies.e2e.ts, cadTaperedOutlines.e2e.ts, and cadTaperedTwists.e2e.ts
 * so CI runs them in parallel.
 */

describe("tapered and leaning shapes: exact lofts", () => {
  const cases: Array<[string, WorkplaneShape, number]> = [
    // [name, shape, area of the undeformed section]
    ["a box tapered to a frustum", shape("box", { width: 30, depth: 20, height: 15, taperTopWidth: 12, taperTopDepth: 8 }), 30 * 20],
    ["a box tapered only in width (a wedge-like prism)", shape("box", { width: 30, depth: 20, height: 15, taperTopWidth: 6, taperTopDepth: 20 }), 30 * 20],
    ["a box leaning", shape("box", { width: 20, depth: 20, height: 25, extrudeTopOffsetX: 8, extrudeTopOffsetZ: -5 }), 20 * 20],
    ["a box tapered, wider on top, and leaning", shape("box", { width: 20, depth: 10, height: 12, taperBottomWidth: 10, taperBottomDepth: 10, taperTopWidth: 24, taperTopDepth: 14, extrudeTopOffsetX: -4 }), 20 * 10],
    ["a cylinder tapered to an oval cone frustum", shape("cylinder", { width: 20, depth: 20, height: 20, taperTopWidth: 8, taperTopDepth: 14 }), Math.PI * 10 * 10],
    // A circle at the bottom, an oval long across at the top: the kernel starts the two rims at different points.
    ["a cylinder tapered to an oval long across", shape("cylinder", { width: 20, depth: 20, height: 20, taperTopWidth: 14, taperTopDepth: 4, extrudeTopOffsetZ: -6 }), Math.PI * 10 * 10],
    // The same, thin and far off to the side: without the split rims this one lofts twisted (0.6 of its volume).
    ["a thin rod flattening into a leaning blade", shape("ellipse", { width: 0.5, depth: 0.5, height: 20, taperTopWidth: 0.5, taperTopDepth: 0.025, extrudeTopOffsetX: -5, extrudeTopOffsetZ: -20 }), Math.PI * 0.25 * 0.25],
    ["a leaning ellipse", shape("ellipse", { width: 30, depth: 16, height: 10, extrudeTopOffsetX: 6 }), Math.PI * 15 * 8],
    ["a tapered hexagon", shape("polygon", { width: 20, depth: 20, height: 10, sides: 6, taperTopWidth: 10, taperTopDepth: 10 }), NaN],
    ["a tapered, leaning tube", shape("tube", { width: 30, depth: 30, height: 20, bevel: 3, taperTopWidth: 18, taperTopDepth: 18, extrudeTopOffsetZ: 4 }), Math.PI * (15 * 15 - 12 * 12)],
    ["a six-sided cylinder tapered", shape("cylinder", { width: 20, depth: 20, height: 10, sides: 6, taperTopWidth: 12, taperTopDepth: 12 }), NaN],
    // Tapered across but not along: the slanted sides twist into ruled surfaces (hyperbolic paraboloids).
    ["a hexagon tapered in width only, leaning", shape("polygon", { width: 20, depth: 20, height: 10, sides: 6, taperTopWidth: 8, taperTopDepth: 20, extrudeTopOffsetZ: 3 }), NaN],
    ["a square tube drawn with 12 sides, tapered in depth only", shape("tube", { width: 30, depth: 30, height: 15, bevel: 4, sides: 12, taperTopWidth: 30, taperTopDepth: 15 }), NaN],
  ];

  // Share the unplaced loft solids across the basic check, flat-sides check, polygon check, and fillet/chamfer check.
  const builtCases = new Map<WorkplaneShape, ReturnType<typeof body>>();
  const cachedBody = (source: WorkplaneShape) => {
    let entry = builtCases.get(source);
    if (!entry) {
      entry = body(source);
      builtCases.set(source, entry);
    }
    return entry;
  };

  // Antigravity round 33: a gable roof is its triangle pushed along the depth, like the wedge.
  it("builds a gable roof where the display mesh stands, turned and mirrored too", () => {
    const roof = shape("roof", { width: 40, depth: 30, height: 15 });
    for (const placed of [roof, { ...roof, x: 12.5, z: -7, elevation: 4, rotation: 33, rotationX: 90, rotationZ: 15, mirrorX: true }]) {
      const { solid, expected } = body(placed, "extrusion");
      expect(cadProfileSolidMismatch(cad, solid, expected)).toBeNull();
      trueBounds(solid).forEach((value, index) => expect(Math.abs(value - expected.bounds[index])).toBeLessThan(0.05));
      expect(cad.getVolume(solid) / expected.volume).toBeCloseTo(1, 6);
    }
  });

  it.each(cases)("builds %s: the display mesh's place and volume, exactly the taper's volume", (_name, source, area) => {
    const { solid, expected } = cachedBody(source);
    expect(cadProfileSolidMismatch(cad, solid, expected)).toBeNull();
    // Flat sides are drawn exactly; round ones as chords inside the surface.
    trueBounds(solid).forEach((value, index) => expect(Math.abs(value - expected.bounds[index])).toBeLessThan(0.05));
    if (Number.isFinite(area)) {
      const taper = shapeTaperDimensions(source);
      const exact = taperedVolume(area, source.height, taper.bottomWidth / source.width, taper.bottomDepth / source.depth, taper.topWidth / source.width, taper.topDepth / source.depth);
      expect(cad.getVolume(solid) / exact).toBeCloseTo(1, 4);
    } else {
      // A polygon is drawn exactly: the display mesh's own volume.
      expect(cad.getVolume(solid) / expected.volume).toBeCloseTo(1, 6);
    }
  });

  it("keeps the flat sides of a tapered or leaning box flat: six plane faces", () => {
    for (const [, source] of cases.slice(0, 4)) {
      const { solid } = cachedBody(source);
      const faces = cad.getSubShapes(solid, "face");
      expect(faces.length).toBe(6);
      faces.forEach((face) => expect(cad.surfaceType(face)).toBe("plane"));
    }
  });

  it("lofts a polygon whose slanted sides do not stay flat as a whole: one face per side, flat ends", () => {
    const { solid } = cachedBody(cases[11][1]);
    const kinds = cad.getSubShapes(solid, "face").map((face) => cad.surfaceType(face));
    expect(kinds.length).toBe(8);
    expect(kinds.filter((kind) => kind === "plane").length).toBeGreaterThanOrEqual(2);
  });

  it("builds a taper that crosses over - wide across at the bottom, deep at the top - facing outwards", () => {
    // The sewn sides of this one come out of the kernel facing inwards; repaired and turned, it is the drawn body.
    const source = shape("polygon", { width: 80, depth: 80, height: 3, sides: 12, taperBottomWidth: 112, taperBottomDepth: 16, taperTopWidth: 4, taperTopDepth: 40, extrudeTopOffsetX: 3, extrudeTopOffsetZ: 7 });
    const { solid, expected } = body(source);
    expect(cad.getVolume(solid)).toBeGreaterThan(0);
    expect(cadProfileSolidMismatch(cad, solid, expected)).toBeNull();
    trueBounds(solid).forEach((value, index) => expect(Math.abs(value - expected.bounds[index])).toBeLessThan(0.05));
  });

  it.each(cases)("agrees with the display mesh for %s turned, tipped over, mirrored and lifted", (_name, source) => {
    const placement = { x: 12.5, z: -7, elevation: 4, rotation: 33, rotationX: 90, rotationZ: 15, mirrorX: true };
    const { solid, expected } = body({ ...source, ...placement });
    expect(cadProfileSolidMismatch(cad, solid, expected)).toBeNull();
    trueBounds(solid).forEach((value, index) => expect(Math.abs(value - expected.bounds[index])).toBeLessThan(0.05));
  });

  it("takes a fillet on every edge of a tapered, leaning box and a chamfer on a tapered cylinder's rims", () => {
    const box = cachedBody(cases[3][1]).solid;
    const filleted = cad.fillet(box, cad.getSubShapes(box, "edge"), 1);
    expect(cad.isValid(filleted)).toBe(true);
    expect(cad.getVolume(filleted)).toBeLessThan(cad.getVolume(box));
    const cone = cachedBody(cases[4][1]).solid;
    const rims = cad.getSubShapes(cone, "edge").filter((edge) => cad.curveType(edge) !== "line");
    const chamfered = cad.chamfer(cone, rims, 0.5);
    expect(cad.isValid(chamfered)).toBe(true);
  });

  it("builds a tapered rounded box with plane sides, so a chamfer along them stays flat (#612)", () => {
    const { solid, expected } = body(shape("roundedBox", { width: 100, depth: 100, height: 20, topBottomFillet: 0, cornerFillet: 5, taperTopWidth: 80, taperTopDepth: 80 }));
    expect(cadProfileSolidMismatch(cad, solid, expected)).toBeNull();
    const faces = cad.getSubShapes(solid, "face");
    expect(faces.filter((face) => cad.surfaceType(face) === "plane")).toHaveLength(2 + 4); // two caps and four sides
    const low = Math.min(...cad.getSubShapes(solid, "vertex").map((vertex) => cad.vertexPosition(vertex).y));
    const bottom = cad.getSubShapes(solid, "edge").filter((edge) => cad.getSubShapes(edge, "vertex").every((vertex) => Math.abs(cad.vertexPosition(vertex).y - low) < 1e-3));
    expect(bottom).toHaveLength(8);
    const chamfered = cad.chamfer(solid, bottom, 2.1);
    expect(cad.isValid(chamfered)).toBe(true);
    // The chamfer along a straight side is one flat strip: the planes the sides stand in give planes again.
    expect(cad.getSubShapes(chamfered, "face").filter((face) => cad.surfaceType(face) === "plane").length).toBeGreaterThanOrEqual(2 + 4 + 4);
  });

  it("builds a tapered cylinder slice at 55 degrees about the circle's middle matching the mesh (#2688)", () => {
    const source = shape("cylinder", { width: 60, depth: 60, height: 20, cylinderAngle: 55, taperTopWidth: 30, taperTopDepth: 30 });
    const { solid, expected } = body(source);
    expect(cadProfileSolidMismatch(cad, solid, expected)).toBeNull();
    trueBounds(solid).forEach((value, index) => expect(Math.abs(value - expected.bounds[index])).toBeLessThan(0.15));
    // The wedge's apex stays on the circle's middle (0, 0) at both bottom and top.
    const vertices = cad.getSubShapes(solid, "vertex").map((vertex) => cad.vertexPosition(vertex));
    expect(vertices.some((v) => Math.hypot(v.x, v.z) < 1e-4 && Math.abs(v.y) < 1e-4)).toBe(true);
    expect(vertices.some((v) => Math.hypot(v.x, v.z) < 1e-4 && Math.abs(v.y - 20) < 1e-4)).toBe(true);
  });

  it("leaves a tapered sphere on the display mesh", () => {
    expect(cadModifierProfileForShape(shape("sphere", { height: 20, taperTopWidth: 10 }))).toBeNull();
    expect(cadModifierProfileForShape(shape("box", { radius: 2, taperTopWidth: 10 }))).toBeNull();
  });
});
