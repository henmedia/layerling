import manifoldModule, { type ManifoldToplevel } from "manifold-3d";
import { beforeAll, describe, expect, it } from "vitest";
import * as THREE from "three";
import { createShapeObject, shapeGeometrySignature, tapeShapeTopologyKey, tapeShapeTopologyText } from "@/components/workplane/viewportShapeObjects";
import { cadModifierGridfinityForShape } from "@/lib/cadProfileExtrusion";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { meshForShape } from "@/lib/editorMeshCore";
import { mcpShapeSummary } from "@/lib/editorMcpSummary";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { MCP_GRIDFINITY_SPLIT_ALONE, MCP_GRIDFINITY_SPLIT_NEEDS, MCP_GRIDFINITY_SPLIT_STAGGERED_NEEDS, mcpGridfinityListParams, mcpGridfinityOutlinePatch, mcpGridfinityPaddingPatch, mcpGridfinitySplitCheck } from "@/lib/mcpShapeSettings";
import { paintedWorldMesh, rebasePaintStrokes } from "@/lib/paintMesh";
import { bedOverhangs, printerPresetById } from "@/lib/printBed";
import { PRINTER_PRESETS } from "@/lib/printerPresets.generated";
import { makeShapeFromAsset, sceneShape, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE, normalizeShapeCustomizations } from "@/lib/workplaneSettings";
import { shapeDefaultsFromShape } from "@/lib/shapeDefaults";
import { canonicalizeShape, workplaneShapesEqual } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";
import {
  DEFAULT_GRIDFINITY_SWALLOWTAIL_CLEARANCE,
  GRIDFINITY_FOOT_HEIGHT,
  GRIDFINITY_LABEL_WALL_KEYS,
  GRIDFINITY_LIP_HEIGHT,
  GRIDFINITY_OPEN_WALL_KEYS,
  GRIDFINITY_SCOOP_WALL_KEYS,
  MAX_GRIDFINITY_LIP_CHAMFER,
  type GridfinityLabelCornerShape,
  type GridfinityLabelProfile,
  createGridfinityGeometry,
  gridfinityBinCornerFits,
  gridfinityBinCornerRadius,
  gridfinityCompartmentCount,
  gridfinityCompartmentCountPatch,
  gridfinityCompartmentCornerSize,
  gridfinityCompartmentCutBound,
  gridfinityCompartmentFloorBound,
  gridfinityCompartmentLabel,
  gridfinityCompartmentLabelLeftOut,
  gridfinityCompartmentLabelMaxWidth,
  gridfinityCompartmentMax,
  gridfinityCompartmentPieces,
  gridfinityCompartments,
  gridfinityCornerRadius,
  gridfinityDividerBound,
  gridfinityDividerFits,
  gridfinityDividerHeight,
  gridfinityDividerHeightTop,
  gridfinityDividerLimits,
  gridfinityDividerPositionPatch,
  gridfinityDividerPositions,
  gridfinityDividerThickness,
  gridfinityDrawerMax,
  gridfinityDrawerPatch,
  gridfinityDrawerRoom,
  gridfinityDrawerSize,
  gridfinityFloorFits,
  gridfinityFloorFullHeight,
  gridfinityFloorHeight,
  gridfinityFloorMaxHeight,
  gridfinityFloorMinHeight,
  gridfinityFootprintPatch,
  gridfinityLabelCornerSize,
  gridfinityLabelFits,
  gridfinityLabelLength,
  gridfinityLabelLimits,
  gridfinityLabelMaxWidth,
  gridfinityLabelledTriangles,
  gridfinityLabelPieces,
  gridfinityHasPieces,
  gridfinityLipChamfer,
  gridfinityListPatch,
  gridfinityMaxUnits,
  gridfinityBedReach,
  gridfinityTrayMax,
  gridfinityOpenFits,
  gridfinityOpening,
  gridfinityOpeningCornerSize,
  gridfinityOpeningCorners,
  gridfinityOpeningFits,
  gridfinityOpeningInside,
  gridfinityOpeningLimits,
  gridfinityOpeningMaxCornerSize,
  gridfinityOpeningOutline,
  gridfinityOpeningPatch,
  gridfinityOpeningSection,
  gridfinityOutlineCells,
  gridfinityOutlineFit,
  gridfinityOutlineFromLoops,
  gridfinityOutlineLimit,
  gridfinityOutlinePoints,
  gridfinityOutlineRemovalPatch,
  gridfinityOutlineToPlate,
  gridfinityPlateFlat,
  gridfinityPlatePieceKeys,
  gridfinityPlatePieceClips,
  gridfinityPlateSplitsWithClips,
  gridfinityPlatePieces,
  gridfinityPlateSplit,
  gridfinityPlateToWorld,
  gridfinityPadding,
  gridfinityPaddingPatch,
  gridfinityPaddingKeepDrawerPatch,
  gridfinityPaddingToSidePatch,
  gridfinityPlan,
  gridfinityScoopFits,
  gridfinityScoopMaxRadius,
  gridfinityScoopPieces,
  gridfinityScoopRadius,
  gridfinityScoopsLeftOut,
  gridfinitySceneWithKeys,
  gridfinitySceneWithPieces,
  gridfinityShapePatch,
  GRIDFINITY_CLIP_HEIGHT,
  GRIDFINITY_CLIP_LENGTH,
  gridfinityClipCount,
  gridfinityClipCuts,
  gridfinityClipOutline,
  gridfinityClipProfile,
  gridfinityClips,
  gridfinitySceneWithClips,
  gridfinityPlateCuts,
  gridfinitySwallowtailClearance,
  gridfinitySwallowtailKeyCount,
  gridfinitySwallowtailKeyOutline,
  gridfinitySwallowtailKeyPlaces,
  gridfinitySwallowtailKeyProfile,
  gridfinitySwallowtailKeys,
  gridfinityTrayMinHeight,
  gridfinityTriangles,
  gridfinityUnitCompartments,
  gridfinityUnits,
  gridfinityWallFits,
  gridfinityWallMaxThickness,
  gridfinityWallProfile,
  gridfinityWallSolid,
  gridfinityWallThickness,
  normalizeGridfinityCompartmentLabels,
  normalizeGridfinityOpenings,
  normalizeGridfinityOutline,
  normalizeGridfinityDividerPositions,
  normalizeGridfinityType,
} from "@/lib/gridfinityGeometry";
import { gridfinityLabelLetters } from "@/lib/gridfinityLabelText";
import { loadTextFonts } from "@/lib/textFonts";

import {
  type V, type LabelPieces,
  weld, edgeProblems, signedVolume, components, bounds, crossings, meshedFloorRounded,
  bin, plate, square, piecesOf, cornersAt, cornerAt, binShape,
} from "./helpers/gridfinityGeometryHarness";

describe("gridfinity sizes", () => {
  it("takes the grid units from the size: 42 mm a unit, a bin 0.5 mm smaller, 7 mm a height unit", () => {
    expect(gridfinityUnits(bin())).toEqual({ x: 2, z: 1, y: 3 });
    expect(gridfinityUnits(plate())).toEqual({ x: 2, z: 1, y: 1 });
    expect(gridfinityUnits(bin({ width: 125.5, depth: 125.5, height: 42, gridfinityLip: false }))).toEqual({ x: 3, z: 3, y: 6 });
  });

  it("snaps a dragged size to whole units and keeps them between 1 and 12 across, the most any bed is offered (#1917)", () => {
    expect(gridfinityFootprintPatch(bin({ width: 100, depth: 30, height: 30 }))).toEqual({ width: 83.5, depth: 41.5, height: 28 + GRIDFINITY_LIP_HEIGHT });
    expect(gridfinityFootprintPatch(bin({ width: 1000, depth: 1, height: 1 }))).toEqual({ width: 503.5, depth: 41.5, height: 7 + GRIDFINITY_LIP_HEIGHT });
    expect(gridfinityFootprintPatch(plate({ width: 130, depth: 40, height: 20 }))).toEqual({ width: 126, depth: 42, height: 5 });
  });

  it("is 7 mm a unit tall, and the stacking lip adds 4.4 mm: a 3 unit bin is 25.4 mm", () => {
    expect(gridfinityFootprintPatch(bin({ gridfinityLip: false, height: 21 })).height).toBe(21);
    expect(gridfinityFootprintPatch(bin()).height).toBeCloseTo(25.4, 9);
  });

  it("writes the box of whole units for a change of type, units or lip", () => {
    expect(gridfinityShapePatch(bin(), { x: 3 })).toEqual({ gridfinityType: "bin", gridfinityLip: true, width: 125.5, depth: 41.5, height: 21 + GRIDFINITY_LIP_HEIGHT });
    expect(gridfinityShapePatch(bin(), { lip: false })).toMatchObject({ gridfinityLip: false, height: 21 });
    expect(gridfinityShapePatch(bin(), { type: "baseplate" })).toMatchObject({ gridfinityType: "baseplate", width: 84, depth: 42, height: 5 });
    // A baseplate has no height units; turned into a bin it gets the default three.
    expect(gridfinityShapePatch(plate(), { type: "bin" })).toMatchObject({ gridfinityType: "bin", width: 83.5, depth: 41.5, height: 21 + GRIDFINITY_LIP_HEIGHT });
    expect(gridfinityShapePatch(bin(), { x: 9, y: 0 })).toMatchObject({ width: 377.5, height: 7 + GRIDFINITY_LIP_HEIGHT });
    expect(gridfinityShapePatch(bin(), { x: 13 })).toMatchObject({ width: 503.5 });
  });

  it("keeps the height units when only the lip is switched", () => {
    expect(gridfinityFootprintPatch(bin({ gridfinityLip: false })).height).toBe(21);
    expect(gridfinityFootprintPatch(bin({ gridfinityLip: true, height: 21 })).height).toBeCloseTo(25.4, 9);
    for (let y = 1; y <= 20; y += 1) {
      expect(gridfinityUnits(bin({ height: 7 * y, gridfinityLip: true })).y).toBe(y);
      expect(gridfinityUnits(bin({ height: 7 * y + GRIDFINITY_LIP_HEIGHT, gridfinityLip: false })).y).toBe(y);
    }
  });
});

describe("gridfinity bin", () => {
  it("is closed, wound outwards and one piece, with and without lip and magnet holes", () => {
    for (const fields of [{}, { gridfinityLip: false }, { gridfinityMagnets: true }, { width: 41.5, depth: 41.5, height: 7 + GRIDFINITY_LIP_HEIGHT }, { width: 125.5, depth: 83.5, height: 42, gridfinityLip: false, gridfinityMagnets: true }]) {
      const triangles = gridfinityTriangles(bin(fields));
      expect(edgeProblems(triangles)).toBe(0);
      expect(signedVolume(triangles)).toBeGreaterThan(0);
      expect(components(triangles)).toBe(1);
    }
  });

  it("stands on y = 0 and fills its box exactly", () => {
    const { min, max } = bounds(gridfinityTriangles(bin()));
    expect(min[0]).toBeCloseTo(-41.75, 6);
    expect(max[0]).toBeCloseTo(41.75, 6);
    expect(min[2]).toBeCloseTo(-20.75, 6);
    expect(max[2]).toBeCloseTo(20.75, 6);
    expect(min[1]).toBeCloseTo(0, 6);
    expect(max[1]).toBeCloseTo(21 + GRIDFINITY_LIP_HEIGHT, 3);
  });

  it("has the specification's foot: 0.8 at 45 degrees, 1.8 straight, 2.15 at 45 degrees", () => {
    const triangles = gridfinityTriangles(bin({ width: 41.5, depth: 41.5 }));
    // The outer wall on the line z = 0, measured in from the bin's side at x = -20.75.
    const inset = (y: number) => crossings(triangles, y)[0] + 20.75;
    expect(inset(0.4)).toBeCloseTo(2.55, 6);
    expect(inset(1.7)).toBeCloseTo(2.15, 6);
    expect(inset(3.675)).toBeCloseTo(1.075, 6);
    expect(inset(6)).toBeCloseTo(0, 6);
  });

  it("has the specification's lip: in 0.7 at 45 degrees, 1.8 straight, then 45 degrees up to a sharp top on the outer wall", () => {
    const triangles = gridfinityTriangles(bin({ width: 41.5, depth: 41.5 }));
    const innerWall = (y: number) => crossings(triangles, y)[1] + 20.75;
    expect(innerWall(21.35)).toBeCloseTo(2.25, 6);
    expect(innerWall(22.6)).toBeCloseTo(1.9, 6);
    expect(innerWall(24.4)).toBeCloseTo(1, 6);
    expect(innerWall(25.3)).toBeCloseTo(0.1, 6);
  });

  it("runs the lip's support down to the floor in a bin of one height unit, which has no straight wall inside", () => {
    // Floor at 4.75 + 1.2 = 5.95; the support slopes in 45 degrees from 2.6 at the top (7) down to 1.55 at the floor.
    const triangles = gridfinityTriangles(bin({ width: 41.5, depth: 41.5, height: 7 + GRIDFINITY_LIP_HEIGHT }));
    const innerWall = (y: number) => crossings(triangles, y)[1] + 20.75;
    expect(innerWall(6.3)).toBeCloseTo(1.9, 6);
    expect(innerWall(6.8)).toBeCloseTo(2.4, 6);
    // Under the floor the bin is solid: only its two outer walls, no wall folded back below the floor.
    expect(crossings(triangles, 5.6)).toHaveLength(2);
  });

  it("puts a magnet hole 6.5 mm wide 13 mm from each unit's middle, both ways", () => {
    const plan = gridfinityPlan(bin({ gridfinityMagnets: true }));
    expect(plan.magnetHoles).toHaveLength(8);
    expect(plan.magnetHoles).toContainEqual({ x: -21 - 13, z: -13 });
    expect(plan.magnetHoles).toContainEqual({ x: 21 + 13, z: 13 });
    const triangles = gridfinityTriangles(bin({ width: 41.5, depth: 41.5, gridfinityMagnets: true }));
    // On the line z = 13.5 at y = 1 the hole is open for its chord there: 13 -+ sqrt(3.25^2 - 0.5^2).
    const xs = crossings(triangles, 1, 13.5).filter((x) => x > 5 && x < 18);
    expect(xs[0]).toBeCloseTo(13 - Math.sqrt(3.25 ** 2 - 0.25), 1);
    expect(xs[1]).toBeCloseTo(13 + Math.sqrt(3.25 ** 2 - 0.25), 1);
  });
});

describe("gridfinity baseplate", () => {
  it("is closed, wound outwards and one piece", () => {
    for (const fields of [{}, { width: 42, depth: 42 }, { width: 252, depth: 126 }]) {
      const triangles = gridfinityTriangles(plate(fields));
      expect(edgeProblems(triangles)).toBe(0);
      expect(signedVolume(triangles)).toBeGreaterThan(0);
      expect(components(triangles)).toBe(1);
    }
  });

  it("is 5 mm tall: the specification's 0.7, 1.8 and 2.15 on a 0.35 mm band", () => {
    const triangles = gridfinityTriangles(plate());
    const { min, max } = bounds(triangles);
    expect(max[0] - min[0]).toBeCloseTo(84, 6);
    expect(max[1]).toBeCloseTo(5, 6);
    // The ridge between the two sockets at x = 0: its right face, measured from the grid line.
    const ridge = (y: number) => crossings(triangles, y).filter((x) => x > 0 && x < 5)[0];
    expect(ridge(0.2)).toBeCloseTo(2.85, 6);
    expect(ridge(0.7)).toBeCloseTo(2.5, 6);
    expect(ridge(2)).toBeCloseTo(2.15, 6);
    expect(ridge(4)).toBeCloseTo(1, 6);
  });

  it("leaves 0.25 mm all round the feet of a bin resting 0.25 mm up on the ridges between the sockets", () => {
    const binWall = (y: number) => crossings(gridfinityTriangles(bin({ width: 41.5, depth: 41.5 })), y)[0] + 21;
    const plateWall = (y: number) => crossings(gridfinityTriangles(plate({ width: 42, depth: 42 })), y)[1] + 21;
    // At the plate's height y the seated bin is at its own height y - 0.25: on both slopes and the straight part.
    for (const y of [0.75, 2, 4]) expect(binWall(y - 0.25) - plateWall(y)).toBeCloseTo(0.25, 6);
  });
});

describe("gridfinity label shelf", () => {
  let runtime: ManifoldToplevel;

  beforeAll(async () => {
    runtime = await manifoldModule();
    runtime.setup();
  });

  it("leaves a bin without shelves, or one too low for them, exactly as it was", () => {
    expect(gridfinityLabelledTriangles(runtime, bin())).toEqual(gridfinityTriangles(bin()));
    const low = bin({ height: 14 + GRIDFINITY_LIP_HEIGHT, gridfinityLabelBack: true });
    expect(gridfinityLabelPieces(low)).toBeNull();
    expect(gridfinityLabelledTriangles(runtime, low)).toEqual(gridfinityTriangles(low));
    expect(gridfinityLabelPieces(plate({ gridfinityLabelBack: true }))).toBeNull();
  });

  it("is closed, wound outwards and one piece on any walls, full or a set length, round, chamfered or sharp", () => {
    const big = { width: 125.5, depth: 83.5, height: 42 + GRIDFINITY_LIP_HEIGHT };
    for (const fields of [
      { gridfinityLabelBack: true },
      { gridfinityLabelBack: true, gridfinityLabelLeft: true },
      { gridfinityLabelBack: true, gridfinityLabelFront: true, gridfinityLabelLeft: true, gridfinityLabelRight: true },
      { gridfinityLabelFront: true, gridfinityLabelFrontLength: 36, gridfinityLabelFrontOffset: -10 },
      { gridfinityLabelBack: true, gridfinityLabelLeft: true, gridfinityLabelRight: true, gridfinityLabelCorner: "chamfer" },
      { gridfinityLabelBack: true, gridfinityLabelCornerSize: 0 },
      { ...big, gridfinityLabelBack: true, gridfinityLabelFront: true, gridfinityLabelLeft: true, gridfinityLabelRight: true, gridfinityLabelCornerSize: 2 },
      { ...big, gridfinityLabelRight: true, gridfinityLabelRightLength: 30, gridfinityLabelRightOffset: 100, gridfinityMagnets: true },
      { gridfinityLabelFront: true, gridfinityLabelFrontLength: 36, gridfinityLabelFrontOffset: -10, gridfinityLabelCorner: "chamfer" },
      { gridfinityLabelBack: true, gridfinityLabelBackWidth: 30 },
      { gridfinityLabelBack: true, gridfinityLabelLeft: true, gridfinityLabelBackWidth: 6, gridfinityLabelLeftWidth: 16 },
      { gridfinityLabelBack: true, gridfinityLabelLeft: true, gridfinityLabelBackWidth: 6, gridfinityLabelLeftWidth: 16, gridfinityLabelCorner: "chamfer" },
      { gridfinityLabelBack: true, gridfinityLabelLeft: true, gridfinityLabelBackWidth: 6, gridfinityLabelLeftWidth: 16, gridfinityLabelBackLength: 36 },
      { gridfinityLabelBack: true, gridfinityLip: false },
      { width: 251.5, depth: 251.5, gridfinityLabelBack: true, gridfinityLabelLeft: true, gridfinityLabelBackWidth: 17, gridfinityLabelLeftWidth: 4, gridfinityLabelCorner: "chamfer" },
      { width: 125.5, depth: 83.5, gridfinityLabelBack: true, gridfinityLabelFront: true, gridfinityLabelLeft: true, gridfinityLabelRight: true, gridfinityLabelFrontWidth: 9, gridfinityLabelRightWidth: 30 },
      {
        ...big,
        height: 70 + GRIDFINITY_LIP_HEIGHT,
        gridfinityLabelBack: true,
        gridfinityLabelRight: true,
        gridfinityLabelBackWidth: 1000,
        gridfinityLabelBackLength: 34,
        gridfinityLabelBackOffset: 30,
        gridfinityLabelRightWidth: 1000,
        gridfinityLabelRightLength: 10,
        gridfinityLabelRightOffset: -66,
        gridfinityLabelCorner: "chamfer",
        gridfinityLabelCornerSize: 10,
      },
      { gridfinityLabelBack: true, gridfinityLabelBackLength: 10, gridfinityLabelCornerSize: 10 },
      { gridfinityLabelBack: true, gridfinityLabelLeft: true, gridfinityLabelBackLength: 15, gridfinityLabelBackOffset: -100, gridfinityLabelLeftLength: 15, gridfinityLabelLeftOffset: -100, gridfinityLabelCornerSize: 4 },
      { gridfinityLabelBack: true, gridfinityLabelBackLength: 10, gridfinityLabelBackOffset: 100, gridfinityLabelCornerSize: 10 },
    ]) {
      const triangles = gridfinityLabelledTriangles(runtime, bin(fields));
      expect(edgeProblems(triangles)).toBe(0);
      expect(signedVolume(triangles)).toBeGreaterThan(signedVolume(gridfinityTriangles(bin(fields))));
      expect(components(triangles)).toBe(1);
    }
  });

  it("has a flat top 0.85 mm under the wall's top, a 1.2 mm strip at the front and an underside rising at 36 degrees", () => {
    // A 10 mm shelf on the left wall of a bin of 3 units: the inner wall at x = -41.75 + 0.95 = -40.8,
    // the top at 21 - 0.85 = 20.15, the strip down to 18.95, the underside back to the wall at 18.95 - 10 tan 36.
    const rise = Math.tan((36 * Math.PI) / 180);
    const bottom = 18.95 - 10 * rise;
    const triangles = gridfinityLabelledTriangles(runtime, bin({ gridfinityLabelLeft: true, gridfinityLabelLeftWidth: 10, gridfinityLabelCornerSize: 0 }));
    const front = (y: number) => crossings(triangles, y)[1];
    // The display mesh moves the shelf pieces by a few thousandths of a millimetre (LABEL_MESH_NUDGE_X and so on).
    expect(front(20)).toBeCloseTo(-30.8, 2);
    expect(front(19.5)).toBeCloseTo(-30.8, 2);
    expect(front(16)).toBeCloseTo(-40.8 + (16 - bottom) / rise, 2);
    expect(front(13)).toBeCloseTo(-40.8 + (13 - bottom) / rise, 2);
    expect(front(bottom - 1)).toBeCloseTo(-40.8, 5);
    // Above the top only the lip's support, 0.95 + (20.3 - 19.35) in from the outer wall.
    expect(front(20.3)).toBeCloseTo(-41.75 + 0.95 + 0.95, 5);
  });

  it("is no wider than the bin's height allows: its underside ends 0.5 mm above the floor", () => {
    // 3 units: (21 - 0.85 - 1.2 - 5.95 - 0.5) / tan 36 = 12.5 / 0.7265 = 17.2 mm, so the 14 mm default fits.
    const rise = Math.tan((36 * Math.PI) / 180);
    expect(gridfinityLabelPieces(bin({ gridfinityLabelBack: true, gridfinityLabelBackWidth: 30 }))!.shelves[0].profile.width).toBeCloseTo(12.5 / rise, 9);
    expect(gridfinityLabelPieces(bin({ gridfinityLabelBack: true }))!.shelves[0].profile.width).toBe(14);
    expect(gridfinityLabelPieces(bin({ gridfinityLabelBack: true, gridfinityLabelBackWidth: 1 }))!.shelves[0].profile.width).toBe(4);
  });

  it("leaves at least 2 mm open across the bin, between facing shelves and their corner pieces", () => {
    // A bin of 1 x 1 x 6 units would take 46 mm by its height; inside it is 39.6 mm across, so with
    // shelves facing each other and the default 2 mm corners each takes at most 19.8 - 1 - 2 = 16.8, a lone one 39.6 - 2 - 2 = 35.6.
    const tall = { width: 41.5, depth: 41.5, height: 42 + GRIDFINITY_LIP_HEIGHT, gridfinityLabelBackWidth: 40, gridfinityLabelFrontWidth: 40, gridfinityLabelLeftWidth: 40, gridfinityLabelRightWidth: 40 };
    expect(gridfinityLabelPieces(bin({ ...tall, gridfinityLabelBack: true, gridfinityLabelFront: true }))!.shelves[0].profile.width).toBeCloseTo(16.8, 9);
    expect(gridfinityLabelPieces(bin({ ...tall, gridfinityLabelBack: true }))!.shelves[0].profile.width).toBeCloseTo(35.6, 9);
    // All four walls at the widest, 1 x 1, 2 x 1 and 6 x 6, rounded and chamfered: still one piece, closed,
    // with no pocket closed off inside and no two corner pieces touching across the gap.
    const widest = {
      gridfinityLabelBack: true,
      gridfinityLabelFront: true,
      gridfinityLabelLeft: true,
      gridfinityLabelRight: true,
      gridfinityLabelBackWidth: 1000,
      gridfinityLabelFrontWidth: 1000,
      gridfinityLabelLeftWidth: 1000,
      gridfinityLabelRightWidth: 1000,
    };
    for (const size of [{ width: 41.5, depth: 41.5 }, { width: 83.5, depth: 41.5, height: 21 + GRIDFINITY_LIP_HEIGHT }, { width: 251.5, depth: 251.5, height: 140 + GRIDFINITY_LIP_HEIGHT }]) {
      for (const [gridfinityLabelCorner, gridfinityLabelCornerSize] of [["round", 2], ["chamfer", 2], ["round", 5], ["chamfer", 5], ["round", 10], ["chamfer", 10]] as const) {
        const triangles = gridfinityLabelledTriangles(runtime, bin({ ...tall, ...size, ...widest, gridfinityLabelCorner, gridfinityLabelCornerSize }));
        expect(edgeProblems(triangles)).toBe(0);
        expect(components(triangles)).toBe(1);
      }
    }
  });

  it("moves a set length along the editor's axes: right on the back and front walls, towards the front on the sides", () => {
    // 20 mm moved 10 mm: on the back wall u runs with x, on the front wall against it, so both end up at x 0 to 20.
    const pieces = piecesOf({
      gridfinityLabelBack: true,
      gridfinityLabelFront: true,
      gridfinityLabelLeft: true,
      gridfinityLabelRight: true,
      gridfinityLabelBackLength: 20,
      gridfinityLabelBackOffset: 10,
      gridfinityLabelFrontLength: 20,
      gridfinityLabelFrontOffset: 10,
      gridfinityLabelLeftLength: 20,
      gridfinityLabelLeftOffset: 10,
      gridfinityLabelRightLength: 20,
      gridfinityLabelRightOffset: 10,
    });
    const [back, front, left, right] = pieces.shelves.map(({ profile }) => profile);
    expect([back.from, back.to]).toEqual([0, 20]);
    expect([front.from, front.to]).toEqual([-20, 0]);
    // The side walls are 39.6 mm inside: a 20 mm shelf moves at most 9.8 mm, to the front wall (+z) on both,
    // and that end runs into the front wall. On the left wall u runs against z, on the right wall with it.
    expect([left.from, left.to].map((n) => Number(n.toFixed(9)))).toEqual([-20.8, 0.2]);
    expect([right.from, right.to].map((n) => Number(n.toFixed(9)))).toEqual([-0.2, 20.8]);
  });

  it("runs an end that stops less than 1 mm short of the wall into it, and a length that does so at both ends from wall to wall", () => {
    // 80.8 mm on the 81.6 mm back wall leaves 0.4 mm at each end: too narrow to print, so it is a full
    // shelf, with the corner pieces where it meets the side walls and no rounded ends.
    const pieces = gridfinityLabelPieces(bin({ gridfinityLabelBack: true, gridfinityLabelBackLength: 80.8 }))!;
    expect(pieces.shelves[0].notches).toHaveLength(0);
    expect(pieces.corners).toHaveLength(2);
    expect(pieces.shelves[0].profile.to - pieces.shelves[0].profile.from).toBeGreaterThan(81.6);
    // 30 mm moved so its left end stops 0.5 mm short runs into the left wall there and keeps its right end.
    const oneEnd = gridfinityLabelPieces(bin({ gridfinityLabelBack: true, gridfinityLabelBackLength: 30, gridfinityLabelBackOffset: -25.3 }))!.shelves[0];
    expect(oneEnd.profile.from).toBeCloseTo(-41.8, 9);
    expect(oneEnd.profile.to).toBeCloseTo(-10.3, 9);
    expect(oneEnd.notches).toHaveLength(1);
    // A length of 0.2 mm is taken as the shortest shelf, 10 mm.
    const short = gridfinityLabelPieces(bin({ gridfinityLabelBack: true, gridfinityLabelBackLength: 0.2 }))!.shelves[0].profile;
    expect(short.to - short.from).toBeCloseTo(10, 9);
  });

  it("offers a length up to the wall's own, a width up to the bin across it, and moves a shelf only as far as its wall allows", () => {
    // Back wall 81.6 mm, left wall 39.6 mm: a 30 mm shelf moves 81.6 / 2 - 15 = 25.8 mm on the back wall, offered as 25 mm.
    expect(gridfinityLabelLimits(bin({ gridfinityLabelBack: true, gridfinityLabelLeft: true, gridfinityLabelBackLength: 30 }), "back")).toEqual({ length: 81.6, offset: 25, across: 39.6 });
    // On the left wall the length goes up to that wall's 39.6 mm.
    expect(gridfinityLabelLimits(bin({ gridfinityLabelLeft: true, gridfinityLabelLeftLength: 30 }), "left")).toEqual({ length: 39.6, offset: 4, across: 81.6 });
    // A length the shelf runs wall to wall with, 80 mm on the 81.6 mm wall, has nothing to move;
    // 5 mm is built as 10 mm and moves as that.
    expect(gridfinityLabelLimits(bin({ gridfinityLabelBack: true, gridfinityLabelBackLength: 80 }), "back").offset).toBe(0);
    expect(gridfinityLabelLength(bin({ gridfinityLabelBack: true, gridfinityLabelBackLength: 5 }), "back")).toBe(10);
    expect(gridfinityLabelLimits(bin({ gridfinityLabelBack: true, gridfinityLabelBackLength: 5 }), "back").offset).toBe(35);
  });

  it("gives each wall its own width and length: a full 16 mm shelf on the left beside a 36 mm one of 6 mm at the back", () => {
    const pieces = gridfinityLabelPieces(bin({ gridfinityLabelBack: true, gridfinityLabelLeft: true, gridfinityLabelBackWidth: 6, gridfinityLabelBackLength: 36, gridfinityLabelLeftWidth: 16 }))!;
    const [back, left] = pieces.shelves.map(({ profile }) => profile);
    expect(back.width).toBe(6);
    expect(back.to - back.from).toBeCloseTo(36, 9);
    expect(left.width).toBe(16);
    // The left shelf runs wall to wall: 39.6 mm inside, and 1 mm past each end into the walls.
    expect(left.to - left.from).toBeCloseTo(41.6, 9);
  });

  it("gives each wall its own position", () => {
    // 20 mm on the back wall moved 10 mm to the right runs from x 0 to 20; on the front wall moved 5 mm to the left, from x -15 to 5.
    const fields = { gridfinityLabelBack: true, gridfinityLabelFront: true, gridfinityLabelBackLength: 20, gridfinityLabelBackOffset: 10, gridfinityLabelFrontLength: 20, gridfinityLabelFrontOffset: -5 };
    const [back, front] = piecesOf(fields).shelves.map(({ profile }) => profile);
    expect([back.from, back.to]).toEqual([0, 20]);
    expect([front.from, front.to]).toEqual([-5, 15]);
  });

  /** The welded mesh as a Manifold solid, merged as the editor merges a mesh for its booleans. */
  function solidOf(triangles: V[][]) {
    const vertProperties = new Float32Array(triangles.flat(2));
    const triVerts = new Uint32Array(triangles.flatMap((_, i) => [3 * i, 3 * i + 1, 3 * i + 2]));
    const mesh = new runtime.Mesh({ numProp: 3, vertProperties, triVerts, tolerance: 1e-4 });
    mesh.merge();
    return new runtime.Manifold(mesh);
  }

  it("fills a corner only as deep as the 1.2 mm strip, at a wall and where shelves of different widths meet", () => {
    // Back 6 and left 16 on a bin of 2 x 1 x 3 units: the left shelf's front is at x -40.8 + 16 = -24.8,
    // the back shelf's at z -19.8 + 6 = -13.8, so they meet there; the back shelf meets the right wall at (40.8, -13.8).
    const fields = { gridfinityLabelBack: true, gridfinityLabelLeft: true, gridfinityLabelBackWidth: 6, gridfinityLabelLeftWidth: 16 };
    expect(cornersAt(piecesOf(fields))).toEqual(expect.arrayContaining([[-24.8, -13.8], [40.8, -13.8]]));
    for (const gridfinityLabelCorner of ["round", "chamfer"] as const) {
      const solid = solidOf(gridfinityLabelledTriangles(runtime, bin({ ...fields, gridfinityLabelCorner })));
      // A 0.3 mm column 0.4 mm out from both faces of each corner: material from the strip's bottom, 18.95,
      // to the top, 20.15, and none in the 3 mm below it.
      const material = (x: number, z: number, y0: number, y1: number) => {
        const column = runtime.Manifold.cube([0.3, y1 - y0, 0.3]).translate([x - 0.15, y0, z - 0.15]);
        const inside = solid.intersect(column);
        const volume = inside.volume();
        column.delete();
        inside.delete();
        return volume;
      };
      for (const [x, z] of [[-24.4, -13.4], [40.4, -13.4]]) {
        expect(material(x, z, 19.05, 20.05)).toBeCloseTo(0.09, 3);
        expect(material(x, z, 15.9, 18.9)).toBe(0);
      }
      solid.delete();
    }
  });

  it("meets a shorter shelf that runs into the same corner as it meets a full one", () => {
    // Back full and 14 mm, left 20 mm long pushed to the back, 10 mm wide, on a square bin:
    // the corner between their fronts is at x -40.8 + 10 = -30.8, z -40.8 + 14 = -26.8.
    const left = { ...square, gridfinityLabelBack: true, gridfinityLabelLeft: true, gridfinityLabelLeftWidth: 10 };
    const pushed = piecesOf({ ...left, gridfinityLabelLeftLength: 20, gridfinityLabelLeftOffset: -100 });
    expect(cornersAt(pushed)).toContainEqual([-30.8, -26.8]);
    expect(cornersAt(pushed)).not.toContainEqual([-40.8, -26.8]);
    // 30 mm moved so its back end stops 5 mm from the back wall, on the back shelf: it runs on into the wall,
    // with no rounded end hidden in the back shelf, and the two meet the same way.
    const onShelf = piecesOf({ ...left, gridfinityLabelLeftLength: 30, gridfinityLabelLeftOffset: -20.8 });
    expect(onShelf.shelves[1].profile.to).toBeGreaterThan(40.8);
    expect(onShelf.shelves[1].notches).toHaveLength(1);
    expect(cornersAt(onShelf)).toContainEqual([-30.8, -26.8]);
    // 16 mm long it reaches 2 mm past the back shelf's front: chamfered, a corner of those 2 mm; rounded, its free end's
    // rounding takes those 2 mm of front, and no corner is made there.
    const just = { ...left, gridfinityLabelLeftLength: 16, gridfinityLabelLeftOffset: -100, gridfinityLabelCornerSize: 5 };
    expect(cornerAt(piecesOf({ ...just, gridfinityLabelCorner: "chamfer" }), -30.8, -26.8)?.size).toBeCloseTo(2, 9);
    expect(cornerAt(piecesOf(just), -30.8, -26.8)).toBeUndefined();
    // 17.2 mm reaches 3.2 mm past, but its 2 mm rounded end and 0.5 mm leave only 0.7 mm of straight front: too little for a corner.
    expect(cornerAt(piecesOf({ ...left, gridfinityLabelLeftLength: 17.2, gridfinityLabelLeftOffset: -100 }), -30.8, -26.8)).toBeUndefined();
    // An 18 mm back shelf pushed against the full left one reaches 8 mm past its front: a chamfer of 8 mm, not 9 (half its length).
    const backShort = piecesOf({
      ...left,
      gridfinityLabelBackLength: 18,
      gridfinityLabelBackOffset: -100,
      gridfinityLabelCorner: "chamfer",
      gridfinityLabelCornerSize: 10,
    });
    expect(cornerAt(backShort, -30.8, -26.8)?.size).toBeCloseTo(8, 9);
    // A 4 mm back shelf and the left one 12 mm long pushed to the back: the left one reaches 8 mm past the back one's
    // front, but a corner takes at most half a shelf's length, 6 mm, whichever shelf makes it.
    const narrow = piecesOf({
      ...left,
      gridfinityLabelBackWidth: 4,
      gridfinityLabelLeftLength: 12,
      gridfinityLabelLeftOffset: -100,
      gridfinityLabelCorner: "chamfer",
      gridfinityLabelCornerSize: 10,
    });
    expect(cornerAt(narrow, -30.8, -36.8)?.size).toBeCloseTo(6, 9);
    for (const fields of [{}, { gridfinityLabelCorner: "chamfer" }]) {
      const triangles = gridfinityLabelledTriangles(runtime, bin({ ...left, gridfinityLabelLeftLength: 20, gridfinityLabelLeftOffset: -100, ...fields }));
      expect(edgeProblems(triangles)).toBe(0);
      expect(components(triangles)).toBe(1);
    }
  });

  it("meets a side shelf only where it starts at this wall and reaches past this shelf's front", () => {
    // On the 2 x 1 bin a 10 mm left shelf 10 mm long in the corner does not reach past the 14 mm back shelf's front:
    // the back shelf's corner is against the bare wall in front of it.
    const shortSide = { gridfinityLabelBack: true, gridfinityLabelLeft: true, gridfinityLabelLeftWidth: 10, gridfinityLabelLeftLength: 10, gridfinityLabelLeftOffset: -100 };
    expect(cornersAt(piecesOf(shortSide))).toContainEqual([-40.8, -5.8]);
    // Nor does a 10 mm back shelf 10 mm long reach past a full 14 mm left shelf's front.
    const shortBack = piecesOf({ gridfinityLabelBack: true, gridfinityLabelLeft: true, gridfinityLabelBackWidth: 10, gridfinityLabelBackLength: 10, gridfinityLabelBackOffset: -100 });
    expect(cornersAt(shortBack)).toContainEqual([-26.8, -19.8]);
    expect(cornersAt(shortBack)).not.toContainEqual([-26.8, -9.8]);
    // A left shelf that starts 20 mm from the back wall does not meet the back shelf, however far it reaches.
    const away = piecesOf({ ...square, gridfinityLabelBack: true, gridfinityLabelLeft: true, gridfinityLabelLeftLength: 20, gridfinityLabelLeftOffset: -10.8 });
    expect(cornersAt(away)).toContainEqual([-40.8, -26.8]);
    expect(cornersAt(away)).not.toContainEqual([-26.8, -26.8]);
    // On the 2 x 1 bin a 14 mm left shelf 14.5 mm long reaches only 0.5 mm past the 14 mm back shelf's front: it is taken
    // as ending there, and the back shelf's corner stays against the wall.
    expect(cornersAt(piecesOf({ gridfinityLabelBack: true, gridfinityLabelLeft: true, gridfinityLabelLeftLength: 14.5, gridfinityLabelLeftOffset: -100 }))).toContainEqual([-40.8, -5.8]);
  });

  it("runs an end that stops on a side shelf into the wall, and leaves one that stops clear of it", () => {
    // The 10 mm left shelf 10 mm long in the corner of the 2 x 1 bin: a back shelf stopping 5 mm from the left wall stops on
    // it and runs on into the wall, leaving no slot between its end and the wall or the left shelf's underside.
    const shortSide = { gridfinityLabelBack: true, gridfinityLabelLeft: true, gridfinityLabelLeftWidth: 10, gridfinityLabelLeftLength: 10, gridfinityLabelLeftOffset: -100 };
    const beside = piecesOf({ ...shortSide, gridfinityLabelBackLength: 30, gridfinityLabelBackOffset: -20.8 });
    expect(beside.shelves[0].profile.from).toBeLessThan(-40.8);
    expect(beside.shelves[0].notches).toHaveLength(1);
    // 11 mm from the wall it stops 1 mm in front of the left shelf's front, a slot too narrow to print: it runs on.
    expect(piecesOf({ ...shortSide, gridfinityLabelBackLength: 30, gridfinityLabelBackOffset: -14.8 }).shelves[0].profile.from).toBeLessThan(-40.8);
    // An end 14.5 mm from the left wall stops on the full 14 mm left shelf, within 1 mm of its front: it runs on.
    const fullLeft = { ...square, gridfinityLabelBack: true, gridfinityLabelLeft: true };
    expect(piecesOf({ ...fullLeft, gridfinityLabelBackLength: 30, gridfinityLabelBackOffset: -11.3 }).shelves[0].profile.from).toBeLessThan(-40.8);
    // 12 mm from the wall beside a 10 mm left shelf it stops clear of it (12 > 10 + 1) and stays free.
    expect(piecesOf({ ...fullLeft, gridfinityLabelLeftWidth: 10, gridfinityLabelBackLength: 30, gridfinityLabelBackOffset: -13.8 }).shelves[0].profile.from).toBeCloseTo(-28.8, 9);
    // A left shelf 20 mm long starting 20 mm from the back wall is not there for a back end 5 mm from the left wall.
    const away = { ...fullLeft, gridfinityLabelLeftLength: 20, gridfinityLabelLeftOffset: -10.8, gridfinityLabelBackLength: 30, gridfinityLabelBackOffset: -20.8 };
    expect(piecesOf(away).shelves[0].profile.from).toBeCloseTo(-35.8, 9);
    // A short shelf at the far end of its wall is not taken for one on the side shelf at the other end.
    expect(piecesOf({ gridfinityLabelBack: true, gridfinityLabelLeft: true, gridfinityLabelBackLength: 10, gridfinityLabelBackOffset: 100 }).shelves[0].profile.from).toBeCloseTo(30.8, 9);
  });

  it("joins two shelves that each stop on the other, and leaves no hole in the corner", () => {
    const genus = (fields: Record<string, unknown>) => {
      const solid = solidOf(gridfinityLabelledTriangles(runtime, bin({ ...square, ...fields })));
      const result = solid.genus();
      solid.delete();
      return result;
    };
    // A left shelf that stops 3 mm short of the back wall and a back shelf that stops 5 mm short of the left wall: both
    // reach past the other's front, run on into the corner and join, with the corner between their fronts.
    const both = piecesOf({
      ...square,
      gridfinityLabelBack: true,
      gridfinityLabelLeft: true,
      gridfinityLabelLeftWidth: 10,
      gridfinityLabelLeftLength: 30,
      gridfinityLabelLeftOffset: -22.8,
      gridfinityLabelBackLength: 30,
      gridfinityLabelBackOffset: -20.8,
    });
    expect(both.shelves[0].profile.from).toBeLessThan(-40.8);
    expect(both.shelves[1].profile.to).toBeGreaterThan(40.8);
    expect(cornersAt(both)).toContainEqual([-30.8, -26.8]);
    // The back shelf stops 3 mm from the left wall, on the left shelf; the left shelf stops 8 mm from the back wall, on the back
    // shelf. Only the left one reaches past the other's front, yet both run on into the corner.
    const one = { gridfinityLabelBack: true, gridfinityLabelLeft: true, gridfinityLabelBackLength: 10, gridfinityLabelBackOffset: -32.8, gridfinityLabelLeftLength: 30, gridfinityLabelLeftOffset: -17.8 };
    const [oneBack, oneLeft] = piecesOf({ ...square, ...one }).shelves.map(({ profile }) => profile);
    expect(oneBack.from).toBeLessThan(-40.8);
    expect(oneLeft.to).toBeGreaterThan(40.8);
    expect(genus(one)).toBe(0);
    // Two 10 mm shelves, each 3 mm from the other's wall: neither reaches past the other's front, and they still join.
    const neither = { gridfinityLabelBack: true, gridfinityLabelLeft: true, gridfinityLabelBackLength: 10, gridfinityLabelBackOffset: -32.8, gridfinityLabelLeftLength: 10, gridfinityLabelLeftOffset: -32.8 };
    const [neitherBack, neitherLeft] = piecesOf({ ...square, ...neither }).shelves.map(({ profile }) => profile);
    expect(neitherBack.from).toBeLessThan(-40.8);
    expect(neitherLeft.to).toBeGreaterThan(40.8);
    expect(genus(neither)).toBe(0);
  });

  it("runs an end into the wall that stops within 1 mm of the lip's support, which leans 0.8 mm into the bin at the shelf's top", () => {
    // 30 mm with its left end 1.5 mm from the wall: with the lip that is 0.7 mm from the support, so it runs in; without, it stays.
    const fields = { gridfinityLabelBack: true, gridfinityLabelBackLength: 30, gridfinityLabelBackOffset: -24.3 };
    expect(piecesOf(fields).shelves[0].profile.from).toBeCloseTo(-41.8, 9);
    expect(piecesOf({ ...fields, gridfinityLip: false, height: 21 }).shelves[0].profile.from).toBeCloseTo(-39.3, 9);
  });

  it("finishes no end hidden in the shelf of the wall behind it, and keeps it inside that shelf's front", () => {
    // 12 mm pushed against a full 14 mm left shelf: its end at x -28.8 lies inside that shelf, with no rounding and no corner
    // piece, and there is no corner where it meets the left wall either: that spot is inside the left shelf too.
    const hidden = piecesOf({ gridfinityLabelBack: true, gridfinityLabelLeft: true, gridfinityLabelBackLength: 12, gridfinityLabelBackOffset: -100 });
    expect(hidden.shelves[0].profile.to).toBeCloseTo(-28.8, 9);
    expect(hidden.shelves[0].notches).toHaveLength(0);
    expect(cornersAt(hidden)).not.toContainEqual([-28.8, -19.8]);
    expect(cornersAt(hidden)).not.toContainEqual([-40.8, -5.8]);
    // A back shelf 12 mm and a left shelf 10 mm, both pushed into the corner: neither reaches past the other's front,
    // so neither end is hidden and both keep their rounded ends.
    const corner = { ...square, gridfinityLabelBack: true, gridfinityLabelLeft: true, gridfinityLabelBackLength: 12, gridfinityLabelBackOffset: -100 };
    expect(piecesOf({ ...corner, gridfinityLabelLeftLength: 10, gridfinityLabelLeftOffset: -100 }).shelves.map(({ notches }) => notches.length)).toEqual([1, 1]);
    // A left shelf that stops 20 mm short of the back wall hides nothing of the back shelf in that corner.
    expect(piecesOf({ ...corner, gridfinityLabelLeftLength: 20, gridfinityLabelLeftOffset: -10.8 }).shelves[0].notches).toHaveLength(1);
    // 14.5 mm would end 0.5 mm in front of the left shelf, at -26.3: it is kept 0.5 mm inside, at -27.3.
    expect(piecesOf({ gridfinityLabelBack: true, gridfinityLabelLeft: true, gridfinityLabelBackLength: 14.5, gridfinityLabelBackOffset: -100 }).shelves[0].profile.to).toBeCloseTo(-27.3, 9);
  });

  it("keeps corner pieces clear of a shelf on the side wall that comes near them", () => {
    // 1 x 1 x 4 units: the right shelf's back end stops 16 mm from the back wall, 2 mm in front of the 14 mm back shelf.
    // With 2 mm corners neither the back shelf's corner at the right wall nor the piece beside the right shelf's end fits there.
    const near = piecesOf({
      width: 41.5,
      depth: 41.5,
      height: 28 + GRIDFINITY_LIP_HEIGHT,
      gridfinityLabelBack: true,
      gridfinityLabelRight: true,
      gridfinityLabelRightWidth: 8,
      gridfinityLabelRightLength: 15,
      gridfinityLabelRightOffset: 3.7,
      gridfinityLabelCorner: "chamfer",
      gridfinityLabelCornerSize: 2,
    });
    expect(cornersAt(near)).not.toContainEqual([19.8, -5.8]);
    expect(cornersAt(near)).not.toContainEqual([19.8, -3.8]);
    // A 30 mm shelf whose right end stops 2.5 mm from the right wall: with 5 mm corners the piece beside that end stops
    // 0.5 mm short of the wall, at 2 mm, so its curve never meets the wall at a slant.
    const wallNear = piecesOf({ gridfinityLabelBack: true, gridfinityLabelBackLength: 30, gridfinityLabelBackOffset: 23.3, gridfinityLabelCornerSize: 5 });
    expect(wallNear.corners.map(({ size }) => Number(size.toFixed(9)))).toEqual([5, 2]);
    // A back end 6 mm from the right wall beside a 4 mm right shelf whose end, with a 2 mm corner of its own, stops 3 mm
    // from the back wall: the 2 mm piece beside the back end would leave 6 - 4 - 2 - 2 = -2 mm, so it is left out.
    const clearance = piecesOf({
      gridfinityLabelBack: true,
      gridfinityLabelRight: true,
      gridfinityLabelRightWidth: 4,
      gridfinityLabelRightLength: 10,
      gridfinityLabelRightOffset: -11.8,
      gridfinityLabelBackLength: 30,
      gridfinityLabelBackOffset: 19.8,
    });
    expect(clearance.shelves[0].profile.to).toBeCloseTo(34.8, 9);
    expect(cornerAt(clearance, 34.8, -19.8)).toBeUndefined();
    // A shelf 4 mm wide is rounded at its free ends by at most half its width.
    const thin = piecesOf({ gridfinityLabelBack: true, gridfinityLabelBackWidth: 4, gridfinityLabelBackLength: 36, gridfinityLabelCornerSize: 10 });
    expect(thin.shelves[0].notches.map(({ size }) => size)).toEqual([2, 2]);
  });

  it("tells every shelf setting apart and keeps them all through a saved project", async () => {
    // All four walls on, each with its own width, length and offset.
    const settings: Record<string, unknown> = { gridfinityLabelCorner: "chamfer", gridfinityLabelCornerSize: 3 };
    Object.values(GRIDFINITY_LABEL_WALL_KEYS).forEach((keys, i) => Object.assign(settings, { [keys.on]: true, [keys.width]: 5 + i, [keys.length]: 20 + i, [keys.offset]: [-3, 2, 4, -1][i] }));
    const shelved = canonicalizeShape(binShape(settings));
    Object.entries(settings).forEach(([key, value]) => {
      const changed = typeof value === "boolean" ? !value : typeof value === "number" ? value + 1 : "round";
      expect(workplaneShapesEqual(shelved, { ...shelved, [key]: changed })).toBe(false);
    });
    const exported = await exportLylProject({
      projectId: "shelves",
      projectName: "Shelves",
      createdAt: 1_700_000_000_000,
      modifiedAt: 1_700_000_100_000,
      shapes: [shelved],
      history: [editorHistoryEntry([shelved], [])],
      historyIndex: 0,
      assets: [],
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      snapGrid: DEFAULT_SNAP_GRID,
      placementElevation: 0,
    });
    const [loaded] = (await importLylProject(exported)).shapes;
    expect(workplaneShapesEqual(loaded, shelved)).toBe(true);
    expect(loaded).toMatchObject(settings);
    expect(sceneShape(shelved)).toMatchObject(settings);
  });

  it("hands the shelves to the exact body only once Manifold has loaded, as the display mesh has them only then", () => {
    const settings = { gridfinityLabelBack: true, gridfinityLabelBackWidth: 10, gridfinityLabelBackLength: 36, gridfinityLabelBackOffset: -5, gridfinityLabelCorner: "chamfer", gridfinityLabelCornerSize: 2 } as const;
    const shelved = binShape(settings);
    expect(cadModifierGridfinityForShape(shelved)).toBeNull();
    expect(cadModifierGridfinityForShape({ ...shelved, gridfinityLabelBack: false })).not.toBeNull();
    // So is a finger scoop, and so are dividers.
    expect(cadModifierGridfinityForShape(binShape({ gridfinityScoopFront: true }))).toBeNull();
    expect(cadModifierGridfinityForShape(binShape({ gridfinityCompartmentsX: 3 }))).toBeNull();
    rememberManifoldRuntime(runtime);
    expect(cadModifierGridfinityForShape(shelved)).toMatchObject(settings);
  });

  it("keeps a set length on its wall and runs one longer than the wall from wall to wall", () => {
    // Back wall of a bin 2 units across: 81.6 mm inside, so a 30 mm shelf moved 100 mm starts at 10.8
    // and runs into the right wall, without a rounded end there: one corner piece beside the free end,
    // one where it meets the right wall, as a full shelf has.
    const moved = gridfinityLabelPieces(bin({ gridfinityLabelBack: true, gridfinityLabelBackLength: 30, gridfinityLabelBackOffset: 100 }))!;
    expect(moved.shelves[0].profile.from).toBeCloseTo(10.8, 9);
    expect(moved.shelves[0].profile.to).toBeGreaterThan(40.8);
    expect(moved.shelves[0].notches).toHaveLength(1);
    expect(cornersAt(moved)).toEqual([[10.8, -19.8], [40.8, -5.8]]);
    // A 10 mm shelf with 10 mm corners: its rounded front corners leave 1 mm of front between them; beside its free end
    // the corner piece stops 0.5 mm short of the rounding, at 14 - 4.5 - 0.5 mm, and where it runs into the wall it takes half its length.
    const tiny = gridfinityLabelPieces(bin({ gridfinityLabelBack: true, gridfinityLabelBackLength: 10, gridfinityLabelCornerSize: 10 }))!;
    expect(tiny.shelves[0].notches.map(({ size }) => size)).toEqual([4.5, 4.5]);
    const tinyMoved = gridfinityLabelPieces(bin({ gridfinityLabelBack: true, gridfinityLabelBackLength: 10, gridfinityLabelBackOffset: 100, gridfinityLabelCornerSize: 10 }))!;
    expect(tinyMoved.corners.map(({ size }) => size)).toEqual([9, 5]);
    // Chamfered, the end has no rounding: the corner piece beside it is the full 10 mm.
    const chamfered = gridfinityLabelPieces(bin({ gridfinityLabelBack: true, gridfinityLabelBackLength: 36, gridfinityLabelCorner: "chamfer", gridfinityLabelCornerSize: 10 }))!;
    expect(chamfered.corners.map(({ size }) => size)).toEqual([10, 10]);
    const long = gridfinityLabelPieces(bin({ gridfinityLabelBack: true, gridfinityLabelBackLength: 200 }))!.shelves[0].profile;
    expect(long.to - long.from).toBeGreaterThan(81.6);
  });
});

describe("gridfinity finger scoop", () => {
  let runtime: ManifoldToplevel;

  beforeAll(async () => {
    runtime = await manifoldModule();
    runtime.setup();
  });

  // What the scoops (and any shelves) add to the bin's own mesh, which has the floor rounding already.
  const added = (fields: Record<string, unknown>) => signedVolume(gridfinityLabelledTriangles(runtime, bin(fields))) - signedVolume(gridfinityTriangles(bin(fields)));

  it("leaves a bin without a scoop exactly as it was, also with a radius set", () => {
    expect(gridfinityScoopPieces(bin({ gridfinityScoopRadius: 5 }))).toBeNull();
    expect(gridfinityLabelledTriangles(runtime, bin({ gridfinityScoopRadius: 5 }))).toEqual(gridfinityTriangles(bin()));
    expect(gridfinityScoopPieces(plate({ gridfinityScoopFront: true }))).toBeNull();
    // A bin of one height unit has no room for a scoop of 3.5 mm, with the lip or without (1.05 mm of wall).
    expect(gridfinityScoopPieces(bin({ height: 7 + GRIDFINITY_LIP_HEIGHT, gridfinityScoopFront: true }))).toBeNull();
    expect(gridfinityScoopPieces(bin({ height: 7, gridfinityLip: false, gridfinityScoopFront: true }))).toBeNull();
    expect(gridfinityScoopFits(bin({ height: 14 + GRIDFINITY_LIP_HEIGHT }))).toBe(true);
  });

  it("is half the depth up to the lip's support unless set, at least 3.5 mm, keeps 0.5 mm of straight wall above it, and leaves 2 mm of floor between two", () => {
    // 3 units with the lip: 21 - 5.95 - 1.65 = 13.4 deep; without the lip 15.05; 6 units 34.4.
    expect(gridfinityScoopRadius(bin({ gridfinityScoopFront: true }))).toBeCloseTo(6.7, 9);
    expect(gridfinityScoopRadius(bin({ gridfinityScoopFront: true, gridfinityLip: false, height: 21 }))).toBeCloseTo(7.525, 9);
    expect(gridfinityScoopRadius(bin({ gridfinityScoopFront: true, height: 42 + GRIDFINITY_LIP_HEIGHT }))).toBeCloseTo(17.2, 9);
    expect(gridfinityScoopRadius(bin({ gridfinityScoopFront: true, gridfinityScoopRadius: 4 }))).toBe(4);
    expect(gridfinityScoopRadius(bin({ gridfinityScoopFront: true, gridfinityScoopRadius: 30 }))).toBeCloseTo(12.9, 9);
    // Two height units with the lip: 14 - 5.95 - 1.65 = 6.4 deep, half of it under the smallest radius, at most 5.9.
    expect(gridfinityScoopRadius(bin({ gridfinityScoopFront: true, height: 14 + GRIDFINITY_LIP_HEIGHT }))).toBe(3.5);
    expect(gridfinityScoopRadius(bin({ gridfinityScoopFront: true, height: 14 + GRIDFINITY_LIP_HEIGHT, gridfinityScoopRadius: 30 }))).toBeCloseTo(5.9, 9);
    // Never under 3.5 mm, clear of the floor's 2.8 mm rounding.
    expect(gridfinityScoopRadius(bin({ gridfinityScoopFront: true, gridfinityScoopRadius: 0.1 }))).toBe(3.5);
    // 12 units high: 84 - 7.6 = 76.4 deep, but the bin is 39.6 deep inside: one scoop stops 2 mm short of the wall opposite,
    // two facing each other 1 mm short of the middle.
    expect(gridfinityScoopRadius(bin({ gridfinityScoopFront: true, height: 84 + GRIDFINITY_LIP_HEIGHT, gridfinityScoopRadius: 50 }))).toBeCloseTo(37.6, 9);
    expect(gridfinityScoopRadius(bin({ gridfinityScoopFront: true, gridfinityScoopBack: true, height: 84 + GRIDFINITY_LIP_HEIGHT, gridfinityScoopRadius: 50 }))).toBeCloseTo(18.8, 9);
  });

  it("draws a radius within 0.03 mm of the one through the corner of the floor's rounding 0.03 mm below that", () => {
    // The sunk circle runs through the point 2.8 mm out from the scoop's wall and up from the floor, where the end wall's
    // corner rounding meets the floor's, at (2.8 + 0.02) / (1 - 1/sqrt(2)) = 9.6281 mm.
    const drawn = (gridfinityScoopRadius: number) => gridfinityScoopPieces(bin({ height: 28 + GRIDFINITY_LIP_HEIGHT, gridfinityScoopBack: true, gridfinityScoopRadius }))!.radius;
    for (const r of [9.6, 9.628, 9.65]) expect(drawn(r)).toBeCloseTo(9.5981, 4);
    for (const r of [9.5, 9.59, 9.67, 10]) expect(drawn(r)).toBe(r);
  });

  it("is closed, wound outwards and one piece on any walls, with the lip or without, beside label shelves and magnets", () => {
    for (const fields of [
      { gridfinityScoopFront: true },
      { gridfinityScoopBack: true },
      { gridfinityScoopLeft: true },
      { gridfinityScoopRight: true },
      { gridfinityScoopFront: true, gridfinityScoopLeft: true },
      { gridfinityScoopFront: true, gridfinityScoopBack: true, gridfinityScoopLeft: true, gridfinityScoopRight: true },
      { gridfinityScoopFront: true, gridfinityLip: false, height: 21 },
      { gridfinityScoopFront: true, gridfinityLip: false, height: 14 },
      { gridfinityScoopFront: true, height: 14 + GRIDFINITY_LIP_HEIGHT },
      { gridfinityScoopFront: true, gridfinityScoopRadius: 3.5 },
      { gridfinityScoopFront: true, gridfinityScoopBack: true, height: 140 + GRIDFINITY_LIP_HEIGHT, gridfinityScoopRadius: 100 },
      { gridfinityScoopFront: true, gridfinityLabelBack: true },
      { gridfinityScoopFront: true, gridfinityLabelFront: true, gridfinityLabelFrontWidth: 17 },
      { gridfinityScoopLeft: true, gridfinityLabelBack: true, gridfinityLabelLeft: true, gridfinityMagnets: true },
      { width: 251.5, depth: 251.5, height: 42 + GRIDFINITY_LIP_HEIGHT, gridfinityScoopFront: true, gridfinityScoopRight: true, gridfinityLabelBack: true },
      // Two scoops meeting on the crease of a round corner, which a move of the pieces onto it would pinch (LABEL_MESH_NUDGE).
      { width: 41.5, depth: 41.5, height: 14 + GRIDFINITY_LIP_HEIGHT, gridfinityScoopBack: true, gridfinityScoopRight: true, gridfinityScoopRadius: 5.9 },
      { width: 41.5, depth: 41.5, height: 14 + GRIDFINITY_LIP_HEIGHT, gridfinityScoopBack: true, gridfinityScoopLeft: true, gridfinityScoopRadius: 5.9 },
      { gridfinityScoopFront: true, height: 14 + GRIDFINITY_LIP_HEIGHT, width: 41.5 },
      { gridfinityScoopFront: true, gridfinityScoopBack: true, gridfinityScoopLeft: true, gridfinityScoopRight: true, gridfinityScoopRadius: 12 },
      { gridfinityScoopLeft: true, gridfinityLip: false, height: 14 },
      { gridfinityScoopBack: true, gridfinityLabelBack: true, gridfinityLabelLeft: true, gridfinityMagnets: true },
      { width: 251.5, depth: 251.5, height: 140 + GRIDFINITY_LIP_HEIGHT, gridfinityScoopFront: true, gridfinityScoopRadius: 100 },
    ]) {
      // The bin's own mesh, with its floor rounded, is closed too.
      const plain = gridfinityTriangles(bin(fields));
      expect(edgeProblems(plain)).toBe(0);
      expect(components(plain)).toBe(1);
      const triangles = gridfinityLabelledTriangles(runtime, bin(fields));
      expect(edgeProblems(triangles)).toBe(0);
      expect(components(triangles)).toBe(1);
      expect(added(fields)).toBeGreaterThan(0.5);
    }
  });

  it("draws the scoops in the viewport once Manifold has loaded", () => {
    rememberManifoldRuntime(runtime);
    // A bin without one has its floor rounded too (Discussion #2766), so it is the scoop's volume that tells.
    const drawn = (fields: Record<string, unknown>) => {
      const position = createGridfinityGeometry(bin(fields)).getAttribute("position");
      return signedVolume(Array.from({ length: position.count / 3 }, (_, t) => [0, 1, 2].map((k): V => [position.getX(3 * t + k), position.getY(3 * t + k), position.getZ(3 * t + k)])));
    };
    expect(drawn({ gridfinityScoopFront: true })).toBeCloseTo(signedVolume(gridfinityLabelledTriangles(runtime, bin({ gridfinityScoopFront: true }))), 1);
    // The scoop's share, as the mesh table below has it: 24251.216 with a front scoop, 23646.8348 without.
    expect(drawn({ gridfinityScoopFront: true }) - drawn({})).toBeCloseTo(24251.216 - 23646.8348, 2);
    // And in the mesh that booleans and the exact body's check use, with every wall and the radius passed on.
    const all = { gridfinityScoopBack: true, gridfinityScoopFront: true, gridfinityScoopLeft: true, gridfinityScoopRight: true, gridfinityScoopRadius: 4 };
    const mesh = meshForShape(binShape(all));
    const volume = signedVolume(mesh.faces.map((face) => face.map((i) => mesh.vertices[i]) as V[]));
    expect(volume).toBeCloseTo(signedVolume(gridfinityLabelledTriangles(runtime, bin(all))), 3);
  });

  it("adds a quarter circle's corner along the whole wall: about r squared times (1 - pi / 4) over the inside length", () => {
    // Over the floor's 2.8 mm rounding, which the wall has anyway: 2 x 1 x 3 units without the lip, r 7.525 with its circle
    // sunk 0.02 mm, 11.87 mm2, less the rounding's 1.68 mm2, over the back wall's 81.6 mm (831 mm3), less what the round
    // inner corners take off.
    const volume = added({ gridfinityScoopBack: true, gridfinityLip: false, height: 21 });
    expect(volume).toBeGreaterThan(800);
    expect(volume).toBeLessThan(840);
    // With the lip, r 6.7: 9.38 - 1.68 mm2, 628 mm3 at most.
    const lipped = added({ gridfinityScoopBack: true });
    expect(lipped).toBeGreaterThan(600);
    expect(lipped).toBeLessThan(632);
  });

  it("rounds into the wall: the floor rises along a quarter circle to the wall, which stands straight above it", () => {
    // The left wall of a 2 x 1 x 3 bin without the lip: inside at x = -40.8, floor at 5.95, r 7.525, the centre
    // r - 0.02 out from the wall and up from the floor.
    const r = 7.525;
    const c = r - 0.02;
    const triangles = gridfinityLabelledTriangles(runtime, bin({ gridfinityScoopLeft: true, gridfinityLip: false, height: 21 }));
    const wall = (y: number) => crossings(triangles, y)[1];
    for (const rise of [1, 3, 6]) expect(wall(5.95 + rise)).toBeCloseTo(-40.8 + c - Math.sqrt(r * r - (c - rise) ** 2), 2);
    expect(wall(5.95 + r + 1)).toBeCloseTo(-40.8, 2);
    // The right wall has no scoop, only the floor's 2.8 mm rounding: at 1.05 mm up, 2.8 - sqrt(2.8^2 - 1.75^2) = 0.614 in.
    expect(crossings(triangles, 7).at(-2)).toBeCloseTo(40.8 - 0.614, 1);
  });

  it("rounds every floor edge of a bin by 2.8 mm, the inner corners' radius, with a scoop or without one (Discussion #2766)", () => {
    // Across the middle of a 2 x 1 x 3 bin with a front scoop, at 1 mm above the floor (5.95): the left and right walls
    // (no scoop) stand 0.95 + 2.8 - sqrt(2.8^2 - 1.8^2) = 1.605 in from the outline at 41.75.
    const rounded = gridfinityLabelledTriangles(runtime, bin({ gridfinityScoopFront: true }));
    const walls = crossings(rounded, 6.95);
    expect(walls[1]).toBeCloseTo(-41.75 + 1.605, 1);
    expect(walls.at(-2)).toBeCloseTo(41.75 - 1.605, 1);
    // 3 mm up the walls stand straight again.
    expect(crossings(rounded, 9)[1]).toBeCloseTo(-40.8, 5);
    // Without a scoop the floor's edges are rounded the same, which was sharp before (Discussion #2766).
    const plain = crossings(gridfinityTriangles(bin()), 6.95);
    expect(plain[1]).toBeCloseTo(-41.75 + 1.605, 1);
    expect(plain.at(-2)).toBeCloseTo(41.75 - 1.605, 1);
    expect(gridfinityPlan(bin()).floorRounding).toBeCloseTo(2.8, 9);
    expect(gridfinityPlan(bin({ gridfinityScoopFront: true })).floorRounding).toBeCloseTo(2.8, 9);
  });

  it("adds the mesh's floor rounding to a plain bin's volume (Discussion #2766)", () => {
    // A 2 x 1 x 3 bin, inside 81.6 x 39.6: the mesh's chords take 402.11 mm³ off the 23244.7224 of a sharp floor.
    expect(meshedFloorRounded(40.8, 19.8, 2.8)).toBeCloseTo(402.11, 2);
    expect(signedVolume(gridfinityTriangles(bin()))).toBeCloseTo(23244.7224 + meshedFloorRounded(40.8, 19.8, 2.8), 3);
  });

  it("leaves the floor sharp where the rounding has no room above it, and on a baseplate, a solid or filled bin and a square inside", () => {
    const rounding = (fields: Record<string, unknown>) => gridfinityPlan(bin(fields)).floorRounding;
    // Without the lip the rounding needs 2.8 + 0.05 mm up to the top: a floor of 18.15 has it, 18.2 not.
    expect(rounding({ gridfinityLip: false, height: 21, gridfinityFloorHeight: 18.15 })).toBeCloseTo(2.8, 9);
    expect(rounding({ gridfinityLip: false, height: 21, gridfinityFloorHeight: 18.2 })).toBe(0);
    // With it, up to where the lip's support leaves the wall, at 21 - 1.65 = 19.35.
    expect(rounding({ gridfinityFloorHeight: 16.5 })).toBeCloseTo(2.8, 9);
    expect(rounding({ gridfinityFloorHeight: 16.55 })).toBe(0);
    // A bin of 1 x 1 x 1 has 1.05 mm above its floor, or none with the lip; one of 2 units high has room.
    const unit = { width: 41.5, depth: 41.5 };
    expect(rounding({ ...unit, height: 7 + GRIDFINITY_LIP_HEIGHT })).toBe(0);
    expect(rounding({ ...unit, height: 7, gridfinityLip: false })).toBe(0);
    expect(rounding({ ...unit, height: 14 + GRIDFINITY_LIP_HEIGHT })).toBeCloseTo(2.8, 9);
    // A tray of 4 mm has 2.8 above its 1.2 mm floor, too little; 4.05 is enough.
    const tray = (height: number) => gridfinityPlan({ width: 80, depth: 40, height, gridfinityType: "tray" }).floorRounding;
    expect(tray(4)).toBe(0);
    expect(tray(4.05)).toBeCloseTo(2.8, 9);
    // The inner corners' radius goes with the wall: 3.75 - 2 = 1.75, and none from a wall of 3.75.
    expect(rounding({ gridfinityWallThickness: 2 })).toBeCloseTo(1.75, 9);
    expect(rounding({ gridfinityWallThickness: 3.75 })).toBe(0);
    expect(gridfinityPlan(plate()).floorRounding).toBe(0);
    expect(gridfinityPlan(bin({ gridfinityWallThickness: 20.75 })).solid).toBe(true);
    expect(rounding({ gridfinityWallThickness: 20.75 })).toBe(0);
    expect(gridfinityPlan(bin({ gridfinityFloorHeight: 25.4 })).filled).toBe(true);
    expect(rounding({ gridfinityFloorHeight: 25.4 })).toBe(0);
    // Raised to the highest a stacked bin clears there is no wall left inside to round.
    expect(rounding({ gridfinityFloorHeight: 19.35 })).toBe(0);
  });

  it("tells every scoop setting apart and keeps them all through a saved project", async () => {
    const settings: Record<string, unknown> = { gridfinityScoopRadius: 4.5 };
    Object.values(GRIDFINITY_SCOOP_WALL_KEYS).forEach((key) => Object.assign(settings, { [key]: true }));
    const scooped = canonicalizeShape(binShape(settings));
    Object.entries(settings).forEach(([key, value]) => {
      expect(workplaneShapesEqual(scooped, { ...scooped, [key]: typeof value === "boolean" ? !value : (value as number) + 1 })).toBe(false);
    });
    const exported = await exportLylProject({
      projectId: "scoops",
      projectName: "Scoops",
      createdAt: 1_700_000_000_000,
      modifiedAt: 1_700_000_100_000,
      shapes: [scooped],
      history: [editorHistoryEntry([scooped], [])],
      historyIndex: 0,
      assets: [],
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      snapGrid: DEFAULT_SNAP_GRID,
      placementElevation: 0,
    });
    const [loaded] = (await importLylProject(exported)).shapes;
    expect(workplaneShapesEqual(loaded, scooped)).toBe(true);
    expect(loaded).toMatchObject(settings);
    expect(sceneShape(scooped)).toMatchObject(settings);
    expect(cadModifierGridfinityForShape(scooped)).toMatchObject(settings);
    // The settings an MCP action passes on keep them, and so does a bin kept as the default for new ones.
    expect(normalizeShapeCustomizations({ gridfinity: settings }, {})).toMatchObject({ gridfinity: settings });
    expect(shapeDefaultsFromShape(scooped)).toMatchObject(settings);
    const asset = toolbarShapeAssets.find((entry) => entry.kind === "gridfinity")!;
    expect(makeShapeFromAsset(asset, { x: 0, z: 0 }, settings)).toMatchObject(settings);
  });
});

describe("gridfinity half-size grid", () => {
  let runtime: ManifoldToplevel;

  beforeAll(async () => {
    runtime = await manifoldModule();
    runtime.setup();
  });

  const half = (fields: Record<string, unknown> = {}) => bin({ gridfinityHalfGrid: true, ...fields });

  it("leaves a bin with the setting off, and every baseplate, exactly as it was", () => {
    expect(gridfinityTriangles(bin({ gridfinityHalfGrid: false }))).toEqual(gridfinityTriangles(bin()));
    expect(gridfinityTriangles(plate({ gridfinityHalfGrid: true }))).toEqual(gridfinityTriangles(plate()));
    expect(gridfinityPlan(plate({ gridfinityHalfGrid: true })).size).toEqual({ width: 84, depth: 42, height: 5 });
  });

  it("counts cells of 21 mm, a bin 0.5 mm smaller, up to 24 of them: the 503.5 mm of 12 whole units (#1917)", () => {
    expect(gridfinityPlan(half({ width: 20.5, depth: 62.5 })).size).toEqual({ width: 20.5, depth: 62.5, height: 25.4 });
    expect(gridfinityUnits(half({ width: 20.5, depth: 62.5 }))).toEqual({ x: 1, z: 3, y: 3 });
    expect(gridfinityUnits(half({ width: 1000, depth: 1 }))).toMatchObject({ x: 24, z: 1 });
    expect(gridfinityFootprintPatch(half({ width: 1000, depth: 1 }))).toMatchObject({ width: 503.5, depth: 20.5 });
    // A drag snaps to 21 mm cells: 30 mm is 1.45 cells, 33 mm 1.6.
    expect(gridfinityFootprintPatch(half({ width: 30, depth: 33 }))).toMatchObject({ width: 20.5, depth: 41.5 });
  });

  it("keeps the outline when switched on, and rounds to whole units when switched off", () => {
    // 2 x 1 whole units are 4 x 2 half units of the same 83.5 x 41.5; 6 x 6 are 12 x 12.
    expect(gridfinityShapePatch(bin(), { halfGrid: true })).toMatchObject({ gridfinityHalfGrid: true, width: 83.5, depth: 41.5 });
    expect(gridfinityShapePatch(bin({ width: 251.5, depth: 251.5 }), { halfGrid: true })).toMatchObject({ width: 251.5, depth: 251.5 });
    expect(gridfinityShapePatch(half(), { x: 12, z: 13 })).toMatchObject({ width: 251.5, depth: 272.5 });
    // 3 half units (62.5) round to 2 whole ones, 1 half unit to 1.
    expect(gridfinityShapePatch(half({ width: 62.5, depth: 20.5 }), { halfGrid: false })).toMatchObject({ gridfinityHalfGrid: false, width: 83.5, depth: 41.5 });
    // A half bin turned into a baseplate keeps its outline in whole units, and back again; an odd count is read as the
    // baseplate reads a size given to it, without the bin's 0.5 mm: 62.5 mm is 1 unit, as canonicalizeShape makes it.
    expect(gridfinityShapePatch(half(), { type: "baseplate" })).toMatchObject({ width: 84, depth: 42, height: 5 });
    expect(gridfinityShapePatch(half({ width: 62.5 }), { type: "baseplate" })).toMatchObject({ width: 42 });
    expect(gridfinityFootprintPatch({ ...half({ width: 62.5 }), gridfinityType: "baseplate" })).toMatchObject({ width: 42 });
    expect(gridfinityShapePatch(plate({ gridfinityHalfGrid: true }), { type: "bin" })).toMatchObject({ width: 83.5, depth: 41.5 });
    // Other changes leave the setting as it is.
    expect(gridfinityShapePatch(bin(), { lip: false })).not.toHaveProperty("gridfinityHalfGrid");
  });

  it("puts a foot under every 21 mm cell: 20.5 mm at the top, the specification's steps, 14.6 mm at the bottom", () => {
    // 2 x 1 half units: cells at x = -10.5 and 10.5. On the straight step (y 2) a foot is 10.25 - 2.15 = 8.1 from its middle;
    // at the bottom 10.25 - 2.95 = 7.3, widening at 45 degrees to 7.7 at y 0.4.
    const triangles = gridfinityTriangles(half({ width: 41.5, depth: 20.5 }));
    crossings(triangles, 2).forEach((x, i) => expect(x).toBeCloseTo([-18.6, -2.4, 2.4, 18.6][i], 9));
    crossings(triangles, 0.4).forEach((x, i) => expect(x).toBeCloseTo([-10.5 - 7.7, -10.5 + 7.7, 10.5 - 7.7, 10.5 + 7.7][i], 9));
    expect(crossings(triangles, 2)).toHaveLength(4);
  });

  it("is closed, wound outwards and one piece, with the lip, magnets, label shelves and scoops", () => {
    for (const fields of [
      { width: 20.5, depth: 20.5 },
      { width: 20.5, depth: 20.5, gridfinityLip: false, gridfinityMagnets: true },
      { width: 62.5, depth: 41.5, gridfinityMagnets: true },
      { width: 251.5, depth: 251.5, height: 7 + GRIDFINITY_LIP_HEIGHT, gridfinityMagnets: true },
      { width: 20.5, depth: 20.5, gridfinityLabelBack: true, gridfinityLabelFront: true, gridfinityLabelLeft: true, gridfinityLabelRight: true, gridfinityLabelCornerSize: 10 },
      { width: 62.5, depth: 20.5, gridfinityLabelBack: true, gridfinityScoopFront: true, gridfinityScoopLeft: true },
    ]) {
      const triangles = gridfinityLabelledTriangles(runtime, half(fields));
      expect(edgeProblems(triangles)).toBe(0);
      expect(signedVolume(triangles)).toBeGreaterThan(0);
      expect(components(triangles)).toBe(1);
    }
  });

  it("drills the magnet holes where a baseplate has them: one a foot, 2.5 mm towards its cell's corner on the 42 mm grid", () => {
    const holes = (fields: Record<string, unknown>) => gridfinityPlan(half({ gridfinityMagnets: true, ...fields })).magnetHoles.map(({ x, z }) => [x, z].map((n) => Number(n.toFixed(9))));
    // 2 x 2 half units: where a bin of one whole unit has them.
    expect(holes({ width: 41.5, depth: 41.5 }).sort()).toEqual([[-13, -13], [-13, 13], [13, -13], [13, 13]].sort());
    expect(holes({ width: 20.5, depth: 20.5 })).toEqual([[-2.5, -2.5]]);
    // 3 x 1: cells at x = -21, 0 and 21; the middle one's grid corner is on its right.
    expect(holes({ width: 62.5, depth: 20.5 })).toEqual([[-23.5, -2.5], [2.5, -2.5], [18.5, -2.5]]);
  });

  it("keeps the shelves' corners small enough in a bin of one half unit to leave 2 mm open between facing shelves", () => {
    // 18.6 mm inside: shelves of 4 mm on both sides and corner pieces of at most 9.3 - 1 - 4 = 4.3 mm.
    const pieces = gridfinityLabelPieces(half({ width: 20.5, depth: 20.5, gridfinityLabelBack: true, gridfinityLabelFront: true, gridfinityLabelCornerSize: 10 }))!;
    expect(pieces.shelves.map(({ profile }) => profile.width)).toEqual([4, 4]);
    pieces.corners.forEach(({ size }) => expect(size).toBeLessThanOrEqual(4.3 + 1e-9));
    // The Corner size field shows what is built.
    expect(gridfinityLabelCornerSize(half({ width: 20.5, depth: 20.5, gridfinityLabelCornerSize: 10 }))).toBeCloseTo(4.3, 9);
    // A bin of whole units keeps its 10 mm corners.
    expect(Math.max(...gridfinityLabelPieces(bin({ gridfinityLabelBack: true, gridfinityLabelCornerSize: 10 }))!.corners.map(({ size }) => size))).toBe(10);
  });

  it("keeps a half bin's size through a saved project, a new shape and the exact body", async () => {
    const shape = canonicalizeShape(binShape({ gridfinityHalfGrid: true, width: 20.5, depth: 62.5, size: 62.5 }));
    expect(shape).toMatchObject({ width: 20.5, depth: 62.5 });
    expect(workplaneShapesEqual(shape, { ...shape, gridfinityHalfGrid: false })).toBe(false);
    const exported = await exportLylProject({
      projectId: "half",
      projectName: "Half",
      createdAt: 1_700_000_000_000,
      modifiedAt: 1_700_000_100_000,
      shapes: [shape],
      history: [editorHistoryEntry([shape], [])],
      historyIndex: 0,
      assets: [],
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      snapGrid: DEFAULT_SNAP_GRID,
      placementElevation: 0,
    });
    const [loaded] = (await importLylProject(exported)).shapes;
    expect(loaded).toMatchObject({ gridfinityHalfGrid: true, width: 20.5, depth: 62.5 });
    expect(sceneShape(shape)).toMatchObject({ gridfinityHalfGrid: true });
    const asset = toolbarShapeAssets.find((entry) => entry.kind === "gridfinity")!;
    expect(canonicalizeShape(makeShapeFromAsset(asset, { x: 0, z: 0 }, { gridfinityHalfGrid: true, width: 20.5, depth: 20.5 }))).toMatchObject({ width: 20.5, depth: 20.5, gridfinityHalfGrid: true });
    expect(cadModifierGridfinityForShape(shape)).toMatchObject({ gridfinityHalfGrid: true, width: 20.5, depth: 62.5 });
    // The mesh that booleans and the exact body's check use has a foot under every cell: three under this bin, one under a whole one.
    const lowest = (s: WorkplaneShape) => meshForShape(s).vertices.filter(([, y]) => Math.abs(y) < 1e-6).length;
    expect(lowest(shape)).toBe(3 * lowest(canonicalizeShape(binShape({ width: 41.5, depth: 41.5, size: 41.5 }))));
    // The settings an MCP action passes on keep it, and so does a half bin kept as the default for new ones.
    expect(normalizeShapeCustomizations({ gridfinity: { gridfinityHalfGrid: true } }, {})).toMatchObject({ gridfinity: { gridfinityHalfGrid: true } });
    expect(shapeDefaultsFromShape(shape)).toMatchObject({ gridfinityHalfGrid: true, width: 20.5, depth: 62.5 });
  });
});

describe("gridfinity floor height", () => {
  let runtime: ManifoldToplevel;

  beforeAll(async () => {
    runtime = await manifoldModule();
    runtime.setup();
  });

  /** The inside of a 2 x 1 bin: 81.6 x 39.6 mm with corners of 2.8 mm. */
  const insideArea = 81.6 * 39.6 - (4 - Math.PI) * 2.8 * 2.8;

  it("leaves a bin with the floor unset or at 5.95 mm and a baseplate exactly as they were", () => {
    expect(gridfinityTriangles(bin({ gridfinityFloorHeight: 5.95 }))).toEqual(gridfinityTriangles(bin()));
    expect(gridfinityTriangles(bin({ gridfinityFloorHeight: 2 }))).toEqual(gridfinityTriangles(bin()));
    expect(gridfinityTriangles(plate({ gridfinityFloorHeight: 4 }))).toEqual(gridfinityTriangles(plate()));
  });

  it("rises to where the lip's support leaves the wall, 1.65 mm under the top, or to the top of a bin without the lip", () => {
    expect(gridfinityFloorHeight(bin())).toBeCloseTo(5.95, 9);
    expect(gridfinityFloorMaxHeight(bin())).toBeCloseTo(19.35, 9);
    expect(gridfinityFloorHeight(bin({ gridfinityFloorHeight: 19.35 }))).toBeCloseTo(19.35, 9);
    expect(gridfinityFloorHeight(bin({ gridfinityFloorHeight: 12 }))).toBe(12);
    expect(gridfinityFloorMaxHeight(bin({ gridfinityLip: false, height: 21 }))).toBe(21);
    expect(gridfinityFloorFits(bin({ gridfinityLip: false, height: 7 }))).toBe(true);
    expect(gridfinityFloorMaxHeight(bin({ gridfinityLip: false, height: 7 }))).toBe(7);
    // The feet of a bin stacked on the lip reach 0.35 mm into it: the highest floor stays 1.3 mm under them.
    expect(gridfinityFloorMaxHeight(bin())).toBeLessThanOrEqual(21 - 0.35 - 1.3 + 1e-9);
    // Within 0.05 mm of the highest it is raised onto it, so no sliver of wall is left.
    expect(gridfinityFloorHeight(bin({ gridfinityFloorHeight: 19.32 }))).toBeCloseTo(19.35, 9);
    expect(gridfinityFloorHeight(bin({ gridfinityFloorHeight: 19.2 }))).toBe(19.2);
    expect(gridfinityFloorHeight(bin({ gridfinityLip: false, height: 21, gridfinityFloorHeight: 20.99 }))).toBe(21);
    // 0.05 under the highest, where the field's 0.05 mm steps end, is raised onto it too.
    expect(gridfinityFloorHeight(bin({ gridfinityLip: false, height: 21, gridfinityFloorHeight: 20.95 }))).toBe(21);
    expect(gridfinityFloorHeight(bin({ gridfinityLip: false, height: 21, gridfinityFloorHeight: 20.9 }))).toBe(20.9);
  });

  it("fills the bin up to the floor: the inside's area times the rise", () => {
    // Within 0.1 %: the mesh draws the 2.8 mm corners as polygons.
    const plain = signedVolume(gridfinityTriangles(bin()));
    const raised = (gridfinityFloorHeight: number) => signedVolume(gridfinityTriangles(bin({ gridfinityFloorHeight }))) - plain;
    expect(raised(10) / (insideArea * (10 - 5.95))).toBeCloseTo(1, 3);
    // At the highest, 19.35, the floor has no room left for the rounding the bin on 5.95 has (Discussion #2766).
    expect((raised(19.35) + meshedFloorRounded(40.8, 19.8, 2.8)) / (insideArea * (19.35 - 5.95))).toBeCloseTo(1, 3);
  });

  it("leaves a bin without the lip raised to the top as one solid block", () => {
    const triangles = gridfinityTriangles(bin({ gridfinityLip: false, height: 21, gridfinityFloorHeight: 21 }));
    // At 15 mm up the only walls a line crosses are the outer ones.
    expect(crossings(triangles, 15)).toHaveLength(2);
    crossings(triangles, 15).forEach((x, i) => expect(x).toBeCloseTo([-41.75, 41.75][i], 9));
    expect(bounds(triangles).max[1]).toBe(21);
  });

  it("fills the lip too from the lip's top up: one solid block with a flat top at the lip's height", () => {
    const full = 21 + GRIDFINITY_LIP_HEIGHT;
    expect(gridfinityFloorFullHeight(bin())).toBeCloseTo(full, 9);
    expect(gridfinityFloorFullHeight(bin({ gridfinityLip: false, height: 21 }))).toBe(21);
    // From the lip's top up it is the lip's top; under it, up to the highest stacked floor as before.
    const floor = (value: number, fields = {}) => gridfinityFloorHeight(bin({ ...fields, gridfinityFloorHeight: value }));
    expect(floor(full)).toBeCloseTo(full, 9);
    expect(floor(100)).toBeCloseTo(full, 9);
    expect(floor(19.32)).toBeCloseTo(19.35, 9);
    // The field's step onto 19.35 lands a hair over it, which still stacks.
    expect(floor(5.95 + 0.05 * 268)).toBeCloseTo(19.35, 9);
    expect(floor(full - 0.01)).toBeCloseTo(19.35, 9);
    expect(floor(20.15, { gridfinityWallThickness: 2.5 })).toBeCloseTo(20.15, 9);
    expect(floor(20.2, { gridfinityWallThickness: 2.5 })).toBeCloseTo(20.15, 9);
    // 1 unit with the lip: its support reaches the wall at 7 - 1.65 = 5.35, under the floor, so a stacked bin leaves no
    // room to raise it; it can only be filled to the lip's top.
    const low = { height: 7 + GRIDFINITY_LIP_HEIGHT };
    expect(gridfinityFloorMaxHeight(bin(low))).toBe(5.95);
    expect(gridfinityFloorFits(bin(low))).toBe(true);
    expect(floor(7 + GRIDFINITY_LIP_HEIGHT, low)).toBeCloseTo(7 + GRIDFINITY_LIP_HEIGHT, 9);
    expect(floor(6, low)).toBe(5.95);
    // A floor saved at the highest that then stands over it, by a thinner wall or the lip switched on, stays at the highest
    // a stacked bin clears, as before; one unit lower, the highest of 4 units (26.35) is past the lip's top and fills.
    expect(floor(19.35, { gridfinityWallThickness: 0.8 })).toBeCloseTo(19.2, 9);
    expect(floor(21)).toBeCloseTo(19.35, 9);
    expect(floor(26.35)).toBeCloseTo(full, 9);
    // A thick wall's ledge, 20.15, stacks a floor over the 0.95 mm wall's 19.35 with its wall row and a side opened partly.
    expect(gridfinityWallFits(bin({ gridfinityWallThickness: 2.5, gridfinityFloorHeight: 20 }))).toBe(true);
    const opened = gridfinityPlan(bin({
      gridfinityWallThickness: 2.5, gridfinityFloorHeight: 20, gridfinityOpenBack: true, gridfinityOpenFront: true, gridfinityOpenLeft: true,
      gridfinityOpenRight: true, gridfinityOpenings: [{ side: "back", width: 20, align: "middle" }],
    }));
    expect([opened.floor, opened.wallThickness, opened.notches.length]).toEqual([20, 2.5, 1]);
    // A bin whose walls meet, one without the lip, a tray and a baseplate are as they were.
    expect(floor(30, { gridfinityWallThickness: 99 })).toBeCloseTo(20.15, 9);
    expect(floor(30, { gridfinityLip: false, height: 21 })).toBe(21);
    const tray = { gridfinityType: "tray" as const, width: 80, depth: 40, height: 20 };
    expect(floor(100, tray)).toBe(20);
    expect(gridfinityFloorFullHeight(plate())).toBe(5.95);
    const triangles = gridfinityTriangles(bin({ gridfinityFloorHeight: full }));
    // 2 mm under the lip's top a line crosses only the outer walls, and the top is at the lip's height.
    const across = crossings(triangles, full - 2);
    expect(across).toHaveLength(2);
    across.forEach((x, i) => expect(x).toBeCloseTo([-41.75, 41.75][i], 9));
    expect(bounds(triangles).max[1]).toBeCloseTo(full, 9);
    // The lip adds the outline's area times its height to the block a bin without it makes.
    const outlineArea = 83.5 * 41.5 - (4 - Math.PI) * 3.75 * 3.75;
    const block = signedVolume(gridfinityTriangles(bin({ gridfinityLip: false, height: 21, gridfinityFloorHeight: 21 })));
    expect((signedVolume(triangles) - block) / (outlineArea * GRIDFINITY_LIP_HEIGHT)).toBeCloseTo(1, 3);
  });

  it("builds nothing inside a filled bin: no shelves, scoops, dividers, open sides or lip chamfer", () => {
    const filled = bin({ gridfinityFloorHeight: 30 });
    const everything = bin({
      gridfinityFloorHeight: 30, gridfinityLabelBack: true, gridfinityScoopFront: true, gridfinityCompartmentsX: 2,
      gridfinityOpenLeft: true, gridfinityOpenRight: true, gridfinityLipChamfer: 0.5,
    });
    expect(gridfinityHasPieces(everything)).toBe(false);
    expect(gridfinityPlan(everything).lipChamfer).toBe(0);
    expect(gridfinityPlan(everything).notches).toHaveLength(0);
    expect(gridfinityTriangles(everything)).toEqual(gridfinityTriangles(filled));
    expect(gridfinityLabelledTriangles(runtime, everything)).toEqual(gridfinityTriangles(filled));
  });

  it("is closed, wound outwards and one piece at any height, with the lip or without, shelves, scoops, magnets and the half-size grid", () => {
    for (const fields of [
      { gridfinityFloorHeight: 10 },
      { gridfinityFloorHeight: 19.35 },
      { gridfinityFloorHeight: 19.345 },
      { gridfinityFloorHeight: 19.34 },
      { gridfinityFloorHeight: 30, gridfinityMagnets: true },
      { gridfinityFloorHeight: 30, gridfinityBinCornerRadius: 1 },
      { gridfinityFloorHeight: 30, gridfinityWallThickness: 2.5 },
      { gridfinityHalfGrid: true, width: 20.5, depth: 41.5, gridfinityFloorHeight: 30 },
      { height: 7 + GRIDFINITY_LIP_HEIGHT, gridfinityFloorHeight: 7 + GRIDFINITY_LIP_HEIGHT },
      { gridfinityLip: false, height: 21, gridfinityFloorHeight: 21 },
      { gridfinityLip: false, height: 21, gridfinityFloorHeight: 20.99 },
      { gridfinityLip: false, height: 21, gridfinityFloorHeight: 20.999 },
      { gridfinityLip: false, height: 7, gridfinityFloorHeight: 7 },
      { gridfinityFloorHeight: 9, gridfinityScoopFront: true, gridfinityScoopLeft: true, gridfinityLabelBack: true },
      { height: 42 + GRIDFINITY_LIP_HEIGHT, gridfinityFloorHeight: 20, gridfinityScoopBack: true, gridfinityLabelFront: true, gridfinityLabelLeft: true },
      { gridfinityFloorHeight: 15.5, gridfinityLabelBack: true, gridfinityLabelFront: true },
      { gridfinityHalfGrid: true, width: 20.5, depth: 41.5, gridfinityFloorHeight: 12, gridfinityMagnets: true },
    ]) {
      const triangles = gridfinityLabelledTriangles(runtime, bin(fields));
      expect(edgeProblems(triangles)).toBe(0);
      expect(signedVolume(triangles)).toBeGreaterThan(0);
      expect(components(triangles)).toBe(1);
    }
  });

  it("starts the scoops on the raised floor, narrows the shelves above it, and leaves both out once it leaves them no room", () => {
    // A scoop rises from the floor to the lip's support: 21 - 10 - 1.65 = 9.35 mm, half of it by default.
    expect(gridfinityScoopRadius(bin({ gridfinityScoopFront: true, gridfinityFloorHeight: 10 }))).toBeCloseTo(4.675, 9);
    expect(gridfinityScoopPieces(bin({ gridfinityScoopFront: true, gridfinityFloorHeight: 10 }))!.floor).toBe(10);
    // It needs 3.5 + 0.5 mm: up to a floor of 21 - 1.65 - 4 = 15.35.
    expect(gridfinityScoopFits(bin({ gridfinityFloorHeight: 15.35 }))).toBe(true);
    expect(gridfinityScoopFits(bin({ gridfinityFloorHeight: 15.4 }))).toBe(false);
    expect(gridfinityScoopPieces(bin({ gridfinityScoopFront: true, gridfinityFloorHeight: 15.4 }))).toBeNull();
    // A shelf's underside ends 0.5 mm above the floor and the narrowest shelf is 4 mm: up to a floor of
    // 21 - 0.85 - 1.2 - 0.5 - 4 tan 36 = 15.54.
    expect(gridfinityLabelPieces(bin({ gridfinityLabelBack: true, gridfinityFloorHeight: 15.5 }))!.floor).toBe(15.5);
    // With the floor at 10 the widest shelf is (21 - 0.85 - 1.2 - 10 - 0.5) / tan 36 = 11.70 mm, under the 14 mm it has by default.
    const [shelf] = gridfinityLabelPieces(bin({ gridfinityLabelBack: true, gridfinityFloorHeight: 10 }))!.shelves;
    expect(shelf.profile.width).toBeCloseTo((21 - 0.85 - 1.2 - 10 - 0.5) / Math.tan((36 * Math.PI) / 180), 9);
    expect(gridfinityLabelFits(bin({ gridfinityFloorHeight: 15.5 }))).toBe(true);
    expect(gridfinityLabelFits(bin({ gridfinityFloorHeight: 15.6 }))).toBe(false);
    expect(gridfinityLabelPieces(bin({ gridfinityLabelBack: true, gridfinityFloorHeight: 15.6 }))).toBeNull();
    expect(gridfinityLabelledTriangles(runtime, bin({ gridfinityLabelBack: true, gridfinityScoopFront: true, gridfinityFloorHeight: 16 }))).toEqual(gridfinityTriangles(bin({ gridfinityFloorHeight: 16 })));
  });

  it("keeps the floor height through a saved project, the settings and the exact body", async () => {
    const settings = { gridfinityFloorHeight: 12.5 };
    const shape = canonicalizeShape(binShape(settings));
    expect(workplaneShapesEqual(shape, { ...shape, gridfinityFloorHeight: 13 })).toBe(false);
    const exported = await exportLylProject({
      projectId: "floor",
      projectName: "Floor",
      createdAt: 1_700_000_000_000,
      modifiedAt: 1_700_000_100_000,
      shapes: [shape],
      history: [editorHistoryEntry([shape], [])],
      historyIndex: 0,
      assets: [],
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      snapGrid: DEFAULT_SNAP_GRID,
      placementElevation: 0,
    });
    const [loaded] = (await importLylProject(exported)).shapes;
    expect(workplaneShapesEqual(loaded, shape)).toBe(true);
    expect(loaded).toMatchObject(settings);
    expect(sceneShape(shape)).toMatchObject(settings);
    expect(cadModifierGridfinityForShape(shape)).toMatchObject(settings);
    expect(normalizeShapeCustomizations({ gridfinity: settings }, {})).toMatchObject({ gridfinity: settings });
    expect(shapeDefaultsFromShape(shape)).toMatchObject(settings);
    const asset = toolbarShapeAssets.find((entry) => entry.kind === "gridfinity")!;
    expect(makeShapeFromAsset(asset, { x: 0, z: 0 }, settings)).toMatchObject(settings);
    // The mesh that booleans and the exact body's check use has the raised floor.
    const meshVolume = (s: WorkplaneShape) => { const { vertices, faces } = meshForShape(s); return signedVolume(faces.map((face) => face.map((i) => vertices[i]) as V[])); };
    expect((meshVolume(shape) - meshVolume(canonicalizeShape(binShape({})))) / (insideArea * (12.5 - 5.95))).toBeCloseTo(1, 3);
  });
});

describe("gridfinity bins without compartments, unchanged by them", () => {
  let runtime: ManifoldToplevel;

  beforeAll(async () => {
    runtime = await manifoldModule();
    runtime.setup();
  });

  const round9 = (n: number) => Number(n.toFixed(9));
  /** A shelf as [wall, width, from, to] and its strip setting where it has one. */
  const profileOf = ({ wall, width, from, to, strip }: GridfinityLabelProfile) => [wall, round9(width), round9(from), round9(to), ...(strip === undefined ? [] : [strip])];
  /** A corner piece or rounded end as [x, z, a.x, a.z, b.x, b.z, size, round, reach along a, reach along b]. */
  const cornerOf = ({ at, a, b, size, round, reachA, reachB }: GridfinityLabelCornerShape) => [round9(at.x), round9(at.z), round9(a.x), round9(a.z), round9(b.x), round9(b.z), round9(size), round, round9(reachA), round9(reachB)];
  /** Every field of the shelf pieces, to 1e-9: each shelf with its rounded ends, each corner piece with the shelves it lies under. */
  const shelvesOf = (fields: Record<string, unknown>) => {
    const pieces = gridfinityLabelPieces(bin(fields));
    return pieces && {
      top: round9(pieces.top),
      floor: round9(pieces.floor),
      inside: [round9(pieces.inside.hx), round9(pieces.inside.hz), round9(pieces.inside.radius)],
      shelves: pieces.shelves.map(({ profile, notches }) => [profileOf(profile), notches.map(cornerOf)]),
      corners: pieces.corners.map((corner) => [...cornerOf(corner), corner.under.map(profileOf)]),
    };
  };

  it("builds the same mesh and shelves for every bin of one compartment and every baseplate as before dividers came in", () => {
    // Taken before dividers came in: triangles and volume of the bin's own mesh and of the display mesh, and the
    // shelf pieces. A bin without dividers must come out exactly as it did then, but for its floor's rounding (Discussion
    // #2766): its own mesh's volume as then with the rounding added, as calculated by hand; the triangles and the display
    // mesh, whose shelves stand on the rounding, taken again with it.
    const big = { width: 125.5, depth: 83.5, height: 42 + GRIDFINITY_LIP_HEIGHT };
    for (const [fields, triangles, volume, labelledTriangles, labelledVolume, shelves] of [
      [{}, 1692, 23244.7224, 1692, 23646.8348, null],
      [{ gridfinityLip: false, height: 21 }, 1440, 21309.5035, 1440, 21711.6159, null],
      [{ gridfinityMagnets: true }, 2716, 22611.6933, 2716, 23013.8057, null],
      [{ width: 41.5, depth: 41.5 }, 1228, 12402.4573, 1228, 12659.9244, null],
      [{ gridfinityHalfGrid: true, width: 20.5, depth: 20.5 }, 1228, 3459.6073, 1228, 3572.4292, null],
      [{ gridfinityFloorHeight: 12.5 }, 1692, 44365.0148, 1692, 44767.1272, null],
      [{ gridfinityScoopFront: true }, 1692, 23244.7224, 1456, 24251.216, null],
      [{ gridfinityScoopFront: true, gridfinityScoopBack: true, gridfinityScoopLeft: true, gridfinityScoopRight: true }, 1692, 23244.7224, 1328, 25374.4196, null],
      [
        { gridfinityLabelBack: true, gridfinityLabelLeft: true, gridfinityLabelRight: true },
        1692, 23244.7224, 1828, 35867.6515,
        {
          top: 20.15,
          floor: 5.95,
          inside: [40.8, 19.8, 2.8],
          shelves: [[["back", 14, -41.8, 41.8], []], [["left", 14, -20.8, 20.8], []], [["right", 14, -20.8, 20.8], []]],
          corners: [
            [-26.8, -5.8, 1, 0, 0, 1, 2, true, 1, 0, [["back", 14, -41.8, 41.8], ["back", 16, -41.8, 41.8, true], ["left", 14, -20.8, 20.8], ["left", 16, -20.8, 20.8, true]]],
            [26.8, -5.8, -1, 0, 0, 1, 2, true, 1, 0, [["back", 14, -41.8, 41.8], ["back", 16, -41.8, 41.8, true], ["right", 14, -20.8, 20.8], ["right", 16, -20.8, 20.8, true]]],
            [-26.8, 19.8, 0, -1, 1, 0, 2, true, 1, 0, [["left", 14, -20.8, 20.8], ["left", 16, -20.8, 20.8, true]]],
            [26.8, 19.8, 0, -1, -1, 0, 2, true, 1, 0, [["right", 14, -20.8, 20.8], ["right", 16, -20.8, 20.8, true]]],
          ],
        },
      ],
      [
        { gridfinityLabelFront: true, gridfinityLabelFrontLength: 36, gridfinityLabelFrontOffset: -10, gridfinityLabelCorner: "chamfer" },
        1692, 23244.7224, 1556, 26845.6233,
        {
          top: 20.15,
          floor: 5.95,
          inside: [40.8, 19.8, 2.8],
          shelves: [[["front", 14, -8, 28], []]],
          corners: [
            [8, 19.8, 1, 0, 0, -1, 2, false, 0, 1, [["front", 14, -41.8, 41.8]]],
            [-28, 19.8, -1, 0, 0, -1, 2, false, 0, 1, [["front", 14, -41.8, 41.8]]],
          ],
        },
      ],
      [
        { gridfinityLabelBack: true, gridfinityLabelBackLength: 30, gridfinityLabelBackOffset: 100 },
        1692, 23244.7224, 1678, 26263.3754,
        {
          top: 20.15,
          floor: 5.95,
          inside: [40.8, 19.8, 2.8],
          shelves: [[["back", 14, 10.8, 41.8], [[10.8, -5.8, 1, 0, 0, -1, 2, true, 1, 1]]]],
          corners: [
            [10.8, -19.8, -1, 0, 0, 1, 2, true, 0, 1, [["back", 14, -41.8, 41.8]]],
            [40.8, -5.8, -1, 0, 0, 1, 2, true, 1, 0, [["back", 14, -41.8, 41.8], ["back", 16, -41.8, 41.8, true]]],
          ],
        },
      ],
      [
        { gridfinityLabelBack: true, gridfinityLabelLeft: true, gridfinityLabelBackWidth: 6, gridfinityLabelLeftWidth: 16 },
        1692, 23244.7224, 1732, 29348.3455,
        {
          top: 20.15,
          floor: 5.95,
          inside: [40.8, 19.8, 2.8],
          shelves: [[["back", 6, -41.8, 41.8], []], [["left", 16, -20.8, 20.8], []]],
          corners: [
            [-24.8, -13.8, 1, 0, 0, 1, 2, true, 1, 0, [["back", 6, -41.8, 41.8], ["back", 8, -41.8, 41.8, true], ["left", 16, -20.8, 20.8], ["left", 18, -20.8, 20.8, true]]],
            [40.8, -13.8, -1, 0, 0, 1, 2, true, 1, 0, [["back", 6, -41.8, 41.8], ["back", 8, -41.8, 41.8, true]]],
            [-24.8, 19.8, 0, -1, 1, 0, 2, true, 1, 0, [["left", 16, -20.8, 20.8], ["left", 18, -20.8, 20.8, true]]],
          ],
        },
      ],
      [
        { ...big, gridfinityLabelBack: true, gridfinityLabelFront: true, gridfinityLabelLeft: true, gridfinityLabelRight: true },
        3216, 71039.5996, 3070, 104046.1933,
        {
          top: 41.15,
          floor: 5.95,
          inside: [61.8, 40.8, 2.8],
          shelves: [[["back", 14, -62.8, 62.8], []], [["front", 14, -62.8, 62.8], []], [["left", 14, -41.8, 41.8], []], [["right", 14, -41.8, 41.8], []]],
          corners: [
            [-47.8, -26.8, 1, 0, 0, 1, 2, true, 1, 0, [["back", 14, -62.8, 62.8], ["back", 16, -62.8, 62.8, true], ["left", 14, -41.8, 41.8], ["left", 16, -41.8, 41.8, true]]],
            [47.8, -26.8, -1, 0, 0, 1, 2, true, 1, 0, [["back", 14, -62.8, 62.8], ["back", 16, -62.8, 62.8, true], ["right", 14, -41.8, 41.8], ["right", 16, -41.8, 41.8, true]]],
            [47.8, 26.8, -1, 0, 0, -1, 2, true, 1, 0, [["front", 14, -62.8, 62.8], ["front", 16, -62.8, 62.8, true], ["right", 14, -41.8, 41.8], ["right", 16, -41.8, 41.8, true]]],
            [-47.8, 26.8, 1, 0, 0, -1, 2, true, 1, 0, [["front", 14, -62.8, 62.8], ["front", 16, -62.8, 62.8, true], ["left", 14, -41.8, 41.8], ["left", 16, -41.8, 41.8, true]]],
          ],
        },
      ],
    ] as const) {
      const context = JSON.stringify(fields);
      const plain = gridfinityTriangles(bin(fields));
      const labelled = gridfinityLabelledTriangles(runtime, bin(fields));
      const { size } = gridfinityPlan(bin(fields));
      expect(plain.length, context).toBe(triangles);
      expect(signedVolume(plain), context).toBeCloseTo(volume + meshedFloorRounded(size.width / 2 - 0.95, size.depth / 2 - 0.95, 2.8), 3);
      expect(labelled.length, context).toBe(labelledTriangles);
      expect(signedVolume(labelled), context).toBeCloseTo(labelledVolume, 3);
      expect(shelvesOf(fields), context).toEqual(shelves);
      // Every side's open switch stored as off builds the same (#682).
      const closed = { ...fields, gridfinityOpenBack: false, gridfinityOpenFront: false, gridfinityOpenLeft: false, gridfinityOpenRight: false };
      expect(gridfinityTriangles(bin(closed)), context).toEqual(plain);
      expect(gridfinityLabelledTriangles(runtime, bin(closed)), context).toEqual(labelled);
      expect(shelvesOf(closed), context).toEqual(shelves);
    }
    const baseplate = gridfinityTriangles(plate());
    expect(baseplate.length).toBe(812);
    expect(signedVolume(baseplate)).toBeCloseTo(2826.9698, 3);
    expect(gridfinityLabelledTriangles(runtime, plate())).toEqual(baseplate);
  });
});

describe("gridfinity bins with every side closed, unchanged by open sides", { timeout: 30_000 }, () => {
  let runtime: ManifoldToplevel;

  beforeAll(async () => {
    runtime = await manifoldModule();
    runtime.setup();
  });

  const closed = { gridfinityOpenBack: false, gridfinityOpenFront: false, gridfinityOpenLeft: false, gridfinityOpenRight: false };

  it("builds the same compartments, dividers and bounds as before open sides came in, also with every side switched off", () => {
    // Taken before open sides came in (#682): triangles and volume of the display mesh, the dividers' and the floors'
    // bounds, and each compartment's middle and half sizes. A scooped bin's floor is rounded by its compartments alone.
    const even = [[-27.6, -10.2, 13.2, 9.6], [0, -10.2, 13.2, 9.6], [27.6, -10.2, 13.2, 9.6], [-27.6, 10.2, 13.2, 9.6], [0, 10.2, 13.2, 9.6], [27.6, 10.2, 13.2, 9.6]];
    for (const [fields, triangles, volume, dividers, floors, cells] of [
      [{ gridfinityScoopFront: true }, 3868, 28364.9445, 3156.200072676, 1791.343643112, even],
      [{ gridfinityScoopFront: true, gridfinityCompartmentLabels: [{ column: 1, row: 1, side: "back" }] }, 3986, 29894.3147, 3156.200072676, 1791.343643112, even],
      [
        { gridfinityDividerPositionsX: [10, 60.3], gridfinityDividerPositionsZ: [25.5] }, 3640, 27274.3485, 3156.200072676, 832.455566956,
        [[-36.1, -7.35, 4.7, 12.45], [-5.65, -7.35, 24.55, 12.45], [30.45, -7.35, 10.35, 12.45], [-36.1, 13.05, 4.7, 6.75], [-5.65, 13.05, 24.55, 6.75], [30.45, 13.05, 10.35, 6.75]],
      ],
      [{ gridfinityLip: false, height: 21 }, 3446, 25348.1282, 3176.959865306, 832.455566956, even],
      // Divided one way only: the compartments still round the floor, and the bin's own wall does not.
      [{ gridfinityCompartmentsZ: 1 }, 2308, 25419.7749, 1526.857684369, 622.163139511, [[-27.6, 0, 13.2, 19.8], [0, 0, 13.2, 19.8], [27.6, 0, 13.2, 19.8]]],
      [{ gridfinityCompartmentsX: 1 }, 1852, 25393.1465, 1479.108842184, 648.976419476, [[0, -10.2, 40.8, 9.6], [0, 10.2, 40.8, 9.6]]],
    ] as const) {
      for (const shape of [bin({ gridfinityCompartmentsX: 3, gridfinityCompartmentsZ: 2, ...fields }), bin({ gridfinityCompartmentsX: 3, gridfinityCompartmentsZ: 2, ...fields, ...closed })]) {
        const context = JSON.stringify(shape);
        const mesh = gridfinityLabelledTriangles(runtime, shape) as V[][];
        expect(mesh.length, context).toBe(triangles);
        expect(signedVolume(mesh), context).toBeCloseTo(volume, 3);
        const pieces = gridfinityCompartmentPieces(shape)!;
        expect(pieces.cells.map((cell) => [cell.centre.x, cell.centre.z, cell.inside.hx, cell.inside.hz].map((n) => Number(n.toFixed(9)) + 0)), context).toEqual(cells);
        expect(gridfinityDividerBound(gridfinityPlan(shape), pieces), context).toBeCloseTo(dividers, 8);
        expect(gridfinityCompartmentFloorBound(gridfinityPlan(shape), pieces), context).toBeCloseTo(floors, 8);
      }
    }
  });

  it("leaves a solid block as it was with a side switched on: it has no sides to open", () => {
    const block = { gridfinityLip: false, height: 21, gridfinityFloorHeight: 21 };
    expect(gridfinityTriangles(bin({ ...block, gridfinityOpenFront: true }))).toStrictEqual(gridfinityTriangles(bin(block)));
  });
});

// Each case builds whole bins through Manifold; on a slow CI runner one took longer than the default 5 s (PR #657).
