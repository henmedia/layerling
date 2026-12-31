import { describe, expect, it } from "vitest";
import type { WorkplaneShape } from "@/types/layerling";
import { cadProfileSolidMismatch } from "@/lib/cadProfileSolid";
import { body, cad, shape, trueBounds } from "./helpers/taperedBodiesHarness";

/*
 * Tapered and leaning outline shapes (stars, hearts, slots, honeycombs, window frames, knurls) as exact lofts.
 * Kept in its own file so it runs in parallel with cadTaperedBodies.e2e.ts and cadTaperedTwists.e2e.ts.
 */

describe("tapered and leaning outline shapes: exact lofts", () => {
  // Since #111 the outlines of more shapes loft. Their arcs are drawn as chords,
  // so place and volume agree to the chord's sag rather than exactly; the check
  // the editor itself makes (cadProfileSolidMismatch) holds as for the others.
  const outlineCases: Array<[string, WorkplaneShape]> = [
    // A star is not centred on its origin.
    ["a tapered star", shape("star", { width: 40, depth: 38, height: 12, taperTopWidth: 16, taperTopDepth: 15 })],
    ["a tapered, leaning heart", shape("heart", { width: 30, depth: 26, height: 10, taperTopWidth: 15, taperTopDepth: 13, extrudeTopOffsetZ: 3 })],
    ["a leaning capsule", shape("slot", { width: 40, depth: 16, height: 20, taperTopWidth: 30, taperTopDepth: 12, extrudeTopOffsetX: 6 })],
    ["a tapered crescent", shape("crescent", { width: 30, depth: 30, height: 8, taperTopWidth: 20, taperTopDepth: 20 })],
    ["a tapered honeycomb plate", shape("honeycomb", { width: 50, depth: 40, height: 6, taperTopWidth: 44, taperTopDepth: 34 })],
    // Antigravity round 33: a window frame lofts like the honeycomb plate.
    ["a tapered, leaning window frame", shape("windowFrame", { width: 60, depth: 40, height: 6, taperTopWidth: 54, taperTopDepth: 36, extrudeTopOffsetX: 2 })],
    ["a tapered dovetail", shape("dovetail", { width: 30, depth: 20, height: 10, taperTopWidth: 24, taperTopDepth: 18 })],
    ["a rounded box with round corners only, tapered", shape("roundedBox", { width: 40, depth: 30, height: 20, topBottomFillet: 0, taperTopWidth: 28, taperTopDepth: 20 })],
    // #630: a knurl takes taper, lean and twist; its 45 degree ends narrow with it.
    ["a tapered knurl without chamfer", shape("knurl", { width: 30, depth: 30, height: 20, knurlCount: 24, knurlDepth: 1, knurlChamfer: 0, taperTopWidth: 18, taperTopDepth: 18 })],
    ["a tapered knurl with chamfered ends", shape("knurl", { width: 30, depth: 30, height: 20, knurlCount: 24, knurlDepth: 1, knurlChamfer: 1.5, taperTopWidth: 18, taperTopDepth: 18 })],
    ["a tapered, leaning round knurl with chamfered ends", shape("knurl", { width: 30, depth: 30, height: 20, knurlPattern: "round", knurlCount: 20, knurlDepth: 1, knurlChamfer: 1, taperBottomWidth: 24, taperBottomDepth: 24, taperTopWidth: 36, taperTopDepth: 36, extrudeTopOffsetX: 4, extrudeTopOffsetZ: -3 })],
    ["a twisted knurl with chamfered ends", shape("knurl", { width: 30, depth: 30, height: 20, knurlCount: 16, knurlDepth: 1, knurlChamfer: 1, extrudeTwist: 45 })],
    ["a twisted knurl without chamfer", shape("knurl", { width: 30, depth: 30, height: 20, knurlCount: 16, knurlDepth: 1, knurlChamfer: 0, extrudeTwist: 45 })],
    // Chamfers from a quarter of the height up to the largest the panel allows: the two cones nearly meet in the middle.
    ["a tapered knurl chamfered a quarter of its height", shape("knurl", { height: 10, knurlCount: 24, knurlDepth: 0.6, knurlChamfer: 2.5, taperTopWidth: 16, taperTopDepth: 16 })],
    ["a tapered knurl with the largest chamfer", shape("knurl", { height: 10, knurlCount: 24, knurlDepth: 0.6, knurlChamfer: 4.95, taperTopWidth: 16, taperTopDepth: 16 })],
    ["a leaning knurl with a large chamfer", shape("knurl", { height: 10, knurlCount: 24, knurlDepth: 0.6, knurlChamfer: 3, extrudeTopOffsetX: 3 })],
    ["a tapered, leaning round knurl with a large chamfer", shape("knurl", { height: 10, knurlPattern: "round", knurlCount: 18, knurlDepth: 0.6, knurlChamfer: 4, taperTopWidth: 16, taperTopDepth: 16, extrudeTopOffsetX: 3 })],
  ];

  const outlinePlacement = { x: 12.5, z: -7, elevation: 4, rotation: 33, rotationX: 90, rotationZ: 15, mirrorX: true };
  const outlinePlacements: Array<[string, string, WorkplaneShape]> = outlineCases.flatMap(([name, source]) => [
    [name, "where the display mesh stands", source],
    [name, "turned and mirrored", { ...source, ...outlinePlacement }],
  ]);

  it.each(outlinePlacements)("builds %s %s", (_name, _place, placed) => {
    const { solid, expected } = body(placed);
    expect(cadProfileSolidMismatch(cad, solid, expected)).toBeNull();
    trueBounds(solid).forEach((value, index) => expect(Math.abs(value - expected.bounds[index])).toBeLessThan(0.15));
    expect(Math.abs(cad.getVolume(solid) / expected.volume - 1)).toBeLessThan(0.015);
  });

  // Fine grooves twisted: the smooth loft must not swing out between its sections.
  it.each([[16, 45, 1], [30, 180, 1], [60, 90, 0.6]] as const)("keeps a twisted knurl of %i grooves within its own radius (twist %i)", (count, twist, depth) => {
    const { solid } = body(shape("knurl", { width: 30, depth: 30, height: 20, knurlCount: count, knurlDepth: depth, knurlChamfer: 0, extrudeTwist: twist }));
    trueBounds(solid).forEach((value, index) => expect(Math.abs(value - [-15, 0, -15, 15, 20, 15][index])).toBeLessThan(0.05));
  });
});
