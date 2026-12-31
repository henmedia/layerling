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

describe("gridfinity dividers", { timeout: 30_000 }, () => {
  beforeAll(async () => {
    const rt = await manifoldModule();
    rt.setup();
    rememberManifoldRuntime(rt);
  });
  let runtime: ManifoldToplevel;

  beforeAll(async () => {
    runtime = await manifoldModule();
    runtime.setup();
  });

  /** A bin of 6 x 6 x 3 units. */
  const large = { width: 251.5, depth: 251.5 };
  const count = (fields: Record<string, unknown>) => [gridfinityCompartmentCount(bin(fields), "x"), gridfinityCompartmentCount(bin(fields), "z")];
  const cellsOf = (fields: Record<string, unknown>) => gridfinityCompartments(bin(fields))!.cells;

  it("leaves a bin of one compartment, a bin too low for dividers and a baseplate exactly as they were", () => {
    const divided = { gridfinityCompartmentsX: 3, gridfinityCompartmentsZ: 2 };
    for (const fields of [{}, { gridfinityCompartmentsX: 1, gridfinityCompartmentsZ: 1, gridfinityDividerPositionsX: [20] }, { gridfinityDividerThickness: 2 }]) {
      expect(gridfinityTriangles(bin(fields)), JSON.stringify(fields)).toEqual(gridfinityTriangles(bin()));
      expect(gridfinityLabelledTriangles(runtime, bin(fields)), JSON.stringify(fields)).toEqual(gridfinityTriangles(bin()));
      expect(gridfinityCompartments(bin(fields)), JSON.stringify(fields)).toBeNull();
    }
    // 1 height unit with the lip, and 3 units with the floor raised to 17.2: no room for a divider.
    for (const fields of [{ height: 7 + GRIDFINITY_LIP_HEIGHT }, { gridfinityFloorHeight: 17.2 }]) {
      expect(gridfinityLabelledTriangles(runtime, bin({ ...fields, ...divided })), JSON.stringify(fields)).toEqual(gridfinityTriangles(bin(fields)));
      expect(gridfinityCompartments(bin({ ...fields, ...divided })), JSON.stringify(fields)).toBeNull();
      expect(count({ ...fields, ...divided }), JSON.stringify(fields)).toEqual([1, 1]);
    }
    expect(gridfinityLabelledTriangles(runtime, plate(divided))).toEqual(gridfinityTriangles(plate()));
    expect(gridfinityCompartments(plate(divided))).toBeNull();
  });

  it("is offered only while the divider top, 0.85 mm under the top, stands at least 3 mm above the floor", () => {
    // 1 unit: 7 - 0.85 - 5.95 = 0.2; 2 units: 7.2; 3 units with the floor at 17.15: 3.0, at 17.2: 2.95.
    expect(gridfinityDividerFits(bin({ height: 7 + GRIDFINITY_LIP_HEIGHT }))).toBe(false);
    expect(gridfinityDividerFits(bin({ height: 14 + GRIDFINITY_LIP_HEIGHT }))).toBe(true);
    expect(gridfinityDividerFits(bin({ gridfinityFloorHeight: 17.15 }))).toBe(true);
    expect(gridfinityDividerFits(bin({ gridfinityFloorHeight: 17.2 }))).toBe(false);
    // Without the lip the same.
    expect(gridfinityDividerFits(bin({ gridfinityLip: false, height: 7 }))).toBe(false);
    expect(gridfinityDividerFits(bin({ gridfinityLip: false, height: 14 }))).toBe(true);
    expect(gridfinityDividerFits(bin({ gridfinityLip: false, height: 21, gridfinityFloorHeight: 17.15 }))).toBe(true);
    expect(gridfinityDividerFits(bin({ gridfinityLip: false, height: 21, gridfinityFloorHeight: 17.2 }))).toBe(false);
    expect(gridfinityDividerFits(plate())).toBe(false);
  });

  it("spaces the dividers evenly unless they were moved, measured from the inside of the wall to their middle", () => {
    const fields = { gridfinityCompartmentsX: 3, gridfinityCompartmentsZ: 2 };
    // 81.6 x 39.6 inside: compartments of (81.6 - 2 x 1.2) / 3 = 26.4 across and (39.6 - 1.2) / 2 = 19.2 deep.
    gridfinityDividerPositions(bin(fields), "x").forEach((p, i) => expect(p).toBeCloseTo([27, 54.6][i], 9));
    gridfinityDividerPositions(bin(fields), "z").forEach((p, i) => expect(p).toBeCloseTo([19.8][i], 9));
    expect(gridfinityDividerPositions(bin(fields), "x")).toHaveLength(2);
    expect(gridfinityDividerPositions(bin(fields), "z")).toHaveLength(1);
    const compartments = gridfinityCompartments(bin(fields))!;
    expect(compartments.thickness).toBe(1.2);
    compartments.xs.forEach((x, i) => expect(x).toBeCloseTo([-13.8, 13.8][i], 9));
    compartments.zs.forEach((z, i) => expect(z).toBeCloseTo([0][i], 9));
    expect(compartments.cells).toHaveLength(6);
    const xs = [[-40.8, -14.4], [-13.2, 13.2], [14.4, 40.8]];
    const zs = [[-19.8, -0.6], [0.6, 19.8]];
    compartments.cells.forEach((cell) => {
      const context = `${cell.column},${cell.row}`;
      expect(cell.x0, context).toBeCloseTo(xs[cell.column][0], 9);
      expect(cell.x1, context).toBeCloseTo(xs[cell.column][1], 9);
      expect(cell.z0, context).toBeCloseTo(zs[cell.row][0], 9);
      expect(cell.z1, context).toBeCloseTo(zs[cell.row][1], 9);
      expect(cell.hx, context).toBeCloseTo(13.2, 9);
      expect(cell.hz, context).toBeCloseTo(9.6, 9);
      expect(cell.centre.x, context).toBeCloseTo((xs[cell.column][0] + xs[cell.column][1]) / 2, 9);
      expect(cell.centre.z, context).toBeCloseTo((zs[cell.row][0] + zs[cell.row][1]) / 2, 9);
      expect(cell.onWall, context).toEqual({ back: cell.row === 0, front: cell.row === 1, left: cell.column === 0, right: cell.column === 2 });
    });
    // Counted from the back left, row by row.
    expect(compartments.cells.map(({ column, row }) => [column, row])).toEqual([[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1]]);
    for (const t of [0.8, 3]) {
      cellsOf({ gridfinityCompartmentsX: 3, gridfinityDividerThickness: t }).forEach((cell) => expect(cell.x1 - cell.x0, `${t}`).toBeCloseTo((81.6 - 2 * t) / 3, 9));
    }
  });

  it("takes the divider thickness between 0.8 and 3 mm, 1.2 unless set, and whole numbers of compartments", () => {
    expect(gridfinityDividerThickness(bin())).toBe(1.2);
    expect(gridfinityDividerThickness(bin({ gridfinityDividerThickness: 2 }))).toBe(2);
    expect(gridfinityDividerThickness(bin({ gridfinityDividerThickness: 0.5 }))).toBe(0.8);
    expect(gridfinityDividerThickness(bin({ gridfinityDividerThickness: 5 }))).toBe(3);
    expect(gridfinityDividerThickness(bin({ gridfinityDividerThickness: Number.NaN }))).toBe(1.2);
    expect(count({ gridfinityCompartmentsX: 1.5, gridfinityCompartmentsZ: 2.4 })).toEqual([2, 2]);
    expect(count({ gridfinityCompartmentsX: 0, gridfinityCompartmentsZ: -3 })).toEqual([1, 1]);
    expect(count({ gridfinityCompartmentsX: Number.NaN })).toEqual([1, 1]);
    expect(count({})).toEqual([1, 1]);
  });

  it("takes at most 4 compartments a grid unit each way and 40 in all, lowering the number across first", () => {
    expect(gridfinityUnitCompartments(bin({ width: 41.5 }), "x")).toBe(4);
    expect(gridfinityUnitCompartments(bin({ width: 41.5, gridfinityDividerThickness: 3 }), "x")).toBe(4);
    expect(gridfinityUnitCompartments(bin({ gridfinityHalfGrid: true, width: 20.5, depth: 20.5 }), "x")).toBe(2);
    expect(gridfinityUnitCompartments(bin(large), "z")).toBe(24);
    expect(gridfinityUnitCompartments(bin({ gridfinityHalfGrid: true, width: 125.5, depth: 20.5 }), "x")).toBe(12);
    // At that many with 3 mm dividers every compartment still has room: (39.6 - 3 x 3) / 4 = 7.65 and (18.6 - 3) / 2 = 7.8.
    cellsOf({ width: 41.5, gridfinityCompartmentsX: 9, gridfinityDividerThickness: 3 }).forEach((cell) => expect(cell.x1 - cell.x0).toBeCloseTo(7.65, 9));
    cellsOf({ gridfinityHalfGrid: true, width: 20.5, depth: 20.5, gridfinityCompartmentsX: 9, gridfinityDividerThickness: 3 }).forEach((cell) => expect(cell.x1 - cell.x0).toBeCloseTo(7.8, 9));
    for (const [fields, built] of [
      [{ ...large, gridfinityCompartmentsX: 10, gridfinityCompartmentsZ: 10 }, [4, 10]],
      [{ ...large, gridfinityCompartmentsX: 20, gridfinityCompartmentsZ: 5 }, [8, 5]],
      [{ ...large, gridfinityCompartmentsX: 24, gridfinityCompartmentsZ: 24 }, [1, 24]],
      [{ ...large, gridfinityCompartmentsX: 20, gridfinityCompartmentsZ: 6 }, [6, 6]],
      [{ ...large, gridfinityCompartmentsX: 30, gridfinityCompartmentsZ: 1 }, [24, 1]],
      [{ width: 251.5, gridfinityCompartmentsX: 24, gridfinityCompartmentsZ: 4 }, [10, 4]],
      [{ width: 41.5, depth: 41.5, gridfinityCompartmentsZ: 9 }, [1, 4]],
    ] as const) {
      expect(count(fields), JSON.stringify(fields)).toEqual(built);
      expect(cellsOf(fields), JSON.stringify(fields)).toHaveLength(built[0] * built[1]);
    }
    // What the settings window offers: with 5 deep at most 8 across, and with 8 across at most 5 deep.
    expect(gridfinityCompartmentMax(bin({ ...large, gridfinityCompartmentsZ: 5 }), "x")).toBe(8);
    expect(gridfinityCompartmentMax(bin({ ...large, gridfinityCompartmentsX: 8, gridfinityCompartmentsZ: 5 }), "z")).toBe(5);
    expect(gridfinityCompartmentMax(bin(large), "x")).toBe(24);
    expect(gridfinityCompartmentMax(bin(), "z")).toBe(4);
  });

  it("keeps every compartment at least 6 mm wide however the dividers were moved, and spaces a list of the wrong length evenly", () => {
    // 2 deep in 39.6 mm: a divider's middle stays between 6.6 and 33.
    const deep = (positions: number[]) => gridfinityDividerPositions(bin({ gridfinityCompartmentsZ: 2, gridfinityDividerPositionsZ: positions }), "z");
    expect(deep([3])[0]).toBeCloseTo(6.6, 9);
    expect(deep([36])[0]).toBeCloseTo(33, 9);
    expect(deep([12.5])).toEqual([12.5]);
    // Three across pushed onto one another keep 6 mm and a divider between their middles.
    const across = (positions: number[]) => gridfinityDividerPositions(bin({ gridfinityCompartmentsX: 3, gridfinityDividerPositionsX: positions }), "x");
    across([40, 40]).forEach((p, i) => expect(p).toBeCloseTo([40, 47.2][i], 9));
    across([80, 80]).forEach((p, i) => expect(p).toBeCloseTo([67.8, 75][i], 9));
    across([50, 20]).forEach((p, i) => expect(p).toBeCloseTo([20, 50][i], 9));
    across([30]).forEach((p, i) => expect(p).toBeCloseTo([27, 54.6][i], 9));
    across([30, 40, 50]).forEach((p, i) => expect(p).toBeCloseTo([27, 54.6][i], 9));
    cellsOf({ gridfinityCompartmentsX: 3, gridfinityDividerPositionsX: [0, 0] }).forEach((cell) => expect(cell.x1 - cell.x0).toBeGreaterThanOrEqual(6 - 1e-9));
  });

  it("offers each divider the room between its neighbours in steps of 0.1 mm", () => {
    const limits = (fields: Record<string, unknown>, axis: "x" | "z", index: number) => {
      const { min, max } = gridfinityDividerLimits(bin(fields), axis, index)!;
      return [Number(min.toFixed(9)), Number(max.toFixed(9))];
    };
    expect(limits({ gridfinityCompartmentsZ: 2 }, "z", 0)).toEqual([6.6, 33]);
    expect(limits({ gridfinityCompartmentsX: 3 }, "x", 0)).toEqual([6.6, 47.4]);
    expect(limits({ gridfinityCompartmentsX: 3 }, "x", 1)).toEqual([34.2, 75]);
    // 1.25 mm thick: 6.625 and 32.975 are rounded inwards onto the slider's steps.
    expect(limits({ gridfinityCompartmentsZ: 2, gridfinityDividerThickness: 1.25 }, "z", 0)).toEqual([6.7, 32.9]);
    expect(gridfinityDividerLimits(bin({ gridfinityCompartmentsZ: 2 }), "x", 0)).toBeNull();
    expect(gridfinityDividerLimits(bin({ gridfinityCompartmentsZ: 2 }), "z", 1)).toBeNull();
    // 1.7 mm thick in one unit: the dividers built at 6.85 and 14.55 sit off the steps, the first with no room at all.
    // Its slider keeps it where it is instead of offering 6.9 to 6.8, and the second's starts at it.
    const tight = bin({ width: 41.5, gridfinityCompartmentsX: 3, gridfinityDividerThickness: 1.7, gridfinityDividerPositionsX: [6.6, 13.8] });
    expect(gridfinityDividerPositions(tight, "x").map((p) => Number(p.toFixed(9)))).toEqual([6.85, 14.55]);
    expect(limits({ width: 41.5, gridfinityCompartmentsX: 3, gridfinityDividerThickness: 1.7, gridfinityDividerPositionsX: [6.6, 13.8] }, "x", 0)).toEqual([6.85, 6.85]);
    expect(limits({ width: 41.5, gridfinityCompartmentsX: 3, gridfinityDividerThickness: 1.7, gridfinityDividerPositionsX: [6.6, 13.8] }, "x", 1)).toEqual([14.55, 32.7]);
    gridfinityDividerPositions(tight, "x").forEach((p, i) => {
      const { min, max } = gridfinityDividerLimits(tight, "x", i)!;
      expect(min, `${i}`).toBeLessThanOrEqual(p);
      expect(max, `${i}`).toBeGreaterThanOrEqual(p);
    });
    // Moving the first one anywhere writes the places it already has.
    gridfinityDividerPositionPatch(tight, "x", 0, 6.9).gridfinityDividerPositionsX!.forEach((p, i) => expect(p).toBeCloseTo([6.85, 14.55][i], 9));
  });

  it("puts the dividers' top 0.85 mm under the top, with the lip or without", () => {
    expect(gridfinityCompartments(bin({ gridfinityCompartmentsX: 2 }))!.top).toBeCloseTo(20.15, 9);
    expect(gridfinityCompartments(bin({ gridfinityCompartmentsX: 2, gridfinityLip: false, height: 21 }))!.top).toBeCloseTo(20.15, 9);
    expect(gridfinityCompartments(bin({ gridfinityCompartmentsX: 2, height: 14 + GRIDFINITY_LIP_HEIGHT }))!.top).toBeCloseTo(13.15, 9);
  });

  it("rounds every compartment's floor by 2.8 mm with a scoop or without, and repeats each scoop in every compartment on its side", () => {
    const fields = { gridfinityCompartmentsX: 3, gridfinityCompartmentsZ: 2 };
    for (const scoop of [{}, { gridfinityScoopFront: true }]) {
      const pieces = gridfinityCompartmentPieces(bin({ ...fields, ...scoop }))!;
      expect(pieces.floorRounding, JSON.stringify(scoop)).toBeCloseTo(2.8, 9);
      expect(pieces.top, JSON.stringify(scoop)).toBeCloseTo(20.15, 9);
      expect(pieces.floor, JSON.stringify(scoop)).toBeCloseTo(5.95, 9);
      expect(pieces.thickness, JSON.stringify(scoop)).toBe(1.2);
      expect(pieces.cells.map(({ column, row }) => [column, row])).toEqual([[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1]]);
    }
    expect(gridfinityCompartmentPieces(bin(fields))!.cells.every((cell) => cell.scoops === null)).toBe(true);
    expect(gridfinityCompartmentPieces(bin())).toBeNull();
    expect(gridfinityCompartmentPieces(bin({ ...fields, height: 7 + GRIDFINITY_LIP_HEIGHT }))).toBeNull();
    // The front scoop against the front wall in the front row and against the middle divider's back face in the back
    // row, each in the compartment's own frame, with the bin's radius, 6.7 for 3 units.
    expect(gridfinityScoopRadius(bin({ ...fields, gridfinityScoopFront: true }))).toBeCloseTo(6.7, 9);
    gridfinityCompartmentPieces(bin({ ...fields, gridfinityScoopFront: true }))!.cells.forEach((cell) => {
      const context = `${cell.column},${cell.row}`;
      expect(cell.inside.hx, context).toBeCloseTo(13.2, 9);
      expect(cell.inside.hz, context).toBeCloseTo(9.6, 9);
      expect(cell.inside.radius, context).toBeCloseTo(2.8, 9);
      expect(cell.centre.x, context).toBeCloseTo([-27.6, 0, 27.6][cell.column], 9);
      expect(cell.centre.z, context).toBeCloseTo([-10.2, 10.2][cell.row], 9);
      expect(cell.scoops!.radius, context).toBeCloseTo(6.7, 9);
      expect(cell.scoops!.floor, context).toBeCloseTo(5.95, 9);
      expect(cell.scoops!.centre[0], context).toBeCloseTo(6.68, 9);
      expect(cell.scoops!.centre[1], context).toBeCloseTo(12.63, 9);
      expect(cell.scoops!.inside, context).toEqual(cell.inside);
      expect(cell.scoops!.scoops, context).toHaveLength(1);
      expect(cell.scoops!.scoops[0].wall, context).toBe("front");
      expect(cell.scoops!.scoops[0].from, context).toBeCloseTo(-14.2, 9);
      expect(cell.scoops!.scoops[0].to, context).toBeCloseTo(14.2, 9);
    });
    // A left scoop runs along each compartment's left side, its depth.
    gridfinityCompartmentPieces(bin({ ...fields, gridfinityScoopLeft: true }))!.cells.forEach((cell) => {
      expect(cell.scoops!.scoops.map((s) => [s.wall, Number(s.from.toFixed(9)), Number(s.to.toFixed(9))])).toEqual([["left", -10.6, 10.6]]);
    });
  });

  it("makes a compartment's scoops smaller where they would leave less than 2 mm of floor, and leaves them out where even 3.5 mm would", () => {
    const cells = (fields: Record<string, unknown>) => gridfinityCompartmentPieces(bin({ gridfinityCompartmentsZ: 2, ...fields }))!.cells;
    const radius = (fields: Record<string, unknown>) => cells(fields).map((cell) => (cell.scoops ? Number(cell.scoops.radius.toFixed(9)) : null));
    const walls = (fields: Record<string, unknown>) => cells(fields).map((cell) => cell.scoops?.scoops.map((s) => s.wall) ?? null);
    // The divider 8.1 mm from the back wall leaves a back row 7.5 mm deep: a front scoop there takes 7.5 - 2 = 5.5 mm,
    // the front row (30.9 mm) keeps the bin's 6.7.
    expect(radius({ gridfinityScoopFront: true, gridfinityDividerPositionsZ: [8.1] })).toEqual([5.5, 6.7]);
    // Front and back scoops facing each other take half the row less 1 mm: 2.75 in the 7.5 mm row, under the smallest
    // radius, so both go; 9 mm keeps both at 3.5; 8.9 mm loses them.
    const facing = { gridfinityScoopFront: true, gridfinityScoopBack: true };
    expect(walls({ ...facing, gridfinityDividerPositionsZ: [8.1] })).toEqual([null, ["back", "front"]]);
    expect(radius({ ...facing, gridfinityDividerPositionsZ: [8.1] })).toEqual([null, 6.7]);
    expect(radius({ ...facing, gridfinityDividerPositionsZ: [9.6] })).toEqual([3.5, 6.7]);
    expect(walls({ ...facing, gridfinityDividerPositionsZ: [9.6] })).toEqual([["back", "front"], ["back", "front"]]);
    expect(walls({ ...facing, gridfinityDividerPositionsZ: [9.5] })).toEqual([null, ["back", "front"]]);
    // Each way on its own: in a column 7.5 mm wide the left and right scoops go and the front one stays, at the bin's radius.
    const column = gridfinityCompartmentPieces(bin({ gridfinityCompartmentsX: 2, gridfinityDividerPositionsX: [8.1], gridfinityScoopFront: true, gridfinityScoopLeft: true, gridfinityScoopRight: true }))!.cells;
    expect(column.map((cell) => cell.scoops!.scoops.map((s) => s.wall))).toEqual([["front"], ["front", "left", "right"]]);
    expect(column[0].scoops!.radius).toBeCloseTo(6.7, 9);
    // A radius a compartment makes smaller is kept off the 9.63 mm that runs through the corner of its roundings, as the bin's is.
    const corner = radius({ gridfinityScoopFront: true, gridfinityScoopRadius: 12, gridfinityDividerPositionsZ: [12.22] });
    expect(corner[0]).toBeCloseTo((2.8 + 0.02) / (1 - Math.SQRT1_2) - 0.03, 6);
    expect(corner[1]).toBe(12);
  });

  it("tells when a compartment is left without some of its scoops, not when a scoop is only made smaller", () => {
    const leftOut = (fields: Record<string, unknown>) => gridfinityScoopsLeftOut(bin({ gridfinityCompartmentsZ: 2, ...fields }));
    const facing = { gridfinityScoopFront: true, gridfinityScoopBack: true };
    expect(leftOut({ ...facing, gridfinityDividerPositionsZ: [8.1] })).toBe(true);
    expect(leftOut({ ...facing, gridfinityDividerPositionsZ: [9.6] })).toBe(false);
    expect(leftOut({ gridfinityScoopFront: true, gridfinityDividerPositionsZ: [8.1] })).toBe(false);
    expect(gridfinityScoopsLeftOut(bin({ gridfinityCompartmentsX: 2, gridfinityDividerPositionsX: [8.1], gridfinityScoopFront: true, gridfinityScoopLeft: true, gridfinityScoopRight: true }))).toBe(true);
    // Without dividers, or without scoops, nothing is left out.
    expect(gridfinityScoopsLeftOut(bin(facing))).toBe(false);
    expect(leftOut({ gridfinityDividerPositionsZ: [8.1] })).toBe(false);
  });

  it("bounds the volume the compartments' cut and the dividers must have, so the exact body can refuse one the kernel got wrong", () => {
    const fields = { gridfinityCompartmentsX: 3, gridfinityCompartmentsZ: 2 };
    // 81.6 x 39.6 inside less six compartments of 26.4 x 19.2, each with its four corners rounded by 2.8 mm and the bin's
    // the same: 3224.63 - 6 x 500.15 = 223.73 mm² of dividers, standing straight from the floor at 5.95 to where the
    // lip's support leaves the wall, 19.35, or to their top at 20.15 without the lip. With the lip, from 19.35 to 20.15
    // the dividers 0.8 mm clear of the walls: 80 x 38 less compartments of 25.6 / 26.4 / 25.6 by 18.4, 184.32 mm².
    const corners = (4 - Math.PI) * 2.8 ** 2;
    const dividers = 81.6 * 39.6 - corners - 6 * (26.4 * 19.2 - corners);
    expect(dividers).toBeCloseTo(223.73, 2);
    const pieces = gridfinityCompartmentPieces(bin(fields))!;
    // There, the 8 rounded corners where two dividers meet count too.
    expect(gridfinityDividerBound(gridfinityPlan(bin(fields)), pieces)).toBeCloseTo(dividers * 13.4 + (184.32 + 2 * corners) * 0.8, 6);
    const open = bin({ ...fields, gridfinityLip: false, height: 21 });
    expect(gridfinityDividerBound(gridfinityPlan(open), gridfinityCompartmentPieces(open)!)).toBeCloseTo(dividers * 14.2, 6);
    // Each compartment's floor rounding: 68.8 mm of fillet, r² (1 - pi / 4) in section, and four corners of pi r³ / 12.
    const fillet = 2.8 ** 2 * (1 - Math.PI / 4);
    const rounding = 68.8 * fillet + (Math.PI * 2.8 ** 3) / 3;
    expect(gridfinityCompartmentFloorBound(gridfinityPlan(open), gridfinityCompartmentPieces(open)!)).toBeCloseTo(6 * rounding, 6);
    expect(6 * rounding).toBeCloseTo(832.456, 3);
    // A front scoop of 6.7 mm, its circle 6.68 out and up: at least 6.68² - pi 6.7² / 4 over the fillet, along the 20.8 mm
    // between the compartment's corners.
    const scooped = bin({ ...fields, gridfinityScoopFront: true });
    expect(gridfinityCompartmentFloorBound(gridfinityPlan(scooped), gridfinityCompartmentPieces(scooped)!)).toBeCloseTo(6 * (rounding + (6.68 ** 2 - (Math.PI * 6.7 ** 2) / 4 - fillet) * 20.8), 6);
    // A floor raised to 17.15, 2.2 mm under the lip's support: along the walls (179.2 mm) only the fillet under 2.2 mm,
    // along the dividers (233.6 mm) all of it; the 8 corners where two dividers meet whole, the 16 at a wall up to 2.2 mm.
    const raised = bin({ ...fields, gridfinityFloorHeight: 17.15 });
    const low = 2.8 * 2.2 - ((Math.PI * 2.8 ** 2) / 4 - (0.6 * Math.sqrt(2.8 ** 2 - 0.36) + 2.8 ** 2 * Math.asin(0.6 / 2.8)) / 2);
    expect(low).toBeCloseTo(1.6695, 4);
    expect(gridfinityCompartmentFloorBound(gridfinityPlan(raised), gridfinityCompartmentPieces(raised)!)).toBeCloseTo(179.2 * low + 233.6 * fillet + (8 * Math.PI * 2.8 ** 3) / 12 + (16 * Math.PI * (2.8 ** 3 - 0.6 ** 3)) / 12, 6);
    // Each compartment's cutter reaches 0.3 mm over the top, at most its section of 26.4 x 19.2 less the four corners.
    const section = 26.4 * 19.2 - (4 - Math.PI) * 2.8 ** 2;
    expect(gridfinityCompartmentCutBound(pieces, { box: 1000, cutters: [100, 100, 100, 100, 100, 100] })).toBeCloseTo(1000 + 600 - 6 * section * 0.3, 9);
    expect(gridfinityCompartmentCutBound(pieces, { box: 1000, cutters: [100, 100, 100, 100, 100, 100] })).toBeCloseTo(699.72984, 4);
  });

  /**
   * The mesh of a bin with dividers is closed, wound outwards and one piece, and really has them: the plain bin's mesh
   * is what Manifold falls back on, so it must hold the dividers' bound more than the plain bin and differ from it.
   */
  const expectDivided = (fields: Record<string, unknown>) => {
    const shape = bin(fields);
    const mesh = gridfinityLabelledTriangles(runtime, shape) as V[][];
    const plain = gridfinityTriangles(shape) as V[][];
    const context = JSON.stringify(fields);
    expect(edgeProblems(mesh), context).toBe(0);
    expect(components(mesh), context).toBe(1);
    expect(mesh, context).not.toEqual(plain);
    expect(signedVolume(mesh), context).toBeGreaterThan(signedVolume(plain) + gridfinityDividerBound(gridfinityPlan(shape), gridfinityCompartmentPieces(shape)!));
    return { mesh, plain };
  };

  it("draws bins of 3 x 2 compartments with dividers and scoops, closed and in one piece", () => {
    for (const fields of [
      { gridfinityCompartmentsX: 3, gridfinityCompartmentsZ: 2, gridfinityScoopFront: true },
      { gridfinityCompartmentsX: 3, gridfinityCompartmentsZ: 2 },
      { gridfinityCompartmentsX: 3, gridfinityCompartmentsZ: 2, gridfinityLip: false, height: 21 },
      { gridfinityCompartmentsX: 3, gridfinityCompartmentsZ: 2, gridfinityDividerPositionsX: [10, 60.3], gridfinityDividerPositionsZ: [25.5] },
      { gridfinityCompartmentsX: 3, gridfinityCompartmentsZ: 2, gridfinityDividerThickness: 0.8 },
      { gridfinityCompartmentsX: 3, gridfinityCompartmentsZ: 2, gridfinityDividerThickness: 3 },
      { gridfinityCompartmentsX: 3, gridfinityCompartmentsZ: 2, gridfinityMagnets: true },
      { gridfinityCompartmentsX: 3, gridfinityCompartmentsZ: 2, gridfinityFloorHeight: 10, gridfinityScoopFront: true },
      { gridfinityCompartmentsX: 2, gridfinityCompartmentsZ: 2, gridfinityHalfGrid: true, width: 41.5, depth: 41.5 },
      { gridfinityCompartmentsX: 3, gridfinityCompartmentsZ: 2, height: 14 + GRIDFINITY_LIP_HEIGHT, gridfinityScoopFront: true },
      // Narrow rows: a scoop made smaller, and facing scoops left out.
      { gridfinityCompartmentsZ: 2, gridfinityDividerPositionsZ: [8.1], gridfinityScoopFront: true },
      { gridfinityCompartmentsZ: 2, gridfinityDividerPositionsZ: [8.1], gridfinityScoopFront: true, gridfinityScoopBack: true },
      // Wall shelves are not built in a bin with dividers: its labels are the compartments' own.
      { gridfinityCompartmentsX: 3, gridfinityCompartmentsZ: 2, gridfinityLabelBack: true },
    ]) expectDivided(fields);
  });

  it("draws a scoop on each wall, and on all four, in every compartment on its side", () => {
    for (const wall of ["back", "front", "left", "right"] as const) expectDivided({ gridfinityCompartmentsX: 3, gridfinityCompartmentsZ: 2, [GRIDFINITY_SCOOP_WALL_KEYS[wall]]: true });
    expectDivided({ gridfinityCompartmentsX: 3, gridfinityCompartmentsZ: 2, gridfinityScoopFront: true, gridfinityScoopBack: true, gridfinityScoopLeft: true, gridfinityScoopRight: true });
    // The front scoop in each of the six compartments adds about 183 mm³ over the floor's rounding, as in the exact body.
    const { mesh } = expectDivided({ gridfinityCompartmentsX: 3, gridfinityCompartmentsZ: 2, gridfinityScoopFront: true });
    const flat = expectDivided({ gridfinityCompartmentsX: 3, gridfinityCompartmentsZ: 2 }).mesh;
    expect(signedVolume(mesh) - signedVolume(flat)).toBeCloseTo(6 * 183, -2);
  });

  for (const deep of [[1, 2, 3], [4, 5, 6]]) {
    it(`draws 1 to 6 compartments across in a bin of 3 x 2 x 4 units, ${deep[0]} to ${deep[2]} deep, with a front scoop`, () => {
      for (const nz of deep) {
        for (let nx = 1; nx <= 6; nx += 1) {
          if (nx > 1 || nz > 1) expectDivided({ width: 125.5, depth: 83.5, height: 28 + GRIDFINITY_LIP_HEIGHT, gridfinityScoopFront: true, gridfinityCompartmentsX: nx, gridfinityCompartmentsZ: nz });
        }
      }
    }, 20_000);
  }

  it("draws 40 compartments in a bin of 6 x 6 x 3 units, 4 x 10 and 8 x 5", () => {
    expectDivided({ ...large, gridfinityScoopFront: true, gridfinityCompartmentsX: 4, gridfinityCompartmentsZ: 10 });
    expectDivided({ ...large, gridfinityCompartmentsX: 8, gridfinityCompartmentsZ: 5 });
  }, 20_000);

  it("adds the dividers and every compartment's rounded floor to the mesh of a bin without the lip, as calculated by hand", () => {
    // As in the exact body: 3176.96 mm³ of dividers and 832.46 of floor rounding, the mesh's polygons within 1 %.
    const { mesh, plain } = expectDivided({ gridfinityCompartmentsX: 3, gridfinityCompartmentsZ: 2, gridfinityLip: false, height: 21 });
    expect(Math.abs(signedVolume(mesh) - signedVolume(plain) - 4009.42) / 4009.42).toBeLessThan(0.01);
  });

  /** A bin of 2 x 1 x 3 units with 3 x 2 compartments of 26.4 x 19.2 and labels; the label pieces of one compartment. */
  const labelled = (labels: Record<string, unknown>[], fields: Record<string, unknown> = {}) => bin({ gridfinityCompartmentsX: 3, gridfinityCompartmentsZ: 2, gridfinityCompartmentLabels: labels, ...fields });
  const labelOf = (shape: ReturnType<typeof bin>, column: number, row: number) => gridfinityCompartmentPieces(shape)!.cells.find((cell) => cell.column === column && cell.row === row)!.labels;

  it("builds the wall shelves of a bin with dividers no more, and keeps them for a bin without", () => {
    const shelves = { gridfinityLabelBack: true, gridfinityLabelLeft: true };
    expect(gridfinityLabelPieces(bin({ ...shelves, gridfinityCompartmentsX: 3 }))).toBeNull();
    expect(gridfinityLabelPieces(bin({ ...shelves, gridfinityCompartmentsX: 1 }))).not.toBeNull();
  });

  it("caps a compartment's label corner and width so that 6 mm of it stays open, and offers no label where that leaves less than 4 mm", () => {
    const shape = labelled([{ column: 1, row: 0, side: "back" }], { gridfinityLabelCornerSize: 10 });
    const cell = gridfinityCompartments(shape)!.cells[1];
    // min(10, 9.6 - 1 - 4) = 4.6; the width min(17.2048, 19.2 - 6 - 2) = 11.2 with the corner at 2.
    expect(gridfinityCompartmentCornerSize(shape, cell)).toBeCloseTo(4.6, 9);
    expect(gridfinityCompartmentCornerSize(labelled([]), cell)).toBe(2);
    expect(gridfinityCompartmentLabelMaxWidth(labelled([]), cell, "back")).toBeCloseTo(11.2, 9);
    expect(gridfinityCompartmentLabelMaxWidth(labelled([]), cell, "left")).toBeCloseTo(17.2048, 4);
    expect(gridfinityCompartmentLabel(labelled([{ column: 1, row: 0, side: "back" }]), 1, 0)).toMatchObject({ side: "back", length: 100, align: "middle" });
    expect(gridfinityCompartmentLabel(labelled([{ column: 1, row: 0, side: "back" }]), 1, 0)!.width).toBeCloseTo(11.2, 9);
    expect(gridfinityCompartmentLabel(labelled([{ column: 1, row: 0, side: "back", width: 30 }]), 1, 0)!.width).toBeCloseTo(11.2, 9);
    expect(gridfinityCompartmentLabel(labelled([{ column: 1, row: 0, side: "back", width: 1 }]), 1, 0)!.width).toBe(4);
    const back = labelOf(labelled([{ column: 1, row: 0, side: "back" }]), 1, 0)!;
    expect(back.shelves).toHaveLength(1);
    expect(back.shelves[0].profile.width).toBeCloseTo(11.2, 9);
    // A row 6 mm deep: no corner and no room for a back label, but a left one along it.
    const shallow = { gridfinityDividerPositionsZ: [6.6] };
    expect(labelOf(labelled([{ column: 0, row: 0, side: "back" }], shallow), 0, 0)).toBeNull();
    expect(gridfinityCompartmentLabel(labelled([{ column: 0, row: 0, side: "back" }], shallow), 0, 0)).toBeNull();
    expect(labelOf(labelled([{ column: 0, row: 0, side: "left" }], shallow), 0, 0)).not.toBeNull();
  });

  it("takes a compartment label's first entry, ignores those outside the compartments, and builds none in a bin under 3 height units", () => {
    const two = [{ column: 2, row: 1, side: "right" }, { column: 2, row: 1, side: "front" }, { column: 5, row: 0, side: "back" }];
    expect(gridfinityCompartmentLabel(labelled(two), 2, 1)!.side).toBe("right");
    expect(gridfinityCompartmentPieces(labelled(two))!.cells.filter((cell) => cell.labels)).toHaveLength(1);
    expect(gridfinityCompartmentPieces(labelled(two, { height: 14 + GRIDFINITY_LIP_HEIGHT }))!.cells.every((cell) => !cell.labels)).toBe(true);
  });

  it("builds a compartment label from 10 % to the full length of its side, hides one under 4 mm, and runs one into the corners from the snap", () => {
    const span = (label: Record<string, unknown>) => {
      const pieces = labelOf(labelled([{ column: 1, row: 0, side: "back", ...label }]), 1, 0);
      return pieces ? pieces.shelves[0].profile : null;
    };
    // 30 % of 26.4 is 7.92 mm, centred; 150 % is the full length, run 1 mm into the dividers.
    expect(span({ length: 30 })!.to - span({ length: 30 })!.from).toBeCloseTo(7.92, 9);
    expect(span({ length: 150 })!.from).toBeCloseTo(-14.2, 9);
    expect(span({ length: 150 })!.to).toBeCloseTo(14.2, 9);
    // 10 % at the least, 2.64 mm, and 15 %, 3.96 mm, are under 4 mm and hidden; 16 % is 4.22.
    expect(span({ length: 5 })).toBeNull();
    expect(span({ length: 15 })).toBeNull();
    expect(span({ length: 16 })!.to - span({ length: 16 })!.from).toBeCloseTo(4.224, 9);
    // Start and end: one end runs into the divider, towards -x and towards +x on a back side.
    expect(span({ length: 50, align: "start" })!.from).toBeCloseTo(-14.2, 9);
    expect(span({ length: 50, align: "start" })!.to).toBeCloseTo(0, 9);
    expect(span({ length: 50, align: "end" })!.from).toBeCloseTo(0, 9);
    // On a left side start is towards -z, the back: the label's u runs towards the back there.
    const left = labelOf(labelled([{ column: 1, row: 0, side: "left", length: 50, align: "start" }]), 1, 0)!.shelves[0].profile;
    expect(left.to).toBeCloseTo(10.6, 9);
    expect(left.from).toBeCloseTo(0, 9);
  });

  it("snaps a label's end, or its end piece's outer edge, within 0.05 mm of the compartment's corner rounding onto it", () => {
    const ends = (length: number, align: string) => {
      const { from, to } = labelOf(labelled([{ column: 1, row: 0, side: "back", length, align }]), 1, 0)!.shelves[0].profile;
      return [Number(from.toFixed(9)), Number(to.toFixed(9))];
    };
    // The middle compartment's rounding starts 2.8 mm in from its sides, at x -10.4 and 10.4.
    expect(ends(78.9, "middle")).toEqual([-10.4, 10.4]);
    expect(ends(79.5, "middle")).toEqual([-10.494, 10.494]);
    // A 2 mm end piece beside a free end: its outer edge 2 mm further out, onto the rounding, puts the end at 8.4.
    expect(ends(81.85, "start")).toEqual([-14.2, 8.4]);
    expect(ends(89.39, "start")).toEqual([-14.2, 10.4]);
    expect(ends(89.5, "start")).toEqual([-14.2, 10.4]);
    expect(ends(89.8, "start")[1]).toBeCloseTo(10.5072, 9);
    expect(ends(81.85, "end")).toEqual([-8.4, 14.2]);
  });

  it("draws compartment labels on every side, round and chamfered, closed and in one piece, kept to their compartment", () => {
    for (const side of ["back", "front", "left", "right"]) {
      for (const corner of [{}, { gridfinityLabelCorner: "chamfer" }, { gridfinityLabelCornerSize: 0 }, { gridfinityLabelCornerSize: 10 }]) {
        const labels = [0, 1, 2].flatMap((column) => [0, 1].map((row) => ({ column, row, side, length: [100, 50, 30][column], align: ["middle", "start", "end"][(column + row) % 3], width: 8 })));
        const shape = labelled(labels, { gridfinityScoopFront: true, ...corner });
        const { mesh } = expectDivided({ gridfinityCompartmentsX: 3, gridfinityCompartmentsZ: 2, gridfinityCompartmentLabels: labels, gridfinityScoopFront: true, ...corner });
        const plainLabels = gridfinityLabelledTriangles(runtime, labelled([], { gridfinityScoopFront: true, ...corner })) as V[][];
        expect(signedVolume(mesh), `${side} ${JSON.stringify(corner)}`).toBeGreaterThan(signedVolume(plainLabels) + 6 * 25);
        // Every piece stays within its compartment and LABEL_PAST behind its side.
        gridfinityCompartmentPieces(shape)!.cells.forEach((cell) => {
          const pieces = cell.labels!;
          const along = side === "back" || side === "front" ? cell.inside.hx : cell.inside.hz;
          pieces.shelves.forEach(({ profile }) => {
            expect(profile.from, side).toBeGreaterThanOrEqual(-along - 1 - 1e-9);
            expect(profile.to, side).toBeLessThanOrEqual(along + 1 + 1e-9);
          });
          [...pieces.corners, ...pieces.shelves.flatMap((shelf) => shelf.notches)].forEach((c) => {
            expect(Math.abs(c.at.x), side).toBeLessThanOrEqual(cell.inside.hx + 1e-9);
            expect(Math.abs(c.at.z), side).toBeLessThanOrEqual(cell.inside.hz + 1e-9);
          });
        });
      }
    }
  });

  it("writes a count of 1 as unset and puts that axis's dividers back evenly spaced when the count changes", () => {
    // Written as undefined, not left out, so that applying the patch takes the stored places away.
    expect(gridfinityCompartmentCountPatch("x", 1)).toStrictEqual({ gridfinityCompartmentsX: undefined, gridfinityDividerPositionsX: undefined });
    expect(gridfinityCompartmentCountPatch("x", 3)).toStrictEqual({ gridfinityCompartmentsX: 3, gridfinityDividerPositionsX: undefined });
    expect(gridfinityCompartmentCountPatch("z", 2)).toStrictEqual({ gridfinityCompartmentsZ: 2, gridfinityDividerPositionsZ: undefined });
    // A divider moved, then 3 across made 4 and 3 again: the dividers are evenly spaced once more.
    let shape: Record<string, unknown> = { gridfinityCompartmentsX: 3 };
    shape = { ...shape, ...gridfinityDividerPositionPatch(bin(shape), "x", 0, 30) };
    expect(gridfinityDividerPositions(bin(shape), "x")[0]).toBeCloseTo(30, 9);
    shape = { ...shape, ...gridfinityCompartmentCountPatch("x", 4) };
    shape = { ...shape, ...gridfinityCompartmentCountPatch("x", 3) };
    gridfinityDividerPositions(bin(shape), "x").forEach((p, i) => expect(p).toBeCloseTo([27, 54.6][i], 9));
    // The other axis's dividers stay where they were moved.
    expect(gridfinityCompartmentCountPatch("x", 3)).not.toHaveProperty("gridfinityDividerPositionsZ");
    expect(gridfinityCompartmentCountPatch("z", 1)).not.toHaveProperty("gridfinityDividerPositionsX");
  });

  it("keeps moved dividers where they are when the bin is resized, and spaces those never moved evenly", () => {
    const fields = { gridfinityCompartmentsX: 3, gridfinityCompartmentsZ: 2 };
    const close = (positions: number[], expected: number[], context = "") => {
      expect(positions, context).toHaveLength(expected.length);
      positions.forEach((p, i) => expect(p, context).toBeCloseTo(expected[i], 9));
    };
    close(gridfinityDividerPositions(bin(fields), "x"), [27, 54.6]);
    // Never moved, 3 units across: (123.6 - 2.4) / 3 = 40.4 a compartment.
    close(gridfinityDividerPositions(bin({ ...fields, width: 125.5 }), "x"), [41, 82.6]);
    // Moving one divider writes its axis's whole list, the others where they are built.
    const moved = gridfinityDividerPositionPatch(bin(fields), "x", 0, 30);
    expect(Object.keys(moved)).toEqual(["gridfinityDividerPositionsX"]);
    close(moved.gridfinityDividerPositionsX!, [30, 54.6]);
    close(gridfinityDividerPositions(bin({ ...fields, ...moved, width: 125.5 }), "x"), [30, 54.6]);
    close(gridfinityDividerPositions(bin({ ...fields, ...moved, width: 125.5 }), "z"), [19.8]);
    // The deep axis was never moved: 2 units deep, (81.6 - 1.2) / 2 = 40.2 a compartment.
    close(gridfinityDividerPositions(bin({ ...fields, ...moved, depth: 83.5 }), "z"), [40.8]);
    // A moved divider is kept within the room its neighbours leave it, also in a bin made smaller.
    close(gridfinityDividerPositionPatch(bin(fields), "x", 1, 10).gridfinityDividerPositionsX!, [27, 34.2]);
    close(gridfinityDividerPositions(bin({ width: 41.5, gridfinityCompartmentsX: 2, gridfinityDividerPositionsX: [120] }), "x"), [33]);
    expect(gridfinityDividerPositionPatch(bin(fields), "x", 2, 30)).toEqual({});
  });

  it("takes the lists of dividers and labels as lists, and [] as unset", () => {
    expect(normalizeGridfinityDividerPositions([20, 40.5])).toEqual([20, 40.5]);
    expect(normalizeGridfinityDividerPositions("[20,40.5]")).toBeUndefined();
    expect(normalizeGridfinityDividerPositions([20, "x", Number.NaN, 30])).toEqual([20, 30]);
    expect(normalizeGridfinityDividerPositions([])).toEqual([]);
    expect(normalizeGridfinityDividerPositions(Array.from({ length: 30 }, (_, i) => i))).toHaveLength(23);
    expect(normalizeGridfinityDividerPositions("not a list")).toBeUndefined();
    expect(normalizeGridfinityDividerPositions(20)).toBeUndefined();
    const label = { column: 1, row: 0, side: "back", length: 50, align: "start", width: 8 };
    expect(normalizeGridfinityCompartmentLabels([label])).toEqual([label]);
    expect(normalizeGridfinityCompartmentLabels(JSON.stringify([label]))).toBeUndefined();
    // A label on an unknown side or without its compartment is left out; a value of the wrong kind is left unset.
    expect(normalizeGridfinityCompartmentLabels([{ column: 0, row: 0, side: "top" }, { row: 0, side: "back" }, "back", { column: 1.2, row: 2, side: "left", align: "up", width: "8" }])).toEqual([{ column: 1, row: 2, side: "left" }]);
    // One for each compartment any count could give, 24 x 24, so labels outside the current counts survive a change of count.
    expect(normalizeGridfinityCompartmentLabels(Array.from({ length: 600 }, (_, i) => ({ column: i % 24, row: Math.floor(i / 24), side: "front" })))).toHaveLength(576);
    expect(normalizeGridfinityCompartmentLabels({ column: 0 })).toBeUndefined();
    // What the MCP writes: only the lists it was given, an empty one as unset.
    expect(gridfinityListPatch({ gridfinityDividerPositionsX: [30, 54.6], gridfinityCompartmentLabels: [] })).toStrictEqual({ gridfinityDividerPositionsX: [30, 54.6], gridfinityCompartmentLabels: undefined });
    expect(gridfinityListPatch({ gridfinityDividerPositionsZ: [] })).toStrictEqual({ gridfinityDividerPositionsZ: undefined });
    expect(gridfinityListPatch({ gridfinityDividerPositionsZ: "nonsense", width: 40 })).toEqual({});
    // A count puts that axis's dividers back evenly spaced, as the settings window does, unless the same action places them.
    expect(gridfinityListPatch({ gridfinityCompartmentsX: 3 })).toStrictEqual({ gridfinityCompartmentsX: 3, gridfinityDividerPositionsX: undefined });
    expect(gridfinityListPatch({ gridfinityCompartmentsZ: 1 })).toStrictEqual({ gridfinityCompartmentsZ: undefined, gridfinityDividerPositionsZ: undefined });
    expect(gridfinityListPatch({ gridfinityCompartmentsX: 2.6, gridfinityDividerPositionsX: [30, 50] })).toEqual({ gridfinityCompartmentsX: 3, gridfinityDividerPositionsX: [30, 50] });
    expect(gridfinityListPatch({ gridfinityCompartmentsX: "3" })).toEqual({});
    // Through the MCP the lists also come as the JSON text layerling_read_scene reports them in; text that is no list is unset.
    const params = mcpGridfinityListParams({ gridfinityDividerPositionsX: "[30,54.6]", gridfinityDividerPositionsZ: "not a list", gridfinityCompartmentLabels: [label], gridfinityCompartmentsX: 3, width: 40 });
    expect(params).toStrictEqual({ gridfinityDividerPositionsX: [30, 54.6], gridfinityDividerPositionsZ: undefined, gridfinityCompartmentLabels: [label], gridfinityCompartmentsX: 3, width: 40 });
    expect(mcpGridfinityListParams({ gridfinityCompartmentLabels: JSON.stringify([label]), gridfinityDividerPositionsZ: "{}" })).toStrictEqual({ gridfinityCompartmentLabels: [label], gridfinityDividerPositionsZ: undefined });
    expect(gridfinityListPatch(params)).toStrictEqual({ gridfinityCompartmentsX: 3, gridfinityDividerPositionsX: [30, 54.6], gridfinityCompartmentLabels: [label] });
    expect(mcpGridfinityListParams({ width: 40 })).toStrictEqual({ width: 40 });
  });

  it("tells every divider setting apart and keeps them through a saved project, and keeps only the counts and the thickness as settings", async () => {
    const counts = { gridfinityCompartmentsX: 3, gridfinityCompartmentsZ: 2, gridfinityDividerThickness: 1.6 };
    const lists = {
      gridfinityDividerPositionsX: [25, 55],
      gridfinityDividerPositionsZ: [18],
      gridfinityCompartmentLabels: [{ column: 0, row: 0, side: "back" as const, length: 50, align: "start" as const, width: 8 }, { column: 2, row: 1, side: "right" as const }],
    };
    const settings = { ...counts, ...lists };
    const shape = canonicalizeShape(binShape(settings));
    const [label, other] = lists.gridfinityCompartmentLabels;
    for (const change of [
      { gridfinityCompartmentsX: 4 },
      { gridfinityCompartmentsZ: 1 },
      { gridfinityDividerThickness: 2 },
      { gridfinityDividerPositionsX: [25, 56] },
      { gridfinityDividerPositionsX: [25] },
      { gridfinityDividerPositionsZ: undefined },
      { gridfinityCompartmentLabels: [label] },
      { gridfinityCompartmentLabels: [{ ...label, column: 1 }, other] },
      { gridfinityCompartmentLabels: [{ ...label, row: 1 }, other] },
      { gridfinityCompartmentLabels: [{ ...label, side: "front" as const }, other] },
      { gridfinityCompartmentLabels: [{ ...label, length: 60 }, other] },
      { gridfinityCompartmentLabels: [{ ...label, align: "end" as const }, other] },
      { gridfinityCompartmentLabels: [{ ...label, width: 9 }, other] },
    ]) {
      expect(workplaneShapesEqual(shape, { ...shape, ...change }), JSON.stringify(change)).toBe(false);
    }
    expect(workplaneShapesEqual(shape, { ...shape, gridfinityDividerPositionsX: [25, 55], gridfinityCompartmentLabels: [{ ...label }, { ...other }] })).toBe(true);
    const save = (shapes: WorkplaneShape[]) => exportLylProject({
      projectId: "dividers",
      projectName: "Dividers",
      createdAt: 1_700_000_000_000,
      modifiedAt: 1_700_000_100_000,
      shapes,
      history: [editorHistoryEntry(shapes, [])],
      historyIndex: 0,
      assets: [],
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      snapGrid: DEFAULT_SNAP_GRID,
      placementElevation: 0,
    });
    const [loaded] = (await importLylProject(await save([shape]))).shapes;
    expect(workplaneShapesEqual(loaded, shape)).toBe(true);
    expect(loaded).toMatchObject(settings);
    // A count that is not whole loads as it was saved and is built rounded.
    const [halfCount] = (await importLylProject(await save([canonicalizeShape(binShape({ gridfinityCompartmentsX: 1.5 }))]))).shapes;
    expect(halfCount.gridfinityCompartmentsX).toBe(1.5);
    expect(gridfinityCompartmentCount(halfCount, "x")).toBe(2);
    for (const wrong of [{ gridfinityCompartmentLabels: [{ column: 0, row: 0, side: "top" }] }, { gridfinityDividerPositionsX: ["x"] }, { gridfinityDividerPositionsX: 20 }, { gridfinityDividerPositionsX: [-1] }, { gridfinityDividerPositionsX: [2e6] }, { gridfinityDividerPositionsX: Array(65).fill(10) }, { gridfinityCompartmentLabels: [{ column: -1, row: 0, side: "back" }] }]) {
      await expect(importLylProject(await save([{ ...shape, ...wrong } as WorkplaneShape])), JSON.stringify(wrong)).rejects.toThrow();
    }
    expect(sceneShape(shape)).toMatchObject(settings);
    expect(cadModifierGridfinityForShape(shape)).toMatchObject(settings);
    // The settings a new shape or an MCP action takes and a bin kept as the default have the counts and the thickness;
    // the dividers' places and the labels belong to one bin's size.
    const kept = normalizeShapeCustomizations({ gridfinity: settings }, {}).gridfinity!;
    expect(kept).toMatchObject(counts);
    Object.keys(lists).forEach((key) => expect(kept, key).not.toHaveProperty(key));
    const defaults = shapeDefaultsFromShape(shape)!;
    expect(defaults).toMatchObject(counts);
    Object.keys(lists).forEach((key) => expect(defaults, key).not.toHaveProperty(key));
    const asset = toolbarShapeAssets.find((entry) => entry.kind === "gridfinity")!;
    expect(makeShapeFromAsset(asset, { x: 0, z: 0 }, counts)).toMatchObject(counts);
  });

  it("keeps what the MCP gives within what a saved project takes, so it opens again and builds as it did", async () => {
    const save = (shapes: WorkplaneShape[]) => exportLylProject({ projectId: "p", projectName: "P", createdAt: 1, modifiedAt: 2, shapes, history: [editorHistoryEntry(shapes, [])], historyIndex: 0, assets: [], workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0 });
    for (const params of [
      { gridfinityCompartmentsX: 3, gridfinityDividerPositionsX: [-5, 50] },
      { gridfinityCompartmentsX: 3, gridfinityDividerPositionsX: [20, 2e6] },
      { gridfinityCompartmentsX: 3, gridfinityCompartmentLabels: [{ column: 0, row: 0, side: "back", width: -2 }] },
      { gridfinityCompartmentsX: 3, gridfinityCompartmentLabels: [{ column: 0, row: 0, side: "back", length: -10 }] },
      { gridfinityCompartmentsX: 3, gridfinityCompartmentLabels: [{ column: 2e6, row: 0, side: "back" }, { column: 1, row: 0, side: "back", length: 1e7, width: 2e6 }] },
      { gridfinityCompartmentsX: 5e6, gridfinityCompartmentsZ: -4 },
    ] as Array<Record<string, unknown>>) {
      const context = JSON.stringify(params);
      const raw = canonicalizeShape(binShape(params));
      const shape = canonicalizeShape(binShape({ ...normalizeShapeCustomizations({ gridfinity: params }, {}).gridfinity, ...gridfinityListPatch(mcpGridfinityListParams(params)) }));
      const [loaded] = (await importLylProject(await save([shape]))).shapes;
      expect(workplaneShapesEqual(loaded, shape), context).toBe(true);
      // Kept within range only where the bin would clamp it anyway.
      for (const axis of ["x", "z"] as const) expect(gridfinityDividerPositions(loaded, axis), context).toEqual(gridfinityDividerPositions(raw, axis));
      expect(JSON.stringify(gridfinityCompartmentPieces(loaded)?.cells.map((cell) => cell.labels)), context).toBe(JSON.stringify(gridfinityCompartmentPieces(raw)?.cells.map((cell) => cell.labels)));
    }
  });

  it("reports the counts and the thickness to the MCP as numbers and the lists as JSON text", () => {
    const shape = canonicalizeShape(binShape({ gridfinityCompartmentsX: 3, gridfinityDividerThickness: 1.6, gridfinityDividerPositionsX: [25, 55], gridfinityCompartmentLabels: [{ column: 0, row: 0, side: "back" }] }));
    const { settings } = mcpShapeSummary(shape);
    expect(settings).toMatchObject({ gridfinityCompartmentsX: 3, gridfinityDividerThickness: 1.6, gridfinityDividerPositionsX: "[25,55]", gridfinityCompartmentLabels: '[{"column":0,"row":0,"side":"back"}]' });
    expect(normalizeGridfinityDividerPositions(JSON.parse(String(settings!.gridfinityDividerPositionsX)))).toEqual([25, 55]);
  });
});

describe("gridfinity divider height", { timeout: 60_000 }, () => {
  let runtime: ManifoldToplevel;

  beforeAll(async () => {
    runtime = await manifoldModule();
    runtime.setup();
  });

  const tray = { gridfinityType: "tray" as const, width: 80, depth: 40, height: 20 };
  /** A bin of 2 x 1 x 3 units with 3 x 2 compartments of 26.4 x 19.2 and labels; the label pieces of one compartment. */
  const labelled = (labels: Record<string, unknown>[], fields: Record<string, unknown> = {}) => bin({ gridfinityCompartmentsX: 3, gridfinityCompartmentsZ: 2, gridfinityCompartmentLabels: labels, ...fields });
  const labelOf = (shape: ReturnType<typeof bin>, column: number, row: number) => gridfinityCompartmentPieces(shape)!.cells.find((cell) => cell.column === column && cell.row === row)!.labels;
  const volumeOf = (shape: Parameters<typeof gridfinityLabelledTriangles>[1]) => signedVolume(gridfinityLabelledTriangles(runtime, shape) as V[][]);
  /** The compartments' inner corners a divider fills where it meets the wall: the square less the quarter circle. */
  const corner = (r: number) => ((4 - Math.PI) / 4) * r * r;

  it("lowers the dividers' top to the height over the floor, at least 3 mm, and keeps it unset, at 0 or less, or within 0.1 mm of the full height or over it", () => {
    // A tray of 80 x 40 x 20 mm: the floor at 1.2, the dividers' top at 20.
    for (const height of [undefined, 0, -1, Number.NaN, Number.POSITIVE_INFINITY, 18.85, 18.8, 100]) expect(gridfinityDividerHeightTop(height, 1.2, 20), `${height}`).toBe(20);
    expect(gridfinityDividerHeightTop(2, 1.2, 20)).toBeCloseTo(4.2, 9);
    expect(gridfinityDividerHeightTop(8, 1.2, 20)).toBeCloseTo(9.2, 9);
    expect(gridfinityDividerHeightTop(18.6, 1.2, 20)).toBeCloseTo(19.8, 9);
    const divided = { ...tray, gridfinityCompartmentsX: 2 };
    expect(gridfinityCompartments({ ...divided, gridfinityDividerHeight: 8 })!.top).toBeCloseTo(9.2, 9);
    expect(gridfinityPlan({ ...divided, gridfinityDividerHeight: 8 }).dividerTop).toBe(20);
    expect(gridfinityDividerHeight(divided)).toBeCloseTo(18.8, 9);
    expect(gridfinityDividerHeight({ ...divided, gridfinityDividerHeight: 8 })).toBeCloseTo(8, 9);
    // A bin of 3 units: the dividers' top at 20.15 over the floor at 5.95, 14.2 mm.
    expect(gridfinityDividerHeight(bin({ gridfinityCompartmentsX: 2 }))).toBeCloseTo(14.2, 9);
    expect(gridfinityCompartments(bin({ gridfinityCompartmentsX: 2, gridfinityDividerHeight: 8 }))!.top).toBeCloseTo(13.95, 9);
    expect(gridfinityCompartments(bin({ gridfinityCompartmentsX: 2, gridfinityDividerHeight: 1 }))!.top).toBeCloseTo(8.95, 9);
    expect(gridfinityCompartments(bin({ gridfinityCompartmentsX: 2, gridfinityDividerHeight: 14.15 }))!.top).toBe(gridfinityPlan(bin()).dividerTop);
    // Exactly 0.1 mm under the full height is the full height, in the bin and in the tray alike.
    expect(gridfinityCompartments(bin({ gridfinityCompartmentsX: 2, gridfinityDividerHeight: 14.1 }))!.top).toBe(20.15);
    expect(gridfinityCompartments({ ...divided, gridfinityDividerHeight: 18.7 })!.top).toBe(20);
    // Within 0.011 mm of a wall label's land, 18.95, or the lip support's foot, 19.35, the top stands on it; a tray's land is at 18.8.
    for (const [height, at] of [[12.985, 18.935], [12.995, 18.95], [13.005, 18.95], [13.395, 19.35], [13.415, 19.365]]) expect(gridfinityCompartments(bin({ gridfinityCompartmentsX: 2, gridfinityDividerHeight: height }))!.top, `${height}`).toBeCloseTo(at, 9);
    expect(gridfinityCompartments({ ...divided, gridfinityDividerHeight: 17.605 })!.top).toBeCloseTo(18.8, 9);
    // A bin's shelf with a text does not sink, so 0.4 mm under its dividers' top is no crease.
    expect(gridfinityCompartments(bin({ gridfinityCompartmentsX: 2, gridfinityCompartmentLabels: [{ column: 0, row: 0, side: "back", text: "A" }], gridfinityDividerHeight: 13.795 }))!.top).toBeCloseTo(19.745, 9);
    // A tray's shelf with a text stands at 19.6 (#1501), its land at 18.4: the top stands on either, only with a text.
    const lettered = { ...divided, gridfinityCompartmentLabels: [{ column: 0, row: 0, side: "back" as const, text: "A" }] };
    for (const [height, at] of [[17.185, 18.385], [17.19, 18.4], [17.21, 18.4], [18.39, 19.6], [18.41, 19.6]]) expect(gridfinityCompartments({ ...lettered, gridfinityDividerHeight: height })!.top, `${height}`).toBeCloseTo(at, 9);
    expect(gridfinityCompartments({ ...divided, gridfinityDividerHeight: 18.41 })!.top).toBeCloseTo(19.61, 9);
    // Never under 3 mm: on a floor raised so that 3 mm ends just over a crease, the dividers stay 3 mm high.
    for (const floor of [15.958, 16.358]) expect(gridfinityDividerHeight(bin({ gridfinityCompartmentsX: 2, gridfinityFloorHeight: floor, gridfinityDividerHeight: 3 })), `${floor}`).toBeGreaterThanOrEqual(3);
    // Whether dividers fit is judged at the full height, as before.
    expect(gridfinityDividerFits(bin({ gridfinityFloorHeight: 17.15, gridfinityDividerHeight: 8 }))).toBe(true);
    expect(gridfinityDividerFits(bin({ gridfinityFloorHeight: 17.2, gridfinityDividerHeight: 8 }))).toBe(false);
  });

  it("leaves every bin and tray as it was with the height unset, at 0 or less, at the full height or over it, and a bin without dividers at any height", () => {
    const shapes = [
      labelled([{ column: 1, row: 0, side: "back" }, { column: 0, row: 1, side: "right" }], { gridfinityScoopFront: true }),
      bin({ gridfinityCompartmentsX: 2, gridfinityLip: false, height: 21 }),
      { ...tray, gridfinityCompartmentsX: 2, gridfinityScoopFront: true },
      { ...tray, gridfinityCompartmentsX: 2, gridfinityCompartmentLabels: [{ column: 0, row: 0, side: "back" as const, text: "A" }, { column: 1, row: 0, side: "left" as const, text: "B" }] },
      bin({ gridfinityCompartmentsX: 2, gridfinityWallThickness: 2 }),
      bin({ gridfinityCompartmentsX: 3, gridfinityCompartmentsZ: 2, gridfinityFloorHeight: 10, gridfinityScoopFront: true }),
      bin({ gridfinityCompartmentsX: 2, gridfinityOpenFront: true, gridfinityOpenings: [{ side: "front", width: 20, depth: 10 }] }),
    ];
    for (const shape of shapes) {
      const full = gridfinityDividerHeight(shape);
      const mesh = gridfinityLabelledTriangles(runtime, shape);
      for (const height of [0, -1, 100, full, full - 0.05]) {
        const context = JSON.stringify({ shape, height });
        const same = { ...shape, gridfinityDividerHeight: height };
        expect(gridfinityPlan(same), context).toStrictEqual(gridfinityPlan(shape));
        expect(gridfinityCompartmentPieces(same), context).toStrictEqual(gridfinityCompartmentPieces(shape));
        expect(gridfinityLabelledTriangles(runtime, same), context).toEqual(mesh);
      }
    }
    // Without dividers a notch 11.45 mm deep keeps its bottom on 13.95, where dividers 8 mm high would stand.
    for (const fields of [{ gridfinityLabelBack: true, gridfinityScoopFront: true }, { gridfinityCompartmentsX: 1 }, { gridfinityOpenFront: true, gridfinityOpenings: [{ side: "front", width: 20, depth: 11.45 }] }]) {
      const context = JSON.stringify(fields);
      expect(gridfinityPlan(bin({ ...fields, gridfinityDividerHeight: 8 })), context).toStrictEqual(gridfinityPlan(bin(fields)));
      expect(gridfinityLabelledTriangles(runtime, bin({ ...fields, gridfinityDividerHeight: 8 })), context).toEqual(gridfinityLabelledTriangles(runtime, bin(fields)));
    }
    // A tray 14 mm wide has room for one compartment though set to 2: a notch 10.8 mm deep keeps its bottom on 9.2.
    const narrow = { ...tray, width: 14, gridfinityCompartmentsX: 2, gridfinityOpenFront: true, gridfinityOpenings: [{ side: "front", width: 6, depth: 10.8 }] };
    expect(gridfinityCompartments(narrow)).toBeNull();
    expect(gridfinityPlan(narrow).notches[0].bottom).toBeCloseTo(9.2, 9);
    expect(gridfinityPlan({ ...narrow, gridfinityDividerHeight: 8 })).toStrictEqual(gridfinityPlan(narrow));
    // With a wall near 1.75 mm the lip support's foot lies next to the full top, and the dividers stay on it.
    for (const wall of [1.74, 1.745, 1.755, 1.76]) {
      const plan = gridfinityPlan(bin({ gridfinityCompartmentsX: 2, gridfinityWallThickness: wall }));
      expect(plan.dividerHeightTop, String(wall)).toBe(plan.dividerTop);
    }
  });

  it("takes the height off the dividers alone, as calculated by hand, and leaves the bin's top where it was", () => {
    // Each divider's section is its thickness along the inside, and at each end the compartments' inner corners on its
    // two faces. A tray: 38.1 x 1.2 + 4 x 1.6826 = 52.45 mm², 10.8 mm lower, 566.46 mm³; a bin without the lip: 39.6 x 1.2
    // + 6.73 = 54.25 mm², 6.2 mm lower, 336.35 mm³; a bin with the lip and a wall of 2 mm, its corners 1.75: 37.5 x 1.2 +
    // 4 x 0.6573 = 47.63 mm², 295.30 mm³. The mesh's polygons within 1 %.
    for (const [shape, height, drop] of [
      [{ ...tray, gridfinityCompartmentsX: 2 }, 8, (38.1 * 1.2 + 4 * corner(2.8)) * 10.8],
      [bin({ gridfinityCompartmentsX: 2, gridfinityLip: false, height: 21 }), 8, (39.6 * 1.2 + 4 * corner(2.8)) * 6.2],
      [bin({ gridfinityCompartmentsX: 2, gridfinityWallThickness: 2 }), 8, (37.5 * 1.2 + 4 * corner(1.75)) * 6.2],
    ] as const) {
      const context = JSON.stringify(shape);
      const lowered = gridfinityLabelledTriangles(runtime, { ...shape, gridfinityDividerHeight: height }) as V[][];
      expect(edgeProblems(lowered), context).toBe(0);
      expect(components(lowered), context).toBe(1);
      expect(Math.abs(volumeOf(shape) - signedVolume(lowered) - drop) / drop, context).toBeLessThan(0.01);
      expect(bounds(lowered), context).toEqual(bounds(gridfinityLabelledTriangles(runtime, shape) as V[][]));
    }
  });

  it("stands a compartment's label as high as its side: on a divider at the dividers' top, on the wall at the full height", () => {
    const shape = labelled([], { gridfinityDividerHeight: 8 });
    const cell = gridfinityCompartments(shape)!.cells[1];
    // The widest whose underside stays 0.5 mm over the floor: (13.95 - 1.2 - 5.95 - 0.5) / tan 36 = 8.6712 on a divider,
    // 17.2048 at the full height; on the wall the 6 mm left open caps it at 19.2 - 6 - 2 = 11.2 as before.
    expect(gridfinityCompartmentLabelMaxWidth(shape, cell, "left")).toBeCloseTo(8.6712, 4);
    expect(gridfinityCompartmentLabelMaxWidth(shape, cell, "front")).toBeCloseTo(8.6712, 4);
    expect(gridfinityCompartmentLabelMaxWidth(shape, cell, "back")).toBeCloseTo(11.2, 9);
    const pieces = (label: Record<string, unknown>) => labelOf(labelled([{ column: 1, row: 0, ...label }], { gridfinityDividerHeight: 8 }), 1, 0)!;
    expect(pieces({ side: "left" }).top).toBeCloseTo(13.95, 9);
    expect(pieces({ side: "left", width: 30 }).shelves[0].profile.width).toBeCloseTo(8.6712, 4);
    expect(pieces({ side: "back" }).top).toBeCloseTo(20.15, 9);
    expect(pieces({ side: "back" }).shelves[0].profile.width).toBeCloseTo(11.2, 9);
    // On a divider a label 4 mm wide needs 1.2 + 0.5 + 4 tan 36 = 4.606 mm of it over the floor: none at 4.6, 4.1291 mm at 4.7.
    expect(gridfinityCompartmentLabelMaxWidth(labelled([], { gridfinityDividerHeight: 4.6 }), cell, "left")).toBeCloseTo(3.9915, 4);
    expect(gridfinityCompartmentLabel(labelled([{ column: 1, row: 0, side: "left" }], { gridfinityDividerHeight: 4.6 }), 1, 0)).toBeNull();
    expect(gridfinityCompartmentLabel(labelled([{ column: 1, row: 0, side: "left" }], { gridfinityDividerHeight: 4.7 }), 1, 0)!.width).toBeCloseTo(4.1291, 4);
    expect(gridfinityCompartmentLabel(labelled([{ column: 1, row: 0, side: "back" }], { gridfinityDividerHeight: 3 }), 1, 0)!.width).toBeCloseTo(11.2, 9);
    // The bin takes labels as before: their room is judged at the full height.
    expect(gridfinityLabelFits(labelled([], { gridfinityDividerHeight: 3 }))).toBe(true);
    // A tray's shelf with a text stands 0.4 mm under its top at 20 (#1501), on a divider at that or the dividers' top, the lower.
    const trayTop = (label: Record<string, unknown>, height: number) => gridfinityCompartmentPieces({ ...tray, gridfinityCompartmentsX: 2, gridfinityCompartmentLabels: [{ column: 0, row: 0, ...label }], gridfinityDividerHeight: height })!.cells[0].labels!.top;
    expect(trayTop({ side: "right", text: "A" }, 8)).toBeCloseTo(9.2, 9);
    expect(trayTop({ side: "right", text: "A" }, 18.6)).toBeCloseTo(19.6, 9);
    expect(trayTop({ side: "right" }, 18.6)).toBeCloseTo(19.8, 9);
    expect(trayTop({ side: "back", text: "A" }, 8)).toBeCloseTo(19.6, 9);
    expect(trayTop({ side: "back" }, 8)).toBe(20);
  });

  it("draws a label on the wall at the full height over lower dividers, as it adds as much there", () => {
    const added = (fields: Record<string, unknown>) => volumeOf(labelled([{ column: 1, row: 0, side: "back", width: 8 }], fields)) - volumeOf(labelled([], fields));
    // 839 mm³, and 4.3 more where its ends reach the 0.05 mm the mesh's inside runs past the compartment, over the dividers.
    expect(Math.abs(added({ gridfinityDividerHeight: 8 }) - added({}))).toBeLessThan(5);
    const mesh = gridfinityLabelledTriangles(runtime, labelled([{ column: 1, row: 0, side: "back", width: 8 }], { gridfinityDividerHeight: 8 })) as V[][];
    expect(edgeProblems(mesh)).toBe(0);
    expect(components(mesh)).toBe(1);
  });

  it("makes a label on the wall narrower where its underside would meet the lower dividers' top, so it passes 0.05 mm over it", () => {
    // The underside drops tan 36 a mm out from the wall, from 1.2 under the top at 20.15, and the shelf loses (0.05 - over)
    // / tan 36. A shelf 14 mm wide on the 2 mm wall is 0.0001 under the top of dividers 4.1 mm high 1.75 mm out, where the
    // corner rounds: 13.9310. One 11.2 mm wide on the 0.95 mm wall is 0.0027 over it at the wall at 4.86, 11.1349, and
    // 0.0029 under it 2.8 mm out at 6.9, 11.1271.
    for (const [label, fields, height, narrowed, full] of [
      [{ column: 2, row: 1, side: "right" }, { gridfinityWallThickness: 2 }, 4.1, 13.931, 14],
      [{ column: 0, row: 0, side: "back" }, {}, 4.86, 11.1349, 11.2],
      [{ column: 0, row: 0, side: "back" }, {}, 6.9, 11.1271, 11.2],
    ] as const) {
      const width = (at: number) => labelOf(labelled([label], { ...fields, gridfinityDividerHeight: at }), label.column, label.row)!.shelves[0].profile.width;
      expect(width(height), `${height}`).toBeCloseTo(narrowed, 4);
      // 0.005 mm either side it is narrowed too, 0.005 / tan 36 = 0.0069 less or more, and 0.1 mm away it keeps its width.
      for (const step of [-1, 1]) {
        expect(width(height + step * 0.005), `${height} ${step}`).toBeCloseTo(narrowed - step * 0.0069, 3);
        expect(width(height + step * 0.1), `${height} ${step}`).toBe(full);
      }
    }
    // A tray's shelf with a text stands 0.4 mm lower (#1501), and is narrowed 0.4 mm lower: 2.8 mm out at 9.06, not 9.46.
    const trayWidth = (text: string | undefined, height: number) => gridfinityCompartmentPieces({ ...tray, gridfinityCompartmentsX: 2, gridfinityCompartmentLabels: [{ column: 0, row: 0, side: "back", text }], gridfinityDividerHeight: height })!.cells[0].labels!.shelves[0].profile.width;
    expect(trayWidth("A", 9.06)).toBeCloseTo(13.9349, 4);
    expect(trayWidth(undefined, 9.46)).toBeCloseTo(13.9349, 4);
    expect(trayWidth(undefined, 9.06)).toBe(14);
  });

  it("keeps a compartment's scoops 0.5 mm under the lowered dividers' top, and leaves them out where even 3.5 mm would not fit", () => {
    const radius = (height: number) => gridfinityCompartmentPieces(bin({ gridfinityCompartmentsX: 3, gridfinityCompartmentsZ: 2, gridfinityScoopFront: true, gridfinityDividerHeight: height }))!.cells.map((cell) => (cell.scoops ? Number(cell.scoops.radius.toFixed(9)) : null));
    // The bin's 6.7 mm, at most the height less 0.5, against the middle divider in the back row and the wall in the front row alike.
    expect(radius(8)).toEqual(Array(6).fill(6.7));
    expect(radius(6)).toEqual(Array(6).fill(5.5));
    expect(radius(4)).toEqual(Array(6).fill(3.5));
    expect(radius(3.9)).toEqual(Array(6).fill(null));
    // At the full height a bin without the lip keeps scoops that rise over its dividers' top, 14.55 mm over 14.2.
    const high = gridfinityCompartmentPieces(bin({ gridfinityCompartmentsX: 2, gridfinityLip: false, height: 21, gridfinityScoopFront: true, gridfinityScoopRadius: 14.55 }))!;
    expect(high.cells.map((cell) => cell.scoops!.radius)).toEqual([14.55, 14.55]);
    for (const height of [8, 3.9]) {
      const mesh = gridfinityLabelledTriangles(runtime, bin({ gridfinityCompartmentsX: 3, gridfinityCompartmentsZ: 2, gridfinityScoopFront: true, gridfinityDividerHeight: height })) as V[][];
      expect(edgeProblems(mesh), `${height}`).toBe(0);
      expect(components(mesh), `${height}`).toBe(1);
    }
  });

  it("tells when dividers too low leave the compartments without their scoops, as narrow ones do", () => {
    const leftOut = (height?: number) => gridfinityScoopsLeftOut(bin({ gridfinityCompartmentsX: 3, gridfinityCompartmentsZ: 2, gridfinityScoopFront: true, gridfinityDividerHeight: height }));
    expect(leftOut(3.5)).toBe(true);
    expect(leftOut(4)).toBe(false);
    expect(leftOut()).toBe(false);
  });

  it("moves a notch's bottom off the lowered dividers' top, as off the ledge", () => {
    // Measured from the lip's top at 25.4: 11.45 mm deep lands on 13.95, the top of dividers 8 mm high.
    const bottom = (depth: number, height?: number) => gridfinityPlan(bin({ gridfinityCompartmentsX: 2, gridfinityOpenFront: true, gridfinityOpenings: [{ side: "front", width: 20, depth }], gridfinityDividerHeight: height })).notches[0].bottom;
    expect(bottom(11.45)).toBeCloseTo(13.95, 9);
    expect(bottom(11.45, 8)).toBeCloseTo(14, 9);
    expect(bottom(11.45, 8.03)).toBeCloseTo(13.93, 9);
    expect(bottom(5.25, 8)).toBeCloseTo(20.2, 9);
  });

  it("keeps the height through a saved project, the settings and the exact body, and refuses nonsense", async () => {
    rememberManifoldRuntime(runtime);
    const settings = { gridfinityDividerHeight: 8 };
    const shape = canonicalizeShape({ ...binShape({ gridfinityCompartmentsX: 2 }), ...settings });
    expect(shape).toMatchObject(settings);
    expect(workplaneShapesEqual(shape, { ...shape, gridfinityDividerHeight: 9 })).toBe(false);
    expect(shapeGeometrySignature(shape)).not.toBe(shapeGeometrySignature({ ...shape, gridfinityDividerHeight: 9 }));
    const save = (shapes: WorkplaneShape[]) => exportLylProject({
      projectId: "divider-height",
      projectName: "Divider height",
      createdAt: 1_700_000_000_000,
      modifiedAt: 1_700_000_100_000,
      shapes,
      history: [editorHistoryEntry(shapes, [])],
      historyIndex: 0,
      assets: [],
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      snapGrid: DEFAULT_SNAP_GRID,
      placementElevation: 0,
    });
    const [loaded] = (await importLylProject(await save([shape]))).shapes;
    expect(workplaneShapesEqual(loaded, shape)).toBe(true);
    expect(loaded).toMatchObject(settings);
    expect(sceneShape(shape)).toMatchObject(settings);
    expect(cadModifierGridfinityForShape(shape)).toMatchObject(settings);
    expect(normalizeShapeCustomizations({ gridfinity: settings }, {})).toMatchObject({ gridfinity: settings });
    expect(normalizeShapeCustomizations({ gridfinity: { gridfinityDividerHeight: -1 } }, {}).gridfinity).toMatchObject({ gridfinityDividerHeight: 0 });
    expect(shapeDefaultsFromShape(shape)).toMatchObject(settings);
    expect(mcpShapeSummary(shape).settings).toMatchObject(settings);
    const asset = toolbarShapeAssets.find((entry) => entry.kind === "gridfinity")!;
    expect(makeShapeFromAsset(asset, { x: 0, z: 0 }, settings)).toMatchObject(settings);
    await expect(importLylProject(await save([{ ...shape, gridfinityDividerHeight: "low" } as unknown as WorkplaneShape]))).rejects.toThrow("gridfinityDividerHeight must be a finite number");
    await expect(importLylProject(await save([{ ...shape, gridfinityDividerHeight: -1 }]))).rejects.toThrow("gridfinityDividerHeight is outside the supported range");
    // The mesh that booleans and exports use has the lower dividers: 336.35 mm³ less within 1 %, as in the bin without the
    // lip above, whose dividers run as far across, 39.6 mm, and come down as far, 6.2 mm.
    const meshVolume = (s: WorkplaneShape) => { const { vertices, faces } = meshForShape(s); return signedVolume(faces.map((face) => face.map((i) => vertices[i]) as V[])); };
    expect(Math.abs(meshVolume(canonicalizeShape(binShape({ gridfinityCompartmentsX: 2 }))) - meshVolume(shape) - 336.35) / 336.35).toBeLessThan(0.01);
  });
});

describe("gridfinity open sides", { timeout: 60_000 }, () => {
  let runtime: ManifoldToplevel;

  beforeAll(async () => {
    runtime = await manifoldModule();
    runtime.setup();
  });

  /** Every one of the 15 ways to open one side or more, each as the switches it sets. */
  const openings = Array.from({ length: 15 }, (_, k) => Object.fromEntries(Object.values(GRIDFINITY_OPEN_WALL_KEYS).filter((_, i) => (k + 1) & (1 << i)).map((key) => [key, true])));
  const all = { gridfinityOpenBack: true, gridfinityOpenFront: true, gridfinityOpenLeft: true, gridfinityOpenRight: true };

  /** The mesh is closed, wound outwards, one piece and inside the bin's outline; the outline itself is reached, and the top unless every side is open. */
  const expectOpen = (fields: Record<string, unknown>) => {
    const shape = bin(fields);
    const mesh = gridfinityLabelledTriangles(runtime, shape) as V[][];
    const context = JSON.stringify(fields);
    expect(edgeProblems(mesh), context).toBe(0);
    expect(components(mesh), context).toBe(1);
    expect(signedVolume(mesh), context).toBeGreaterThan(0);
    const { size } = gridfinityPlan(shape);
    const { min, max } = bounds(mesh);
    [min[0] + size.width / 2, max[0] - size.width / 2, min[2] + size.depth / 2, max[2] - size.depth / 2, min[1]].forEach((d) => expect(Math.abs(d), context).toBeLessThan(1e-6));
    expect(max[1], context).toBeLessThan(size.height + 1e-5);
    if (!Object.values(gridfinityPlan(shape).open).every(Boolean)) expect(max[1], context).toBeGreaterThan(size.height - 2e-3);
    return mesh;
  };

  it("tells every open side apart and keeps them all through a saved project", async () => {
    const settings: Record<string, unknown> = {};
    Object.values(GRIDFINITY_OPEN_WALL_KEYS).forEach((key) => Object.assign(settings, { [key]: true }));
    const open = canonicalizeShape(binShape(settings));
    Object.keys(settings).forEach((key) => {
      expect(workplaneShapesEqual(open, { ...open, [key]: false })).toBe(false);
    });
    const save = (shapes: WorkplaneShape[]) => exportLylProject({
      projectId: "open",
      projectName: "Open",
      createdAt: 1_700_000_000_000,
      modifiedAt: 1_700_000_100_000,
      shapes,
      history: [editorHistoryEntry(shapes, [])],
      historyIndex: 0,
      assets: [],
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      snapGrid: DEFAULT_SNAP_GRID,
      placementElevation: 0,
    });
    const [loaded] = (await importLylProject(await save([open]))).shapes;
    expect(workplaneShapesEqual(loaded, open)).toBe(true);
    expect(loaded).toMatchObject(settings);
    expect(sceneShape(open)).toMatchObject(settings);
    expect(cadModifierGridfinityForShape(open)).toMatchObject(settings);
    expect(normalizeShapeCustomizations({ gridfinity: settings }, {})).toMatchObject({ gridfinity: settings });
    expect(shapeDefaultsFromShape(open)).toMatchObject(settings);
    const asset = toolbarShapeAssets.find((entry) => entry.kind === "gridfinity")!;
    expect(makeShapeFromAsset(asset, { x: 0, z: 0 }, settings)).toMatchObject(settings);
    for (const key of Object.keys(settings)) {
      await expect(importLylProject(await save([{ ...open, [key]: "yes" } as WorkplaneShape])), key).rejects.toThrow(`${key} must be true or false`);
      // The mesh that booleans and exports use leaves that side open, as calculated by hand in "takes the wall and the lip off".
      const { vertices, faces } = meshForShape(canonicalizeShape(binShape({ [key]: true })));
      const volume = signedVolume(faces.map((face) => face.map((i) => vertices[i]) as V[]));
      expect(volume, key).toBeCloseTo(key === "gridfinityOpenBack" || key === "gridfinityOpenFront" ? 21770.2 : 22785.79, 1);
    }
  });

  it("opens a bin's sides at any floor with the lip, and without it until the floor reaches the top, and never a baseplate's", () => {
    const none = { back: false, front: false, left: false, right: false };
    expect(gridfinityPlan(bin({ gridfinityOpenFront: true, gridfinityOpenLeft: true })).open).toEqual({ ...none, front: true, left: true });
    // false and unset are the same.
    expect(gridfinityPlan(bin({ gridfinityOpenFront: false })).open).toEqual(none);
    // With the lip the floor stops at the support's foot, 19.35, and the lip is left on the other sides.
    for (const floor of [undefined, 12.5, 19.35]) expect(gridfinityOpenFits(bin({ gridfinityFloorHeight: floor })), `${floor}`).toBe(true);
    // Without the lip a floor of 20.9 leaves 0.1 mm of wall; 20.95 is raised onto the top, a solid block.
    expect(gridfinityOpenFits(bin({ gridfinityLip: false, height: 21, gridfinityFloorHeight: 20.9 }))).toBe(true);
    expect(gridfinityOpenFits(bin({ gridfinityLip: false, height: 21, gridfinityFloorHeight: 20.95 }))).toBe(false);
    expect(gridfinityPlan(bin({ gridfinityLip: false, height: 21, gridfinityFloorHeight: 20.95, ...all })).open).toEqual(none);
    expect(gridfinityOpenFits(plate())).toBe(false);
    expect(gridfinityPlan(plate(all)).open).toEqual(none);
  });

  it("builds no scoop or shelf on an open side, and keeps their settings for when it is closed again", () => {
    const scooped = { gridfinityScoopFront: true };
    expect(gridfinityScoopPieces(bin({ ...scooped, gridfinityOpenFront: true }))).toBeNull();
    // The floor stays rounded, as every bin's is (Discussion #2766).
    expect(gridfinityPlan(bin({ ...scooped, gridfinityOpenFront: true })).floorRounding).toBeCloseTo(2.8, 9);
    expect(gridfinityScoopPieces(bin({ ...scooped, gridfinityOpenFront: false }))).toStrictEqual(gridfinityScoopPieces(bin(scooped)));
    const shelves = { gridfinityLabelFront: true, gridfinityLabelLeft: true };
    const open = piecesOf({ ...shelves, gridfinityOpenFront: true });
    // The left shelf runs out past the front, 1 mm past the inside as into a wall, with no corner piece at that end.
    expect(open.shelves.map(({ profile }) => [profile.wall, profile.width, profile.from, profile.to])).toEqual([["left", 14, -20.8, 20.8]]);
    expect(cornersAt(open)).toEqual([[-26.8, -19.8]]);
    expect(piecesOf({ ...shelves, gridfinityOpenFront: false })).toStrictEqual(piecesOf(shelves));
  });

  it("leaves a shelf or a scoop the room it has with no shelf or scoop facing it, when that side is open", () => {
    expect(gridfinityLabelMaxWidth(bin({ gridfinityLabelBack: true, gridfinityLabelFront: true, gridfinityOpenFront: true }), "back")).toBe(gridfinityLabelMaxWidth(bin({ gridfinityLabelBack: true }), "back"));
    expect(gridfinityLabelMaxWidth(bin({ gridfinityLabelBack: true }), "back")).toBeGreaterThan(gridfinityLabelMaxWidth(bin({ gridfinityLabelBack: true, gridfinityLabelFront: true }), "back"));
    // 6 height units, so the 2 mm of floor between two facing scoops is what limits them: 18.8 mm, alone 33.9.
    const tall = { height: 42 + GRIDFINITY_LIP_HEIGHT, gridfinityScoopBack: true };
    expect(gridfinityScoopMaxRadius(bin({ ...tall, gridfinityScoopFront: true }))).toBeCloseTo(18.8, 9);
    expect(gridfinityScoopMaxRadius(bin({ ...tall, gridfinityScoopFront: true, gridfinityOpenFront: true }))).toBeCloseTo(33.9, 9);
  });

  it("runs the scoops beside an open side out past the bin's outline, to be cut off there", () => {
    // The left wall's scoop from 1 mm past the outline at the front, 19.8 + 0.95 + 1, to 1 mm into the back wall.
    const ends = ({ scoops }: { scoops: Array<{ wall: string; from: number; to: number }> }) => scoops.map(({ wall, from, to }) => [wall, Number(from.toFixed(9)), Number(to.toFixed(9))]);
    expect(ends(gridfinityScoopPieces(bin({ gridfinityScoopLeft: true, gridfinityOpenFront: true }))!)).toEqual([["left", -21.75, 20.8]]);
    // So does a compartment's against the open side: 9.6 + 0.95 + 1.
    const cells = gridfinityCompartmentPieces(bin({ gridfinityCompartmentsX: 3, gridfinityCompartmentsZ: 2, gridfinityScoopLeft: true, gridfinityOpenFront: true }))!.cells;
    const front = cells.find((cell) => cell.column === 0 && cell.row === 1)!;
    expect(front.open).toEqual({ back: false, front: true, left: false, right: false });
    expect(ends(front.scoops!)).toEqual([["left", -11.55, 10.6]]);
    expect(ends(cells.find((cell) => cell.column === 0 && cell.row === 0)!.scoops!)).toEqual([["left", -10.6, 10.6]]);
  });

  it("offers a compartment no label on an open side, and keeps one facing a divider", () => {
    const shape = bin({ gridfinityCompartmentsX: 3, gridfinityCompartmentsZ: 2, gridfinityOpenFront: true, gridfinityCompartmentLabels: [{ column: 1, row: 1, side: "front" }, { column: 1, row: 0, side: "front" }] });
    expect(gridfinityCompartmentLabel(shape, 1, 1)).toBeNull();
    expect(gridfinityCompartmentLabel(shape, 1, 0)).not.toBeNull();
    const cells = gridfinityCompartments(shape)!.cells;
    expect(gridfinityCompartmentLabelMaxWidth(shape, cells.find((cell) => cell.column === 1 && cell.row === 1)!, "front")).toBe(0);
    expect(gridfinityCompartmentLabelMaxWidth(shape, cells.find((cell) => cell.column === 1 && cell.row === 0)!, "front")).toBeGreaterThan(4);
  });

  it("draws every open bin closed, in one piece and within its outline, with the lip and without, and one unit high", () => {
    for (const lip of [{}, { gridfinityLip: false, height: 21 }]) {
      const low = { height: "gridfinityLip" in lip ? 7 : 7 + GRIDFINITY_LIP_HEIGHT };
      for (const opening of openings) {
        for (const extra of [{}, { gridfinityMagnets: true }, { gridfinityHalfGrid: true, width: 20.5, depth: 41.5 }, { gridfinityFloorHeight: 12.5 }, low]) expectOpen({ ...lip, ...opening, ...extra });
      }
    }
  });

  it("draws an open bin closed where the pieces beside an open side are cut off at the outline", () => {
    // Cut off exactly at the outline, a piece's end lay in the plane of the bin's open end, with a sliver between them.
    for (const [x, scoops] of [[3, { gridfinityScoopRight: true }], [3, { gridfinityScoopFront: true, gridfinityScoopLeft: true, gridfinityScoopRight: true }], [2, { gridfinityScoopRight: true }]] as const) {
      expectOpen({ width: 83.5, depth: 41.5, height: 21 + GRIDFINITY_LIP_HEIGHT, gridfinityCompartmentsX: x, ...scoops, gridfinityOpenFront: true, gridfinityOpenLeft: true });
    }
  });

  it("draws every open bin with scoops on every wall and with label shelves on every wall", () => {
    // The shelves in a bin of 4 height units.
    for (const [lip, tall] of [[{}, 28 + GRIDFINITY_LIP_HEIGHT], [{ gridfinityLip: false, height: 21 }, 28]] as const) {
      for (const opening of openings) {
        expectOpen({ ...lip, ...opening, gridfinityScoopBack: true, gridfinityScoopFront: true, gridfinityScoopLeft: true, gridfinityScoopRight: true });
        expectOpen({ ...lip, ...opening, height: tall, gridfinityLabelBack: true, gridfinityLabelFront: true, gridfinityLabelLeft: true, gridfinityLabelRight: true });
      }
    }
  });

  it("draws every open bin of 3 x 2 compartments with a front scoop and labels, holding its dividers", () => {
    const labels = [{ column: 0, row: 0, side: "left" }, { column: 1, row: 1, side: "back" }, { column: 2, row: 1, side: "right" }, { column: 1, row: 0, side: "back" }];
    for (const lip of [{}, { gridfinityLip: false, height: 21 }]) {
      for (const opening of openings) {
        const fields = { ...lip, ...opening, gridfinityCompartmentsX: 3, gridfinityCompartmentsZ: 2, gridfinityScoopFront: true, gridfinityCompartmentLabels: labels };
        const mesh = expectOpen(fields);
        const shape = bin(fields);
        expect(signedVolume(mesh), JSON.stringify(fields)).toBeGreaterThan(signedVolume(gridfinityTriangles(shape) as V[][]) + gridfinityDividerBound(gridfinityPlan(shape), gridfinityCompartmentPieces(shape)!));
      }
    }
  });

  it("draws the shelves, scoops and dividers beside an open side out to its outline", () => {
    // Across the bin 0.15 mm in from the open front's outline, z = 20.6, past where its wall would stand at 19.8.
    const near = (xs: number[], expected: number[]) => {
      expect(xs.length).toBe(expected.length);
      xs.forEach((x, i) => expect(Math.abs(x - expected[i]), `${xs}`).toBeLessThan(2e-3));
    };
    // The left shelf's strip under its top at 20.15, out to its front 14 mm from the wall; the right wall there is the lip's
    // support, 0.15 mm up its 45 degrees from 19.35.
    near(crossings(gridfinityLabelledTriangles(runtime, bin({ gridfinityLabelLeft: true, gridfinityOpenFront: true })) as V[][], 19.5, 20.6), [-41.75, -26.8, 40.65, 41.75]);
    // The left scoop's quarter circle (r 6.7, centre 6.68 out and 12.63 up) at 7 mm: 3.048 mm out from the wall. (The right
    // wall there stands on the floor's rounding.)
    near(crossings(gridfinityLabelledTriangles(runtime, bin({ gridfinityScoopLeft: true, gridfinityOpenFront: true })) as V[][], 7, 20.6).slice(0, 2), [-41.75, -40.8 + 6.68 - Math.sqrt(6.7 ** 2 - 5.63 ** 2)]);
    // The dividers of 1.2 mm at x = -13.8 and 13.8.
    near(crossings(gridfinityLabelledTriangles(runtime, bin({ gridfinityCompartmentsX: 3, gridfinityOpenFront: true })) as V[][], 12, 20.6), [-41.75, -40.8, -14.4, -13.2, 13.2, 14.4, 40.8, 41.75]);
    // A compartment's label against the right wall runs out the same, its strip 14 mm from the wall; the left wall is the lip's support.
    const labelled = bin({ gridfinityCompartmentsX: 3, gridfinityOpenFront: true, gridfinityCompartmentLabels: [{ column: 2, row: 0, side: "right" }] });
    near(crossings(gridfinityLabelledTriangles(runtime, labelled) as V[][], 19.5, 20.6), [-41.75, -40.65, -14.4, -13.2, 13.2, 14.4, 26.8, 41.75]);
    // Low down, where a label's underside meets the wall beside an open side, it reaches the wall as it does mid-bin.
    const low = bin({ gridfinityCompartmentsX: 3, gridfinityOpenBack: true, gridfinityCompartmentLabels: [{ column: 0, row: 0, side: "left" }] });
    near(crossings(gridfinityLabelledTriangles(runtime, low) as V[][], 9.05, -20.6), [-41.75, -40.423, -14.4, -13.2, 13.2, 14.4, 40.8, 41.75]);
  });

  it("takes the wall and the lip off an open side, as calculated by hand", () => {
    // A bin of 2 x 1 x 3 with the lip, 83.5 x 41.5, corners 3.75 (k = 1 - 4 sin(pi / 16) for the mesh's 8 segments), floor
    // 5.95, top 21, wall top 25.4. The wall's inset i above the floor, 0.95 up to 19.35, the support out to 2.6 at 21, the lip
    // 1.9 from 21.7 to 23.5 and out to 0 at 25.4, holds A = 22.45875 mm² for each mm of straight wall, and its square 30.02304.
    // Open at the front: the front wall between the side walls' inner faces, 83.5 A - 2 x 30.02304 = 1815.2595 mm³, and the
    // two inner corners' rounding, 2 k (3.75 - i)² up the wall = 59.3455, go; the two outer corners, square from the feet up,
    // gain 2 k 3.75² x 20.65 = 127.5620. 23244.7224 - 1747.0430 = 21497.6794. Open on the left the same with 41.5 for 83.5.
    // All four open: the feet, 13728.2601, and the floor on them, 83.5 x 41.5 x 1.2.
    // The floor's edges along the walls left are rounded (Discussion #2766): in the mesh's chords r² (1 - 4 sin(pi / 16))
    // in section along them, and at each rounded corner a quarter of what the closed bin's rounding has beyond its 220 mm
    // of edges. Open at the front: 76 mm along the back, 2 x 37.75 along the sides out to the outline, two corners.
    const section = 2.8 ** 2 * (1 - 4 * Math.sin(Math.PI / 16));
    const corner = (meshedFloorRounded(40.8, 19.8, 2.8) - 220 * section) / 4;
    for (const [fields, volume, along, corners] of [
      [{}, 23244.7224, 220, 4],
      [{ gridfinityOpenFront: true }, 21497.6794, 76 + 2 * 37.75, 2],
      [{ gridfinityOpenLeft: true }, 22440.9469, 34 + 2 * 79.75, 2],
      [{ gridfinityOpenFront: true, gridfinityOpenBack: true }, 19750.6363, 2 * 41.5, 0],
      [{ gridfinityOpenFront: true, gridfinityOpenLeft: true }, 20629.7725, 79.75 + 37.75, 1],
      [all, 13728.2601 + 83.5 * 41.5 * 1.2, 0, 0],
    ] as const) {
      expect(signedVolume(gridfinityTriangles(bin(fields)) as V[][]), JSON.stringify(fields)).toBeCloseTo(volume + along * section + corners * corner, 3);
    }
  });

  it("bounds the cut, the dividers and the floors of a bin with a side open without the material it no longer has", () => {
    const c = (4 - Math.PI) * 2.8 ** 2;
    // A front-open 3 x 2: the front row's cutters run 5.75 mm out through the open side, so their section over the top is
    // 26.4 x (19.2 + 5.75), all four corners still rounded at its far end.
    const divided = gridfinityCompartmentPieces(bin({ gridfinityCompartmentsX: 3, gridfinityCompartmentsZ: 2, gridfinityOpenFront: true }))!;
    expect(gridfinityCompartmentCutBound(divided, { box: 1000, cutters: [100, 100, 100, 100, 100, 100] })).toBeCloseTo(1600 - 0.3 * (3 * (26.4 * 19.2 - c) + 3 * (26.4 * 24.95 - c)), 9);
    // One row of three across, open at the front, without the lip: the inside of 81.6 x 39.6 with its two back corners
    // rounded, less three compartments of 26.4 x 39.6 with their two back corners rounded and square at the front, 14.2 high.
    const row = bin({ gridfinityCompartmentsX: 3, gridfinityOpenFront: true, gridfinityLip: false, height: 21 });
    expect(gridfinityDividerBound(gridfinityPlan(row), gridfinityCompartmentPieces(row)!)).toBeCloseTo((81.6 * 39.6 - c / 2 - 3 * (26.4 * 39.6 - c / 2)) * 14.2, 6);
    // Each compartment's floor rounding: no fillet along the open side and none in its two corners there; 20.8 mm of
    // fillet at the back, 34 along each side, and the two back corners of pi r³ / 12.
    const fillet = 2.8 ** 2 * (1 - Math.PI / 4);
    expect(gridfinityCompartmentFloorBound(gridfinityPlan(row), gridfinityCompartmentPieces(row)!)).toBeCloseTo(3 * (88.8 * fillet + (Math.PI * 2.8 ** 3) / 6), 6);
  });
});

describe("gridfinity baseplate padding", { timeout: 60_000 }, () => {
  /** Each side's padding, as the field it sets. */
  const pad = (back: number, front: number, left: number, right: number) => ({ gridfinityPaddingBack: back, gridfinityPaddingFront: front, gridfinityPaddingLeft: left, gridfinityPaddingRight: right });
  /** A baseplate of x by z units with these paddings, its box the grid and the padding together. */
  const padded = (x: number, z: number, back: number, front: number, left: number, right: number) => plate({ width: x * 42 + left + right, depth: z * 42 + back + front, ...pad(back, front, left, right) });

  it("is the baseplate it was with no padding on any side", () => {
    expect(gridfinityTriangles(plate(pad(0, 0, 0, 0)))).toStrictEqual(gridfinityTriangles(plate()));
    expect(gridfinityPlan(plate(pad(0, 0, 0, 0)))).toStrictEqual(gridfinityPlan(plate()));
  });

  it("reads the units from the size less the padding, and keeps the padding through a drag", () => {
    expect(gridfinityUnits(padded(2, 1, 0, 16.2, 0, 14.2))).toEqual({ x: 2, z: 1, y: 1 });
    expect(gridfinityUnits(padded(6, 6, 41, 0, 0, 41))).toEqual({ x: 6, z: 6, y: 1 });
    // A drag to 130 mm across reads (130 - 14.2) / 42 = 2.76, three units, and the box takes the padding back on.
    expect(gridfinityFootprintPatch(plate({ width: 130, depth: 58.2, ...pad(0, 16.2, 0, 14.2) }))).toEqual({ width: 140.2, depth: 58.2, height: 5 });
  });

  it("keeps a padded size to hundredths, as the padding is stored", () => {
    expect(gridfinityFootprintPatch(plate({ width: 297.95, depth: 42, gridfinityPaddingLeft: 22.98, gridfinityPaddingRight: 22.97 }))).toEqual({ width: 297.95, depth: 42, height: 5 });
  });

  it("keeps the units when only the padding changes, also by a side's whole 41 mm", () => {
    const six = plate({ width: 252, depth: 42 });
    expect(gridfinityPaddingPatch(six, { right: 41 })).toEqual({ gridfinityPaddingRight: 41, width: 293, depth: 42 });
    expect(gridfinityPaddingPatch(six, { front: 41, back: 3.5 })).toEqual({ gridfinityPaddingFront: 41, gridfinityPaddingBack: 3.5, width: 252, depth: 86.5 });
    expect(gridfinityPaddingPatch(padded(6, 1, 0, 0, 0, 41), { right: 0 })).toEqual({ gridfinityPaddingRight: 0, width: 252, depth: 42 });
    // Less than nothing is none, more than 41 mm is 41: 42 mm would be room for another unit of grid. It is kept to 0.01 mm.
    expect(gridfinityPaddingPatch(six, { left: -3, right: 50 })).toEqual({ gridfinityPaddingLeft: 0, gridfinityPaddingRight: 41, width: 293, depth: 42 });
    expect(gridfinityPaddingPatch(six, { left: 0.004, right: 14.237 })).toEqual({ gridfinityPaddingLeft: 0, gridfinityPaddingRight: 14.24, width: 266.24, depth: 42 });
  });

  it("moves the padding of one direction to one side in one patch, keeping the plate's size (Discussion #2078)", () => {
    // A drawer 230 mm deep gave 5 units and 9.75 mm at the back and the front: 19.5 mm in all, the plate 229.5 deep.
    const even = padded(6, 5, 9.75, 9.75, 0, 0);
    expect(gridfinityPaddingToSidePatch(even, "front")).toEqual({ gridfinityPaddingFront: 19.5, gridfinityPaddingBack: 0, width: 252, depth: 229.5 });
    expect(gridfinityPaddingToSidePatch(even, "back")).toEqual({ gridfinityPaddingBack: 19.5, gridfinityPaddingFront: 0, width: 252, depth: 229.5 });
    // Nothing to move: a direction without padding, or a side that has it all already.
    expect(gridfinityPaddingToSidePatch(even, "left")).toBeNull();
    expect(gridfinityPaddingToSidePatch(padded(6, 5, 0, 19.5, 0, 0), "front")).toBeNull();
  });

  it("puts at most 41 mm on the side and leaves the rest on the other", () => {
    // 22.98 + 22.97 = 45.95 mm: 41 on the right and 4.95 left on the left (rounded from 4.950000000000003, as the
    // padding is stored); the plate stays 297.95 across.
    expect(gridfinityPaddingToSidePatch(padded(6, 1, 0, 0, 22.98, 22.97), "right")).toEqual({ gridfinityPaddingRight: 41, gridfinityPaddingLeft: 4.95, width: 297.95, depth: 42 });
    // 41 mm on both sides: nothing can move.
    expect(gridfinityPaddingToSidePatch(padded(6, 1, 0, 0, 41, 41), "left")).toBeNull();
  });

  it("moves no padding onto or off a side with GridFlock's puzzle, which would change the plate's size", () => {
    // A split piece with 10 mm on the left and the puzzle's tabs on its cut side at the right: padding the right
    // would take the tabs away, and the box would shrink by their reach.
    const piece = { ...padded(3, 1, 0, 0, 10, 0), gridfinityPuzzle: true, gridfinityPuzzleSides: ["right" as const] };
    expect(gridfinityPaddingToSidePatch({ ...piece, width: gridfinityPaddingPatch(piece, {}).width }, "right")).toBeNull();
    // From back to front alike: a piece padded at the back with the puzzle's fingers on its front keeps them.
    const front = { ...padded(3, 1, 10, 0, 0, 0), gridfinityPuzzle: true, gridfinityPuzzleSides: ["front" as const] };
    expect(gridfinityPaddingToSidePatch({ ...front, depth: gridfinityPaddingPatch(front, {}).depth }, "front")).toBeNull();
  });

  it("moves nothing on a plate fitted into an outline, whose box is the outline's", () => {
    // Padding kept from before the fit is not built; moving it would size the box from it, 84 x 94 instead of 100 x 100.
    const outline = [{ x: -50, z: -50 }, { x: 50, z: -50 }, { x: 50, z: 50 }, { x: -50, z: 50 }];
    const fitted = plate({ width: 100, depth: 100, gridfinityOutline: outline, ...pad(4, 6, 0, 0) });
    expect(gridfinityPaddingToSidePatch(fitted, "front")).toBeNull();
  });

  it("with Keep the drawer size, takes a side's new padding from the opposite side, so the plate keeps its size (Discussion #2242)", () => {
    // 9.75 mm at the back and the front, 229.5 deep: 5 mm at the back leaves 14.5 at the front.
    const even = padded(6, 5, 9.75, 9.75, 0, 0);
    expect(gridfinityPaddingKeepDrawerPatch(even, "back", 5)).toEqual({ gridfinityPaddingBack: 5, gridfinityPaddingFront: 14.5, width: 252, depth: 229.5 });
    // A side goes only as far as the other has padding to give: 30 mm at the back is the 19.5 there are.
    expect(gridfinityPaddingKeepDrawerPatch(even, "back", 30)).toEqual({ gridfinityPaddingBack: 19.5, gridfinityPaddingFront: 0, width: 252, depth: 229.5 });
    // 50 mm across, at most 41 a side: the left takes 9 to 41, the right the rest.
    const wide = padded(6, 1, 0, 0, 30, 20);
    expect(gridfinityPaddingKeepDrawerPatch(wide, "left", 45)).toEqual({ gridfinityPaddingLeft: 41, gridfinityPaddingRight: 9, width: 302, depth: 42 });
    expect(gridfinityPaddingKeepDrawerPatch(wide, "left", 2)).toEqual({ gridfinityPaddingLeft: 9, gridfinityPaddingRight: 41, width: 302, depth: 42 });
    // Nothing changes: no padding on the axis to take from.
    expect(gridfinityPaddingKeepDrawerPatch(even, "left", 5)).toBeNull();
    // At the far side's 41 mm, 41.7 - 41 is 0.7000000000000028: rounded, the side keeps its 0.7 and nothing is written.
    expect(gridfinityPaddingKeepDrawerPatch(padded(6, 2, 0.7, 41, 0, 0), "back", 0)).toBeNull();
    // A value that is no number (the API takes any) writes nothing, instead of moving all the padding to the other side (Antigravity, PR #2445).
    for (const value of [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]) expect(gridfinityPaddingKeepDrawerPatch(even, "back", value)).toBeNull();
  });

  it("with Keep the drawer size, puts the half cells where the padding is moved to", () => {
    // 10 mm at the back and 30 at the front: the half cells are along the front. 21 at the back moves them there.
    const halved = (back: number, front: number) => ({ ...padded(6, 5, back, front, 0, 0), gridfinityHalfCells: true });
    const patch = gridfinityPaddingKeepDrawerPatch(halved(10, 30), "back", 21);
    expect(patch).toEqual({ gridfinityPaddingBack: 21, gridfinityPaddingFront: 19, width: 252, depth: 250 });
    const before = gridfinityPlan(halved(10, 30));
    const after = gridfinityPlan({ ...halved(10, 30), ...patch });
    const backRow = Math.min(...after.cells.map((cell) => cell.z));
    const frontRow = Math.max(...before.cells.map((cell) => cell.z));
    expect(before.halfCells).toHaveLength(12);
    expect(before.halfCells.every((cell) => cell.z > frontRow)).toBe(true);
    expect(after.halfCells).toHaveLength(12);
    expect(after.halfCells.every((cell) => cell.z < backRow)).toBe(true);
  });

  it("with Keep the drawer size, moves no padding onto or off a side with GridFlock's puzzle, which would change the plate's size", () => {
    // The right listed for the puzzle but padded: emptying it would bring the tabs in.
    const listed = { ...padded(3, 1, 0, 0, 10, 10), gridfinityPuzzle: true, gridfinityPuzzleSides: ["right" as const] };
    expect(gridfinityPaddingKeepDrawerPatch(listed, "left", 20)).toBeNull();
    // Between two padded sides, the puzzle's tabs on the back stay as they are.
    const between = { ...padded(3, 1, 0, 0, 10, 10), gridfinityPuzzle: true, gridfinityPuzzleSides: ["back" as const] };
    const depth = gridfinityPaddingPatch(between, {}).depth;
    expect(gridfinityPaddingKeepDrawerPatch({ ...between, depth }, "left", 4)).toEqual({ gridfinityPaddingLeft: 4, gridfinityPaddingRight: 16, width: 146, depth });
  });

  it("pads a baseplate only: a bin keeps its settings and is built as before", () => {
    const fields = pad(5, 5, 5, 5);
    expect(gridfinityPadding(bin(fields))).toEqual({ back: 0, front: 0, left: 0, right: 0 });
    expect(gridfinityPadding(plate(fields))).toEqual({ back: 5, front: 5, left: 5, right: 5 });
    expect(gridfinityTriangles(bin(fields))).toStrictEqual(gridfinityTriangles(bin()));
    expect(gridfinityFootprintPatch(bin(fields))).toEqual(gridfinityFootprintPatch(bin()));
    // Turned into a baseplate, the padding it kept comes back with it.
    expect(gridfinityShapePatch(bin(fields), { type: "baseplate" })).toMatchObject({ gridfinityType: "baseplate", width: 94, depth: 52, height: 5 });
    expect(gridfinityShapePatch(padded(2, 1, 5, 5, 5, 5), { x: 3 })).toMatchObject({ width: 136, depth: 52 });
    // A baseplate keeping a half-size grid setting is read on the 21 mm grid as a bin less its padding: 2 units stay 4 cells.
    expect(gridfinityShapePatch(padded(2, 1, 0, 0, 41, 0), { type: "bin", halfGrid: true })).toMatchObject({ width: 83.5, depth: 41.5 });
  });

  it("moves the grid away from the padded sides: right is +x, front is +z", () => {
    const { cells, size } = gridfinityPlan(padded(2, 1, 0, 16.2, 0, 14.2));
    expect(size).toEqual({ width: 98.2, depth: 58.2, height: 5 });
    expect(cells.map(({ x, z }) => [Number(x.toFixed(9)), Number(z.toFixed(9))])).toEqual([[-28.1, -8.1], [13.9, -8.1]]);
    // The ridge between the two sockets, 2.15 mm either side of the grid line at the plate's middle height, moves with it.
    const ridge = crossings(gridfinityTriangles(padded(2, 1, 0, 16.2, 0, 14.2)), 2, -7.6).filter((x) => Math.abs(x + 7.1) < 5);
    expect(ridge.map((x) => Number(x.toFixed(6)))).toEqual([-9.25, -4.95]);
  });

  it("is closed, wound outwards and one piece with any sides padded, its padding a solid 5 mm border with the outer corners rounded as before", () => {
    const area = (w: number, d: number) => w * d - (4 - Math.PI) * 16;
    for (const [x, z] of [[1, 1], [2, 1], [3, 2]]) {
      const base = signedVolume(gridfinityTriangles(padded(x, z, 0, 0, 0, 0)));
      for (let k = 1; k < 16; k += 1) {
        for (const amount of [0.01, 2, 4, 14.2, 41]) {
          const p = [0, 1, 2, 3].map((i) => (k & (1 << i) ? amount : 0)) as [number, number, number, number];
          const shape = padded(x, z, ...p);
          const triangles = gridfinityTriangles(shape);
          const context = JSON.stringify({ x, z, p });
          expect(edgeProblems(triangles), context).toBe(0);
          expect(components(triangles), context).toBe(1);
          const w = x * 42 + p[2] + p[3];
          const d = z * 42 + p[0] + p[1];
          // The border adds the plate's 5 mm over the area the padding adds; the corners keep their 4 mm rounding.
          expect(signedVolume(triangles), context).toBeCloseTo(base + 5 * (area(w, d) - area(x * 42, z * 42)), 4);
          const { min, max } = bounds(triangles);
          [min[0] + w / 2, max[0] - w / 2, min[2] + d / 2, max[2] - d / 2, min[1], max[1] - 5].forEach((v) => expect(Math.abs(v), context).toBeLessThan(1e-9));
        }
      }
    }
  });

  it("keeps the padding through a saved project and everywhere a shape's settings go", async () => {
    const settings = pad(3, 16.2, 7.5, 14.2);
    const shape = canonicalizeShape({ ...binShape({ gridfinityType: "baseplate", width: 84 + 7.5 + 14.2, depth: 42 + 3 + 16.2, height: 5 }), ...settings });
    expect(shape).toMatchObject({ ...settings, width: 105.7, depth: 61.2 });
    Object.keys(settings).forEach((key) => expect(workplaneShapesEqual(shape, { ...shape, [key]: 1 }), key).toBe(false));
    const save = (shapes: WorkplaneShape[]) => exportLylProject({
      projectId: "padded",
      projectName: "Padded",
      createdAt: 1_700_000_000_000,
      modifiedAt: 1_700_000_100_000,
      shapes,
      history: [editorHistoryEntry(shapes, [])],
      historyIndex: 0,
      assets: [],
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      snapGrid: DEFAULT_SNAP_GRID,
      placementElevation: 0,
    });
    const [loaded] = (await importLylProject(await save([shape]))).shapes;
    expect(workplaneShapesEqual(loaded, shape)).toBe(true);
    expect(sceneShape(shape)).toMatchObject(settings);
    // The exact body is built at the padded size, as the mesh is.
    expect(cadModifierGridfinityForShape(shape)).toMatchObject({ ...settings, width: 105.7, depth: 61.2 });
    expect(normalizeShapeCustomizations({ gridfinity: settings }, {})).toMatchObject({ gridfinity: settings });
    expect(shapeDefaultsFromShape(shape)).toMatchObject(settings);
    const asset = toolbarShapeAssets.find((entry) => entry.kind === "gridfinity")!;
    expect(makeShapeFromAsset(asset, { x: 0, z: 0 }, { ...settings, gridfinityType: "baseplate", width: 105.7, depth: 61.2 })).toMatchObject({ ...settings, width: 105.7, depth: 61.2 });
    for (const key of Object.keys(settings)) {
      await expect(importLylProject(await save([{ ...shape, [key]: "wide" } as unknown as WorkplaneShape])), key).rejects.toThrow(`${key} must be a finite number`);
    }
    // The mesh that booleans and exports use has the border: 5 mm over the area it adds.
    const mesh = (fields: WorkplaneShape) => {
      const { vertices, faces } = meshForShape(fields);
      return signedVolume(faces.map((face) => face.map((i) => vertices[i]) as V[]));
    };
    const plain = canonicalizeShape(binShape({ gridfinityType: "baseplate", width: 84, depth: 42, height: 5 }));
    expect(mesh(shape) - mesh(plain)).toBeCloseTo(5 * (105.7 * 61.2 - 84 * 42), 2);
  });

  it("keeps a padding the MCP gives within what a saved project takes", () => {
    const shape = canonicalizeShape({ ...binShape({ gridfinityType: "baseplate", width: 84, depth: 42, height: 5 }), gridfinityPaddingLeft: -4, gridfinityPaddingRight: 99 });
    expect(shape).toMatchObject({ gridfinityPaddingLeft: 0, gridfinityPaddingRight: 41 });
  });

  it("keeps the units through an MCP update with padding and no size, and the height and lip given with a change to a bin", () => {
    const six = canonicalizeShape(binShape({ gridfinityType: "baseplate", width: 252, depth: 42, height: 5 }));
    const update = (target: WorkplaneShape, params: Record<string, unknown>) => canonicalizeShape({ ...target, ...params, ...mcpGridfinityPaddingPatch(target, params as Partial<WorkplaneShape>, params) });
    expect(update(six, { gridfinityPaddingRight: 41 })).toMatchObject({ width: 293, depth: 42 });
    // A size given with it is read as the whole plate, on its own axis only: the other keeps its units.
    expect(update(six, { gridfinityPaddingRight: 41, width: 252 })).toMatchObject({ width: 251 });
    const deep = canonicalizeShape(binShape({ gridfinityType: "baseplate", width: 84, depth: 126, height: 5 }));
    expect(update(deep, { gridfinityPaddingFront: 30, width: 126 })).toMatchObject({ width: 126, depth: 156 });
    // A size that is no number is not given, as the update leaves it out.
    expect(mcpGridfinityPaddingPatch(six, {}, { gridfinityPaddingRight: 41, width: null })).toMatchObject({ width: 293 });
    // A padding that is no number is left as it was, and a move writes no size.
    expect(mcpGridfinityPaddingPatch(update(deep, { gridfinityPaddingFront: 30 }), {}, { gridfinityPaddingFront: "wide" })).toEqual({});
    expect(mcpGridfinityPaddingPatch(update(deep, { gridfinityPaddingFront: 30 }), {}, { x: 10 })).toEqual({});
    const padded = update(six, { gridfinityPaddingRight: 41 });
    // Turned into a bin it keeps its six units across, and the height and lip it is given, also with the padding set back to 0.
    for (const target of [padded, update(padded, { gridfinityPaddingRight: 0 })]) {
      expect(update(target, { gridfinityType: "bin", height: 46.4 })).toMatchObject({ width: 251.5, height: 46.4 });
      expect(update(target, { gridfinityType: "bin", gridfinityLip: false, height: 42 })).toMatchObject({ width: 251.5, height: 42, gridfinityLip: false });
    }
    // A bin with padding stored turned into a baseplate takes it back, six units and 41 mm.
    const bin = update(padded, { gridfinityType: "bin", height: 25.4 });
    expect(update(bin, { gridfinityType: "baseplate" })).toMatchObject({ width: 293, height: 5 });
  });

  it("makes a new baseplate with padding and no size of the default units, the padding added on", () => {
    const asset = toolbarShapeAssets.find((entry) => entry.kind === "gridfinity")!;
    // The default is 2 x 1 units: 84 x 42, and 30 mm on the right makes it 114 across, not 1 unit and 30 mm.
    expect(makeShapeFromAsset(asset, { x: 0, z: 0 }, { gridfinityType: "baseplate", gridfinityPaddingRight: 30, gridfinityPaddingFront: 41 })).toMatchObject({ width: 114, depth: 83 });
    expect(makeShapeFromAsset(asset, { x: 0, z: 0 }, { gridfinityType: "baseplate", gridfinityPaddingRight: 30, width: 114 })).toMatchObject({ width: 114 });
  });
});

describe("gridfinity baseplate corner radius", { timeout: 60_000 }, () => {
  /** What the mesh's rounding of radius r takes off a square corner: the square less the fan of its eight steps. */
  const cornerOff = (r: number) => r * r * (1 - 4 * Math.sin(Math.PI / 16));
  const pad = (back: number, front: number, left: number, right: number) => ({ gridfinityPaddingBack: back, gridfinityPaddingFront: front, gridfinityPaddingLeft: left, gridfinityPaddingRight: right });

  it("is the baseplate it was at 4 mm or unset, and a bin is built as before with it set", () => {
    expect(gridfinityCornerRadius(plate())).toBe(4);
    expect(gridfinityTriangles(plate({ gridfinityCornerRadius: 4 }))).toStrictEqual(gridfinityTriangles(plate()));
    expect(gridfinityTriangles(bin({ gridfinityCornerRadius: 0 }))).toStrictEqual(gridfinityTriangles(bin()));
    expect(gridfinityPlan(bin({ gridfinityCornerRadius: 0 }))).toStrictEqual(gridfinityPlan(bin()));
  });

  it("keeps the radius from 0 to 4 mm, to 0.01 mm, and builds one within 0.05 mm under the sockets' 4 mm as 4", () => {
    for (const [value, built] of [[2.346, 2.35], [0, 0], [0.004, 0], [-1, 0], [7, 4], [Number.NaN, 4], ["wide", 4], [3.94, 3.94], [3.95, 4], [3.96, 4], [3.99, 4]] as const) {
      expect(gridfinityCornerRadius(plate({ gridfinityCornerRadius: value })), `${value}`).toBe(built);
    }
  });

  it("is closed, wound outwards and one piece at any radius, padded or not, the corners filled out to it and the box and sockets as before", () => {
    for (const [x, z, p] of [[1, 1, [0, 0, 0, 0]], [2, 1, [0, 0, 0, 0]], [3, 2, [0, 0, 0, 0]], [2, 1, [0, 16.2, 0, 14.2]], [1, 1, [5, 5, 5, 5]], [2, 2, [0, 3, 0, 0]]] as const) {
      const w = x * 42 + p[2] + p[3];
      const d = z * 42 + p[0] + p[1];
      const shape = (r: number) => plate({ width: w, depth: d, ...pad(...p), gridfinityCornerRadius: r });
      const base = signedVolume(gridfinityTriangles(shape(4)));
      for (const r of [0, 0.5, 2, 3.9, 4]) {
        const triangles = gridfinityTriangles(shape(r));
        const context = JSON.stringify({ x, z, p, r });
        expect(edgeProblems(triangles), context).toBe(0);
        expect(components(triangles), context).toBe(1);
        // Each of the four corners gains the plate's 5 mm over what the smaller rounding no longer takes off.
        expect(signedVolume(triangles), context).toBeCloseTo(base + 4 * 5 * (cornerOff(4) - cornerOff(r)), 6);
        const { min, max } = bounds(triangles);
        [min[0] + w / 2, max[0] - w / 2, min[2] + d / 2, max[2] - d / 2, min[1], max[1] - 5].forEach((v) => expect(Math.abs(v), context).toBeLessThan(1e-9));
      }
      // Square, the plate reaches its box's corners at the top and the bottom.
      const square = gridfinityTriangles(shape(0)).flat();
      for (const [cx, cz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        for (const y of [0, 5]) expect(square.some((v) => Math.abs(v[0] - (cx * w) / 2) < 1e-9 && Math.abs(v[1] - y) < 1e-9 && Math.abs(v[2] - (cz * d) / 2) < 1e-9), `${cx} ${y} ${cz}`).toBe(true);
      }
    }
  });

  it("keeps the radius through a saved project, the settings and the exact body, and refuses nonsense", async () => {
    const settings = { gridfinityCornerRadius: 1.5 };
    const shape = canonicalizeShape({ ...binShape({ gridfinityType: "baseplate", width: 84, depth: 42, height: 5 }), ...settings });
    expect(shape).toMatchObject(settings);
    expect(workplaneShapesEqual(shape, { ...shape, gridfinityCornerRadius: 2 })).toBe(false);
    const save = (shapes: WorkplaneShape[]) => exportLylProject({
      projectId: "corner",
      projectName: "Corner",
      createdAt: 1_700_000_000_000,
      modifiedAt: 1_700_000_100_000,
      shapes,
      history: [editorHistoryEntry(shapes, [])],
      historyIndex: 0,
      assets: [],
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      snapGrid: DEFAULT_SNAP_GRID,
      placementElevation: 0,
    });
    const [loaded] = (await importLylProject(await save([shape]))).shapes;
    expect(workplaneShapesEqual(loaded, shape)).toBe(true);
    expect(loaded).toMatchObject(settings);
    expect(sceneShape(shape)).toMatchObject(settings);
    expect(cadModifierGridfinityForShape(shape)).toMatchObject(settings);
    expect(normalizeShapeCustomizations({ gridfinity: settings }, {})).toMatchObject({ gridfinity: settings });
    expect(shapeDefaultsFromShape(shape)).toMatchObject(settings);
    expect(mcpShapeSummary(shape).settings).toMatchObject(settings);
    const asset = toolbarShapeAssets.find((entry) => entry.kind === "gridfinity")!;
    expect(makeShapeFromAsset(asset, { x: 0, z: 0 }, { ...settings, gridfinityType: "baseplate" })).toMatchObject(settings);
    await expect(importLylProject(await save([{ ...shape, gridfinityCornerRadius: "round" } as unknown as WorkplaneShape]))).rejects.toThrow("gridfinityCornerRadius must be a finite number");
    await expect(importLylProject(await save([{ ...shape, gridfinityCornerRadius: -1 }]))).rejects.toThrow("gridfinityCornerRadius is outside the supported range");
    // The mesh that booleans and exports use has the smaller corners: 5 mm over the area they add.
    const meshVolume = (s: WorkplaneShape) => { const { vertices, faces } = meshForShape(s); return signedVolume(faces.map((face) => face.map((i) => vertices[i]) as V[])); };
    const plain = canonicalizeShape(binShape({ gridfinityType: "baseplate", width: 84, depth: 42, height: 5 }));
    expect(meshVolume(shape) - meshVolume(plain)).toBeCloseTo(4 * 5 * (cornerOff(4) - cornerOff(1.5)), 4);
  });
});

describe("gridfinity bin corner radius", { timeout: 120_000 }, () => {
  let runtime: ManifoldToplevel;
  beforeAll(async () => {
    runtime = await manifoldModule();
    runtime.setup();
  });
  /** What the mesh's rounding of radius r takes off a square corner: the square less the fan of its eight steps. */
  const cornerOff = (r: number) => r * r * (1 - 4 * Math.sin(Math.PI / 16));
  const tray = { gridfinityType: "tray" as const, width: 80, depth: 40, height: 20 };
  const one = { width: 41.5, depth: 41.5 };
  const key = (v: V) => v.map((n) => n.toFixed(6)).join();

  it("is the bin it was at 3.75 mm, within 0.05 mm under it, or unset, and a baseplate or a tray ignores it", () => {
    expect(gridfinityBinCornerRadius(bin())).toBe(3.75);
    for (const value of [3.75, 3.71, 3.749]) expect(gridfinityTriangles(bin({ gridfinityBinCornerRadius: value })), `${value}`).toStrictEqual(gridfinityTriangles(bin()));
    expect(gridfinityPlan(bin({ gridfinityBinCornerRadius: 3.72 }))).toStrictEqual(gridfinityPlan(bin()));
    expect(gridfinityTriangles(plate({ gridfinityBinCornerRadius: 0 }))).toStrictEqual(gridfinityTriangles(plate()));
    expect(gridfinityPlan(plate({ gridfinityBinCornerRadius: 0 }))).toStrictEqual(gridfinityPlan(plate()));
    expect(gridfinityTriangles({ ...tray, gridfinityBinCornerRadius: 0 })).toStrictEqual(gridfinityTriangles(tray));
    expect(gridfinityPlan(plate({ gridfinityCornerRadius: 2 })).wallRadius).toBe(2);
    // The baseplate's own field still leaves a bin as it is, and the bin's leaves the inside its 3.75 mm.
    expect(gridfinityTriangles(bin({ gridfinityCornerRadius: 0 }))).toStrictEqual(gridfinityTriangles(bin()));
    expect(gridfinityPlan(bin({ gridfinityBinCornerRadius: 0 })).cornerRadius).toBe(3.75);
  });

  it("keeps the radius from 0 to 3.75 mm, to 0.01 mm, and builds one within 0.05 mm under 3.75 as 3.75", () => {
    for (const [value, built] of [[2.346, 2.35], [0, 0], [0.004, 0], [-1, 0], [7, 3.75], [Number.NaN, 3.75], ["wide", 3.75], [3.69, 3.69], [3.7, 3.75], [3.71, 3.75], [3.74, 3.75]] as const) {
      expect(gridfinityBinCornerRadius(bin({ gridfinityBinCornerRadius: value })), `${value}`).toBe(built);
    }
  });

  it("is offered on a bin with a closed corner, not where every corner is square on an open side, nor on a baseplate or a tray", () => {
    expect(gridfinityBinCornerFits(bin())).toBe(true);
    expect(gridfinityBinCornerFits(bin({ gridfinityOpenBack: true }))).toBe(true);
    expect(gridfinityBinCornerFits(bin({ gridfinityOpenBack: true, gridfinityOpenLeft: true }))).toBe(true);
    expect(gridfinityBinCornerFits(bin({ gridfinityOpenBack: true, gridfinityOpenFront: true }))).toBe(false);
    expect(gridfinityBinCornerFits(bin({ gridfinityOpenLeft: true, gridfinityOpenRight: true }))).toBe(false);
    expect(gridfinityBinCornerFits(bin({ gridfinityOpenBack: true, gridfinityOpenLeft: true, gridfinityOpenRight: true }))).toBe(false);
    // A side opened only partly keeps its corners.
    expect(gridfinityBinCornerFits(bin({ gridfinityOpenBack: true, gridfinityOpenFront: true, gridfinityOpenings: [{ side: "front", width: 20, depth: 10 }] }))).toBe(true);
    expect(gridfinityBinCornerFits(plate())).toBe(false);
    expect(gridfinityBinCornerFits(tray)).toBe(false);
  });

  it("is closed, wound outwards and one piece at any radius, with every setting a bin can have", () => {
    const solidOf = (triangles: V[][]) => {
      const vertProperties = new Float32Array(triangles.flat(2));
      const triVerts = new Uint32Array(triangles.flatMap((_, i) => [3 * i, 3 * i + 1, 3 * i + 2]));
      const mesh = new runtime.Mesh({ numProp: 3, vertProperties, triVerts, tolerance: 1e-4 });
      mesh.merge();
      return new runtime.Manifold(mesh);
    };
    const settings: Array<Record<string, unknown>> = [
      {},
      one,
      { gridfinityLip: false, height: 21 },
      { gridfinityLipChamfer: 1 },
      { gridfinityOpenBack: true },
      { gridfinityOpenBack: true, gridfinityOpenLeft: true },
      { gridfinityOpenFront: true, gridfinityOpenings: [{ side: "front", width: 20, depth: 10 }] },
      { gridfinityOpenFront: true, gridfinityOpenings: [{ side: "front", width: 30, depth: 24 }] },
      { ...one, gridfinityWallThickness: 20.5 },
      { gridfinityHalfGrid: true, width: 41.5, depth: 20.5 },
      { gridfinityWallThickness: 2.6 },
      { gridfinityWallThickness: 2.6, gridfinityLipChamfer: 0.5 },
      { ...square, gridfinityCompartmentsX: 2, gridfinityCompartmentsZ: 2, gridfinityScoopFront: true, gridfinityLabelBack: true },
      { gridfinityMagnets: true },
    ];
    for (const fields of settings) {
      for (const r of [0, 0.5, 2, 3.69]) {
        const shape = bin({ ...fields, gridfinityBinCornerRadius: r });
        const context = JSON.stringify({ fields, r });
        const triangles = gridfinityTriangles(shape);
        expect(edgeProblems(triangles), context).toBe(0);
        expect(components(triangles), context).toBe(1);
        const solid = solidOf(gridfinityLabelledTriangles(runtime, shape));
        expect(solid.status(), context).toBe("NoError");
        expect(solid.volume(), context).toBeGreaterThan(0);
        solid.delete();
      }
    }
  });

  it("adds the wall above the band over what the smaller rounding no longer takes off, at each closed corner", () => {
    // [fields, the top of the outer wall, closed corners]: the band ends 0.5 mm over the feet's 4.75 mm.
    const cases: Array<[Record<string, unknown>, number, number]> = [
      [{}, 25.4, 4],
      [one, 25.4, 4],
      [{ gridfinityLipChamfer: 1 }, 24.4, 4],
      [{ gridfinityLip: false, height: 21 }, 21, 4],
      [{ gridfinityOpenBack: true }, 25.4, 2],
      [{ gridfinityOpenBack: true, gridfinityOpenLeft: true }, 25.4, 1],
    ];
    for (const [fields, wallTop, corners] of cases) {
      const base = signedVolume(gridfinityTriangles(bin(fields)));
      for (const r of [0, 1.5, 3.69]) {
        expect(signedVolume(gridfinityTriangles(bin({ ...fields, gridfinityBinCornerRadius: r }))) - base, JSON.stringify({ fields, r })).toBeCloseTo(corners * (cornerOff(3.75) - cornerOff(r)) * (wallTop - 5.25), 6);
      }
    }
    // A 1 x 1 x 3 bin with the lip, square: 4 x 14.0625 x 0.219639 x 20.15 = 248.95 mm³ more.
    expect(signedVolume(gridfinityTriangles(bin({ ...one, gridfinityBinCornerRadius: 0 }))) - signedVolume(gridfinityTriangles(bin(one)))).toBeCloseTo(248.95, 2);
  });

  it("keeps the outline's 3.75 mm rounding up to 0.5 mm over the feet, and squares the wall from there up to the land", () => {
    const within = (v: V) => Math.hypot(Math.max(0, Math.abs(v[0]) - 17), Math.max(0, Math.abs(v[2]) - 17)) <= 3.75 + 1e-9;
    const corner = (v: V) => Math.abs(Math.abs(v[0]) - 20.75) < 1e-9 && Math.abs(Math.abs(v[2]) - 20.75) < 1e-9;
    for (const [fields, land] of [[{}, 25.4], [{ gridfinityLipChamfer: 1 }, 24.4], [{ gridfinityLip: false, height: 21 }, 21]] as const) {
      const square = gridfinityTriangles(bin({ ...one, ...fields, gridfinityBinCornerRadius: 0 })).flat();
      expect(square.filter((v) => v[1] < 5.25 - 1e-9 && !within(v)), JSON.stringify(fields)).toHaveLength(0);
      const corners = square.filter(corner);
      expect(Math.min(...corners.map((v) => v[1]))).toBeCloseTo(5.25, 9);
      expect(Math.max(...corners.map((v) => v[1]))).toBeCloseTo(land, 9);
      expect(new Set(corners.map((v) => `${Math.sign(v[0])}${Math.sign(v[2])}`)).size).toBe(4);
    }
  });

  it("keeps every point the bin had: the feet, the lip a stacked bin's feet rest on, and the inside", () => {
    for (const fields of [{}, { gridfinityLipChamfer: 0.5 }, { gridfinityOpenBack: true }, { gridfinityLip: false, height: 21 }, { gridfinityWallThickness: 2.6 }]) {
      const kept = new Set(gridfinityTriangles(bin({ ...fields, gridfinityBinCornerRadius: 0 })).flat().map(key));
      expect(gridfinityTriangles(bin(fields)).flat().filter((v) => !kept.has(key(v))), JSON.stringify(fields)).toHaveLength(0);
    }
  });

  it("keeps the radius through a saved project, the settings and the exact body, and refuses nonsense", async () => {
    const settings = { gridfinityBinCornerRadius: 1.5 };
    const shape = canonicalizeShape({ ...binShape({}), ...settings });
    expect(shape).toMatchObject(settings);
    expect(workplaneShapesEqual(shape, { ...shape, gridfinityBinCornerRadius: 2 })).toBe(false);
    expect(shapeGeometrySignature(shape)).not.toBe(shapeGeometrySignature({ ...shape, gridfinityBinCornerRadius: 2 }));
    const save = (shapes: WorkplaneShape[]) => exportLylProject({
      projectId: "bin-corner",
      projectName: "Bin corner",
      createdAt: 1_700_000_000_000,
      modifiedAt: 1_700_000_100_000,
      shapes,
      history: [editorHistoryEntry(shapes, [])],
      historyIndex: 0,
      assets: [],
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      snapGrid: DEFAULT_SNAP_GRID,
      placementElevation: 0,
    });
    const [loaded] = (await importLylProject(await save([shape]))).shapes;
    expect(workplaneShapesEqual(loaded, shape)).toBe(true);
    expect(loaded).toMatchObject(settings);
    expect(sceneShape(shape)).toMatchObject(settings);
    expect(cadModifierGridfinityForShape(shape)).toMatchObject(settings);
    expect(normalizeShapeCustomizations({ gridfinity: settings }, {})).toMatchObject({ gridfinity: settings });
    expect(shapeDefaultsFromShape(shape)).toMatchObject(settings);
    expect(mcpShapeSummary(shape).settings).toMatchObject(settings);
    const asset = toolbarShapeAssets.find((entry) => entry.kind === "gridfinity")!;
    expect(makeShapeFromAsset(asset, { x: 0, z: 0 }, settings)).toMatchObject(settings);
    await expect(importLylProject(await save([{ ...shape, gridfinityBinCornerRadius: "square" } as unknown as WorkplaneShape]))).rejects.toThrow("gridfinityBinCornerRadius must be a finite number");
    await expect(importLylProject(await save([{ ...shape, gridfinityBinCornerRadius: -1 }]))).rejects.toThrow("gridfinityBinCornerRadius is outside the supported range");
    // The mesh that booleans and exports use has the smaller corners above the band.
    const meshVolume = (s: WorkplaneShape) => { const { vertices, faces } = meshForShape(s); return signedVolume(faces.map((face) => face.map((i) => vertices[i]) as V[])); };
    expect(meshVolume(shape) - meshVolume(canonicalizeShape(binShape({})))).toBeCloseTo(4 * (cornerOff(3.75) - cornerOff(1.5)) * (25.4 - 5.25), 3);
  });
});

describe("gridfinity baseplate fitted to a drawer", () => {
  const plate = (fields: Record<string, unknown> = {}) => ({ width: 252, depth: 252, height: 5, gridfinityType: "baseplate" as const, ...fields });

  it("shows the drawer a baseplate fills: its size and 0.5 mm", () => {
    expect(gridfinityDrawerSize(plate())).toEqual({ width: 252.5, depth: 252.5 });
    expect(gridfinityDrawerSize(plate({ width: 291.6, gridfinityPaddingLeft: 19.8, gridfinityPaddingRight: 19.8 }))).toEqual({ width: 292.1, depth: 252.5 });
  });

  it("takes as many units as fit and splits the rest evenly, 0.5 mm smaller than the drawer", () => {
    // 292.1 mm: 6 units and 39.6 mm, 19.8 each side.
    expect(gridfinityDrawerPatch(plate(), "x", 292.1)).toEqual({ gridfinityPaddingLeft: 19.8, gridfinityPaddingRight: 19.8, width: 291.6, depth: 252 });
    // 230 mm: 5 units and 19.5 mm, 9.75 each side.
    expect(gridfinityDrawerPatch(plate(), "z", 230)).toEqual({ gridfinityPaddingBack: 9.75, gridfinityPaddingFront: 9.75, width: 252, depth: 229.5 });
    // 250 mm: 5.94 units fit, so 5 and 39.5 mm, never 6 and a plate wider than the drawer.
    expect(gridfinityDrawerPatch(plate(), "x", 250)).toEqual({ gridfinityPaddingLeft: 19.75, gridfinityPaddingRight: 19.75, width: 249.5, depth: 252 });
    // An odd hundredth goes to the first side.
    expect(gridfinityDrawerPatch(plate(), "x", 230.05)).toEqual({ gridfinityPaddingLeft: 9.78, gridfinityPaddingRight: 9.77, width: 229.55, depth: 252 });
    // 298.45 mm: the size is whole hundredths, not 297.95000000000005.
    expect(gridfinityDrawerPatch(plate(), "x", 298.45)).toEqual({ gridfinityPaddingLeft: 22.98, gridfinityPaddingRight: 22.97, width: 297.95, depth: 252 });
    // A drawer of whole units and 0.5 mm takes no padding, also typed to a thousandth below that.
    expect(gridfinityDrawerPatch(plate(), "z", 84.497)).toEqual({ gridfinityPaddingBack: 0, gridfinityPaddingFront: 0, width: 252, depth: 84 });
    expect(gridfinityDrawerPatch(plate(), "x", 168.5)).toEqual({ gridfinityPaddingLeft: 0, gridfinityPaddingRight: 0, width: 168, depth: 252 });
  });

  it("splits the rest evenly whatever padding the plate had before", () => {
    expect(gridfinityDrawerPatch(plate({ width: 259.1, gridfinityPaddingRight: 7.1 }), "x", 260)).toEqual({ gridfinityPaddingLeft: 3.75, gridfinityPaddingRight: 3.75, width: 259.5, depth: 252 });
    expect(gridfinityDrawerPatch(plate({ width: 272, gridfinityPaddingLeft: 5, gridfinityPaddingRight: 15 }), "x", 292.5)).toEqual({ gridfinityPaddingLeft: 20, gridfinityPaddingRight: 20, width: 292, depth: 252 });
    // 298.45 mm: 6 units and 45.95 mm, 22.98 and 22.97.
    expect(gridfinityDrawerPatch(plate({ width: 259.1, gridfinityPaddingRight: 7.1 }), "x", 298.45)).toEqual({ gridfinityPaddingLeft: 22.98, gridfinityPaddingRight: 22.97, width: 297.95, depth: 252 });
  });

  it("fills what one baseplate can of a larger drawer, 6 units and 41 mm each side, and gives a smaller one 1 unit", () => {
    expect(gridfinityDrawerPatch(plate(), "x", 500)).toEqual({ gridfinityPaddingLeft: 41, gridfinityPaddingRight: 41, width: 334, depth: 252 });
    expect(gridfinityDrawerPatch(plate(), "z", 30)).toEqual({ gridfinityPaddingBack: 0, gridfinityPaddingFront: 0, width: 252, depth: 42 });
  });

  it("changes only the axis given, and the plate built from it fills the drawer", () => {
    const section = plate({ depth: 260.1, gridfinityPaddingBack: 8.1 });
    const fitted = { ...section, ...gridfinityDrawerPatch(section, "x", 292.1) };
    expect(fitted).toMatchObject({ depth: 260.1, gridfinityPaddingBack: 8.1, width: 291.6 });
    expect(gridfinityUnits(fitted)).toEqual({ x: 6, z: 6, y: 1 });
    expect(gridfinityDrawerSize(fitted)).toEqual({ width: 292.1, depth: 260.6 });
  });

  // A whole unit of the drawer in the padding (Discussion #2663): a drawer 714.5 mm deep is 714 mm inside, 17 units of 42 mm,
  // of which a large plate takes 16, 672 mm, and the other 42 mm go 21 mm to the back and 21 mm to the front.
  const large = plate({ width: 672, depth: 672, gridfinityLargePlate: true });
  const filled = (shape: ReturnType<typeof plate>, axis: "x" | "z", drawer: number) => ({ ...shape, ...gridfinityDrawerPatch(shape, axis, drawer) });
  const largePlate = (shape: ReturnType<typeof plate>, on: boolean) => ({ ...shape, ...gridfinityShapePatch(shape, { largePlate: on }) });
  // The units the drawer has room for, the most the plate takes, the two paddings, whether the drawer may hold more and the
  // drawer of a plate with the most units.
  const room = (units: number, takes: number, first: number, second: number, atLeast = false) => ({ units, takes, first, second, atLeast, drawer: takes * 42 + 0.5 });

  it("tells of a whole unit of the drawer in the padding with the units the drawer has room for, the most the plate takes and the two paddings", () => {
    const deep = filled(large, "z", 714.5);
    expect(deep).toMatchObject({ gridfinityPaddingBack: 21, gridfinityPaddingFront: 21, depth: 714 });
    expect(gridfinityDrawerRoom(deep)).toEqual({ x: null, z: room(17, 16, 21, 21) });
    // Padding split unevenly: still one unit.
    expect(gridfinityDrawerRoom(plate({ width: 716, depth: 672, gridfinityLargePlate: true, gridfinityPaddingLeft: 3, gridfinityPaddingRight: 41 })).x).toEqual(room(17, 16, 3, 41));
    // jOethebuilder's drawer, 9 x 13 units, fits one large plate with no padding, so there is nothing to say.
    const drawer = filled(filled(large, "x", 378.5), "z", 546.5);
    expect(gridfinityUnits(drawer)).toEqual({ x: 9, z: 13, y: 1 });
    expect(gridfinityDrawerRoom(drawer)).toEqual({ x: null, z: null });
  });

  it("says at least where the drawer may be larger than the plate shows: with 41 mm on both sides, or on a plate of 6 units", () => {
    // 400 mm and 714.5 mm, larger than the row allows with Large plate off: 6 units and 41 mm a side, a drawer of 334.5 mm.
    for (const drawer of [400, 714.5]) {
      const kept = filled(plate(), "x", drawer);
      expect(kept, String(drawer)).toMatchObject({ gridfinityPaddingLeft: 41, gridfinityPaddingRight: 41, width: 334 });
      expect(gridfinityDrawerRoom(kept).x, String(drawer)).toEqual(room(7, 6, 41, 41, true));
      const on = largePlate(kept, true);
      expect(gridfinityDrawerRoom(on).x, String(drawer)).toEqual(room(7, 16, 41, 41, true));
      // Filling the drawer shown gives only 7 units, so the note asks for the drawer's full size again.
      expect(gridfinityUnits(filled(on, "x", gridfinityDrawerSize(on).width)).x, String(drawer)).toBe(7);
    }
    // 800 mm: 16 units, and 41 mm a side of the 127.5 mm left.
    expect(gridfinityDrawerRoom(filled(large, "x", 800)).x).toEqual(room(17, 16, 41, 41, true));
    // 17 units on a large plate, Large plate then switched off: 6 units and the padding kept, as on any full plate without it.
    const off = largePlate(filled(large, "x", 714.5), false);
    expect(gridfinityDrawerRoom(off).x).toEqual(room(7, 6, 21, 21, true));
    // Switched on again, still 6 units: filling the drawer shown gives only 7 units, so the drawer may be larger.
    const again = largePlate(off, true);
    expect(gridfinityDrawerRoom(again).x).toEqual(room(7, 16, 21, 21, true));
    expect(gridfinityUnits(filled(again, "x", gridfinityDrawerSize(again).width)).x).toBe(7);
    // A drawer of 7 units filled with Large plate off and then switched on is a plate of 6 units too.
    expect(gridfinityDrawerRoom(largePlate(filled(plate(), "x", 294.5), true)).x).toEqual(room(7, 16, 21, 21, true));
    expect(gridfinityDrawerRoom(filled(plate(), "x", 294.5))).toEqual({ x: room(7, 6, 21, 21, true), z: null });
    expect(gridfinityDrawerRoom(plate({ width: 296, gridfinityPaddingLeft: 3, gridfinityPaddingRight: 41 })).x).toEqual(room(7, 6, 3, 41, true));
    // On a large plate, 41 mm on one side and less on the other leaves the drawer the plate shows.
    expect(gridfinityDrawerRoom(plate({ width: 753.99, gridfinityLargePlate: true, gridfinityPaddingLeft: 41, gridfinityPaddingRight: 40.99 })).x).toEqual(room(17, 16, 41, 40.99));
  });

  it("tells of a unit in the padding the plate could take, as after taking a unit off, until the drawer is filled", () => {
    const wide = filled(plate(), "x", 294.5);
    const five = { ...wide, ...gridfinityShapePatch(wide, { x: 5 }) };
    expect(gridfinityDrawerRoom(five).x).toEqual(room(6, 6, 21, 21));
    // A 16-unit plate in a 17-unit drawer, cut to 8 units: the padding kept, so the drawer is now 9 units.
    const deep = filled(large, "z", 714.5);
    const eight = { ...deep, ...gridfinityShapePatch(deep, { z: 8 }) };
    expect(gridfinityDrawerRoom(eight).z).toEqual(room(9, 16, 21, 21));
    expect(gridfinityDrawerRoom(filled(eight, "z", gridfinityDrawerSize(eight).depth)).z).toBeNull();
    // 5 units and 41 mm a side: room for at least 6, as many as the plate takes.
    expect(gridfinityDrawerRoom(plate({ width: 292, gridfinityPaddingLeft: 41, gridfinityPaddingRight: 41 })).x).toEqual(room(6, 6, 41, 41, true));
    expect(gridfinityDrawerRoom(filled(five, "x", gridfinityDrawerSize(five).width)).x).toBeNull();
  });

  it("has nothing to say where the padding holds less than a unit", () => {
    for (const shape of [
      filled(large, "z", 672.5),
      // A hundredth short of 17 units: 41.99 mm of padding, typed in as a drawer or as the two sides.
      filled(large, "z", 714.49),
      plate({ width: 293.99, gridfinityPaddingLeft: 21, gridfinityPaddingRight: 20.99 }),
      plate({ width: 293, gridfinityPaddingLeft: 21, gridfinityPaddingRight: 20 }),
      // All the padding on one side, 41 mm, is less than a unit.
      plate({ width: 293, gridfinityPaddingLeft: 41 }),
    ]) {
      expect(gridfinityDrawerRoom(shape), JSON.stringify(shape)).toEqual({ x: null, z: null });
    }
  });

  it("has nothing to say with Half cells unless 41 mm on both sides: a whole unit of padding puts 21 mm or more on one side, which holds a row of them", () => {
    for (const sides of [{ width: 294, gridfinityPaddingLeft: 21, gridfinityPaddingRight: 21 }, { width: 294, gridfinityPaddingLeft: 41, gridfinityPaddingRight: 1 }, { width: 334, gridfinityPaddingLeft: 41, gridfinityPaddingRight: 41 }]) {
      const halved = plate({ gridfinityHalfCells: true, ...sides });
      expect(gridfinityPlan(halved).halfCells.length, JSON.stringify(sides)).toBeGreaterThan(0);
      // 41 mm on both sides is also what a drawer larger than the row allows leaves, so the drawer may hold more.
      expect(gridfinityDrawerRoom(halved).x, JSON.stringify(sides)).toEqual(sides.width === 334 ? room(7, 6, 41, 41, true) : null);
    }
  });

  it("counts the units and the padding, not a puzzle's tabs, which reach past the drawer's wall", () => {
    // 6 units, 41 mm on the left and the puzzle on the right, whose tabs make the plate 294.19 mm wide: no unit more.
    expect(gridfinityDrawerRoom(plate({ width: 294.19, gridfinityPaddingLeft: 41, gridfinityPuzzle: true, gridfinityPuzzleSides: ["right"] }))).toEqual({ x: null, z: null });
  });

  it("has nothing to say on a bin, a tray, a plate fitted to an outline or a padding strip", () => {
    const padded = { width: 294, gridfinityPaddingLeft: 21, gridfinityPaddingRight: 21 };
    const square = [{ x: -147, z: -126 }, { x: 147, z: -126 }, { x: 147, z: 126 }, { x: -147, z: 126 }];
    for (const shape of [plate({ ...padded, gridfinityType: "bin" }), plate({ ...padded, gridfinityType: "tray" }), plate({ ...padded, gridfinityOutline: square }), plate({ ...padded, gridfinityStrip: { left: [0] } })]) {
      expect(gridfinityDrawerRoom(shape), JSON.stringify(shape)).toEqual({ x: null, z: null });
    }
  });
});
