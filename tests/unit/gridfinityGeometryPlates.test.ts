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

describe("gridfinity outline", () => {
  type Point = { x: number; z: number };
  const rectangle = (width: number, depth: number): Point[] => [
    { x: -width / 2, z: -depth / 2 },
    { x: width / 2, z: -depth / 2 },
    { x: width / 2, z: depth / 2 },
    { x: -width / 2, z: depth / 2 },
  ];
  /** A square of side 2 * half with its corners rounded by radius, sampled every degree. */
  const roundedSquare = (half: number, radius: number): Point[] => {
    const points: Point[] = [];
    const corners = [
      { x: half - radius, z: -(half - radius), from: -90 },
      { x: half - radius, z: half - radius, from: 0 },
      { x: -(half - radius), z: half - radius, from: 90 },
      { x: -(half - radius), z: -(half - radius), from: 180 },
    ];
    corners.forEach(({ x, z, from }) => {
      for (let a = 0; a <= 90; a += 1) points.push({ x: x + radius * Math.cos(((from + a) * Math.PI) / 180), z: z + radius * Math.sin(((from + a) * Math.PI) / 180) });
    });
    return points;
  };
  const circle = (radius: number, count: number): Point[] => Array.from({ length: count }, (_, i) => ({ x: radius * Math.cos((2 * Math.PI * i) / count), z: radius * Math.sin((2 * Math.PI * i) / count) }));
  /** An L of 168 mm with a quarter cut away: twelve cells. */
  const l = [{ x: -84, z: -84 }, { x: 84, z: -84 }, { x: 84, z: 0 }, { x: 0, z: 0 }, { x: 0, z: 84 }, { x: -84, z: 84 }];
  const outlined = (outline: Point[], fields: Record<string, unknown> = {}) => {
    const xs = outline.map((p) => p.x);
    const zs = outline.map((p) => p.z);
    return { width: Math.max(...xs) - Math.min(...xs), depth: Math.max(...zs) - Math.min(...zs), height: 5, gridfinityType: "baseplate" as const, gridfinityOutline: outline, ...fields };
  };
  const columns = (cells: Point[]) => [...new Set(cells.map((c) => c.x))].sort((a, b) => a - b);
  const rows = (cells: Point[]) => [...new Set(cells.map((c) => c.z))].sort((a, b) => a - b);

  it("keeps an outline of at least three finite points, to 0.01 mm, always the same way round", () => {
    expect(normalizeGridfinityOutline(undefined)).toBeUndefined();
    expect(normalizeGridfinityOutline("square")).toBeUndefined();
    expect(normalizeGridfinityOutline([{ x: 0, z: 0 }, { x: 10, z: 0 }])).toBeUndefined();
    expect(normalizeGridfinityOutline([{ x: 0, z: 0 }, { x: Number.NaN, z: 1 }, { x: 10, z: 0 }, { x: 10, z: 10 }])).toEqual([{ x: 0, z: 0 }, { x: 10, z: 0 }, { x: 10, z: 10 }]);
    expect(normalizeGridfinityOutline([{ x: 0.123, z: 0 }, { x: 10, z: 0 }, { x: 10, z: 10.006 }])).toEqual([{ x: 0.12, z: 0 }, { x: 10, z: 0 }, { x: 10, z: 10.01 }]);
    // The same square drawn the other way round is stored the same way round.
    const square = [{ x: 0, z: 0 }, { x: 10, z: 0 }, { x: 10, z: 10 }, { x: 0, z: 10 }];
    expect(normalizeGridfinityOutline([...square].reverse())).toEqual(normalizeGridfinityOutline(square));
    // A point repeated in a row counts once.
    expect(normalizeGridfinityOutline([{ x: 0, z: 0 }, { x: 0, z: 0 }, { x: 10, z: 0 }, { x: 10, z: 10 }])).toHaveLength(3);
  });

  it("allows an outline the size of the largest drawer one plate fits: 6 units and 41 mm a side", () => {
    expect(gridfinityOutlineLimit({ gridfinityType: "baseplate" })).toBe(334);
  });

  it("fills a drawn rectangle with as many whole cells as fit, centred, as the drawer fit does", () => {
    // 252 mm: 6 cells between the grid's lines; 251.97 leaves no room for the outer ones, so 5 on its lines.
    expect(gridfinityOutlineCells(rectangle(252, 252), 6)).toHaveLength(36);
    expect(columns(gridfinityOutlineCells(rectangle(252, 252), 6))).toEqual([-105, -63, -21, 21, 63, 105]);
    expect(columns(gridfinityOutlineCells(rectangle(251.97, 251.97), 6))).toEqual([-84, -42, 0, 42, 84]);
    // The outline is kept to 0.01 mm, and a curve straightened leaves a side that much aslant: a drawer of whole cells keeps them.
    expect(gridfinityOutlineCells([{ x: -84, z: -63 }, { x: 84, z: -62.99 }, { x: 84, z: 63 }, { x: -84, z: 63 }], 6)).toHaveLength(12);
    // 304.5 mm (the drawer of #1100, 305 mm wide, less 0.25 mm a side) would take 7 across; one plate stops at 6.
    const drawer = gridfinityOutlineCells(rectangle(304.5, 334), 6);
    expect(columns(drawer)).toEqual([-105, -63, -21, 21, 63, 105]);
    expect(rows(drawer)).toEqual([-105, -63, -21, 21, 63, 105]);
    // 334 fits 7 cells on the grid's lines and 6 between them: the 6 that sit in the middle, as the drawer fit's 6 units and 41 mm a side.
    expect(columns(gridfinityOutlineCells(rectangle(334, 84), 6))).toEqual([-105, -63, -21, 21, 63, 105]);
  });

  it("takes only the cells wholly inside an L shape", () => {
    const cells = gridfinityOutlineCells(l, 6);
    expect(cells).toHaveLength(12);
    expect(cells.every((c) => c.z < 0 || c.x < 0)).toBe(true);
  });

  it("keeps equal borders on opposite sides of the places that hold as many cells, as a drawer fit does", () => {
    // An L of 200 x 170 with a 90 x 80 notch: 16 mm left and right and 1 mm front and back, as extrabold.tools centres it.
    const wide = [{ x: -100, z: -85 }, { x: 100, z: -85 }, { x: 100, z: 5 }, { x: 10, z: 5 }, { x: 10, z: 85 }, { x: -100, z: 85 }];
    const placed = gridfinityOutlineCells(wide, 6);
    expect(placed).toHaveLength(12);
    expect(Math.min(...columns(placed)) - 21 + 100).toBeCloseTo(16, 6);
    expect(100 - Math.max(...columns(placed)) - 21).toBeCloseTo(16, 6);
    expect(Math.min(...rows(placed)) - 21 + 85).toBeCloseTo(1, 6);
    expect(85 - Math.max(...rows(placed)) - 21).toBeCloseTo(1, 6);
  });

  it("puts the grid against the outline's straight sides when that holds more cells", () => {
    // An L of 200 mm with arms 84.3 mm wide, two cells and 0.3 mm: only a cell against the inside corner leaves room for 12.
    const wide = [{ x: -100, z: -100 }, { x: 100, z: -100 }, { x: 100, z: -15.7 }, { x: -15.7, z: -15.7 }, { x: -15.7, z: 100 }, { x: -100, z: 100 }];
    expect(gridfinityOutlineCells(wide, 6)).toHaveLength(12);
    // A round drawer 160 mm across has no straight side: 7 cells with the grid 12 mm off its middle, 6 on it.
    expect(gridfinityOutlineCells(circle(80, 96), 6)).toHaveLength(7);
    // Nor a turned one: 200 x 120 turned by 30 degrees holds 7.
    const turned = rectangle(200, 120).map((p) => ({ x: p.x * Math.cos(Math.PI / 6) - p.z * Math.sin(Math.PI / 6), z: p.x * Math.sin(Math.PI / 6) + p.z * Math.cos(Math.PI / 6) }));
    expect(gridfinityOutlineCells(turned, 6)).toHaveLength(7);
    expect(gridfinityOutlineCells(circle(290, 1000), 12).length).toBeGreaterThan(100);
  });

  it("keeps a cell whose socket's rounded corner the outline's corner leaves room for, and no other", () => {
    expect(gridfinityOutlineCells(rectangle(42, 42), 6)).toHaveLength(1);
    // A drawn arc arrives as short straight pieces inside it: the socket's own corner fits within the hundredth an outline is kept to.
    expect(gridfinityOutlineCells(roundedSquare(20.98, 4), 6)).toHaveLength(0);
    expect(gridfinityOutlineCells(roundedSquare(21, 4), 6)).toHaveLength(1);
    // A corner rounded more than the socket's 4 mm cuts into it.
    expect(gridfinityOutlineCells(roundedSquare(21, 5), 6)).toHaveLength(0);
  });

  it("takes no cell in an outline smaller than one, which lies wholly within a socket and touches none of its sides", () => {
    expect(gridfinityOutlineCells(rectangle(4.5, 4.5), 6)).toHaveLength(0);
    expect(gridfinityOutlineCells(rectangle(25, 25), 6)).toHaveLength(0);
    expect(gridfinityOutlineCells([{ x: -10, z: -8 }, { x: 10, z: -8 }, { x: 0, z: 12 }], 6)).toHaveLength(0);
  });

  it("stretches the stored outline to the plate's box", () => {
    const stored = rectangle(84, 42);
    expect(gridfinityOutlinePoints({ width: 168, depth: 84, gridfinityOutline: stored })).toEqual(rectangle(168, 84));
  });

  it("plans an outline plate with its own cells and box, and leaves a plate without one as it was", () => {
    const plan = gridfinityPlan(outlined(l));
    expect(plan.size).toEqual({ width: 168, depth: 168, height: 5 });
    expect(plan.cells).toHaveLength(12);
    expect(plan.outline).toEqual(l);
    // The same stored outline at another size has the cells of that size, and back again.
    const stored = rectangle(84, 84);
    const at = (size: number) => gridfinityPlan({ width: size, depth: size, height: 5, gridfinityType: "baseplate", gridfinityOutline: stored }).cells;
    expect(at(84)).toHaveLength(4);
    expect(at(168)).toHaveLength(16);
    expect(at(84)).toHaveLength(4);
    // Too small for one cell: a plain slab.
    expect(gridfinityPlan(outlined(rectangle(40, 40))).cells).toHaveLength(0);
    const rect = { width: 252, depth: 84, height: 5, gridfinityType: "baseplate" as const };
    expect(gridfinityPlan({ ...rect, gridfinityOutline: undefined })).toEqual(gridfinityPlan(rect));
    expect(gridfinityPlan(rect).outline).toBeNull();
  });

  it("keeps an outline plate's box as it is, within the largest drawer and the smallest tray", () => {
    expect(gridfinityFootprintPatch(outlined(rectangle(300, 100)))).toEqual({ width: 300, depth: 100, height: 5 });
    expect(gridfinityFootprintPatch({ ...outlined(rectangle(300, 100)), width: 400, depth: 4 })).toEqual({ width: 334, depth: 10, height: 5 });
  });

  it("draws an outline plate as a plain slab until Manifold cuts its sockets", () => {
    expect(gridfinityHasPieces(outlined(l))).toBe(true);
    const slab = gridfinityTriangles(outlined(l));
    expect(edgeProblems(slab)).toBe(0);
    expect(signedVolume(slab)).toBeCloseTo((168 * 168 - 84 * 84) * 5, 6);
    expect(components(slab)).toBe(1);
    // Kept to 0.01 mm, a fine curve has points on a line, which would leave holes in the slab's caps.
    expect(normalizeGridfinityOutline(circle(290, 1000))!.length).toBeLessThan(1000);
    expect(edgeProblems(gridfinityTriangles(outlined(circle(290, 1000), { gridfinityLargePlate: true })))).toBe(0);
  });

  describe("read from what is drawn", () => {
    let runtime: ManifoldToplevel;
    beforeAll(async () => {
      runtime = await manifoldModule();
      runtime.setup();
    });
    const widthOf = (points: Point[]) => Math.max(...points.map((p) => p.x)) - Math.min(...points.map((p) => p.x));

    it("sets the drawn outline in by 0.25 mm, as a drawer fit leaves 0.5 mm, and keeps its outer ring only", () => {
      const square = gridfinityOutlineFromLoops(runtime, [rectangle(100, 100)]);
      expect("points" in square && widthOf(square.points)).toBeCloseTo(99.5, 6);
      const holed = gridfinityOutlineFromLoops(runtime, [rectangle(100, 100), rectangle(20, 20)]);
      expect("points" in holed && holed.points).toHaveLength(4);
      expect(gridfinityOutlineFromLoops(runtime, [rectangle(100, 100), rectangle(20, 20).map((p) => ({ x: p.x + 200, z: p.z }))])).toEqual({ error: "several" });
      expect(gridfinityOutlineFromLoops(runtime, [rectangle(0.4, 0.4)])).toEqual({ error: "empty" });
    });

    it("draws a curve with fewer points, within 0.05 mm", () => {
      const round = gridfinityOutlineFromLoops(runtime, [circle(50, 360)]);
      expect("points" in round && round.points.length).toBeLessThan(360);
      expect("points" in round && widthOf(round.points)).toBeCloseTo(99.5, 1);
    });
  });

  it("fits a plate to an outline: centred on its box, which is the outline's, and no larger than one plate takes", () => {
    const fit = gridfinityOutlineFit({ gridfinityType: "baseplate" }, rectangle(100, 50).map((p) => ({ x: p.x + 60, z: p.z + 25 })));
    expect(fit).toEqual({ patch: { gridfinityOutline: rectangle(100, 50), width: 100, depth: 50 }, centre: { x: 60, z: 25 } });
    expect(gridfinityOutlineFit({ gridfinityType: "baseplate" }, rectangle(400, 50))).toEqual({ error: "size", limit: 334, large: 754 });
    expect(gridfinityOutlineFit({ gridfinityType: "baseplate" }, rectangle(800, 50))).toEqual({ error: "size", limit: 334 });
    expect(gridfinityOutlineFit({ gridfinityType: "baseplate", gridfinityLargePlate: true }, rectangle(600, 50))).toMatchObject({ patch: { width: 600, depth: 50 } });
    expect(gridfinityOutlineFit({ gridfinityType: "baseplate", gridfinityLargePlate: true }, rectangle(800, 50))).toEqual({ error: "size", limit: 754 });
    // An outline crossing itself encloses no one area.
    expect(gridfinityOutlineFit({ gridfinityType: "baseplate" }, [{ x: 0, z: 0 }, { x: 100, z: 60 }, { x: 100, z: 0 }, { x: 0, z: 40 }])).toEqual({ error: "points" });
    expect(gridfinityOutlineFit({ gridfinityType: "baseplate" }, [{ x: 0, z: 0 }, { x: 1, z: 0 }])).toEqual({ error: "points" });
  });

  it("refuses an outline smaller than a plate can be, rather than a plate larger than it", () => {
    expect(gridfinityOutlineFit({ gridfinityType: "baseplate" }, rectangle(4.5, 4.5))).toEqual({ error: "small", limit: 10 });
    expect(gridfinityOutlineFit({ gridfinityType: "baseplate" }, rectangle(99.5, 9.99))).toEqual({ error: "small", limit: 10 });
    expect(gridfinityOutlineFit({ gridfinityType: "baseplate" }, rectangle(10, 10))).toMatchObject({ patch: { width: 10, depth: 10 } });
  });

  it("refuses an outline of more points than a plate keeps, and says so", () => {
    expect(gridfinityOutlineFit({ gridfinityType: "baseplate" }, circle(100, 1000))).toMatchObject({ patch: { width: 200, depth: 200 } });
    expect(gridfinityOutlineFit({ gridfinityType: "baseplate" }, circle(100, 1001))).toEqual({ error: "complex", limit: 1000 });
  });

  it("reads what is drawn in the plate's own frame, turned and mirrored as it is, and puts the fitted plate back", () => {
    const at = { x: 100, z: 50, rotation: 90 };
    const [[local]] = gridfinityOutlineToPlate([[{ x: 110, z: 50 }]], at);
    expect(local.x).toBeCloseTo(0, 9);
    expect(local.z).toBeCloseTo(10, 9);
    const flipped = { x: 100, z: 50, rotation: 0, mirrorX: true };
    const [[mirrored]] = gridfinityOutlineToPlate([[{ x: 110, z: 60 }]], flipped);
    expect(mirrored).toEqual({ x: -10, z: 10 });
    const back = gridfinityPlateToWorld({ x: 0, z: 10 }, at);
    expect(back.x).toBeCloseTo(110, 9);
    expect(back.z).toBeCloseTo(50, 9);
    expect(gridfinityPlateToWorld({ x: -10, z: 10 }, flipped)).toEqual({ x: 110, z: 60 });
    // Turned and mirrored both ways, a point goes into the plate's frame and comes back where it was.
    const both = { x: -30, z: 20, rotation: 30, mirrorX: true, mirrorZ: true };
    const [[inside]] = gridfinityOutlineToPlate([[{ x: 12, z: -7 }]], both);
    const again = gridfinityPlateToWorld(inside, both);
    expect(again.x).toBeCloseTo(12, 9);
    expect(again.z).toBeCloseTo(-7, 9);
    // A plate tipped over or turned upside down lies in no plane the drawing can be read in.
    expect(gridfinityPlateFlat(at)).toBe(true);
    expect(gridfinityPlateFlat({ ...at, rotationX: 30 })).toBe(false);
    expect(gridfinityPlateFlat({ ...at, rotationZ: 30 })).toBe(false);
    expect(gridfinityPlateFlat({ ...at, mirrorY: true })).toBe(false);
  });

  it("takes the outline away by fitting the plate to its box as a drawer", () => {
    expect(gridfinityOutlineRemovalPatch(outlined(rectangle(300, 100)))).toEqual({ gridfinityOutline: undefined, gridfinityPaddingLeft: 24, gridfinityPaddingRight: 24, gridfinityPaddingBack: 8, gridfinityPaddingFront: 8, width: 300, depth: 100 });
  });

  describe("carried with the plate", () => {
    let runtime: ManifoldToplevel;
    beforeAll(async () => {
      runtime = await manifoldModule();
      runtime.setup();
      rememberManifoldRuntime(runtime);
    });
    const meshVolume = (vertices: number[][], faces: number[][]) => signedVolume(faces.map((face) => face.map((i) => vertices[i]) as V[]));

    it("carries the outline to every place that builds or keeps the plate", async () => {
      const shape = canonicalizeShape(binShape({ gridfinityType: "baseplate", width: 168, depth: 168, height: 5, size: 168, gridfinityOutline: l }));
      expect(shape).toMatchObject({ width: 168, depth: 168, gridfinityOutline: l });
      const other = { ...shape, gridfinityOutline: l.map((p) => ({ x: -p.x, z: p.z })) };
      expect(workplaneShapesEqual(shape, other)).toBe(false);
      expect(shapeGeometrySignature(shape)).not.toBe(shapeGeometrySignature(other));
      expect(tapeShapeTopologyKey(shape)).not.toBe(tapeShapeTopologyKey(other));
      // Drawn as a plain slab until Manifold is there, the plate is drawn again when it is: its keys hold that revision.
      expect(shapeGeometrySignature(shape)).toMatch(/"labelKernel":[1-9]/);
      expect(tapeShapeTopologyText(shape)).toMatch(/"labelKernel":[1-9]/);
      // The viewport and the editor's mesh hold the L with its twelve sockets, not the 4 x 4 plate of its box.
      const cut = signedVolume(gridfinityLabelledTriangles(runtime, shape));
      expect(cut).toBeLessThan(signedVolume(gridfinityTriangles({ ...shape, gridfinityOutline: undefined })) * 0.8);
      const drawn = createShapeObject(shape, false, undefined, false);
      let viewport = 0;
      drawn.traverse((node) => {
        if (!(node instanceof THREE.Mesh) || !node.visible) return;
        const position = (node.geometry as THREE.BufferGeometry).getAttribute("position");
        const index = (node.geometry as THREE.BufferGeometry).getIndex();
        const at = (k: number) => [position.getX(k), position.getY(k), position.getZ(k)];
        const count = index ? index.count : position.count;
        const vertices = Array.from({ length: position.count }, (_, k) => at(k));
        const faces = Array.from({ length: count / 3 }, (_, t) => [0, 1, 2].map((k) => (index ? index.getX(3 * t + k) : 3 * t + k)));
        viewport += meshVolume(vertices, faces);
      });
      expect(viewport).toBeCloseTo(cut, 0);
      const mesh = meshForShape(shape);
      expect(meshVolume(mesh.vertices, mesh.faces)).toBeCloseTo(cut, 0);
      expect(cadModifierGridfinityForShape(shape)).toMatchObject({ gridfinityOutline: l });
      // A box of no whole units is the outline's own, not the grid's: 150 x 100, not 168 x 84.
      const strip = canonicalizeShape(binShape({ gridfinityType: "baseplate", width: 150, depth: 100, height: 5, size: 150, gridfinityOutline: rectangle(150, 100) }));
      expect(cadModifierGridfinityForShape(strip)).toMatchObject({ width: 150, depth: 100 });
      expect(sceneShape(shape)).toMatchObject({ gridfinityOutline: l });
      expect(mcpShapeSummary(shape)).toMatchObject({ settings: { gridfinityOutline: JSON.stringify(l) } });
      // Given back as the scene gives it, a stretched plate keeps its box.
      expect(mcpShapeSummary({ ...shape, width: 252 })).toMatchObject({ settings: { gridfinityOutline: JSON.stringify(l.map((p) => ({ x: p.x * 1.5, z: p.z }))) } });
      const save = (shapes: WorkplaneShape[]) => exportLylProject({ projectId: "outline", projectName: "Outline", createdAt: 1, modifiedAt: 2, shapes, history: [editorHistoryEntry(shapes, [])], historyIndex: 0, assets: [], workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0 });
      const [loaded] = (await importLylProject(await save([shape]))).shapes;
      expect(loaded).toMatchObject({ width: 168, depth: 168, gridfinityOutline: l });
      // An older file has no outline: the plate of its box, 4 x 4 units.
      const [plain] = (await importLylProject(await save([{ ...shape, gridfinityOutline: undefined }]))).shapes;
      expect(gridfinityPlan(plain).cells).toHaveLength(16);
      await expect(importLylProject(await save([{ ...shape, gridfinityOutline: "yes" } as unknown as WorkplaneShape]))).rejects.toThrow("gridfinityOutline must be an array");
      await expect(importLylProject(await save([{ ...shape, gridfinityOutline: [{ x: 0, z: "a" }] } as unknown as WorkplaneShape]))).rejects.toThrow("gridfinityOutline[0].z");
      await expect(importLylProject(await save([{ ...shape, gridfinityOutline: [{ x: 0, z: 0 }, { x: 100, z: 60 }, { x: 100, z: 0 }, { x: 0, z: 40 }] }]))).rejects.toThrow("gridfinityOutline crosses itself");
    });

    it("keeps the drawn plate within a rounded outline, where a cell's square corner would reach past it", () => {
      // 58 mm across holds one cell, whose square corners reach 29.7 mm from the middle.
      const round = gridfinityLabelledTriangles(runtime, outlined(circle(29, 360)));
      expect(round.length).toBeGreaterThan(100);
      // The outline is kept to 0.01 mm, so its points may sit that much off the circle.
      expect(Math.max(...round.flat().map(([x, , z]) => Math.hypot(x, z)))).toBeLessThan(29.01);
    });
  });

  it("takes an outline through the MCP: in the plate's frame, as points or as the text the scene gives, an empty list taking it away", () => {
    const base = binShape({ gridfinityType: "baseplate", width: 252, depth: 252, height: 5, x: 10, z: 20 });
    const shifted = rectangle(100, 50).map((p) => ({ x: p.x + 5, z: p.z }));
    expect(mcpGridfinityOutlinePatch(base, { gridfinityOutline: shifted })).toMatchObject({ gridfinityOutline: rectangle(100, 50), width: 100, depth: 50, x: 15, z: 20 });
    expect(mcpGridfinityOutlinePatch(base, { gridfinityOutline: JSON.stringify(shifted) })).toMatchObject({ width: 100, depth: 50, x: 15 });
    const removed = mcpGridfinityOutlinePatch({ ...base, ...outlined(rectangle(300, 100)) }, { gridfinityOutline: [] });
    expect(removed).toHaveProperty("gridfinityOutline", undefined);
    expect(removed).toMatchObject({ width: 300, depth: 100, gridfinityPaddingLeft: 24 });
    expect(mcpGridfinityOutlinePatch(base, {})).toEqual({});
    expect(() => mcpGridfinityOutlinePatch(base, { gridfinityOutline: rectangle(400, 50) })).toThrow("at most 334 mm across and deep, or 754 mm with gridfinityLargePlate");
    expect(() => mcpGridfinityOutlinePatch(base, { gridfinityOutline: [{ x: 0, z: 0 }] })).toThrow("gridfinityOutline");
    expect(() => mcpGridfinityOutlinePatch(base, { gridfinityOutline: rectangle(100, 5) })).toThrow("at least 10 mm");
    expect(() => mcpGridfinityOutlinePatch(base, { gridfinityOutline: circle(100, 1001) })).toThrow("too many points: at most 1000");
    expect(() => mcpGridfinityOutlinePatch(binShape({}), { gridfinityOutline: rectangle(100, 50) })).toThrow("baseplate");
    // Padding does not apply to an outline plate: given through the MCP, it leaves the plate as it is.
    expect(mcpGridfinityPaddingPatch(binShape(outlined(rectangle(100, 50))), {}, { gridfinityPaddingLeft: 10 })).toEqual({});
    // A change of type takes the outline away, as in the editor.
    expect(mcpGridfinityOutlinePatch(binShape(outlined(rectangle(168, 84), { gridfinityType: "bin" })), { gridfinityType: "bin" })).toHaveProperty("gridfinityOutline", undefined);
  });

  it("takes the Large plate switch: an outline of up to 754 mm and 16 cells a row, kept on while the outline needs it", () => {
    expect(gridfinityOutlineLimit({ gridfinityType: "baseplate", gridfinityLargePlate: true })).toBe(754);
    // A 586 mm outline has room for 13 cells a row.
    expect(gridfinityPlan(outlined(rectangle(586, 586), { gridfinityLargePlate: true })).cells).toHaveLength(169);
    // 754 mm holds 17 cells, of which a row keeps 16.
    expect(gridfinityPlan(outlined(rectangle(754, 754), { gridfinityLargePlate: true })).cells).toHaveLength(256);
    expect(gridfinityPlan(outlined(rectangle(672, 672))).size).toMatchObject({ width: 334, depth: 334 });
    expect(gridfinityShapePatch(outlined(rectangle(300, 100)), { largePlate: true })).toMatchObject({ gridfinityLargePlate: true, width: 300, depth: 100 });
    expect(() => mcpGridfinityOutlinePatch(binShape(outlined(rectangle(500, 100), { gridfinityLargePlate: true })), { gridfinityLargePlate: false })).toThrow("334 mm");
    expect(mcpGridfinityOutlinePatch(binShape(outlined(rectangle(300, 100), { gridfinityLargePlate: true })), { gridfinityLargePlate: false })).toEqual({});
  });

  it("drops the outline when the plate becomes a bin or a tray", () => {
    const shape = outlined(rectangle(168, 84));
    expect(gridfinityShapePatch(shape, { type: "bin" })).toMatchObject({ gridfinityType: "bin", gridfinityOutline: undefined });
    expect(gridfinityShapePatch(shape, { type: "tray" })).toMatchObject({ gridfinityType: "tray", gridfinityOutline: undefined });
    expect(gridfinityShapePatch(outlined(rectangle(168, 84)), { lip: false })).not.toHaveProperty("gridfinityOutline");
  });
});

describe("gridfinity swallowtail", () => {
  let runtime: ManifoldToplevel;

  beforeAll(async () => {
    runtime = await manifoldModule();
    runtime.setup();
  });

  const swallowtail = (fields: Record<string, unknown> = {}) => plate({ gridfinitySwallowtail: true, ...fields });
  const sides = (fields: Record<string, unknown> = {}) => gridfinityPlan(swallowtail(fields)).pockets.map((p) => `${p.side} ${p.x} ${p.z}`).sort();
  /** The area of the faces lying at y, as the mesh draws its rounded corners. */
  const areaAt = (triangles: V[][], y: number) => triangles.filter((t) => t.every((v) => Math.abs(v[1] - y) < 1e-9)).reduce((sum, [a, b, c]) => sum + Math.abs((b[0] - a[0]) * (c[2] - a[2]) - (c[0] - a[0]) * (b[2] - a[2])) / 2, 0);
  // A pocket half: 7 mm in from the side, 6 mm wide there and 10 at its end, 1.4 mm of it over the lip, 7 x 8 mm2; the lip
  // 0.6 mm, the whole pocket up to the key's slots 2.5 mm in (2.5 x 6.71 mm2), then narrowing to 0.2 mm less on each side at
  // the end (4.5 x 8.51 mm2): 55.1 mm2.
  const pocketVolume = 56 * 1.4 + 55.1 * 0.6;

  it("puts the plate on a 2.4 mm floor, 7.4 mm tall, with the switch, and leaves it as it was without", () => {
    expect(gridfinityTriangles(plate({ gridfinitySwallowtail: false }))).toEqual(gridfinityTriangles(plate()));
    expect(gridfinityFootprintPatch(swallowtail())).toEqual({ width: 84, depth: 42, height: 7.4 });
    expect(gridfinityPlan(swallowtail()).size.height).toBe(7.4);
    expect(gridfinityShapePatch(plate(), { swallowtail: true })).toMatchObject({ gridfinitySwallowtail: true, height: 7.4 });
    expect(gridfinityShapePatch(swallowtail(), { swallowtail: false })).toMatchObject({ gridfinitySwallowtail: false, height: 5 });
    // A bin keeps the setting and is built as one; a baseplate made from it is 7.4 mm tall.
    expect(gridfinityPlan({ width: 83.5, depth: 41.5, height: 25.4, gridfinityType: "bin", gridfinitySwallowtail: true }).size.height).toBe(25.4);
    expect(gridfinityShapePatch({ width: 83.5, depth: 41.5, height: 25.4, gridfinityType: "bin", gridfinitySwallowtail: true }, { type: "baseplate" })).toMatchObject({ height: 7.4 });
  });

  it("has a pocket at the middle of each cell on every side without padding", () => {
    expect(sides()).toEqual(["back -21 -21", "back 21 -21", "front -21 21", "front 21 21", "left -42 0", "right 42 0"]);
    expect(sides({ gridfinityPaddingRight: 10, width: 94 })).toEqual(["back -26 -21", "back 16 -21", "front -26 21", "front 16 21", "left -47 0"]);
    expect(gridfinityPlan(swallowtail({ width: 504, depth: 504, gridfinityLargePlate: true })).pockets).toHaveLength(48);
    expect(gridfinityPlan(swallowtail({ gridfinityPaddingBack: 1, gridfinityPaddingFront: 1, gridfinityPaddingLeft: 1, gridfinityPaddingRight: 1, width: 86, depth: 44 })).pockets).toHaveLength(0);
    expect(gridfinityPlan(plate()).pockets).toHaveLength(0);
  });

  it("keeps a pocket only under the first and last cell of each side with Corner pockets only", () => {
    const corners = (fields: Record<string, unknown> = {}) => sides({ gridfinitySwallowtailCorners: true, ...fields });
    expect(corners({ width: 126, depth: 84 })).toEqual(["back -42 -42", "back 42 -42", "front -42 42", "front 42 42", "left -63 -21", "left -63 21", "right 63 -21", "right 63 21"]);
    expect(corners({ width: 210, depth: 210 })).toEqual(["back -84 -105", "back 84 -105", "front -84 105", "front 84 105", "left -105 -84", "left -105 84", "right 105 -84", "right 105 84"]);
    expect(gridfinityPlan(swallowtail({ width: 504, depth: 504, gridfinityLargePlate: true, gridfinitySwallowtailCorners: true })).pockets).toHaveLength(8);
    // A side one or two cells long keeps the pockets it has.
    expect(corners({ width: 42 })).toEqual(["back 0 -21", "front 0 21", "left -21 0", "right 21 0"]);
    expect(corners()).toEqual(sides());
    // A padded side still has none, and the first cell along the others is the one next to the padding.
    expect(corners({ width: 229.5, depth: 229.5, gridfinityPaddingLeft: 19.5, gridfinityPaddingFront: 19.5 })).toEqual(["back -74.25 -114.75", "back 93.75 -114.75", "right 114.75 -93.75", "right 114.75 74.25"]);
    expect(corners({ width: 168, depth: 136, gridfinityPaddingBack: 10 })).toEqual(["front -63 68", "front 63 68", "left -84 -37", "left -84 47", "right 84 -37", "right 84 47"]);
    // Nothing without Swallowtail, nor on a plate fitted to an outline.
    expect(gridfinityPlan(plate({ width: 126, depth: 84, gridfinitySwallowtailCorners: true })).pockets).toHaveLength(0);
    const outline = [{ x: -60, z: -30 }, { x: 60, z: -30 }, { x: 60, z: 30 }, { x: -60, z: 30 }];
    expect(gridfinityPlan({ width: 120, depth: 60, height: 5, gridfinityType: "baseplate" as const, gridfinityOutline: outline, gridfinitySwallowtail: true, gridfinitySwallowtailCorners: true }).pockets).toHaveLength(0);
    // Clip notches stay at every cell.
    const both = gridfinityPlan(swallowtail({ width: 126, depth: 84, gridfinitySwallowtailCorners: true, gridfinityClipNotches: true }));
    expect([both.pockets.length, both.clips.length]).toEqual([8, 10]);
  });

  it("brings a key only for each corner pocket at its back and right with Corner pockets only, and keeps the plate's size", () => {
    const count = (fields: Record<string, unknown>) => gridfinitySwallowtailKeyCount({ kind: "gridfinity", ...swallowtail({ gridfinitySwallowtailCorners: true, ...fields }) });
    // 3 x 1 units: 2 of the 3 pockets at the back and the right side's one; 3 x 2: 2 and 2; padded at the back: the right side's 2.
    expect(count({ width: 126 })).toBe(3);
    expect(count({ width: 126, depth: 84 })).toBe(4);
    expect(count({ width: 168, depth: 136, gridfinityPaddingBack: 10 })).toBe(2);
    for (const fields of [{ width: 126, depth: 84 }, { width: 504, depth: 504, gridfinityLargePlate: true }, { width: 168, depth: 136, gridfinityPaddingBack: 10 }]) {
      expect(gridfinityFootprintPatch(swallowtail({ ...fields, gridfinitySwallowtailCorners: true }))).toEqual(gridfinityFootprintPatch(swallowtail(fields)));
    }
  });

  it("carries Corner pockets only to every place that builds or keeps the plate", async () => {
    rememberManifoldRuntime(runtime);
    const shape = canonicalizeShape(binShape(swallowtail({ width: 126, depth: 84, gridfinitySwallowtailCorners: true })));
    const full = { ...shape, gridfinitySwallowtailCorners: undefined };
    expect(workplaneShapesEqual(shape, full)).toBe(false);
    expect(shapeGeometrySignature(shape)).not.toBe(shapeGeometrySignature(full));
    expect(tapeShapeTopologyKey(shape)).not.toBe(tapeShapeTopologyKey(full));
    expect(meshForShape(shape).faces.length).not.toBe(meshForShape(full).faces.length);
    const positions = (s: WorkplaneShape) => { let n = 0; createShapeObject(s, false, undefined, false).traverse((object) => { if (object instanceof THREE.Mesh) n += object.geometry.getAttribute("position")?.count ?? 0; }); return n; };
    expect(positions(shape)).not.toBe(positions(full));
    expect(cadModifierGridfinityForShape(shape)).toMatchObject({ gridfinitySwallowtailCorners: true });
    const settings = { gridfinitySwallowtail: true, gridfinitySwallowtailCorners: true };
    expect(sceneShape(shape)).toMatchObject(settings);
    expect(mcpShapeSummary(shape).settings).toMatchObject(settings);
    expect(normalizeShapeCustomizations({ gridfinity: settings }, {})).toMatchObject({ gridfinity: settings });
    expect(shapeDefaultsFromShape(shape)).toMatchObject(settings);
    const asset = toolbarShapeAssets.find((entry) => entry.kind === "gridfinity")!;
    expect(makeShapeFromAsset(asset, { x: 0, z: 0 }, { gridfinityType: "baseplate", ...settings })).toMatchObject(settings);
    const save = (shapes: WorkplaneShape[]) => exportLylProject({ projectId: "corners", projectName: "Corners", createdAt: 1, modifiedAt: 2, shapes, history: [editorHistoryEntry(shapes, [])], historyIndex: 0, assets: [], workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0 });
    const [loaded] = (await importLylProject(await save([shape]))).shapes;
    expect(workplaneShapesEqual(loaded, shape)).toBe(true);
    await expect(importLylProject(await save([{ ...shape, gridfinitySwallowtailCorners: "yes" } as unknown as WorkplaneShape]))).rejects.toThrow("gridfinitySwallowtailCorners must be true or false");
  });

  it("carries the switch to every place that builds or keeps the plate", async () => {
    rememberManifoldRuntime(runtime);
    const shape = canonicalizeShape(binShape(swallowtail({ height: 5 })));
    expect(shape).toMatchObject({ height: 7.4, gridfinitySwallowtail: true });
    expect(gridfinityHasPieces(shape)).toBe(true);
    expect(workplaneShapesEqual(shape, { ...shape, gridfinitySwallowtail: false })).toBe(false);
    expect(shapeGeometrySignature(shape)).not.toBe(shapeGeometrySignature({ ...shape, gridfinitySwallowtail: false }));
    expect(tapeShapeTopologyKey(shape)).not.toBe(tapeShapeTopologyKey({ ...shape, gridfinitySwallowtail: false }));
    // Drawn as the plate on its floor until Manifold is there, the plate is drawn again when it is: its keys hold that revision.
    expect(shapeGeometrySignature(shape)).toMatch(/"labelKernel":[1-9]/);
    expect(tapeShapeTopologyText(shape)).toMatch(/"labelKernel":[1-9]/);
    expect(shapeGeometrySignature({ ...shape, gridfinitySwallowtail: false })).toMatch(/"labelKernel":[1-9]/) // every Gridfinity shape waits for Manifold (Antigravity round 33);
    const drawn = new THREE.Box3().setFromObject(createShapeObject(shape, false, undefined, false));
    expect(drawn.max.y - drawn.min.y).toBeCloseTo(7.4, 3);
    expect(Math.max(...meshForShape(shape).vertices.map(([, y]) => y))).toBeCloseTo(7.4, 6);
    expect(cadModifierGridfinityForShape(shape)).toMatchObject({ gridfinitySwallowtail: true, height: 7.4 });
    expect(sceneShape(shape)).toMatchObject({ gridfinitySwallowtail: true });
    expect(mcpShapeSummary(shape)).toMatchObject({ settings: { gridfinitySwallowtail: true } });
    expect(normalizeShapeCustomizations({ gridfinity: { gridfinitySwallowtail: true } }, {})).toMatchObject({ gridfinity: { gridfinitySwallowtail: true } });
    expect(shapeDefaultsFromShape(shape)).toMatchObject({ gridfinitySwallowtail: true });
    const key = { ...shape, id: "key", gridfinityKeyOf: shape.id };
    expect(sceneShape(key)).toMatchObject({ gridfinityKeyOf: shape.id });
    expect(workplaneShapesEqual(key, { ...key, gridfinityKeyOf: undefined })).toBe(false);
    const asset = toolbarShapeAssets.find((entry) => entry.kind === "gridfinity")!;
    expect(canonicalizeShape(makeShapeFromAsset(asset, { x: 0, z: 0 }, { gridfinityType: "baseplate", gridfinitySwallowtail: true }))).toMatchObject({ height: 7.4 });
    const save = (shapes: WorkplaneShape[]) => exportLylProject({ projectId: "swallowtail", projectName: "Swallowtail", createdAt: 1, modifiedAt: 2, shapes, history: [editorHistoryEntry(shapes, [])], historyIndex: 0, assets: [], workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0 });
    const [loaded, loadedKey] = (await importLylProject(await save([shape, key]))).shapes;
    expect(loaded).toMatchObject({ height: 7.4, gridfinitySwallowtail: true });
    expect(loadedKey).toMatchObject({ gridfinityKeyOf: shape.id });
    await expect(importLylProject(await save([{ ...shape, gridfinitySwallowtail: "yes" } as unknown as WorkplaneShape]))).rejects.toThrow("gridfinitySwallowtail must be true or false");
  });

  it("is not built on a plate fitted to an outline, which stays 5 mm", () => {
    const outline = [{ x: -60, z: -30 }, { x: 60, z: -30 }, { x: 60, z: 30 }, { x: -60, z: 30 }];
    const fitted = { width: 120, depth: 60, height: 5, gridfinityType: "baseplate" as const, gridfinityOutline: outline, gridfinitySwallowtail: true };
    expect(gridfinityPlan(fitted).swallowtail).toBe(false);
    expect(gridfinityPlan(fitted).pockets).toHaveLength(0);
    expect(gridfinityFootprintPatch(fitted)).toMatchObject({ height: 5 });
  });

  it("brings one key for each pocket at its back and right, laid in a row 4 mm in front of the plate", () => {
    const count = (fields: Record<string, unknown>) => gridfinitySwallowtailKeyCount({ kind: "gridfinity", ...swallowtail(fields) });
    expect(count({})).toBe(3);
    expect(count({ width: 42 })).toBe(2);
    expect(count({ gridfinityPaddingRight: 10, width: 94 })).toBe(2);
    expect(count({ gridfinityPaddingBack: 10, gridfinityPaddingRight: 10, width: 94, depth: 52 })).toBe(0);
    expect(count({ gridfinitySwallowtail: false })).toBe(0);
    expect(gridfinitySwallowtailKeyCount({ kind: "box", ...swallowtail() })).toBe(0);
    expect(gridfinitySwallowtailKeyPlaces({ minX: -42, maxZ: 21 }, { width: 14, depth: 10 }, 3)).toEqual([{ x: -35, z: 30 }, { x: -17, z: 30 }, { x: 1, z: 30 }]);
    // Laid out again, a plate's keys replace the ones laid out for it before, and leave another plate's alone.
    const key = (id: string, of: string) => ({ ...binShape(plate()), id, gridfinityKeyOf: of });
    const scene = [binShape(plate()), key("old", "a"), key("other", "b")];
    expect(gridfinitySceneWithKeys(scene, "a", [key("new", "a")]).map((shape) => shape.id)).toEqual([scene[0].id, "other", "new"]);
    // The editor's keys: copies of the built key in the plate's colour on its level, each marked as the plate's.
    const ids = ["k1", "k2", "k3"];
    const made = gridfinitySwallowtailKeys({ id: "a", color: "#123456" }, { minX: -42, maxZ: 21, minY: 2 }, { ...binShape(plate()), width: 14, hole: true }, 10, 3, "Swallowtail key", () => ids.shift()!);
    expect(made.map(({ id, name, gridfinityKeyOf, color, hole, x, z, elevation }) => ({ id, name, gridfinityKeyOf, color, hole, x, z, elevation }))).toEqual([-35, -17, 1].map((x, k) => ({ id: `k${k + 1}`, name: "Swallowtail key", gridfinityKeyOf: "a", color: "#123456", hole: false, x, z: 30, elevation: 2 })));
  });

  it("makes the key two pocket halves smaller by its clearance on every side, with a slot of 1.2 x 4.5 mm into each end", () => {
    for (const clearance of [0, 0.05, 0.15]) {
      const key = gridfinitySwallowtailKeyOutline(clearance);
      const area = key.reduce((sum, p, k) => sum + p.x * key[(k + 1) % key.length].z - key[(k + 1) % key.length].x * p.z, 0) / 2;
      // Each half a trapezoid 7 mm long, 6 mm wide at the middle and 10 at the end, all less the clearance on every side.
      expect(Math.abs(area)).toBeCloseTo(2 * (7 - clearance) * (8 - 2 * clearance) - 2 * 1.2 * 4.5, 9);
      expect(Math.max(...key.map((p) => p.x)) - Math.min(...key.map((p) => p.x))).toBeCloseTo(14 - 2 * clearance, 9);
      expect(Math.max(...key.map((p) => p.z)) - Math.min(...key.map((p) => p.z))).toBeCloseTo(10 - 2 * clearance, 9);
    }
  });

  it("draws the plate's keys at its clearance, the default unless it is set", () => {
    const width = (plate: Record<string, unknown>) => { const xs = gridfinitySwallowtailKeyProfile(swallowtail(plate)).points.map((p) => p.x); return Math.max(...xs) - Math.min(...xs); };
    expect(width({ gridfinitySwallowtailClearance: 0.1 })).toBeCloseTo(13.8, 9);
    expect(width({})).toBeCloseTo(14 - 2 * DEFAULT_GRIDFINITY_SWALLOWTAIL_CLEARANCE, 9);
  });

  it("reads the keys' clearance from the plate: the default unless set, 0 to 0.15 mm, to 0.01 mm", () => {
    expect(gridfinitySwallowtailClearance(swallowtail())).toBe(DEFAULT_GRIDFINITY_SWALLOWTAIL_CLEARANCE);
    expect(gridfinitySwallowtailClearance(swallowtail({ gridfinitySwallowtailClearance: 0.08 }))).toBe(0.08);
    expect(gridfinitySwallowtailClearance(swallowtail({ gridfinitySwallowtailClearance: 0.123 }))).toBe(0.12);
    expect(gridfinitySwallowtailClearance(swallowtail({ gridfinitySwallowtailClearance: 0.4 }))).toBe(0.15);
    expect(gridfinitySwallowtailClearance(swallowtail({ gridfinitySwallowtailClearance: -1 }))).toBe(0);
    expect(gridfinitySwallowtailClearance(swallowtail({ gridfinitySwallowtailClearance: Number.NaN }))).toBe(DEFAULT_GRIDFINITY_SWALLOWTAIL_CLEARANCE);
  });

  it("carries the keys' clearance to every place that keeps the plate, and leaves the plate itself as it was", async () => {
    const shape = canonicalizeShape(binShape(swallowtail({ gridfinitySwallowtailClearance: 0.1 })));
    const other = { ...shape, gridfinitySwallowtailClearance: 0.05 };
    // A change of clearance is a change for the editor, so it is committed; the plate is built the same.
    expect(workplaneShapesEqual(shape, other)).toBe(false);
    expect(shapeGeometrySignature(shape)).toBe(shapeGeometrySignature(other));
    const settings = { gridfinitySwallowtail: true, gridfinitySwallowtailClearance: 0.1 };
    const save = (shapes: WorkplaneShape[]) => exportLylProject({ projectId: "keys", projectName: "Keys", createdAt: 1, modifiedAt: 2, shapes, history: [editorHistoryEntry(shapes, [])], historyIndex: 0, assets: [], workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0 });
    const [loaded] = (await importLylProject(await save([shape]))).shapes;
    expect(workplaneShapesEqual(loaded, shape)).toBe(true);
    await expect(importLylProject(await save([{ ...shape, gridfinitySwallowtailClearance: "loose" } as unknown as WorkplaneShape]))).rejects.toThrow("gridfinitySwallowtailClearance must be a finite number");
    await expect(importLylProject(await save([{ ...shape, gridfinitySwallowtailClearance: -1 }]))).rejects.toThrow("gridfinitySwallowtailClearance is outside the supported range");
    expect(sceneShape(shape)).toMatchObject(settings);
    expect(normalizeShapeCustomizations({ gridfinity: settings }, {})).toMatchObject({ gridfinity: settings });
    expect(normalizeShapeCustomizations({ gridfinity: { gridfinitySwallowtailClearance: -1 } }, {}).gridfinity?.gridfinitySwallowtailClearance).toBe(0);
    expect(shapeDefaultsFromShape(shape)).toMatchObject(settings);
    const asset = toolbarShapeAssets.find((entry) => entry.kind === "gridfinity")!;
    expect(makeShapeFromAsset(asset, { x: 0, z: 0 }, settings)).toMatchObject(settings);
    expect(mcpShapeSummary(shape).settings).toMatchObject(settings);
  });

  it("draws the plate on its floor closed before Manifold has loaded, its sockets ending on the floor", () => {
    const triangles = gridfinityTriangles(swallowtail());
    expect(edgeProblems(triangles)).toBe(0);
    expect(components(triangles)).toBe(1);
    expect(bounds(triangles).max[1]).toBeCloseTo(7.4, 9);
    // The floor under the whole plate: its underside's area times 2.4 more than the plate without it.
    expect(areaAt(triangles, 0)).toBeCloseTo(84 * 42 - (4 - Math.PI) * 16, 0);
    expect(signedVolume(triangles) - signedVolume(gridfinityTriangles(plate()))).toBeCloseTo(areaAt(triangles, 0) * 2.4, 6);
  });

  it("cuts the pockets with Manifold: closed, one piece, the pockets' volume less", () => {
    for (const fields of [{}, { width: 42 }, { gridfinityPaddingRight: 10, width: 94 }, { gridfinityCornerRadius: 0 }, { width: 126, depth: 84 }, { width: 126, depth: 84, gridfinitySwallowtailCorners: true }]) {
      const triangles = gridfinityLabelledTriangles(runtime, swallowtail(fields));
      expect(edgeProblems(triangles)).toBe(0);
      expect(components(triangles)).toBe(1);
      const pockets = gridfinityPlan(swallowtail(fields)).pockets.length;
      // Within 0.005 mm3: Manifold's sliver clean-up moves a few points by up to 1e-4 mm.
      expect(signedVolume(gridfinityTriangles(swallowtail(fields))) - signedVolume(triangles)).toBeCloseTo(pockets * pocketVolume, 2);
    }
    // Lines along the side pockets, over the lip and in it. 3.2 mm off their middle, outside the pocket's 3 mm at the side,
    // the pocket starts 0.7 mm in both times: no lip at the seam, where the key's middle has no slot. 4.9 mm off it the
    // pocket is reached 6.65 mm in over the lip, and not at all in it: the lip, 0.2 mm wide at the end, holds the key's
    // slotted ends.
    const triangles = gridfinityLabelledTriangles(runtime, swallowtail());
    const at = (y: number, z: number) => crossings(triangles, y, z).map((x) => Math.round(x * 100) / 100);
    expect(at(1, 0.5)).toEqual([-35, 35]);
    expect(at(1, 3.2)).toEqual([-42, -41.3, -35, 35, 41.3, 42]);
    expect(at(0.3, 0.5)).toEqual([-35, 35]);
    expect(at(0.3, 3.2)).toEqual([-42, -41.3, -35, 35, 41.3, 42]);
    expect(at(1, 4.9)).toEqual([-42, -35.35, -35, 35, 35.35, 42]);
    expect(at(0.3, 4.9)).toEqual([-42, 42]);
  });
});

describe("gridfinity baseplate split to fit the printer", () => {
  const coreOne = printerPresetById("prusa-core-one")!;
  const a1Mini = printerPresetById("bambu-lab-a1-mini")!;
  const q5 = printerPresetById("flsun-q5")!;
  const plateShape = (fields: Record<string, unknown>) => binShape(plate({ gridfinityLargePlate: true, ...fields }));
  /** 10 x 8 units with 20 mm of padding on every side: 460 x 376 mm. */
  const padded = (fields: Record<string, unknown> = {}) => plateShape({ width: 460, depth: 376, gridfinityPaddingBack: 20, gridfinityPaddingFront: 20, gridfinityPaddingLeft: 20, gridfinityPaddingRight: 20, ...fields });
  const ids = (prefix: string) => { let n = 0; return () => `${prefix}${(n += 1)}`; };
  /** As the editor moves a painted plate's strokes onto a piece. */
  const repaint = (shape: WorkplaneShape) => (piece: WorkplaneShape) => rebasePaintStrokes(shape.paint ?? [], shape, piece);
  const piecesOf = (shape: WorkplaneShape, bed: { width: number; depth: number; round?: boolean }) => gridfinityPlatePieces(shape, gridfinityPlateSplit(shape, bed)!, "Gridfinity", ids("piece"), repaint(shape));
  const world = (shape: WorkplaneShape, points: Array<{ x: number; z: number }>) => points.map((p) => gridfinityPlateToWorld(p, shape)).map((p) => `${p.x.toFixed(6)} ${p.z.toFixed(6)}`.replace(/-0\.000000/g, "0.000000"));
  const key = { ...binShape(plate()), id: "key", width: 13.9 };
  const box = { minX: -230, maxZ: 188, minY: 2 };

  beforeAll(async () => {
    const runtime = await manifoldModule();
    runtime.setup();
    rememberManifoldRuntime(runtime);
  });

  it("cuts a plate larger than the bed into the fewest plates that fit it, on its cell lines, its padding kept on the outer sides", () => {
    const split = gridfinityPlateSplit(padded(), coreOne)!;
    expect(split.map((piece) => ({ count: piece.count, x: piece.x, z: piece.z }))).toEqual([
      { count: { x: 5, z: 4 }, x: -115, z: -94 },
      { count: { x: 5, z: 4 }, x: 115, z: -94 },
      { count: { x: 5, z: 4 }, x: -115, z: 94 },
      { count: { x: 5, z: 4 }, x: 115, z: 94 },
    ]);
    expect(split.map((piece) => piece.padding)).toEqual([
      { back: 20, front: 0, left: 20, right: 0 },
      { back: 20, front: 0, left: 0, right: 20 },
      { back: 0, front: 20, left: 20, right: 0 },
      { back: 0, front: 20, left: 0, right: 20 },
    ]);
    // On a bed 220 mm wide and 250 deep the same pieces fit turned a quarter; as they lie, 230 mm would not fit the 220 mm
    // width, and it would take six.
    expect(gridfinityPlateSplit(padded(), { width: 220, depth: 250 })).toEqual(split);
  });

  it("gives the pieces Swallowtail, their own size and padding, and Large plate only where one is over 6 units", () => {
    const pieces = piecesOf(padded({ color: "#123456", gridfinitySwallowtailClearance: 0.1, rotationPivot: { x: 0.2, y: 0.5, z: 0.5 } }), coreOne);
    expect(pieces.map((piece) => [piece.id, piece.name, piece.x, piece.z])).toEqual([["piece1", "Gridfinity 1", -115, -94], ["piece2", "Gridfinity 2", 115, -94], ["piece3", "Gridfinity 3", -115, 94], ["piece4", "Gridfinity 4", 115, 94]]);
    for (const piece of pieces) {
      expect(piece).toMatchObject({ kind: "gridfinity", gridfinityType: "baseplate", gridfinitySwallowtail: true, gridfinitySwallowtailClearance: 0.1, color: "#123456", width: 230, depth: 188, height: 7.4 });
      expect(piece).toHaveProperty("gridfinityLargePlate", undefined);
      expect(piece).toHaveProperty("rotationPivot", undefined);
      // The editor keeps them as they are, and sets their size.
      expect(canonicalizeShape(piece)).toMatchObject({ width: 230, depth: 188, height: 7.4, size: 230 });
    }
    expect(pieces[0]).toMatchObject({ gridfinityPaddingBack: 20, gridfinityPaddingFront: 0, gridfinityPaddingLeft: 20, gridfinityPaddingRight: 0 });
    // 12 x 8 units on a bed of 300 x 340 mm: two plates of 6 x 8 units, which need Large plate.
    const deep = piecesOf(plateShape({ width: 504, depth: 336 }), { width: 300, depth: 340 });
    expect(deep.map((piece) => [piece.width, piece.depth, piece.gridfinityLargePlate])).toEqual([[252, 336, true], [252, 336, true]]);
    expect(deep.map((piece) => canonicalizeShape(piece).depth)).toEqual([336, 336]);
    // 12 x 6 units on a bed of 260 mm: two plates of 6 x 6 units, which do not.
    const square = piecesOf(plateShape({ width: 504, depth: 252 }), { width: 260, depth: 260 });
    expect(square.map((piece) => [piece.width, piece.depth])).toEqual([[252, 252], [252, 252]]);
    square.forEach((piece) => expect(piece).toHaveProperty("gridfinityLargePlate", undefined));
    // 16 x 16 units on a bed of 700 x 400 mm: two plates of 16 x 8 units, 672 x 336 mm, which keep all 16.
    const long = piecesOf(plateShape({ width: 672, depth: 672 }), { width: 700, depth: 400 });
    expect(long.map((piece) => [piece.width, piece.depth, piece.gridfinityLargePlate])).toEqual([[672, 336, true], [672, 336, true]]);
    expect(long.map((piece) => canonicalizeShape(piece).width)).toEqual([672, 672]);
  });

  it("gives a cell left over to the piece with the least padding, so that the fewest pieces fit", () => {
    // 7 x 3 units, 30 mm of padding on the left, on a bed of 180 mm: 3 + 4 cells, 156 and 168 mm. The other way round the
    // first piece would be 198 mm and a third piece would be needed.
    const split = gridfinityPlateSplit(plateShape({ width: 324, depth: 126, gridfinityPaddingLeft: 30 }), a1Mini)!;
    expect(split.map((piece) => ({ count: piece.count, x: piece.x, z: piece.z, left: piece.padding.left }))).toEqual([{ count: { x: 3, z: 3 }, x: -84, z: 0, left: 30 }, { count: { x: 4, z: 3 }, x: 78, z: 0, left: 0 }]);
    // With the padding on the right, the left piece takes the cell: 4 + 3 cells, 168 and 156 mm.
    const right = gridfinityPlateSplit(plateShape({ width: 324, depth: 126, gridfinityPaddingRight: 30 }), a1Mini)!;
    expect(right.map((piece) => [piece.count.x, piece.padding.right])).toEqual([[4, 0], [3, 30]]);
    // Padded on both sides, 10 mm on the left and 30 on the right, the left piece has less: 178 and 156 mm.
    const both = gridfinityPlateSplit(plateShape({ width: 334, depth: 126, gridfinityPaddingLeft: 10, gridfinityPaddingRight: 30 }), a1Mini)!;
    expect(both.map((piece) => [piece.count.x, piece.padding.left, piece.padding.right])).toEqual([[4, 10, 0], [3, 0, 30]]);
    // Without padding the piece further left or back takes it.
    expect(gridfinityPlateSplit(plateShape({ width: 294, depth: 42 }), a1Mini)!.map((piece) => piece.count.x)).toEqual([4, 3]);
    expect(gridfinityPlateSplit(plateShape({ width: 42, depth: 294 }), a1Mini)!.map((piece) => piece.count.z)).toEqual([4, 3]);
  });

  it("cuts down to pieces of a single cell when only those fit, on either axis", () => {
    // 3 units with 41 mm of padding at both ends on a bed of 90 mm: two cells are 125 mm with the padding, one is 83.
    const across = gridfinityPlateSplit(plateShape({ width: 208, depth: 42, gridfinityPaddingLeft: 41, gridfinityPaddingRight: 41 }), { width: 90, depth: 90 })!;
    expect(across.map((piece) => [piece.count.x, piece.padding.left, piece.padding.right])).toEqual([[1, 41, 0], [1, 0, 0], [1, 0, 41]]);
    const deep = gridfinityPlateSplit(plateShape({ width: 42, depth: 208, gridfinityPaddingBack: 41, gridfinityPaddingFront: 41 }), { width: 90, depth: 90 })!;
    expect(deep.map((piece) => [piece.count.z, piece.padding.back, piece.padding.front])).toEqual([[1, 41, 0], [1, 0, 0], [1, 0, 41]]);
  });

  it("splits 12 x 12 units for a bed of 180 mm into 9 plates of 4 x 4, with a key for each pair of pockets across a seam", () => {
    const shape = plateShape({ width: 504, depth: 504 });
    const split = gridfinityPlateSplit(shape, a1Mini)!;
    const pieces = gridfinityPlatePieces(shape, split, "Gridfinity", ids("piece"), repaint(shape));
    expect(pieces.map((piece) => [piece.width, piece.depth])).toEqual(Array(9).fill([168, 168]));
    pieces.forEach((piece) => expect(piece).toHaveProperty("gridfinityLargePlate", undefined));
    // Two seams across and two in depth, 12 cells long each: 2 x 12 + 2 x 12 = 48 keys, none for the 12 pockets on each
    // outer side, which have no neighbour. Each piece takes the keys for its right and back seams.
    const keys = gridfinityPlatePieceKeys(pieces, split, { minX: -252, maxZ: 252, minY: 0 }, key, 10, "Swallowtail key", ids("key"));
    expect(keys).toHaveLength(48);
    expect(pieces.map((piece) => keys.filter((k) => k.gridfinityKeyOf === piece.id).length)).toEqual([4, 4, 0, 8, 8, 4, 8, 8, 4]);
  });

  it("takes the fewest pieces, and the fewest keys when several cuts give as many", () => {
    // 3 x 7 units on a bed of 130 x 50 mm: 7 strips of 126 x 42 mm, not 9 pieces of 42 x 126 mm turned a quarter.
    expect(gridfinityPlateSplit(plateShape({ width: 126, depth: 294 }), { width: 130, depth: 50 })!.map((piece) => piece.count)).toEqual(Array(7).fill({ x: 3, z: 1 }));
    // 4 x 12 units on a bed of 130 x 260 mm: 4 strips of 168 x 126 mm turned a quarter, 3 seams 4 cells long and 12 keys,
    // rather than 2 x 2 pieces of 84 x 252 mm, whose seams take 12 + 4 keys.
    const strips = gridfinityPlateSplit(plateShape({ width: 168, depth: 504 }), { width: 130, depth: 260 })!;
    expect(strips.map((piece) => piece.count)).toEqual(Array(4).fill({ x: 4, z: 3 }));
    expect(strips.reduce((sum, piece) => sum + piece.keys, 0)).toBe(12);
    // 10 x 9 units with 20 mm of padding on every side on the Prusa MK4 (250 x 210 mm): 3 x 2 pieces of up to 168 x 230 mm
    // turned a quarter and 28 keys, rather than 2 x 3 of up to 230 x 146 mm and 29 keys, with as many seams.
    const mk4 = gridfinityPlateSplit(padded({ width: 460, depth: 418 }), printerPresetById("prusa-mk4")!)!;
    expect(mk4.map((piece) => piece.count)).toEqual([{ x: 3, z: 5 }, { x: 4, z: 5 }, { x: 3, z: 5 }, { x: 3, z: 4 }, { x: 4, z: 4 }, { x: 3, z: 4 }]);
    expect(mk4.reduce((sum, piece) => sum + piece.keys, 0)).toBe(28);
    // With Corner pockets only a piece's side takes at most two keys: 4 x 7 units on a bed of 168 x 84 mm become 4 strips,
    // three of 4 x 2 and one of 4 x 1, whose 3 seams take 2 keys each: 6, not 2 x 2 pieces whose seams take 4 + 4. Without
    // it, 2 x 2 needs 11 keys and strips 12.
    const tall = (fields: Record<string, unknown>) => gridfinityPlateSplit(plateShape({ width: 168, depth: 294, gridfinitySwallowtail: true, height: 7.4, ...fields }), { width: 168, depth: 84 })!;
    expect(tall({ gridfinitySwallowtailCorners: true }).map((piece) => piece.count)).toEqual([{ x: 4, z: 2 }, { x: 4, z: 2 }, { x: 4, z: 2 }, { x: 4, z: 1 }]);
    expect(tall({}).map((piece) => piece.count)).toEqual([{ x: 2, z: 4 }, { x: 2, z: 4 }, { x: 2, z: 3 }, { x: 2, z: 3 }]);
    // Two keys on a side 3 cells long, one on a side 1 cell long: 5 x 6 units on a bed of 84 x 126 mm become 3 x 2 pieces,
    // whose seams take 2 x (2 + 2) + (2 + 2 + 1) = 13 keys, not 2 x 3 pieces, which would take (2 + 2 + 2) + 2 x (2 + 2) = 14.
    const five = plateShape({ width: 210, depth: 252, gridfinitySwallowtail: true, gridfinitySwallowtailCorners: true, height: 7.4 });
    const fiveSplit = gridfinityPlateSplit(five, { width: 84, depth: 126 })!;
    expect(fiveSplit.map((piece) => `${piece.count.x} x ${piece.count.z}`)).toEqual(["2 x 3", "2 x 3", "1 x 3", "2 x 3", "2 x 3", "1 x 3"]);
    expect(gridfinityPlatePieceKeys(gridfinityPlatePieces(five, fiveSplit, "Gridfinity", ids("piece"), repaint(five)), fiveSplit, box, key, 10, "Swallowtail key", ids("key"))).toHaveLength(13);
    // Where two cuts need as many corner keys, the one chosen without Corner pockets only stays: 10 x 9 units on the Prusa
    // CORE One INDX (248 x 205 mm) take 14 keys as 2 x 3 pieces of 5 x 3 or as 3 x 2 pieces, and are cut 3 x 2 either way.
    const indx = (fields: Record<string, unknown>) => gridfinityPlateSplit(plateShape({ width: 420, depth: 378, gridfinitySwallowtail: true, height: 7.4, ...fields }), printerPresetById("prusa-core-one-indx")!)!.map((piece) => piece.count);
    expect(indx({ gridfinitySwallowtailCorners: true })).toEqual(indx({}));
    expect(indx({})).toEqual([{ x: 4, z: 5 }, { x: 3, z: 5 }, { x: 3, z: 5 }, { x: 4, z: 4 }, { x: 3, z: 4 }, { x: 3, z: 4 }]);
    // Left on without Swallowtail it is hidden, and the pieces get a key for every cell.
    expect(tall({ gridfinitySwallowtail: undefined, height: 5, gridfinitySwallowtailCorners: true }).map((piece) => piece.count)).toEqual(tall({}).map((piece) => piece.count));
    // Pieces joined by clips or by GridFlock's puzzle take a clip or a tab for every cell along a seam, so they are cut as
    // without Corner pockets only: 2 x 2. The puzzle's tabs take a little more of the bed.
    const twoByTwo = [{ x: 2, z: 4 }, { x: 2, z: 4 }, { x: 2, z: 3 }, { x: 2, z: 3 }];
    expect(tall({ gridfinityClipNotches: true, gridfinitySwallowtailCorners: true }).map((piece) => piece.count)).toEqual(twoByTwo);
    const puzzle = (fields: Record<string, unknown>) => gridfinityPlateSplit(plateShape({ width: 168, depth: 294, gridfinitySwallowtail: true, height: 7.4, gridfinityPuzzle: true, ...fields }), { width: 170, depth: 86 })!.map((piece) => piece.count);
    expect(puzzle({ gridfinitySwallowtailCorners: true })).toEqual(twoByTwo);
    expect(puzzle({})).toEqual(twoByTwo);
  });

  it("fits a round bed by how far the plate's rounded corners reach", () => {
    // 6 x 6 units on the 200 mm FLSun Q5: four plates of 126 mm, 174.9 mm across the rounded corners.
    expect(gridfinityPlateSplit(plateShape({ width: 252, depth: 252 }), q5)!.map((piece) => piece.count)).toEqual(Array(4).fill({ x: 3, z: 3 }));
    // 4 x 4 units are 168 mm a side and fit a square bed of 200 mm, but reach 234.3 mm across: two plates of 84 x 168.
    expect(gridfinityPlateSplit(plateShape({ width: 168, depth: 168 }), { width: 200, depth: 200 })).toBeNull();
    expect(gridfinityPlateSplit(plateShape({ width: 168, depth: 168 }), q5)).toHaveLength(2);
    // Plates longer than the bed's diameter across their box corners, which fit by their rounding: 3 x 6 units (126 x 252,
    // 279.04 mm) on the 280 mm RostockMAX v4, 4 x 6 (168 x 252, 299.78 mm) on the 300 mm BOSSdelta 300, and 2 x 4 with 5 mm
    // of padding (94 x 178, 198.52 mm) on the Q5.
    expect(gridfinityPlateSplit(plateShape({ width: 126, depth: 252 }), printerPresetById("seemecnc-rostockmax-v4")!)).toBeNull();
    expect(gridfinityPlateSplit(plateShape({ width: 168, depth: 252 }), printerPresetById("seemecnc-bossdelta-300")!)).toBeNull();
    const small = { width: 94, depth: 178, gridfinityPaddingBack: 5, gridfinityPaddingFront: 5, gridfinityPaddingLeft: 5, gridfinityPaddingRight: 5 };
    expect(gridfinityPlateSplit(plateShape(small), q5)).toBeNull();
    // With square corners the same plate reaches 201.3 mm.
    expect(gridfinityPlateSplit(plateShape({ ...small, gridfinityCornerRadius: 0 }), q5)).toHaveLength(2);
    // 262 x 252 mm reaches 360.2102 mm, and as for the bed warning it may reach 0.01 mm past the edge: a bed of 360.2 takes
    // it, 360.18 does not.
    expect(gridfinityPlateSplit(plateShape({ width: 262, depth: 252, gridfinityPaddingLeft: 10 }), { width: 360.2, depth: 360.2, round: true })).toBeNull();
    expect(gridfinityPlateSplit(plateShape({ width: 262, depth: 252, gridfinityPaddingLeft: 10 }), { width: 360.18, depth: 360.18, round: true })).toHaveLength(2);
  });

  it("offers a split only for a plate the bed warning flags, and every piece passes it", () => {
    // Every round bed, where the rounding counts, and every fourth size of the others.
    const sizes = [...new Map(PRINTER_PRESETS.map((preset) => [`${preset.width} ${preset.depth} ${preset.round === true}`, preset])).values()];
    const beds = [...sizes.filter((bed) => bed.round), ...sizes.filter((bed) => !bed.round).filter((_, k) => k % 4 === 0)];
    const paddings = [{}, { gridfinityPaddingLeft: 30, gridfinityPaddingFront: 41 }];
    const flagged = (shape: WorkplaneShape, bed: (typeof beds)[number]) => bedOverhangs([shape], bed.width, bed.depth, undefined, bed.round).length > 0;
    const measured = new Set<string>();
    let splits = 0;
    for (const bed of beds) {
      for (let x = 1; x <= 12; x += 1) {
        for (let z = 1; z <= 12; z += 1) {
          for (const pad of paddings) {
            const fields = { gridfinityPaddingBack: 0, gridfinityPaddingFront: 0, gridfinityPaddingLeft: 0, gridfinityPaddingRight: 0, ...pad };
            const shape = plateShape({ ...fields, width: x * 42 + fields.gridfinityPaddingLeft + fields.gridfinityPaddingRight, depth: z * 42 + fields.gridfinityPaddingBack + fields.gridfinityPaddingFront });
            const split = gridfinityPlateSplit(shape, bed);
            if (!split) continue;
            splits += 1;
            const tag = `${bed.vendor} ${bed.model}, ${x} x ${z} ${JSON.stringify(pad)}`;
            // The rounding takes at most 1.66 mm off each corner: a box 8 mm longer across than a round bed is flagged
            // anyway, and its mesh need not be measured.
            if (!bed.round || Math.hypot(shape.width, shape.depth!) <= bed.width + 8) expect(flagged(shape, bed), tag).toBe(true);
            for (const piece of gridfinityPlatePieces(shape, split, "Gridfinity", ids("piece"), repaint(shape))) {
              // Many plates give pieces of the same size and padding, measured once.
              const seen = `${bed.width} ${bed.depth} ${bed.round} ${piece.width} ${piece.depth} ${piece.gridfinityPaddingBack} ${piece.gridfinityPaddingFront} ${piece.gridfinityPaddingLeft} ${piece.gridfinityPaddingRight}`;
              if (measured.has(seen)) continue;
              measured.add(seen);
              const alone = { ...piece, x: 0, z: 0 };
              expect(flagged(alone, bed) && flagged({ ...alone, rotation: 90 }, bed), tag).toBe(false);
            }
          }
        }
      }
    }
    expect(splits).toBeGreaterThan(5_000);
  }, 60_000);

  it("counts a plate as fitting exactly where the bed warning does, to the last hair", () => {
    const flagged = (shape: WorkplaneShape, bed: { width: number; depth: number }) => bedOverhangs([shape], bed.width, bed.depth).length > 0;
    const passes = (shape: WorkplaneShape, bed: { width: number; depth: number }) => {
      for (const piece of piecesOf(shape, bed)) {
        const alone = { ...piece, x: 0, z: 0 };
        expect(flagged(alone, bed) && flagged({ ...alone, rotation: 90 }, bed)).toBe(false);
      }
    };
    // 252 mm on a bed of 251.98 reaches 126 - 125.99 = 0.010000000000005 mm past each edge, which the bed warning flags.
    const sixBySix = plateShape({ width: 252, depth: 252 });
    const small = { width: 251.98, depth: 251.98 };
    expect(flagged(sixBySix, small)).toBe(true);
    expect(gridfinityPlateSplit(sixBySix, small)).toHaveLength(4);
    passes(sixBySix, small);
    // 10 x 4 units with 40.02 mm of padding on the left on the Prusa CORE One (250 x 220 mm): two plates would be 250.02 mm
    // wide, as far past the bed, so three.
    const wide = plateShape({ width: 460.02, depth: 168, gridfinityPaddingLeft: 40.02 });
    expect(gridfinityPlateSplit(wide, coreOne)!.map((piece) => piece.count.x)).toEqual([3, 4, 3]);
    passes(wide, coreOne);
    // Sizes are stored to 0.01 mm, and 168 + 6.01 + 6.01 adds up to 180.01999999999998: the plate is 180.02 mm wide and flagged
    // on the 180 mm bed of the Bambu Lab A1 mini, so it is split, while 252 + 14.41 + 33.61 is stored as 300.02, which passes on a
    // 300 mm bed.
    const narrow = plateShape({ width: 180.02, depth: 42, gridfinityPaddingLeft: 6.01, gridfinityPaddingRight: 6.01 });
    expect(flagged(narrow, a1Mini)).toBe(true);
    expect(gridfinityPlateSplit(narrow, a1Mini)).toHaveLength(2);
    passes(narrow, a1Mini);
    const square = { width: 300, depth: 300 };
    const justFits = plateShape({ width: 300.02, depth: 252, gridfinityPaddingLeft: 14.41, gridfinityPaddingRight: 33.61 });
    expect(flagged(justFits, square)).toBe(false);
    expect(gridfinityPlateSplit(justFits, square)).toBeNull();
  });

  it("gives nothing for a plate that fits, one whose single cells do not, without a printer, for a hole, or for anything but a flat baseplate of whole units", () => {
    const sixBySix = plateShape({ width: 252, depth: 252 });
    expect(gridfinityPlateSplit(sixBySix, coreOne)).toHaveLength(4);
    expect(gridfinityPlateSplit(sixBySix, printerPresetById("bambu-lab-a1")!)).toBeNull();
    expect(gridfinityPlateSplit(sixBySix, null)).toBeNull();
    // The bed's size fits, and as for the bed warning a plate may reach 0.01 mm past each edge.
    expect(gridfinityPlateSplit(sixBySix, { width: 252, depth: 252 })).toBeNull();
    expect(gridfinityPlateSplit(sixBySix, { width: 251.99, depth: 251.99 })).toBeNull();
    expect(gridfinityPlateSplit(sixBySix, { width: 251.97, depth: 252 })).toHaveLength(2);
    // One cell with 41 mm of padding is 124 mm.
    expect(gridfinityPlateSplit(plateShape({ width: 124, depth: 124, gridfinityPaddingBack: 41, gridfinityPaddingFront: 41, gridfinityPaddingLeft: 41, gridfinityPaddingRight: 41 }), { width: 120, depth: 120 })).toBeNull();
    const outline = [{ x: -126, z: -126 }, { x: 126, z: -126 }, { x: 126, z: 126 }, { x: -126, z: 126 }];
    expect(gridfinityPlateSplit({ ...sixBySix, gridfinityOutline: outline }, a1Mini)).toBeNull();
    expect(gridfinityPlateSplit({ ...sixBySix, rotationX: 90 }, a1Mini)).toBeNull();
    expect(gridfinityPlateSplit({ ...sixBySix, gridfinityType: "bin", width: 251.5, depth: 251.5, height: 25.4 }, a1Mini)).toBeNull();
    expect(gridfinityPlateSplit({ ...sixBySix, gridfinityType: "tray" }, { width: 10, depth: 10 })).toBeNull();
    expect(gridfinityPlateSplit({ ...sixBySix, kind: "box" }, a1Mini)).toBeNull();
    // A hole is not printed, and the bed warning passes over it.
    expect(gridfinityPlateSplit({ ...sixBySix, hole: true }, a1Mini)).toBeNull();
  });

  it("lays every cell where the plate had it, also turned and mirrored, the pockets meeting in pairs across every seam", () => {
    const shape = padded({ x: 10, z: -5, rotation: 30, mirrorX: true, gridfinitySwallowtail: true, height: 7.4 });
    const pieces = piecesOf(shape, coreOne);
    pieces.forEach((piece) => expect(piece).toMatchObject({ rotation: 30, mirrorX: true }));
    const cells = (s: WorkplaneShape) => world(s, gridfinityPlan(s).cells);
    expect(pieces.flatMap(cells).sort()).toEqual(cells(shape).sort());
    const pockets = pieces.flatMap((piece) => world(piece, gridfinityPlan(piece).pockets));
    // 8 cells along the seam across and 10 along the seam in depth; the padded outer sides have none.
    expect(pockets).toHaveLength(36);
    expect(new Set(pockets).size).toBe(18);
  });

  it("lays a key for each pair of pockets across a seam out in one row in front of the plate, and the plate's old keys give way", () => {
    const shape = padded({ color: "#123456" });
    const split = gridfinityPlateSplit(shape, coreOne)!;
    const pieces = gridfinityPlatePieces(shape, split, "Gridfinity", ids("piece"), repaint(shape));
    const keys = gridfinityPlatePieceKeys(pieces, split, box, key, 10, "Swallowtail key", ids("key"));
    // The seam across is 4 cells long on each side of the seam in depth, which is 5 cells long on each side of the seam
    // across: the back left piece takes 4, the front left 4 + 5 and the front right 5.
    expect(keys.map((k) => k.gridfinityKeyOf)).toEqual([...Array(4).fill("piece1"), ...Array(9).fill("piece3"), ...Array(5).fill("piece4")]);
    expect(keys.map(({ id, name, color, hole, z, elevation }) => ({ id, name, color, hole, z, elevation }))).toEqual(keys.map((_, k) => ({ id: `key${k + 1}`, name: "Swallowtail key", color: "#123456", hole: false, z: 197, elevation: 2 })));
    expect(keys.map((k) => k.x)).toEqual(gridfinitySwallowtailKeyPlaces(box, { width: 13.9, depth: 10 }, 18).map((place) => place.x));
    const other = { ...binShape(plate()), id: "other" };
    const scene = [other, shape, { ...key, id: "old", gridfinityKeyOf: shape.id }, { ...key, id: "kept", gridfinityKeyOf: "other" }];
    expect(gridfinitySceneWithPieces(scene, shape.id, pieces, keys).map((s) => s.id)).toEqual(["other", "piece1", "piece2", "piece3", "piece4", "kept", ...keys.map((k) => k.id)]);
  });

  it("keeps Corner pockets only on the pieces, each with pockets at its own corners, and lays out keys only for those across a seam", () => {
    const corners = { gridfinitySwallowtail: true, gridfinitySwallowtailCorners: true, height: 7.4 };
    const splitOf = (shape: WorkplaneShape, bed: { width: number; depth: number }) => {
      const split = gridfinityPlateSplit(shape, bed)!;
      const pieces = gridfinityPlatePieces(shape, split, "Gridfinity", ids("piece"), repaint(shape));
      return { pieces, owners: gridfinityPlatePieceKeys(pieces, split, box, key, 10, "Swallowtail key", ids("key")).map((made) => made.gridfinityKeyOf) };
    };
    // 10 x 6 units on a bed of 256 mm: two plates of 5 x 6, whose seam takes 2 keys instead of 6.
    const wide = splitOf(plateShape({ width: 420, depth: 252, ...corners }), { width: 256, depth: 256 });
    expect(wide.pieces.map((piece) => [piece.gridfinitySwallowtailCorners, gridfinityPlan(piece).pockets.length])).toEqual([[true, 8], [true, 8]]);
    expect(wide.owners).toEqual(["piece1", "piece1"]);
    // 12 x 12 units for a bed of 180 mm: 9 plates of 4 x 4, 24 keys instead of 48.
    const large = splitOf(plateShape({ width: 504, depth: 504, ...corners }), a1Mini);
    expect(large.pieces.map((piece) => large.owners.filter((owner) => owner === piece.id).length)).toEqual([2, 2, 0, 4, 4, 2, 4, 4, 2]);
    // 7 x 3 units for a bed of 180 mm: 4 + 3 cells, 2 keys instead of 3.
    expect(splitOf(plateShape({ width: 294, depth: 126, ...corners }), a1Mini).owners).toHaveLength(2);
    // The padded 10 x 8 units on the CORE One: 8 keys instead of 18. Each piece has pockets only on its two cut sides, two
    // a side, and each meets one across its seam.
    const padded4 = splitOf(padded(corners), coreOne);
    expect(padded4.owners).toEqual([...Array(2).fill("piece1"), ...Array(4).fill("piece3"), ...Array(2).fill("piece4")]);
    const pockets = padded4.pieces.flatMap((piece) => world(piece, gridfinityPlan(piece).pockets));
    expect(pockets).toHaveLength(16);
    expect(new Set(pockets).size).toBe(8);
  });

  it("gives the pieces of a plate without Swallowtail a pocket under every cell, though Corner pockets only was left on", () => {
    const shape = plateShape({ width: 420, depth: 252, gridfinitySwallowtailCorners: true });
    const split = gridfinityPlateSplit(shape, { width: 256, depth: 256 })!;
    const pieces = gridfinityPlatePieces(shape, split, "Gridfinity", ids("piece"), repaint(shape));
    expect(pieces.map((piece) => [piece.gridfinitySwallowtail, piece.gridfinitySwallowtailCorners])).toEqual([[true, undefined], [true, undefined]]);
    expect(gridfinityPlatePieceKeys(pieces, split, box, key, 10, "Swallowtail key", ids("key"))).toHaveLength(6);
  });

  it("lays out a key for every cell along a seam without Corner pockets only, also with clip notches or the GridFlock puzzle", () => {
    const built = { ...binShape(plate()), width: 4.3, height: 10, hole: true };
    const cases: Array<[WorkplaneShape, { width: number; depth: number }]> = [
      [padded({ gridfinitySwallowtail: true, gridfinityClipNotches: true }), coreOne],
      [plateShape({ width: 252, depth: 84, gridfinitySwallowtail: true, gridfinityPuzzle: true }), a1Mini],
      [plateShape({ width: 504, depth: 504, gridfinitySwallowtail: true, gridfinityPuzzle: true }), a1Mini],
    ];
    for (const [shape, bed] of cases) {
      const split = gridfinityPlateSplit(shape, bed)!;
      const pieces = gridfinityPlatePieces(shape, split, "Gridfinity", ids("piece"), repaint(shape));
      const owners = gridfinityPlatePieceKeys(pieces, split, box, key, 10, "Swallowtail key", ids("key")).map((made) => made.gridfinityKeyOf);
      expect(owners, JSON.stringify(shape)).toEqual(pieces.flatMap((piece, k) => Array(split[k].keys).fill(piece.id)));
    }
    // With Corner pockets only as well, the clips still take every cell along a seam: 18 on the padded plate, and the keys 8.
    const shape = padded({ gridfinitySwallowtail: true, gridfinitySwallowtailCorners: true, gridfinityClipNotches: true });
    const split = gridfinityPlateSplit(shape, coreOne)!;
    const pieces = gridfinityPlatePieces(shape, split, "Gridfinity", ids("piece"), repaint(shape));
    expect(gridfinityPlatePieceKeys(pieces, split, box, key, 10, "Swallowtail key", ids("key"))).toHaveLength(8);
    expect(gridfinityPlatePieceClips(pieces, split, box, built, 3.2, "Gridfinity clip", ids("clip"))).toHaveLength(18);
  });

  it("splits a plate with clip notches into pieces joined by clips: notches on the cut sides too, Swallowtail as the plate has it", () => {
    const shape = padded({ color: "#123456", gridfinityClipNotches: true, gridfinityClipCount: 7 });
    expect(gridfinityPlateSplitsWithClips(shape)).toBe(true);
    expect(gridfinityPlateSplitsWithClips(padded())).toBe(false);
    expect(gridfinityPlateSplitsWithClips({ ...shape, gridfinityType: "bin" })).toBe(false);
    const split = gridfinityPlateSplit(shape, coreOne)!;
    const pieces = gridfinityPlatePieces(shape, split, "Gridfinity", ids("piece"), repaint(shape));
    // No Swallowtail forced on, and each piece set to the clips for the seams it owns, as the keys would be.
    expect(pieces.map((piece) => [piece.gridfinitySwallowtail, piece.gridfinityClipNotches, piece.gridfinityClipCount])).toEqual([[undefined, true, 4], [undefined, true, 0], [undefined, true, 9], [undefined, true, 5]]);
    for (const piece of pieces) expect(piece).toMatchObject({ width: 230, depth: 188, height: 5 });
    // The notches are on the cut sides, which have no padding, and meet in pairs across each seam; the padded outer sides have none.
    expect(gridfinityPlan(shape).clips).toHaveLength(0);
    const notches = pieces.flatMap((piece) => world(piece, gridfinityPlan(piece).clips));
    expect(notches).toHaveLength(36);
    expect(new Set(notches).size).toBe(18);
    expect(pieces.every((piece) => gridfinityPlan(piece).pockets.length === 0)).toBe(true);
    // One clip for each pair across a seam, in a row in front of the plate, each the piece's that owns the seam.
    const built = { ...binShape(plate()), width: 4.3, height: 10, hole: true };
    const clips = gridfinityPlatePieceClips(pieces, split, box, built, 3.2, "Gridfinity clip", ids("clip"));
    expect(clips.map((clip) => clip.gridfinityClipOf)).toEqual([...Array(4).fill("piece1"), ...Array(9).fill("piece3"), ...Array(5).fill("piece4")]);
    expect(clips.map(({ name, color, hole, rotationX, z }) => ({ name, color, hole, rotationX, z }))).toEqual(clips.map(() => ({ name: "Gridfinity clip", color: "#123456", hole: false, rotationX: 90, z: 197 })));
    expect(gridfinityClipCount(pieces[2])).toBe(clips.filter((clip) => clip.gridfinityClipOf === "piece3").length);
    // The plate's clips and keys from before give way; another plate's stay.
    const scene = [shape, { ...built, id: "oldClip", gridfinityClipOf: shape.id }, { ...key, id: "oldKey", gridfinityKeyOf: shape.id }, { ...built, id: "kept", gridfinityClipOf: "other" }];
    expect(gridfinitySceneWithPieces(scene, shape.id, pieces, [], clips).map((s) => s.id)).toEqual(["piece1", "piece2", "piece3", "piece4", "kept", ...clips.map((clip) => clip.id)]);
    // With Swallowtail on as well the pieces keep it and its pockets, and the clips lie behind the keys' row.
    const both = gridfinityPlatePieces({ ...shape, gridfinitySwallowtail: true }, split, "Gridfinity", ids("piece"), repaint(shape));
    expect(both.map((piece) => piece.gridfinitySwallowtail)).toEqual([true, true, true, true]);
    expect(both.flatMap((piece) => gridfinityPlan(piece).pockets)).toHaveLength(36);
    expect(gridfinityPlatePieceClips(both, split, box, built, 3.2, "Gridfinity clip", ids("clip"))[0].z).toBe(211);
  });

  it("keeps the paint on the cells it lay on", () => {
    // 4 x 1 units, 168 x 42 mm, a red circle 20 mm across on the top at the far left, on a bed of 100 mm: two plates of 84.
    const painted = plateShape({ width: 168, depth: 42, paint: [{ mode: "circle", color: "#ff0000", size: [168, 5, 42], point: [-80, 5, 0], normal: [0, 1, 0], diameter: 20 }] });
    const redAcross = (shape: WorkplaneShape) => {
      const mesh = paintedWorldMesh(shape);
      if (!mesh) return null;
      const xs = mesh.mesh.faces.filter((_, face) => mesh.faceColors[face] === "#ff0000").flatMap((corners) => corners.map((corner) => mesh.mesh.vertices[corner][0]));
      return [Math.min(...xs), Math.max(...xs)].map((x) => Number(x.toFixed(3)));
    };
    const [left, right] = piecesOf(painted, { width: 100, depth: 100 });
    // The circle meets the top of the plate's rim at its far left, 84 to 81.85 mm left of its middle.
    expect(redAcross(painted)).toEqual([-84, -81.85]);
    expect(redAcross(left)).toEqual(redAcross(painted));
    expect(redAcross(right)).toBeNull();
  });

  it("staggers the seams in depth of every other column, so no four pieces meet at a point, with as many pieces where it can", () => {
    // 6 x 6 units on a bed of 180 mm: 2 x 2 pieces of 3 x 3 meet at the middle. Staggered, the right column is cut 2 + 4
    // (84 and 168 mm; 1 + 5 would be 210): its seam one cell from the left column's, and still 4 pieces.
    const square = gridfinityPlateSplit(plateShape({ width: 252, depth: 252 }), a1Mini, true)!;
    // Numbered as a straight split's, from the back and then from the left.
    expect(square.map(({ count, x, z, keys }) => ({ count, x, z, keys }))).toEqual([
      { count: { x: 3, z: 2 }, x: 63, z: -84, keys: 0 },
      { count: { x: 3, z: 3 }, x: -63, z: -63, keys: 3 },
      { count: { x: 3, z: 4 }, x: 63, z: 42, keys: 3 },
      { count: { x: 3, z: 3 }, x: -63, z: 63, keys: 6 },
    ]);
    expect(square.map((piece) => piece.seams)).toEqual([["front", "left"], ["front", "right"], ["back", "left"], ["back", "right"]]);
  });

  it("keeps a drawer of 400 x 500 mm at 6 pieces and 29 keys, the right column cut 2 + 4 + 5", () => {
    // Joepic9's drawer (Discussion #2242), 400 x 500 mm: 9 x 11 units with 10.75 mm of padding left and right and 18.75 at the back
    // and front, on a bed of 256 mm. Fewest pieces: 5 + 4 cells across, 4 + 4 + 3 in depth, two crossings. Staggered, the
    // right column is cut 2 + 4 + 5 (102.75, 168 and 228.75 mm): its seams two cells from the left column's at 4 and 8,
    // where 1 + 5 + 5 would put a seam one cell from the plate's back, a strip of 60.75 mm. Still 6 pieces, and 11 + 2 x 5 + 2 x 4 = 29 keys as before.
    const drawer = plateShape({ width: 399.5, depth: 499.5, gridfinityPaddingLeft: 10.75, gridfinityPaddingRight: 10.75, gridfinityPaddingBack: 18.75, gridfinityPaddingFront: 18.75 });
    const bed = { width: 256, depth: 256 };
    expect(gridfinityPlateSplit(drawer, bed)!.map((piece) => piece.count)).toEqual([{ x: 5, z: 4 }, { x: 4, z: 4 }, { x: 5, z: 4 }, { x: 4, z: 4 }, { x: 5, z: 3 }, { x: 4, z: 3 }]);
    const staggered = gridfinityPlateSplit(drawer, bed, true)!;
    expect(staggered.map(({ count, x, z, padding }) => ({ count, x, z, padding }))).toEqual([
      { count: { x: 4, z: 2 }, x: 110.375, z: -198.375, padding: { back: 18.75, front: 0, left: 0, right: 10.75 } },
      { count: { x: 5, z: 4 }, x: -89.375, z: -156.375, padding: { back: 18.75, front: 0, left: 10.75, right: 0 } },
      { count: { x: 4, z: 4 }, x: 110.375, z: -63, padding: { back: 0, front: 0, left: 0, right: 10.75 } },
      { count: { x: 5, z: 4 }, x: -89.375, z: 21, padding: { back: 0, front: 0, left: 10.75, right: 0 } },
      { count: { x: 4, z: 5 }, x: 110.375, z: 135.375, padding: { back: 0, front: 18.75, left: 0, right: 10.75 } },
      { count: { x: 5, z: 3 }, x: -89.375, z: 177.375, padding: { back: 0, front: 18.75, left: 10.75, right: 0 } },
    ]);
    expect(staggered.reduce((sum, piece) => sum + piece.keys, 0)).toBe(29);
    // Every piece fits the bed, and every cell of the plate is on exactly one piece.
    const pieces = gridfinityPlatePieces(drawer, staggered, "Gridfinity", ids("piece"), repaint(drawer));
    pieces.forEach((piece) => expect(Math.max(piece.width, piece.depth)).toBeLessThanOrEqual(256));
    const cells = (s: WorkplaneShape) => world(s, gridfinityPlan(s).cells);
    expect(pieces.flatMap(cells).sort()).toEqual(cells(drawer).sort());
  });

  it("meets every pocket of a staggered split with one across its seam, and lays out a key for each pair", () => {
    // 6 x 6 units with Swallowtail on a bed of 180 mm: 6 cells along the seam across, 3 along each column's seam in depth,
    // at different places: 12 pairs of pockets, 12 keys, and the 24 pockets of the outer sides, which have no padding,
    // each on its own.
    const shape = plateShape({ width: 252, depth: 252, gridfinitySwallowtail: true, height: 7.4 });
    const split = gridfinityPlateSplit(shape, a1Mini, true)!;
    const pieces = gridfinityPlatePieces(shape, split, "Gridfinity", ids("piece"), repaint(shape));
    const pockets = pieces.flatMap((piece) => world(piece, gridfinityPlan(piece).pockets));
    const times = [...new Set(pockets)].map((at) => pockets.filter((p) => p === at).length).sort();
    expect(times).toEqual([...Array(24).fill(1), ...Array(12).fill(2)]);
    expect(gridfinityPlatePieceKeys(pieces, split, { minX: -126, maxZ: 126, minY: 0 }, key, 10, "Swallowtail key", ids("key"))).toHaveLength(12);
  });

  it("offers staggered seams only where pieces would meet at a crossing and the columns can take turns", () => {
    // One column or one row of pieces: no crossing to avoid.
    expect(gridfinityPlateSplit(plateShape({ width: 336, depth: 210 }), { width: 256, depth: 256 })).toHaveLength(2);
    expect(gridfinityPlateSplit(plateShape({ width: 336, depth: 210 }), { width: 256, depth: 256 }, true)).toBeNull();
    // Rows of single cells: every seam in depth is taken, so the other column has nowhere to put its own.
    const singles = plateShape({ width: 126, depth: 208, gridfinityPaddingBack: 41, gridfinityPaddingFront: 41 });
    expect(gridfinityPlateSplit(singles, { width: 90, depth: 90 })!.map((piece) => piece.count)).toEqual([{ x: 2, z: 1 }, { x: 1, z: 1 }, { x: 2, z: 1 }, { x: 1, z: 1 }, { x: 2, z: 1 }, { x: 1, z: 1 }]);
    expect(gridfinityPlateSplit(singles, { width: 90, depth: 90 }, true)).toBeNull();
    // Swallowtail with Corner pockets only, also with the GridFlock puzzle or clip notches: some of its pockets would face none.
    const corners = { gridfinitySwallowtail: true, gridfinitySwallowtailCorners: true, height: 7.4 };
    expect(gridfinityPlateSplit(plateShape({ width: 252, depth: 252, ...corners }), a1Mini, true)).toBeNull();
    expect(gridfinityPlateSplit(plateShape({ width: 252, depth: 252, ...corners, gridfinityPuzzle: true }), a1Mini, true)).toBeNull();
    expect(gridfinityPlateSplit(plateShape({ width: 252, depth: 252, ...corners, gridfinityClipNotches: true }), a1Mini, true)).toBeNull();
  });

  it("measures each column against its own width on a round bed, so a narrower column keeps as many pieces", () => {
    // 5 x 6 units on a round bed of 200 mm: 3 + 2 cells across, 3 + 3 in depth. The right column, 84 mm wide, takes 2 + 4
    // (84 x 168 mm reaches 92.6 mm from the middle of the bed with its rounded corners; the left column's 126 x 168 would reach 103.4).
    const split = gridfinityPlateSplit(plateShape({ width: 210, depth: 252 }), { width: 200, depth: 200, round: true }, true)!;
    expect(split.map((piece) => piece.count)).toEqual([{ x: 2, z: 2 }, { x: 3, z: 3 }, { x: 2, z: 4 }, { x: 3, z: 3 }]);
  });

  it("measures a puzzle piece on a round bed with its corners squared by the puzzle (Antigravity, PR #2412)", () => {
    // The puzzle squares every corner beside a seam, so a piece reaches the bed further than its rounded corner would. 6 x 10 units on the
    // RostockMAX v4 (280 mm round) took 3 x 6 pieces that overhung it by 0.6 mm; the straight split of 6 x 11 by 1.3 mm.
    const rostock = printerPresetById("seemecnc-rostockmax-v4")!;
    const flsun = printerPresetById("flsun-s1")!;
    for (const [bed, x, z] of [[rostock, 6, 10], [rostock, 6, 11], [flsun, 7, 11]] as const) {
      const shape = plateShape({ width: x * 42, depth: z * 42, gridfinityPuzzle: true, gridfinityPaddingBack: 0, gridfinityPaddingFront: 0, gridfinityPaddingLeft: 0, gridfinityPaddingRight: 0 });
      for (const staggered of [false, true]) {
        const split = gridfinityPlateSplit(shape, bed, staggered);
        if (!split) continue;
        for (const piece of gridfinityPlatePieces(shape, split, "Gridfinity", ids("piece"), repaint(shape))) {
          const alone = { ...piece, x: 0, z: 0 };
          expect(bedOverhangs([alone], bed.width, bed.depth, undefined, bed.round).length > 0 && bedOverhangs([{ ...alone, rotation: 90 }], bed.width, bed.depth, undefined, bed.round).length > 0, `${bed.model} ${x} x ${z} ${staggered}`).toBe(false);
        }
      }
    }
  });

  it("turns every piece a quarter where only that way the other column keeps as many pieces, and keeps a strip one cell deep off the plate's edge", () => {
    // 6 x 8 units with 20 mm of padding on the CORE One (250 x 220 mm): 2 x 2 pieces of 3 x 4, 146 x 188 mm. As they lie the
    // right column would need 2 + 4 + 2; turned a quarter it takes 3 + 5, 146 x 230 mm, still 4 pieces.
    const turned = gridfinityPlateSplit(padded({ width: 292, depth: 376 }), coreOne, true)!;
    expect(turned.map(({ count, x }) => ({ count, x }))).toEqual([{ count: { x: 3, z: 3 }, x: 73 }, { count: { x: 3, z: 4 }, x: -73 }, { count: { x: 3, z: 5 }, x: 73 }, { count: { x: 3, z: 4 }, x: -73 }]);
    // 6 x 6 units likewise: 1 + 5 would put its seam two cells from the left column's, but leave a strip of 62 mm at the
    // back; 2 + 4 keeps it two cells off the plate's edge and one from the seam.
    const square = gridfinityPlateSplit(padded({ width: 292, depth: 292 }), coreOne, true)!;
    expect(square.map((piece) => piece.count)).toEqual([{ x: 3, z: 2 }, { x: 3, z: 3 }, { x: 3, z: 4 }, { x: 3, z: 3 }]);
  });

  it("cuts a column into one piece more where as many would not fit, the middle one with seams at its back and front", () => {
    // 10 x 8 units with 20 mm of padding on the CORE One: 2 x 2 pieces of 5 x 4. Staggered, the right column cannot be
    // cut in two without a seam on the left column's or a piece too deep for the bed, so it takes 2 + 4 + 2: 5 pieces,
    // the middle one with seams at its back and front, and 8 + 5 + 2 x 5 = 23 keys.
    const split = gridfinityPlateSplit(padded(), coreOne, true)!;
    expect(split.map(({ count, x, z, keys, seams }) => ({ count, x, z, keys, seams }))).toEqual([
      { count: { x: 5, z: 2 }, x: 115, z: -136, keys: 0, seams: ["front", "left"] },
      { count: { x: 5, z: 4 }, x: -115, z: -94, keys: 4, seams: ["front", "right"] },
      { count: { x: 5, z: 4 }, x: 115, z: 0, keys: 5, seams: ["back", "front", "left"] },
      { count: { x: 5, z: 4 }, x: -115, z: 94, keys: 9, seams: ["back", "right"] },
      { count: { x: 5, z: 2 }, x: 115, z: 136, keys: 5, seams: ["back", "left"] },
    ]);
  });

  it("refuses the MCP's split before anything changes, with keys, on a locked plate or one that has no split", () => {
    const shape = padded();
    const split = { gridfinitySplit: true };
    expect(() => mcpGridfinitySplitCheck(shape, split, coreOne)).not.toThrow();
    expect(() => mcpGridfinitySplitCheck({ ...shape, kind: "box" }, {}, null)).not.toThrow();
    expect(() => mcpGridfinitySplitCheck(shape, { ...split, gridfinityKeys: true }, coreOne)).toThrow(MCP_GRIDFINITY_SPLIT_ALONE);
    expect(() => mcpGridfinitySplitCheck({ ...shape, gridfinityClipNotches: true }, { ...split, gridfinityClips: true }, coreOne)).toThrow(MCP_GRIDFINITY_SPLIT_ALONE);
    expect(() => mcpGridfinitySplitCheck({ ...shape, locked: true }, split, coreOne)).toThrow(MCP_GRIDFINITY_SPLIT_ALONE);
    expect(() => mcpGridfinitySplitCheck({ ...shape, shapeLocked: true }, split, coreOne)).toThrow(MCP_GRIDFINITY_SPLIT_ALONE);
    // Keys asked for on a plate that has no split: the refusal of keys with a split comes first.
    expect(() => mcpGridfinitySplitCheck(shape, { ...split, gridfinityKeys: true }, null)).toThrow(MCP_GRIDFINITY_SPLIT_ALONE);
    expect(() => mcpGridfinitySplitCheck(shape, split, null)).toThrow(MCP_GRIDFINITY_SPLIT_NEEDS);
    expect(() => mcpGridfinitySplitCheck(shape, split, { width: 500, depth: 500 })).toThrow(MCP_GRIDFINITY_SPLIT_NEEDS);
    expect(() => mcpGridfinitySplitCheck({ ...shape, hole: true }, split, coreOne)).toThrow(MCP_GRIDFINITY_SPLIT_NEEDS);
  });

  it("refuses the MCP's staggered seams before anything changes, without the split or where they cannot be staggered", () => {
    const staggered = { gridfinitySplit: true, gridfinitySplitStaggered: true };
    expect(() => mcpGridfinitySplitCheck(padded(), staggered, coreOne)).not.toThrow();
    expect(() => mcpGridfinitySplitCheck(padded(), { gridfinitySplitStaggered: true }, coreOne)).toThrow(MCP_GRIDFINITY_SPLIT_STAGGERED_NEEDS);
    expect(() => mcpGridfinitySplitCheck(padded({ gridfinitySwallowtail: true, gridfinitySwallowtailCorners: true, height: 7.4 }), staggered, coreOne)).toThrow(MCP_GRIDFINITY_SPLIT_STAGGERED_NEEDS);
  });
});

describe("gridfinity clip notches", () => {
  let runtime: ManifoldToplevel;

  beforeAll(async () => {
    runtime = await manifoldModule();
    runtime.setup();
  });

  const notched = (fields: Record<string, unknown> = {}) => plate({ gridfinityClipNotches: true, ...fields });
  const sides = (fields: Record<string, unknown> = {}) => gridfinityPlan(notched(fields)).clips.map((p) => `${p.side} ${p.x} ${p.z}`).sort();
  const volume = (triangles: V[][]) => triangles.reduce((sum, [a, b, c]) => sum + (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6, 0);

  it("has a notch at the middle of each cell along every side without padding, and keeps the plate's box", () => {
    expect(gridfinityPlan(plate()).clips).toHaveLength(0);
    expect(sides()).toEqual(["back -21 -21", "back 21 -21", "front -21 21", "front 21 21", "left -42 0", "right 42 0"]);
    expect(gridfinityPlan(notched()).size).toEqual({ width: 84, depth: 42, height: 5 });
    expect(gridfinityFootprintPatch(notched())).toEqual({ width: 84, depth: 42, height: 5 });
    expect(gridfinityPlan(notched({ width: 94, gridfinityPaddingRight: 10 })).clips.some((clip) => clip.side === "right")).toBe(false);
    expect(gridfinityPlan(notched({ width: 504, depth: 504, gridfinityLargePlate: true })).clips).toHaveLength(48);
    expect(gridfinityPlan({ width: 83.5, depth: 41.5, height: 25.4, gridfinityType: "bin", gridfinityClipNotches: true }).clips).toHaveLength(0);
    const outline = [{ x: -60, z: -30 }, { x: 60, z: -30 }, { x: 60, z: 30 }, { x: -60, z: 30 }];
    expect(gridfinityPlan({ width: 120, depth: 60, height: 5, gridfinityType: "baseplate", gridfinityOutline: outline, gridfinityClipNotches: true }).clips).toHaveLength(0);
  });

  it("cuts each notch to the measures of Gridfinity Extended's wall clip: size 10, tolerance 0.1, a kept wall of 1 x 1.5 mm", () => {
    const right = gridfinityClipCuts({ ...gridfinityPlan(notched({ width: 42 })), clips: [{ side: "right", x: 21, z: 0 }] }, 0.1);
    const box = ({ outline, y0, y1 }: (typeof right)[number]) => [Math.min(...outline.map((p) => p.x)), Math.max(...outline.map((p) => p.x)), Math.min(...outline.map((p) => p.z)), Math.max(...outline.map((p) => p.z)), y0, y1].map((v) => Math.round(v * 1000) / 1000);
    // Behind the kept wall: from 1 mm to 5.1 mm in, 10.2 mm wide, from the clip's seat at 1 mm up through the top.
    expect(box(right[0])).toEqual([15.9, 20, -5.1, 5.1, 1, 5.1]);
    // Over the kept wall, which ends 1.5 mm over the seat, and out past the side.
    expect(box(right[1])).toEqual([19.9, 21.1, -5.1, 5.1, 2.5, 5.1]);
    // On a Swallowtail plate the notches stand on its floor.
    const raised = gridfinityClipCuts(gridfinityPlan(notched({ gridfinitySwallowtail: true })), 0.1);
    expect(raised[0].y0).toBeCloseTo(3.4);
    expect(raised[1].y0).toBeCloseTo(4.9);
    expect(gridfinityPlateCuts(gridfinityPlan(notched({ gridfinitySwallowtail: true })), 0.1)).toHaveLength(4 * 6);
  });

  it("draws the plate less its notches as a closed mesh, the same on every side", () => {
    const plain = volume(gridfinityTriangles(plate({ width: 42 })));
    const one = plain - volume(gridfinityLabelledTriangles(runtime, notched({ width: 52, gridfinityPaddingRight: 10 }))) + 10 * 42 * 5;
    const all = plain - volume(gridfinityLabelledTriangles(runtime, notched({ width: 42 })));
    expect(gridfinityHasPieces(notched())).toBe(true);
    expect(gridfinityHasPieces(plate())).toBe(false);
    // Three notches on the plate padded at its right; each takes the rim's 10.2 mm but for the wall of 1 x 1.5 mm2.
    expect(one / 3).toBeGreaterThan(40);
    expect(one / 3).toBeLessThan(70);
    expect(all).toBeCloseTo((one / 3) * 4, 1);
  });

  it("makes the clip Gridfinity Extended makes for a straight wall: 10 mm of the rim's section with a slot of 2.1 x 1.7 mm", () => {
    // ClipConnector(size = 10, clearance = 0.1, straightWall = true): a block of 10 x 10 x 3.2 mm less the two cells'
    // cavities, which leave the rim 2.15 mm either side of the seam up to 1.79 mm and 0.74 mm at the top (the cavity is
    // cut 0.01 mm low), less the clipped wall's slot, 2 + 0.1 mm wide and 1.6 + 0.1 mm tall.
    expect(gridfinityClipOutline()).toEqual([
      { x: -2.15, z: 0 }, { x: -1.05, z: 0 }, { x: -1.05, z: 1.7 }, { x: 1.05, z: 1.7 }, { x: 1.05, z: 0 }, { x: 2.15, z: 0 },
      { x: 2.15, z: 1.79 }, { x: 0.74, z: 3.2 }, { x: -0.74, z: 3.2 }, { x: -2.15, z: 1.79 },
    ]);
    expect(GRIDFINITY_CLIP_LENGTH).toBe(10);
    expect(GRIDFINITY_CLIP_HEIGHT).toBe(3.2);
    const profile = gridfinityClipProfile();
    expect(profile.points).toHaveLength(10);
    expect(profile.segments.every((segment) => segment.kind === "line")).toBe(true);
    // In the sketch the clip's top is towards -z, which the turn onto its feet brings up.
    expect(Math.min(...profile.points.map((point) => point.z))).toBe(-3.2);
  });

  it("lays out as many clips as the plate is set to, none unless it is, on their feet in a row in front of it", () => {
    const count = (fields: Record<string, unknown>) => gridfinityClipCount({ kind: "gridfinity", ...notched(fields) });
    expect(count({})).toBe(0);
    expect(count({ gridfinityClipCount: 6 })).toBe(6);
    expect(count({ gridfinityClipCount: 2.6 })).toBe(3);
    expect(count({ gridfinityClipCount: 0 })).toBe(0);
    expect(count({ gridfinityClipCount: 1000 })).toBe(100);
    expect(count({ gridfinityClipNotches: false, gridfinityClipCount: 4 })).toBe(0);
    expect(gridfinityClipCount({ kind: "box", ...notched() })).toBe(0);
    // The built section is 4.3 wide, 3.2 deep and 10 tall; turned onto its feet about its middle it is 10 deep and 3.2 tall.
    const built = { ...binShape(plate()), width: 4.3, height: 10, hole: true };
    const ids = ["c1", "c2", "c3"];
    const made = gridfinityClips({ id: "a", color: "#123456" }, { minX: -42, maxZ: 21, minY: 2 }, built, 3.2, 3, "Gridfinity clip", () => ids.shift()!);
    expect(made.map(({ id, name, gridfinityClipOf, color, hole, rotationX, x, z, elevation }) => ({ id, name, gridfinityClipOf, color, hole, rotationX, x: Math.round(x * 100) / 100, z, elevation: Math.round(elevation * 100) / 100 })))
      .toEqual([-39.85, -31.55, -23.25].map((x, k) => ({ id: `c${k + 1}`, name: "Gridfinity clip", gridfinityClipOf: "a", color: "#123456", hole: false, rotationX: 90, x, z: 30, elevation: -1.4 })));
    // Behind a Swallowtail plate's keys, which keep the first row.
    expect(gridfinityClips({ id: "a", color: "#123456", gridfinitySwallowtail: true }, { minX: -42, maxZ: 21, minY: 2 }, built, 3.2, 1, "Gridfinity clip", () => "c")[0].z).toBe(44);
    // Laid out again, a plate's clips replace the ones laid out for it before, and leave its keys and another plate's clips.
    const part = (id: string, fields: Record<string, unknown>) => ({ ...binShape(plate()), id, ...fields });
    const scene = [binShape(plate()), part("old", { gridfinityClipOf: "a" }), part("other", { gridfinityClipOf: "b" }), part("key", { gridfinityKeyOf: "a" })];
    expect(gridfinitySceneWithClips(scene, "a", [part("new", { gridfinityClipOf: "a" })]).map((shape) => shape.id)).toEqual([scene[0].id, "other", "key", "new"]);
  });

  it("is kept with the shape: compared, signed, sent to the kernel and saved", async () => {
    const shape = canonicalizeShape(binShape(notched({ gridfinityClipCount: 6 })));
    expect(shape).toMatchObject({ height: 5, gridfinityClipNotches: true, gridfinityClipCount: 6 });
    expect(workplaneShapesEqual(shape, { ...shape, gridfinityClipCount: 2 })).toBe(false);
    expect(workplaneShapesEqual(shape, { ...shape, gridfinityClipOf: "a" })).toBe(false);
    expect(workplaneShapesEqual(shape, { ...shape, gridfinityClipNotches: false })).toBe(false);
    expect(shapeGeometrySignature(shape)).not.toBe(shapeGeometrySignature({ ...shape, gridfinityClipNotches: false }));
    // Drawn as the plain plate until Manifold is there, the plate is drawn again when it is: its keys hold that revision.
    rememberManifoldRuntime(runtime);
    expect(shapeGeometrySignature(shape)).toMatch(/"labelKernel":[1-9]/);
    expect(tapeShapeTopologyText(shape)).toMatch(/"labelKernel":[1-9]/);
    expect(shapeGeometrySignature({ ...shape, gridfinityClipNotches: false })).toMatch(/"labelKernel":[1-9]/) // every Gridfinity shape waits for Manifold (Antigravity round 33);
    expect(cadModifierGridfinityForShape(shape)).toMatchObject({ gridfinityClipNotches: true, height: 5 });
    expect(sceneShape(shape)).toMatchObject({ gridfinityClipNotches: true });
    expect(mcpShapeSummary(shape)).toMatchObject({ settings: { gridfinityClipNotches: true } });
    expect(normalizeShapeCustomizations({ gridfinity: { gridfinityClipNotches: true } }, {})).toMatchObject({ gridfinity: { gridfinityClipNotches: true } });
    expect(shapeDefaultsFromShape(shape)).toMatchObject({ gridfinityClipNotches: true });
    const save = (shapes: WorkplaneShape[]) => exportLylProject({ projectId: "clips", projectName: "Clips", createdAt: 1, modifiedAt: 2, shapes, history: [editorHistoryEntry(shapes, [])], historyIndex: 0, assets: [], workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0 });
    const loaded = (await importLylProject(await save([shape]))).shapes[0];
    expect(loaded).toMatchObject({ height: 5, gridfinityClipNotches: true, gridfinityClipCount: 6 });
    await expect(importLylProject(await save([{ ...shape, gridfinityClipNotches: "yes" } as unknown as WorkplaneShape]))).rejects.toThrow("gridfinityClipNotches must");
  });
});

describe("gridfinity half cells in a baseplate's padding (Discussion #2078)", { timeout: 60_000 }, () => {
  let runtime: ManifoldToplevel;

  beforeAll(async () => {
    runtime = await manifoldModule();
    runtime.setup();
  });

  /** A baseplate of x by z units with these paddings and half cells switched on. */
  const halved = (x: number, z: number, back: number, front: number, left: number, right: number, fields: Record<string, unknown> = {}) => plate({ width: Math.round((x * 42 + left + right) * 100) / 100, depth: Math.round((z * 42 + back + front) * 100) / 100, gridfinityPaddingBack: back, gridfinityPaddingFront: front, gridfinityPaddingLeft: left, gridfinityPaddingRight: right, gridfinityHalfCells: true, ...fields });
  const places = (shape: ReturnType<typeof plate>) => gridfinityPlan(shape).halfCells.map(({ x, z }) => `${Number(x.toFixed(9))} ${Number(z.toFixed(9))}`).sort();
  /** A half socket's void, from its section integrated with true arcs: the steps of a whole one, set in from a 21 mm cell. */
  const HALF_SOCKET = 1506.94;

  it("puts a row of 21 mm cells against the grid on each side with 21 mm of padding or more, the rest solid outside it", () => {
    // 2 x 1 units, 25 mm at the back: the grid lies 12.5 mm towards the front, from z = -8.5 to 33.5, and the row's
    // middles are 10.5 mm behind it, at z = -19, at every 21 mm across the grid; 4 mm stay solid behind the row.
    expect(places(halved(2, 1, 25, 0, 0, 0))).toEqual(["-10.5 -19", "-31.5 -19", "10.5 -19", "31.5 -19"]);
    // Exactly 21 mm: the row reaches the plate's side. 20.99 mm: no row.
    expect(places(halved(2, 1, 21, 0, 0, 0))).toEqual(["-10.5 -21", "-31.5 -21", "10.5 -21", "31.5 -21"]);
    expect(places(halved(2, 1, 20.99, 0, 0, 0))).toEqual([]);
    // 25 at the back and 30 on the left: the grid runs from x = -27 to 57; four cells along the back, two along the left
    // and one in the corner where the two rows meet.
    expect(places(halved(2, 1, 25, 0, 30, 0))).toEqual(["-16.5 -19", "-37.5 -19", "-37.5 2", "-37.5 23", "25.5 -19", "4.5 -19", "46.5 -19"]);
    // A side of one unit takes two cells; 41 mm on every side gives a row on each and a cell in every corner.
    expect(places(halved(1, 1, 21, 21, 21, 21))).toHaveLength(12);
    expect(places(halved(2, 1, 41, 41, 41, 41))).toHaveLength(16);
  });

  it("leaves the plate's box, cells, pockets and notches as they were, and has no half cells unless switched on", () => {
    const on = halved(2, 1, 25, 0, 30, 0, { gridfinitySwallowtail: true, gridfinityClipNotches: true });
    const off = { ...on, gridfinityHalfCells: false };
    const { halfCells: _on, ...planOn } = gridfinityPlan(on);
    const { halfCells: _off, ...planOff } = gridfinityPlan(off);
    expect(planOn).toStrictEqual(planOff);
    expect(gridfinityFootprintPatch(on)).toEqual(gridfinityFootprintPatch(off));
    expect(gridfinityPlan(off).halfCells).toEqual([]);
    expect(gridfinityPlan({ ...on, gridfinityHalfCells: undefined }).halfCells).toEqual([]);
    expect(gridfinityPlan(bin({ gridfinityHalfCells: true, gridfinityPaddingBack: 30 })).halfCells).toEqual([]);
    const outline = [{ x: -60, z: -40 }, { x: 60, z: -40 }, { x: 60, z: 40 }, { x: -60, z: 40 }];
    expect(gridfinityPlan(plate({ width: 120, depth: 80, gridfinityOutline: outline, gridfinityHalfCells: true, gridfinityPaddingBack: 30 })).halfCells).toEqual([]);
    // A plate with half cells and nothing else is drawn by Manifold too.
    expect(gridfinityHasPieces(halved(2, 1, 25, 0, 0, 0))).toBe(true);
    expect(gridfinityHasPieces(halved(2, 1, 20, 0, 0, 0))).toBe(false);
  });

  it("keeps Corner pockets only to the corners of the sides without padding, and the half cells as they were", () => {
    // 4 x 3 units, 25 mm at the back: the grid lies 12.5 mm towards the front, its rows at z = -29.5, 12.5 and 54.5; the
    // padded back has a row of 8 half cells and no pockets.
    const shape = halved(4, 3, 25, 0, 0, 0, { gridfinitySwallowtail: true, gridfinitySwallowtailCorners: true });
    expect(gridfinityPlan(shape).pockets.map((p) => `${p.side} ${p.x} ${p.z}`).sort()).toEqual(["front -63 75.5", "front 63 75.5", "left -84 -29.5", "left -84 54.5", "right 84 -29.5", "right 84 54.5"]);
    expect(places(shape)).toHaveLength(8);
    expect(places(shape)).toEqual(places({ ...shape, gridfinitySwallowtailCorners: undefined }));
  });

  it("puts Swallowtail pockets and clip notches on a side whose half cells reach it, as a plain plate has them", () => {
    // 2 x 1 units, 21 mm at the back: the row reaches the back at z = -31.5, and the pockets stand at the middles of the
    // 42 mm columns, x = -21 and 21, where a plain plate's would, between two half cells each.
    const middles = (shape: ReturnType<typeof plate>, key: "pockets" | "clips") => gridfinityPlan(shape)[key].map((p) => `${p.side} ${p.x} ${p.z}`).sort();
    const reaching = halved(2, 1, 21, 0, 0, 0, { gridfinitySwallowtail: true, gridfinityClipNotches: true });
    const expected = ["back -21 -31.5", "back 21 -31.5", "front -21 31.5", "front 21 31.5", "left -42 10.5", "right 42 10.5"];
    expect(middles(reaching, "pockets")).toEqual(expected);
    expect(middles(reaching, "clips")).toEqual(expected);
    // Every side: 1 x 1 unit with 21 mm all round, 84 mm square, has one of each at the middle of each side, and a key for
    // the back's and the right's.
    const allRound = halved(1, 1, 21, 21, 21, 21, { gridfinitySwallowtail: true, gridfinityClipNotches: true });
    expect(middles(allRound, "pockets")).toEqual(["back 0 -42", "front 0 42", "left -42 0", "right 42 0"]);
    expect(middles(allRound, "clips")).toEqual(["back 0 -42", "front 0 42", "left -42 0", "right 42 0"]);
    expect(gridfinitySwallowtailKeyCount({ kind: "gridfinity", ...allRound })).toBe(2);
    // Without half cells, with padding short of a row or past it (a drawer's edge), the padded side has none, as before.
    for (const shape of [{ ...reaching, gridfinityHalfCells: false }, halved(2, 1, 10, 0, 0, 0, { gridfinitySwallowtail: true, gridfinityClipNotches: true }), halved(2, 1, 21.01, 0, 0, 0, { gridfinitySwallowtail: true, gridfinityClipNotches: true })]) {
      expect(middles(shape, "pockets").filter((entry) => entry.startsWith("back")), JSON.stringify(shape)).toEqual([]);
      expect(middles(shape, "clips").filter((entry) => entry.startsWith("back")), JSON.stringify(shape)).toEqual([]);
    }
    // No pocket at a corner half cell beyond the grid: 21 mm at the back and on the left, the back's pockets stay at the
    // two columns, x = -10.5 and 31.5, and the left's at the one row.
    expect(middles(halved(2, 1, 21, 0, 21, 0, { gridfinitySwallowtail: true }), "pockets").filter((entry) => !entry.startsWith("front") && !entry.startsWith("right"))).toEqual(["back -10.5 -31.5", "back 31.5 -31.5", "left -52.5 10.5"]);
    // Corner pockets only: the first and last column of a long side with half cells.
    expect(middles(halved(4, 3, 21, 0, 0, 0, { gridfinitySwallowtail: true, gridfinitySwallowtailCorners: true }), "pockets").filter((entry) => entry.startsWith("back"))).toEqual(["back -63 -73.5", "back 63 -73.5"]);
  });

  it("cuts the pockets and notches of a side with half cells into one closed body", () => {
    for (const fields of [{ gridfinitySwallowtail: true }, { gridfinityClipNotches: true }]) {
      const [reaching, , deeper] = [halved(2, 1, 21, 0, 0, 0, fields), halved(1, 1, 21, 21, 21, 21, fields), halved(2, 1, 21.01, 0, 0, 0, fields)].map((shape) => {
        const context = JSON.stringify(shape);
        const triangles = gridfinityLabelledTriangles(runtime, shape) as V[][];
        expect(edgeProblems(triangles), context).toBe(0);
        expect(components(triangles), context).toBe(1);
        return signedVolume(triangles);
      });
      // Each of the back's two cuts takes about 100 mm³ (a pocket 111, a notch 100) against the same plate 0.01 mm deeper
      // at the back, whose side keeps none; the 0.01 mm adds at most 7 mm³. A cut that failed and fell back would not.
      expect((deeper - reaching) / 2, JSON.stringify(fields)).toBeGreaterThan(90);
    }
  });

  it("is left alone by the drawer fit, whose even split gives a row once the padding is moved to one side", () => {
    const fitted = { ...halved(5, 1, 0, 0, 0, 0), ...gridfinityDrawerPatch(halved(5, 1, 0, 0, 0, 0), "x", 250) };
    expect(fitted).toMatchObject({ gridfinityPaddingLeft: 19.75, gridfinityPaddingRight: 19.75, width: 249.5 });
    expect(gridfinityPlan(fitted).halfCells).toEqual([]);
    const left = { ...fitted, ...gridfinityPaddingToSidePatch(fitted, "left") };
    expect(left).toMatchObject({ gridfinityPaddingLeft: 39.5, gridfinityPaddingRight: 0, width: 249.5 });
    expect(gridfinityPlan(left).halfCells).toHaveLength(2);
    // A drawer wider than six units leaves more than 42 mm over: 23.75 mm on each side, and a row on both.
    const wide = { ...halved(6, 1, 0, 0, 0, 0), ...gridfinityDrawerPatch(halved(6, 1, 0, 0, 0, 0), "x", 300) };
    expect(wide).toMatchObject({ gridfinityPaddingLeft: 23.75, gridfinityPaddingRight: 23.75 });
    expect(gridfinityPlan(wide).halfCells).toHaveLength(4);
  });

  it("cuts a half socket into the padding for each, closed and in one piece, on a floor, beside notches and in corners", () => {
    for (const [shape, cells] of [
      [halved(2, 1, 21, 0, 0, 0), 4],
      [halved(2, 1, 21.01, 0, 0, 0), 4],
      [halved(2, 1, 23.37, 0.01, 21.01, 0), 7],
      [halved(2, 1, 25, 0, 30, 0), 7],
      [halved(1, 1, 21, 21, 21, 21), 12],
      [halved(2, 1, 41, 41, 41, 41), 16],
      [halved(2, 1, 21, 0, 21, 0, { gridfinityCornerRadius: 0 }), 7],
      [halved(2, 1, 25, 0, 0, 0, { gridfinitySwallowtail: true }), 4],
      [halved(2, 1, 25, 0, 0, 0, { gridfinityClipNotches: true }), 4],
    ] as const) {
      const context = JSON.stringify(shape);
      const triangles = gridfinityLabelledTriangles(runtime, shape) as V[][];
      expect(gridfinityPlan(shape).halfCells, context).toHaveLength(cells);
      expect(edgeProblems(triangles), context).toBe(0);
      expect(components(triangles), context).toBe(1);
      // Against the same plate without them: each takes its socket out and nothing more, also on a Swallowtail floor, so a
      // cut that failed and fell back to the plain plate cannot pass.
      const without = signedVolume(gridfinityLabelledTriangles(runtime, { ...shape, gridfinityHalfCells: false }) as V[][]);
      expect((without - signedVolume(triangles)) / (cells * HALF_SOCKET), context).toBeCloseTo(1, 2);
    }
  });

  it("leaves 0.25 mm between a half socket's side and the foot of a half-size bin resting 0.25 mm up in it", () => {
    // The right half cell's middle is at x = 31.5, z = -21 on a plate of 2 x 1 units with 21 mm at the back; both are
    // cut 0.5 mm off their middle, along their straight sides.
    const triangles = gridfinityLabelledTriangles(runtime, halved(2, 1, 21, 0, 0, 0)) as V[][];
    const plateWall = (y: number) => crossings(triangles, y, -20.5).filter((x) => x > 21 && x < 42)[1] - 31.5;
    const binWall = (y: number) => crossings(gridfinityTriangles(bin({ gridfinityHalfGrid: true, width: 20.5, depth: 20.5 })), y)[1];
    // Manifold keeps its points in single precision: within 0.0001 mm.
    for (const y of [0.75, 2, 4]) expect(plateWall(y) - binWall(y - 0.25)).toBeCloseTo(0.25, 4);
  });

  it("gives split pieces half cells on their outer sides only, and keeps the switch on each", () => {
    // 7 units and 25 mm on the left on a bed of 256 mm: 3 units with the padding (151 mm) and 4 without (168 mm).
    const shape = binShape(halved(7, 1, 0, 0, 25, 0, { gridfinityLargePlate: true }));
    const split = gridfinityPlateSplit(shape, { width: 256, depth: 256 })!;
    let n = 0;
    const pieces = gridfinityPlatePieces(shape, split, "Gridfinity", () => `piece${(n += 1)}`, () => []);
    expect(pieces.map((piece) => [piece.width, piece.gridfinityHalfCells, gridfinityPlan(piece).halfCells.length])).toEqual([[151, true, 2], [168, true, 0]]);
    // Joined by keys, the pieces stand on Swallowtail's floor, and so do their half sockets.
    const floor = gridfinityLabelledTriangles(runtime, pieces[0]) as V[][];
    expect(edgeProblems(floor)).toBe(0);
    expect((signedVolume(gridfinityLabelledTriangles(runtime, { ...pieces[0], gridfinityHalfCells: false }) as V[][]) - signedVolume(floor)) / (2 * HALF_SOCKET)).toBeCloseTo(1, 2);
  });

  it("is kept with the shape: compared, signed, sent to the kernel and saved, and off unless set", async () => {
    const shape = canonicalizeShape(binShape(halved(2, 1, 25, 0, 0, 0)));
    expect(shape).toMatchObject({ width: 84, depth: 67, gridfinityHalfCells: true });
    expect(workplaneShapesEqual(shape, { ...shape, gridfinityHalfCells: false })).toBe(false);
    expect(shapeGeometrySignature(shape)).not.toBe(shapeGeometrySignature({ ...shape, gridfinityHalfCells: false }));
    expect(tapeShapeTopologyKey(shape)).not.toBe(tapeShapeTopologyKey({ ...shape, gridfinityHalfCells: false }));
    rememberManifoldRuntime(runtime);
    expect(cadModifierGridfinityForShape(shape)).toMatchObject({ gridfinityHalfCells: true, width: 84, depth: 67 });
    // The mesh that booleans and exports use has the four half sockets too.
    const mesh = (fields: WorkplaneShape) => {
      const { vertices, faces } = meshForShape(fields);
      return signedVolume(faces.map((face) => face.map((i) => vertices[i]) as V[]));
    };
    expect((mesh({ ...shape, gridfinityHalfCells: false }) - mesh(shape)) / (4 * HALF_SOCKET)).toBeCloseTo(1, 2);
    // Drawn as the plain plate until Manifold is there, the plate is drawn again when it is: its key holds that revision.
    expect(shapeGeometrySignature(shape)).toMatch(/"labelKernel":\d+/);
    expect(tapeShapeTopologyText(shape)).toMatch(/"labelKernel":\d+/);
    expect(shapeGeometrySignature({ ...shape, gridfinityHalfCells: false })).toMatch(/"labelKernel":[1-9]/) // every Gridfinity shape waits for Manifold (Antigravity round 33);
    // The viewport draws the half sockets as well.
    const drawn = (fields: WorkplaneShape) => {
      let volume = 0;
      createShapeObject(fields, false, undefined, false).traverse((node) => {
        if (!(node instanceof THREE.Mesh) || !node.visible) return;
        const geometry = node.geometry as THREE.BufferGeometry;
        const position = geometry.getAttribute("position");
        const index = geometry.getIndex();
        const at = (k: number): V => [position.getX(k), position.getY(k), position.getZ(k)];
        const count = index ? index.count : position.count;
        volume += signedVolume(Array.from({ length: count / 3 }, (_, t) => [0, 1, 2].map((k) => at(index ? index.getX(3 * t + k) : 3 * t + k))));
      });
      return volume;
    };
    expect((drawn({ ...shape, gridfinityHalfCells: false }) - drawn(shape)) / (4 * HALF_SOCKET)).toBeCloseTo(1, 2);
    expect(sceneShape(shape)).toMatchObject({ gridfinityHalfCells: true });
    expect(mcpShapeSummary(shape)).toMatchObject({ settings: { gridfinityHalfCells: true } });
    expect(normalizeShapeCustomizations({ gridfinity: { gridfinityHalfCells: true } }, {})).toMatchObject({ gridfinity: { gridfinityHalfCells: true } });
    expect(normalizeShapeCustomizations({ gridfinity: {} }, {}).gridfinity?.gridfinityHalfCells).toBeUndefined();
    expect(shapeDefaultsFromShape(shape)).toMatchObject({ gridfinityHalfCells: true });
    const asset = toolbarShapeAssets.find((entry) => entry.kind === "gridfinity")!;
    expect(makeShapeFromAsset(asset, { x: 0, z: 0 }, { gridfinityType: "baseplate", gridfinityHalfCells: true })).toMatchObject({ gridfinityHalfCells: true });
    const save = (shapes: WorkplaneShape[]) => exportLylProject({ projectId: "halves", projectName: "Halves", createdAt: 1, modifiedAt: 2, shapes, history: [editorHistoryEntry(shapes, [])], historyIndex: 0, assets: [], workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0 });
    expect((await importLylProject(await save([shape]))).shapes[0]).toMatchObject({ gridfinityHalfCells: true, depth: 67 });
    await expect(importLylProject(await save([{ ...shape, gridfinityHalfCells: "yes" } as unknown as WorkplaneShape]))).rejects.toThrow("gridfinityHalfCells must");
  });
});

describe("gridfinity baseplate with magnets (Discussion #2236)", { timeout: 60_000 }, () => {
  let runtime: ManifoldToplevel;

  beforeAll(async () => {
    runtime = await manifoldModule();
    runtime.setup();
    rememberManifoldRuntime(runtime);
  });

  const magnets = (fields: Record<string, unknown> = {}) => plate({ height: 8.6, gridfinityMagnets: true, ...fields });
  const holes = (fields: Record<string, unknown> = {}) => gridfinityPlan(magnets(fields)).magnetHoles.map((h) => `${h.x} ${h.z}`).sort();
  // A hole is a 32-gon 6.5 mm across and 2.4 mm deep; a plate's outline has 4 mm corners drawn in 8 steps.
  const hole = 0.5 * 32 * 3.25 ** 2 * Math.sin((2 * Math.PI) / 32) * 2.4;
  const area = (width: number, depth: number) => width * depth - 4 * (16 - 64 * Math.sin(Math.PI / 16));

  it("puts the plate on a 3.6 mm floor, 8.6 mm tall, with the switch, also with Swallowtail, and leaves it as it was without", () => {
    expect(gridfinityFootprintPatch(magnets())).toEqual({ width: 84, depth: 42, height: 8.6 });
    expect(gridfinityShapePatch(plate(), { magnets: true })).toMatchObject({ gridfinityMagnets: true, height: 8.6 });
    expect(gridfinityShapePatch(magnets(), { magnets: false })).toMatchObject({ gridfinityMagnets: false, height: 5 });
    // With Swallowtail one floor, the thicker; Swallowtail alone keeps its 2.4 mm.
    expect(gridfinityShapePatch(magnets(), { swallowtail: true })).toMatchObject({ height: 8.6 });
    expect(gridfinityFootprintPatch(plate({ gridfinitySwallowtail: true }))).toMatchObject({ height: 7.4 });
    // A bin keeps its holes as before; a baseplate made from it is 8.6 mm tall.
    expect(gridfinityShapePatch(bin({ gridfinityMagnets: true }), { type: "baseplate" })).toMatchObject({ height: 8.6 });
    // Not on a plate fitted to an outline, which stays 5 mm.
    const outline = [{ x: -60, z: -30 }, { x: 60, z: -30 }, { x: 60, z: 30 }, { x: -60, z: 30 }];
    const fitted = { width: 120, depth: 60, height: 5, gridfinityType: "baseplate" as const, gridfinityOutline: outline, gridfinityMagnets: true };
    expect(gridfinityPlan(fitted).magnetHoles).toHaveLength(0);
    expect(gridfinityFootprintPatch(fitted)).toMatchObject({ height: 5 });
  });

  it("has a hole in each corner of every socket, under a bin's own, and one in each half cell where the grid would put it", () => {
    // 3 x 2 units: 13 mm from each cell's middle both ways, exactly under a 3 x 2 bin's holes.
    expect(holes({ width: 126, depth: 84 })).toEqual(gridfinityPlan(bin({ width: 125.5, depth: 83.5, gridfinityMagnets: true })).magnetHoles.map((h) => `${h.x} ${h.z}`).sort());
    // 2 x 1 with 21 mm of half cells at the back: the grid's middle 10.5 back, the row at -21, its holes 2.5 mm off the half
    // cells' middles, along the row towards their unit's corner and across it towards the grid; with 25 mm the row is at -19.
    const half = (back: number) => holes({ depth: 42 + back, gridfinityPaddingBack: back, gridfinityHalfCells: true });
    expect(half(21)).toEqual(["-34 -18.5", "-34 -2.5", "-34 23.5", "-8 -18.5", "-8 -2.5", "-8 23.5", "34 -18.5", "34 -2.5", "34 23.5", "8 -18.5", "8 -2.5", "8 23.5"]);
    expect(half(25).filter((h) => h.endsWith(" -16.5"))).toHaveLength(4);
    // 2 x 2 with 21 mm all round: the 16 holes of the sockets, and in each half cell, along its row or column, the hole of
    // the unit its middle lies in (52.5 -> 50, 31.5 -> 34, 10.5 -> 8), across it 50 from the middle: 20 more.
    const along = [-50, -34, -8, 8, 34, 50];
    const inner = [-34, -8, 8, 34];
    const allRound = [
      ...inner.flatMap((x) => inner.map((z) => `${x} ${z}`)),
      ...along.flatMap((x) => [`${x} -50`, `${x} 50`]),
      ...inner.flatMap((z) => [`-50 ${z}`, `50 ${z}`]),
    ].sort();
    expect(holes({ width: 126, depth: 126, gridfinityPaddingBack: 21, gridfinityPaddingFront: 21, gridfinityPaddingLeft: 21, gridfinityPaddingRight: 21, gridfinityHalfCells: true })).toEqual(allRound);
    // A half cell where two rows meet has one hole, towards the grid both ways.
    expect(holes({ width: 63, depth: 63, gridfinityPaddingBack: 21, gridfinityPaddingLeft: 21, gridfinityHalfCells: true })).toContain("-18.5 -18.5");
  });

  it("draws the plate with its holes as a closed mesh with the volume worked out by hand", () => {
    const volume = (fields: Record<string, unknown>) => signedVolume(gridfinityLabelledTriangles(runtime, fields));
    expect(volume(magnets()) - volume(plate())).toBeCloseTo(area(84, 42) * 3.6 - 8 * hole, 2);
    expect(volume(magnets({ width: 126, depth: 84 })) - volume(plate({ width: 126, depth: 84 }))).toBeCloseTo(area(126, 84) * 3.6 - 24 * hole, 2);
    // Swallowtail's floor of 2.4 mm becomes 3.6, and the holes go into it.
    expect(volume(magnets({ gridfinitySwallowtail: true })) - volume(plate({ height: 7.4, gridfinitySwallowtail: true }))).toBeCloseTo(area(84, 42) * 1.2 - 8 * hole, 2);
    // A row of half cells at the back: their four holes as well.
    const halfRow = { depth: 63, gridfinityPaddingBack: 21, gridfinityHalfCells: true };
    expect(volume(magnets(halfRow)) - volume(plate(halfRow))).toBeCloseTo(area(84, 63) * 3.6 - 12 * hole, 2);
    for (const fields of [
      { width: 42, depth: 42 },
      { width: 126, depth: 84 },
      { width: 504, depth: 504, gridfinityLargePlate: true },
      { width: 94, gridfinityPaddingRight: 10 },
      { width: 104, depth: 62, gridfinityPaddingBack: 10, gridfinityPaddingFront: 10, gridfinityPaddingLeft: 10, gridfinityPaddingRight: 10, gridfinityCornerRadius: 0 },
      { depth: 63, gridfinityPaddingBack: 21, gridfinityHalfCells: true },
      { width: 126, depth: 84, gridfinityPaddingBack: 21, gridfinityPaddingFront: 21, gridfinityPaddingLeft: 21, gridfinityPaddingRight: 21, gridfinityHalfCells: true },
      { gridfinitySwallowtail: true },
      { gridfinitySwallowtail: true, gridfinitySwallowtailCorners: true, width: 126, depth: 84 },
      { gridfinityClipNotches: true },
      { depth: 63, gridfinityPaddingBack: 21, gridfinityHalfCells: true, gridfinitySwallowtail: true, gridfinityClipNotches: true },
    ]) {
      const triangles = gridfinityLabelledTriangles(runtime, magnets(fields));
      const context = JSON.stringify(fields);
      expect(edgeProblems(triangles), context).toBe(0);
      expect(components(triangles), context).toBe(1);
      expect(signedVolume(triangles), context).toBeGreaterThan(0);
    }
    // Through two holes of a 1 x 1 plate, off their corners: the solid floor under them up to 1.2 mm, the holes from there
    // up to the sockets' bottom at 3.6.
    const one = gridfinityTriangles(magnets({ width: 42, depth: 42 }));
    expect(crossings(one, 1, 13.5)).toEqual([-21, 21]);
    const through = crossings(one, 2.4, 13.5);
    expect([through.length, through[0], through[5]]).toEqual([6, -21, 21]);
    expect(through[2] - through[1]).toBeCloseTo(6.42, 1);
  });

  it("stands the clip notches' seat on the plate's floor", () => {
    const seat = (fields: Record<string, unknown>) => gridfinityClipCuts(gridfinityPlan(plate({ gridfinityClipNotches: true, ...fields })), 0.1)[0].y0;
    expect(seat({})).toBeCloseTo(1);
    expect(seat({ gridfinitySwallowtail: true })).toBeCloseTo(3.4);
    expect(seat({ gridfinityMagnets: true })).toBeCloseTo(4.6);
    expect(seat({ gridfinityMagnets: true, gridfinitySwallowtail: true })).toBeCloseTo(4.6);
  });

  it("carries the switch to every place that builds the plate", () => {
    const shape = canonicalizeShape(binShape(magnets({ height: 5 })));
    expect(shape).toMatchObject({ height: 8.6, gridfinityMagnets: true });
    expect(Math.max(...meshForShape(shape).vertices.map(([, y]) => y))).toBeCloseTo(8.6, 6);
    expect(cadModifierGridfinityForShape(shape)).toMatchObject({ gridfinityMagnets: true, height: 8.6 });
    const asset = toolbarShapeAssets.find((entry) => entry.kind === "gridfinity")!;
    expect(makeShapeFromAsset(asset, { x: 0, z: 0 }, { gridfinityType: "baseplate", gridfinityMagnets: true })).toMatchObject({ height: 8.6 });
  });
});

describe("gridfinity label shelf text", { timeout: 60_000 }, () => {
  let runtime: ManifoldToplevel;

  beforeAll(async () => {
    await loadTextFonts();
    runtime = await manifoldModule();
    runtime.setup();
  });

  it("joins the letters on the shelves into the bin as one closed body (#1308)", () => {
    // Letters that stood on the shelf without touching it would be pieces of their own.
    for (const fields of [
      { gridfinityLabelBack: true, gridfinityLabelLeft: true, gridfinityLabelBackText: "Lij 08", gridfinityLabelLeftText: "Nuts" },
      { gridfinityCompartmentsX: 2, gridfinityCompartmentLabels: [{ column: 0, row: 0, side: "back", text: "M3" }, { column: 1, row: 0, side: "right", text: "i:j" }] },
    ]) {
      const shape = bin(fields);
      const triangles = gridfinityLabelledTriangles(runtime, shape, gridfinityLabelLetters(shape));
      expect(edgeProblems(triangles), JSON.stringify(fields)).toBe(0);
      expect(components(triangles), JSON.stringify(fields)).toBe(1);
      expect(signedVolume(triangles), JSON.stringify(fields)).toBeGreaterThan(signedVolume(gridfinityLabelledTriangles(runtime, shape)));
    }
  });
});

describe("how large a bin or tray the printer's bed takes (#1917)", () => {
  const bed = { width: 320, depth: 330 };
  const half = (fields: Record<string, unknown> = {}) => bin({ gridfinityHalfGrid: true, ...fields });

  it("reaches as far as the bed's longer side, at least the 252 mm of 6 units and at most 504 mm", () => {
    expect(gridfinityBedReach(null)).toBe(252);
    expect(gridfinityBedReach(bed)).toBe(330);
    // A smaller bed than 252 mm keeps what every bed was offered before; the print check flags it.
    expect(gridfinityBedReach({ width: 180, depth: 180 })).toBe(252);
    expect(gridfinityBedReach({ width: 1000, depth: 600 })).toBe(504);
    expect(gridfinityBedReach("any")).toBe(504);
    expect(gridfinityTrayMax(bed)).toBe(330);
    expect(gridfinityTrayMax(undefined)).toBe(252);
  });

  it("offers a bin as many units as fit the bed: 7 on 320 x 330 mm, 6 without a printer", () => {
    expect(gridfinityMaxUnits(bin())).toBe(6);
    expect(gridfinityMaxUnits(bin(), bed)).toBe(7);
    expect(gridfinityMaxUnits(half(), bed)).toBe(15);
    expect(gridfinityMaxUnits(half())).toBe(12);
    // A bin of 7 units is 293.5 mm, 0.5 mm less than the units: a bed of exactly that takes it.
    expect(gridfinityMaxUnits(bin(), { width: 293.5, depth: 200 })).toBe(7);
    expect(gridfinityMaxUnits(bin(), { width: 293.4, depth: 200 })).toBe(6);
    expect(gridfinityMaxUnits(bin(), "any")).toBe(12);
    // A baseplate keeps its 6 units, or 16 on a large plate, and is split for a smaller bed instead (#1388).
    expect(gridfinityMaxUnits(plate(), bed)).toBe(6);
    expect(gridfinityMaxUnits(plate({ gridfinityLargePlate: true }), bed)).toBe(16);
  });

  it("builds a bin of 7 units with its feet and keeps it", () => {
    const patch = gridfinityShapePatch(bin(), { x: 7, z: 4 });
    expect(patch).toMatchObject({ width: 293.5, depth: 167.5 });
    const shape = bin({ width: patch.width, depth: patch.depth });
    expect(gridfinityUnits(shape)).toMatchObject({ x: 7, z: 4 });
    expect(gridfinityFootprintPatch(shape)).toMatchObject({ width: 293.5, depth: 167.5 });
    expect(gridfinityPlan(shape).count).toMatchObject({ x: 7, z: 4 });
  });

  it("gives a baseplate or tray turned into a bin as many units as the bed takes, and a bin its own", () => {
    expect(gridfinityShapePatch(plate({ width: 420, gridfinityLargePlate: true }), { type: "bin" })).toMatchObject({ width: 251.5 });
    expect(gridfinityShapePatch(plate({ width: 420, gridfinityLargePlate: true }), { type: "bin" }, bed)).toMatchObject({ width: 293.5 });
    // A bin of 9 units, made for a larger bed, keeps them when only its lip is switched.
    expect(gridfinityShapePatch(bin({ width: 377.5 }), { lip: false })).toMatchObject({ width: 377.5 });
  });

  it("keeps a wide bin's compartments to the 24 a project keeps", () => {
    const wide = bin({ width: 503.5, depth: 41.5, height: 42 + GRIDFINITY_LIP_HEIGHT });
    expect(gridfinityUnitCompartments(wide, "x")).toBe(24);
    expect(gridfinityUnitCompartments(bin({ width: 293.5 }), "x")).toBe(24);
    expect(gridfinityUnitCompartments(bin({ width: 251.5 }), "x")).toBe(24);
    expect(gridfinityUnitCompartments(bin({ width: 209.5 }), "x")).toBe(20);
  });
});

describe("gridfinity tray with the stacking rim (Discussion #2399)", { timeout: 60_000 }, () => {
  let runtime: ManifoldToplevel;

  beforeAll(async () => {
    runtime = await manifoldModule();
    runtime.setup();
  });

  /** A tray of 80 x 40 x 20 mm with the rim: walls of 0.95, a floor of 1.2, the lip's 4.4 mm within its height. */
  const rim = (fields: Record<string, unknown> = {}) => ({ width: 80, depth: 40, height: 20, gridfinityType: "tray" as const, gridfinityTrayRim: true, ...fields });
  const k = Math.SQRT2 - 1;
  /** A rounded rectangle set in by i, with the mesh's eight steps a quarter in its corners of 3.75 - i. */
  const meshedArea = (w: number, d: number, i: number) => {
    const r = Math.max(0, 3.75 - i);
    return (w - 2 * i) * (d - 2 * i) - 4 * r * r * (1 - 4 * Math.sin(Math.PI / 16));
  };
  /** The volume inside a ruled loft through steps of insets and heights: the area is quadratic in y on each step, so Simpson's rule is exact. */
  const loft = (w: number, d: number, steps: Array<[number, number]>) => steps.slice(1).reduce((sum, [i1, y1], n) => {
    const [i0, y0] = steps[n];
    return sum + ((y1 - y0) / 6) * (meshedArea(w, d, i0) + 4 * meshedArea(w, d, (i0 + i1) / 2) + meshedArea(w, d, i1));
  }, 0);
  const outer: Array<[number, number]> = [[2.95, 0], [2.15, 0.8], [2.15, 2.6], [0, 4.75], [0, 20]];
  const shift = (triangles: V[][], dy: number) => triangles.map((t) => t.map(([x, y, z]): V => [x, y + dy, z]));
  const turned = (triangles: V[][]) => triangles.map((t) => t.map(([x, y, z]): V => [z, y, x]));

  it("gets the bin's lip within its height and stands on a foot from y = 0, its dividers 0.85 mm under the lip's foot", () => {
    const plan = gridfinityPlan(rim());
    expect(plan).toMatchObject({ type: "tray", rim: true, lip: true, cells: [], magnets: false, top: 15.6, base: GRIDFINITY_FOOT_HEIGHT, floor: 1.2, dividerTop: 14.75, size: { width: 80, depth: 40, height: 20 } });
    // Without the rim, or the rim not set, a tray is as it was; a bin and a baseplate do not read it.
    expect(gridfinityPlan({ ...rim(), gridfinityTrayRim: false })).toStrictEqual(gridfinityPlan({ width: 80, depth: 40, height: 20, gridfinityType: "tray" }));
    expect(gridfinityPlan(bin({ gridfinityTrayRim: true }))).toStrictEqual(gridfinityPlan(bin()));
    expect(gridfinityPlan(plate({ gridfinityTrayRim: true }))).toStrictEqual(gridfinityPlan(plate()));
    // Open on all four sides there is no wall to carry the lip: a flat tray.
    const four = { gridfinityOpenFront: true, gridfinityOpenBack: true, gridfinityOpenLeft: true, gridfinityOpenRight: true };
    expect(gridfinityPlan(rim(four))).toMatchObject({ rim: false, lip: false, base: 0, top: 20 });
  });

  it("runs the wall's inside down the foot to the floor, keeping the wall's thickness on its slopes", () => {
    const close = (steps: Array<[number, number]>, want: Array<[number, number]>, label: string) => {
      expect(steps, label).toHaveLength(want.length);
      steps.forEach(([i, y], n) => {
        expect(i, `${label} ${n}`).toBeCloseTo(want[n][0], 9);
        expect(y, `${label} ${n}`).toBeCloseTo(want[n][1], 9);
      });
    };
    // 0.95 mm: the foot's top 4.75 + 0.95 k = 5.1435, its inner bend 2.6 + 0.95 k = 2.9935, and the floor at 1.2 on the
    // straight part 3.1 in, over the lower bend at 0.8 + 0.95 k = 1.1935.
    close(gridfinityWallProfile(gridfinityPlan(rim())), [[0, 4.75], [0, 20], [1.9, 18.1], [1.9, 16.3], [2.6, 15.6], [0.95, 13.95], [0.95, 4.75 + 0.95 * k], [3.1, 2.6 + 0.95 * k], [3.1, 1.2]], "0.95");
    // 1.2 mm: the lower bend at 1.2971 is over the floor, which meets the lower slope 2.95 - 1.2 + 1.2 x sqrt2 = 3.4471 in.
    close(gridfinityWallProfile(gridfinityPlan(rim({ gridfinityWallThickness: 1.2 }))), [[0, 4.75], [0, 20], [1.9, 18.1], [1.9, 16.3], [2.6, 15.6], [1.2, 14.2], [1.2, 4.75 + 1.2 * k], [3.35, 2.6 + 1.2 * k], [3.35, 0.8 + 1.2 * k], [1.75 + 1.2 * Math.SQRT2, 1.2]], "1.2");
    // 0.97 mm: the lower bend 0.0018 mm over the floor is taken as on it, so no step is shorter than 0.01 mm.
    close(gridfinityWallProfile(gridfinityPlan(rim({ gridfinityWallThickness: 0.97 }))).slice(-1), [[3.12, 1.2]], "0.97");
    // A floor raised to 4 meets the upper slope 4.75 - 4 + 0.95 x sqrt2 = 2.0935 in; from the foot's top up the inside is a bin's.
    close(gridfinityWallProfile(gridfinityPlan(rim({ gridfinityFloorHeight: 4 }))).slice(-2), [[0.95, 4.75 + 0.95 * k], [0.75 + 0.95 * Math.SQRT2, 4]], "floor 4");
    // Over the foot's top the floor's edge is rounded by 2.8 mm (Discussion #2766), out to the corners' centres 3.75 in.
    const raised = gridfinityWallProfile(gridfinityPlan(rim({ gridfinityFloorHeight: 6 })));
    close([raised[5], raised[6], raised.at(-1)!], [[0.95, 13.95], [0.95, 8.8], [3.75, 6]], "floor 6");
    // The thickest wall, 1.4 mm: at the floor the inside is 1.75 + 1.4 x sqrt2 = 3.73 in, within the corners' 3.75.
    close(gridfinityWallProfile(gridfinityPlan(rim({ gridfinityWallThickness: 1.4 }))).slice(-1), [[1.75 + 1.4 * Math.SQRT2, 1.2]], "1.4");
  });

  it("takes a wall of at most 1.4 mm, whatever is set, so the foot's inside keeps its round corners down to the floor", () => {
    for (const [set, built] of [[1.4, 1.4], [2, 1.4], [20, 1.4], [0.5, 0.8]] as const) expect(gridfinityPlan(rim({ gridfinityWallThickness: set })).wallThickness, `${set}`).toBe(built);
    expect(gridfinityWallMaxThickness(rim())).toBe(1.4);
    expect(gridfinityWallMaxThickness({ ...rim(), gridfinityTrayRim: false })).toBe(20);
    // The smallest tray keeps an inside at the floor: 10 / 2 - 3.73.
    expect(gridfinityPlan(rim({ width: 10, depth: 10, gridfinityWallThickness: 2 })).solid).toBe(false);
  });

  it("is at least as tall as a bin of one unit, 11.4 mm, whatever is set", () => {
    expect(gridfinityTrayMinHeight(rim())).toBe(11.4);
    expect(gridfinityTrayMinHeight({ ...rim(), gridfinityTrayRim: false })).toBe(3);
    for (const height of [3, 11, 11.39]) expect(gridfinityPlan(rim({ height })).size.height, `${height}`).toBe(11.4);
    expect(gridfinityPlan(rim({ height: 11.41 })).size.height).toBe(11.41);
  });

  it("holds the volume of its foot, wall and lip less the inside down the foot to the floor", () => {
    // 80 x 40 x 20, wall 0.95: 8331.74 mm³ with the mesh's corners.
    const inside95: Array<[number, number]> = [[3.1, 1.2], [3.1, 2.6 + 0.95 * k], [0.95, 4.75 + 0.95 * k], [0.95, 13.95], [2.6, 15.6], [1.9, 16.3], [1.9, 18.1], [0, 20]];
    expect(loft(80, 40, outer) - loft(80, 40, inside95)).toBeCloseTo(8331.74, 2);
    expect(signedVolume(gridfinityTriangles(rim()))).toBeCloseTo(loft(80, 40, outer) - loft(80, 40, inside95), 6);
    const inside12: Array<[number, number]> = [[1.75 + 1.2 * Math.SQRT2, 1.2], [3.35, 0.8 + 1.2 * k], [3.35, 2.6 + 1.2 * k], [1.2, 4.75 + 1.2 * k], [1.2, 14.2], [2.6, 15.6], [1.9, 16.3], [1.9, 18.1], [0, 20]];
    expect(signedVolume(gridfinityTriangles(rim({ gridfinityWallThickness: 1.2 })))).toBeCloseTo(loft(80, 40, outer) - loft(80, 40, inside12), 6);
  });

  it("stands with its foot in the lip of a tray of its size, as a bin's feet in a bin's lip, closed or open at the front", () => {
    // Lifted to 0.35 mm under the lower one's top, as bins stack: at every height the upper tray's outside stays within the lower one's inside.
    const lower = gridfinityTriangles(rim());
    // With dividers (one at x = 0, on the line looked along) and a shelf on the left wall running out to the open front.
    for (const upper of [gridfinityTriangles(rim()), gridfinityLabelledTriangles(runtime, rim({ gridfinityOpenFront: true })), gridfinityLabelledTriangles(runtime, rim({ gridfinityOpenFront: true, gridfinityCompartmentsX: 2, gridfinityLabelLeft: true }))]) {
      const lifted = shift(upper, 15.6 - 0.35);
      for (const [a, b] of [[lower, lifted], [turned(lower), turned(lifted)]]) {
        for (let y = 15.26; y < 20; y += 0.05) {
          const inner = crossings(a, y);
          const out = crossings(b, y);
          expect(out.length, `${y}`).toBeGreaterThan(0);
          expect(out[0], `${y}`).toBeGreaterThanOrEqual(inner[1] - 1e-6);
          expect(out[out.length - 1], `${y}`).toBeLessThanOrEqual(inner[inner.length - 2] + 1e-6);
        }
      }
    }
  });

  it("is closed, wound outwards and one piece with every setting a tray takes", () => {
    for (const fields of [
      {},
      { height: 11.4 },
      { gridfinityWallThickness: 0.8 },
      { gridfinityWallThickness: 0.97 },
      { gridfinityWallThickness: 1.2 },
      { gridfinityWallThickness: 1.4 },
      { width: 10, depth: 10, gridfinityWallThickness: 1.4 },
      { gridfinityFloorHeight: 2 },
      { gridfinityFloorHeight: 4 },
      { gridfinityFloorHeight: 5.1 },
      { gridfinityFloorHeight: 5.2 },
      { gridfinityFloorHeight: 13.95 },
      { gridfinityFloorHeight: 20 },
      { gridfinityLipChamfer: 1 },
      { gridfinityOpenFront: true },
      { gridfinityOpenFront: true, gridfinityOpenLeft: true },
      { gridfinityOpenFront: true, gridfinityOpenBack: true, gridfinityOpenLeft: true },
      { gridfinityOpenFront: true, gridfinityOpenings: [{ side: "front", width: 30, depth: 8 }] },
      { gridfinityOpenFront: true, gridfinityOpenings: [{ side: "front", width: 30, depth: 14.4 }] },
      { gridfinityOpenFront: true, gridfinityOpenLeft: true, gridfinityOpenings: [{ side: "front", width: 20, depth: 8, align: "end" }, { side: "left", width: 10 }], gridfinityOpeningCornerSize: 2 },
      { gridfinityCompartmentsX: 3, gridfinityCompartmentsZ: 2 },
      { gridfinityCompartmentsX: 3, gridfinityDividerHeight: 4.2 },
      { gridfinityCompartmentsX: 3, gridfinityOpenFront: true },
      { gridfinityLabelBack: true },
      { gridfinityLabelBack: true, gridfinityLabelLeft: true, gridfinityOpenFront: true },
      { gridfinityLabelBack: true, height: 11.4 },
      { gridfinityFloorHeight: 6 },
      { gridfinityCompartmentsX: 2, gridfinityFloorHeight: 6, gridfinityCompartmentLabels: [{ column: 0, row: 0, side: "back" }] },
      { width: 252, depth: 252, height: 140, gridfinityCompartmentsX: 8, gridfinityCompartmentsZ: 5 },
    ]) {
      const label = JSON.stringify(fields);
      for (const triangles of [gridfinityTriangles(rim(fields)), gridfinityLabelledTriangles(runtime, rim(fields))]) {
        expect(edgeProblems(triangles), label).toBe(0);
        expect(signedVolume(triangles), label).toBeGreaterThan(0);
        expect(components(triangles), label).toBe(1);
      }
    }
  });

  it("goes through Manifold with a side open, which takes the wall and the foot's top off it above the floor", () => {
    expect(gridfinityHasPieces(rim())).toBe(false);
    expect(gridfinityHasPieces(rim({ gridfinityOpenFront: true }))).toBe(true);
    // Never the closed drawing it falls back on: 8 mm up, over every floor here and clear of the dividers, nothing is left
    // near the open front, with pieces too (a closed front's wall would stand from 19.05 to 20).
    for (const fields of [{}, { gridfinityCompartmentsX: 2 }, { gridfinityCompartmentsX: 3, gridfinityCompartmentsZ: 2 }, { gridfinityLabelLeft: true }, { gridfinityFloorHeight: 6 }, { gridfinityWallThickness: 1.4, gridfinityCompartmentsX: 3 }]) {
      const across = crossings(turned(gridfinityLabelledTriangles(runtime, rim({ gridfinityOpenFront: true, ...fields }))), 8, 7);
      expect(Math.max(...across), JSON.stringify(fields)).toBeLessThan(15);
    }
    // Divided over a floor raised above the foot, its floor is rounded by the compartments alone (exact body 32738.2451 mm³).
    const divided = gridfinityLabelledTriangles(runtime, rim({ gridfinityOpenFront: true, gridfinityFloorHeight: 10, gridfinityCompartmentsX: 2 })) as V[][];
    expect(divided).toHaveLength(1028);
    expect(signedVolume(divided)).toBeCloseTo(32744.58, 3);
    const open = gridfinityLabelledTriangles(runtime, rim({ gridfinityOpenFront: true }));
    // Across the front, 0.5 mm in from its outline, only the floor and the foot's chamfer under it are left.
    const front = crossings(turned(open), 1, 0.5);
    expect(front).toHaveLength(2);
    expect(front[1]).toBeCloseTo(20 - 2.15, 6);
    // Over the floor only the back wall is crossed: 3 mm up its foot is 1.75 in outside and 0.95 + 1.75 + 0.95 k in inside.
    const above = crossings(turned(open), 3, 0.5);
    expect(above).toHaveLength(2);
    expect(above[0]).toBeCloseTo(-20 + 1.75, 6);
    expect(above[1]).toBeCloseTo(-20 + 2.7 + 0.95 * k, 6);
  });

  it("takes a divider's top within 0.011 mm of a bend of the foot's inside onto it, and a notch's bottom 0.05 mm off one", () => {
    // The foot's top inside 4.75 + 0.95 k = 5.1435, its upper bend 2.6 + 0.95 k = 2.9935, and the outer bends 2.6 and 4.75.
    const divided = rim({ gridfinityCompartmentsX: 2 });
    expect(gridfinityPlan({ ...divided, gridfinityDividerHeight: 3.95 }).dividerHeightTop).toBeCloseTo(4.75 + 0.95 * k, 9);
    expect(gridfinityPlan({ ...divided, gridfinityDividerHeight: 3.94 }).dividerHeightTop).toBeCloseTo(4.75 + 0.95 * k, 9);
    expect(gridfinityPlan({ ...divided, gridfinityDividerHeight: 3.96 }).dividerHeightTop).toBeCloseTo(5.16, 9);
    // A notch in a 20 mm tray counts its depth from 20: depths of 14.86 and 17.01 would end 0.0035 and 0.0035 mm off a bend.
    const bottom = (depth: number) => gridfinityPlan(rim({ gridfinityOpenFront: true, gridfinityOpenings: [{ side: "front", width: 30, depth }] })).notches[0].bottom;
    expect(Math.abs(bottom(14.86) - (4.75 + 0.95 * k))).toBeCloseTo(0.05, 5);
    expect(Math.abs(bottom(17.01) - (2.6 + 0.95 * k))).toBeCloseTo(0.05, 5);
    expect(Math.abs(bottom(15.26) - 4.75)).toBeCloseTo(0.05, 5);
    expect(bottom(14)).toBeCloseTo(6, 9);
  });

  it("carries the switch to every place that builds or keeps the tray", async () => {
    rememberManifoldRuntime(runtime);
    const shape = canonicalizeShape(binShape(rim({ height: 5 })));
    expect(shape).toMatchObject({ height: 11.4, gridfinityTrayRim: true });
    const off = { ...shape, gridfinityTrayRim: false };
    expect(workplaneShapesEqual(shape, off)).toBe(false);
    expect(shapeGeometrySignature(shape)).not.toBe(shapeGeometrySignature(off));
    expect(tapeShapeTopologyKey(shape)).not.toBe(tapeShapeTopologyKey(off));
    expect(meshForShape(shape).vertices.length).not.toBe(meshForShape(off).vertices.length);
    expect(cadModifierGridfinityForShape(shape)).toMatchObject({ gridfinityTrayRim: true, height: 11.4 });
    expect(sceneShape(shape)).toMatchObject({ gridfinityTrayRim: true });
    expect(mcpShapeSummary(shape)).toMatchObject({ settings: { gridfinityTrayRim: true } });
    expect(normalizeShapeCustomizations({ gridfinity: { gridfinityTrayRim: true } }, {})).toMatchObject({ gridfinity: { gridfinityTrayRim: true } });
    expect(shapeDefaultsFromShape(shape)).toMatchObject({ gridfinityTrayRim: true });
    const asset = toolbarShapeAssets.find((entry) => entry.kind === "gridfinity")!;
    expect(canonicalizeShape(makeShapeFromAsset(asset, { x: 0, z: 0 }, { gridfinityType: "tray", gridfinityTrayRim: true, height: 5 }))).toMatchObject({ height: 11.4, gridfinityTrayRim: true });
    const save = (shapes: WorkplaneShape[]) => exportLylProject({ projectId: "rim", projectName: "Rim", createdAt: 1, modifiedAt: 2, shapes, history: [editorHistoryEntry(shapes, [])], historyIndex: 0, assets: [], workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0 });
    expect((await importLylProject(await save([shape]))).shapes[0]).toMatchObject({ height: 11.4, gridfinityTrayRim: true });
    await expect(importLylProject(await save([{ ...shape, gridfinityTrayRim: "yes" } as unknown as WorkplaneShape]))).rejects.toThrow("gridfinityTrayRim must be true or false");
  });

  it("takes no finger scoop, whose job the foot's slope does, and rounds no floor while it lies in the foot", () => {
    // Over the foot's top a floor with room above it is rounded as a bin's (Discussion #2766); at 13.95 it has none.
    for (const [floor, rounding] of [[undefined, 0], [6, 2.8], [13.95, 0]] as const) {
      expect(gridfinityScoopFits(rim({ gridfinityFloorHeight: floor })), `${floor}`).toBe(false);
      expect(gridfinityPlan(rim({ gridfinityScoopFront: true, gridfinityFloorHeight: floor })).floorRounding, `${floor}`).toBeCloseTo(rounding, 9);
      expect(gridfinityScoopPieces(rim({ gridfinityScoopFront: true, gridfinityFloorHeight: floor })), `${floor}`).toBeNull();
    }
    expect(gridfinityCompartmentPieces(rim({ gridfinityCompartmentsX: 2 }))!.floorRounding).toBe(0);
    // Over the foot's top the compartments' floors are a bin's again.
    expect(gridfinityCompartmentPieces(rim({ gridfinityCompartmentsX: 2, gridfinityFloorHeight: 6 }))!.floorRounding).toBeCloseTo(2.8, 9);
  });
});
