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

type V = [number, number, number];

function weld(triangles: V[][]) {
  const ids = new Map<string, number>();
  const id = (v: V) => {
    const key = v.map((n) => Math.round(n * 1e5)).join(",");
    if (!ids.has(key)) ids.set(key, ids.size);
    return ids.get(key)!;
  };
  return triangles.map((t) => t.map(id) as [number, number, number]);
}

/** Every directed edge appears once and its reverse once: closed, consistently wound, two-manifold. */
function edgeProblems(triangles: V[][]) {
  const faces = weld(triangles);
  const directed = new Map<string, number>();
  faces.forEach(([a, b, c]) => {
    for (const [p, q] of [[a, b], [b, c], [c, a]]) {
      if (p === q) continue;
      const key = `${p}>${q}`;
      directed.set(key, (directed.get(key) ?? 0) + 1);
    }
  });
  let problems = 0;
  directed.forEach((count, key) => {
    const [p, q] = key.split(">");
    if (count !== 1 || directed.get(`${q}>${p}`) !== 1) problems += 1;
  });
  return problems;
}

function signedVolume(triangles: V[][]) {
  return triangles.reduce((sum, [a, b, c]) => sum + (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6, 0);
}

function components(triangles: V[][]) {
  const faces = weld(triangles);
  const parent = new Map<number, number>();
  const find = (x: number): number => { const p = parent.get(x) ?? x; if (p === x) return x; const r = find(p); parent.set(x, r); return r; };
  faces.forEach(([a, b, c]) => { parent.set(find(b), find(a)); parent.set(find(c), find(a)); });
  return new Set(faces.map(([a]) => find(a))).size;
}

function bounds(triangles: V[][]) {
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  triangles.flat().forEach((v) => v.forEach((n, i) => { min[i] = Math.min(min[i], n); max[i] = Math.max(max[i], n); }));
  return { min, max };
}

/** Where the solid is along x at height y, on the line z = 0.5 (clear of the mesh's own vertices): the x of every wall the line crosses. */
function crossings(triangles: V[][], y: number, z = 0.5) {
  const xs: number[] = [];
  triangles.forEach((t) => {
    const points: Array<[number, number]> = [];
    for (const [a, b] of [[t[0], t[1]], [t[1], t[2]], [t[2], t[0]]]) {
      if ((a[2] - z) * (b[2] - z) < 0) {
        const s = (z - a[2]) / (b[2] - a[2]);
        points.push([a[0] + s * (b[0] - a[0]), a[1] + s * (b[1] - a[1])]);
      }
    }
    if (points.length === 2) {
      const [[x1, y1], [x2, y2]] = points;
      if ((y1 - y) * (y2 - y) < 0) xs.push(x1 + ((y - y1) / (y2 - y1)) * (x2 - x1));
    }
  });
  return xs.sort((a, b) => a - b);
}

/**
 * The same as the mesh draws it: the quarter circle in eight chords, each ring between them the inside's outline set in
 * by d, its corners in eight chords too. A band between two rings is a prismatoid, h (A0 + 4 Amid + A1) / 6.
 */
function meshedFloorRounded(hx: number, hz: number, r: number) {
  const area = (d: number) => 4 * (hx - d) * (hz - d) - 4 * (r - d) ** 2 * (1 - 4 * Math.sin(Math.PI / 16));
  let added = 0;
  for (let k = 0; k < 8; k += 1) {
    const [a, b] = [k, k + 1].map((n) => (n / 8) * (Math.PI / 2));
    const [d0, d1, h] = [r - r * Math.cos(a), r - r * Math.cos(b), r * (Math.sin(b) - Math.sin(a))];
    added += h * area(0) - (h * (area(d0) + 4 * area((d0 + d1) / 2) + area(d1))) / 6;
  }
  return added;
}

const bin = (fields: Record<string, unknown> = {}) => ({ width: 83.5, depth: 41.5, height: 21 + GRIDFINITY_LIP_HEIGHT, gridfinityType: "bin" as const, gridfinityLip: true, ...fields });
const plate = (fields: Record<string, unknown> = {}) => ({ width: 84, depth: 42, height: 5, gridfinityType: "baseplate" as const, ...fields });
/** A bin of 2 x 2 x 3 units: 81.6 mm inside both ways. */
const square = { width: 83.5, depth: 83.5 };
const piecesOf = (fields: Record<string, unknown>) => gridfinityLabelPieces(bin(fields))!;

type LabelPieces = ReturnType<typeof piecesOf>;

/** Where the corner pieces stand, [x, z] each. */
function cornersAt(pieces: LabelPieces) {
  return pieces.corners.map(({ at }) => [at.x, at.z].map((n) => Number(n.toFixed(9))));
}

/** The corner piece standing at (x, z), if there is one. */
function cornerAt(pieces: LabelPieces, x: number, z: number) {
  return pieces.corners.find(({ at }) => Math.abs(at.x - x) < 1e-9 && Math.abs(at.z - z) < 1e-9);
}

/** A bin of 2 x 1 x 3 units as the editor keeps it. */
function binShape(fields: Record<string, unknown>) {
  return { id: "g", name: "bin", kind: "gridfinity", x: 0, z: 0, elevation: 0, size: 83.5, width: 83.5, depth: 41.5, height: 25.4, rotation: 0, color: "#4f7fa8", gridfinityType: "bin", ...fields } as WorkplaneShape;
}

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
describe("gridfinity dividers", { timeout: 30_000 }, () => {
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

describe("gridfinity wall thickness", { timeout: 60_000 }, () => {
  let runtime: ManifoldToplevel;
  beforeAll(async () => {
    runtime = await manifoldModule();
    runtime.setup();
  });
  const top = 21;
  const ledge = top - 0.85;

  it("builds every bin as before with no wall set or 0.95 mm", () => {
    for (const fields of [{}, { gridfinityLip: false, height: 21 }, { gridfinityOpenFront: true }, { gridfinityScoopFront: true, gridfinityLabelBack: true }, { gridfinityCompartmentsX: 3, gridfinityScoopFront: true }, { gridfinityHalfGrid: true, width: 20.5, depth: 41.5 }]) {
      expect(gridfinityTriangles(bin({ ...fields, gridfinityWallThickness: 0.95 })), JSON.stringify(fields)).toEqual(gridfinityTriangles(bin(fields)));
    }
    expect(gridfinityWallThickness(bin())).toBe(0.95);
  });

  it("ends a low bin's support on the floor exactly as before at the 0.95 mm wall", () => {
    // 2 height units with the lip at its highest floor: the support's foot is 2.6 - (14 - floor), 0.9499999999999997, as before the wall could be set.
    // 12.35, the highest a stacked bin clears; from the lip's top, 18.4, up the lip is filled (#1126).
    for (const floor of [12.3, 12.33, 12.35]) {
      for (const halfGrid of [false, true]) {
        const fields = { width: 41.5, depth: 41.5, height: 14 + GRIDFINITY_LIP_HEIGHT, gridfinityFloorHeight: floor, gridfinityHalfGrid: halfGrid };
        const plan = gridfinityPlan(bin(fields));
        const [inset] = gridfinityWallProfile(plan).at(-1)!;
        expect(inset, `${floor} ${halfGrid}`).toBe(2.6 - (14 - plan.floor));
        expect(gridfinityTriangles(bin({ ...fields, gridfinityWallThickness: 0.95 })), `${floor} ${halfGrid}`).toEqual(gridfinityTriangles(bin(fields)));
      }
    }
  });

  it("takes a wall from 0.8 mm up to where the walls meet, on a bin only", () => {
    expect(gridfinityWallThickness(bin({ gridfinityWallThickness: 0.5 }))).toBe(0.8);
    expect(gridfinityWallThickness(bin({ gridfinityWallThickness: 2.5 }))).toBe(2.5);
    expect(gridfinityWallMaxThickness(bin())).toBe(20.75);
    expect(gridfinityWallThickness(bin({ gridfinityWallThickness: 99 }))).toBe(20.75);
    expect(gridfinityWallThickness(plate({ gridfinityWallThickness: 3 }))).toBe(0.95);
    expect(gridfinityTriangles(plate({ gridfinityWallThickness: 3 }))).toEqual(gridfinityTriangles(plate()));
  });

  it("runs the support down to a thin wall and stops a wall over 1.75 mm at a ledge 0.85 mm under the top", () => {
    // Down to the floor's edge, left sharp here; the rounding (Discussion #2766) ends the wall 3.75 mm in, the corners' centres.
    const profile = (w: number, fields = {}) => gridfinityWallProfile(gridfinityPlan(bin({ ...fields, gridfinityWallThickness: w })), 0);
    expect(profile(1).slice(5)).toEqual([[1, top - 1.6], [1, 5.95]]);
    const rounded = gridfinityWallProfile(gridfinityPlan(bin({ gridfinityWallThickness: 1 })));
    expect(rounded.slice(5, 7)).toEqual([[1, top - 1.6], [1, 5.95 + 2.75]]);
    expect(rounded.at(-1)![0]).toBeCloseTo(3.75, 9);
    expect(rounded.at(-1)![1]).toBeCloseTo(5.95, 9);
    expect(profile(1.75)[5][0]).toBe(1.75);
    expect(profile(1.75)[5][1]).toBeCloseTo(ledge, 9);
    for (const w of [2.5, 5]) expect(profile(w).slice(5), `${w}`).toEqual([[1.75, ledge], [w, ledge], [w, 5.95]]);
    // A floor at the ledge ends the support there.
    expect(profile(2.5, { gridfinityFloorHeight: ledge }).slice(5)).toEqual([[1.75, ledge]]);
    // Filled to the lip's top: up the outside and flat across it.
    expect(profile(2.5, { gridfinityFloorHeight: 30 })).toEqual([[0, GRIDFINITY_FOOT_HEIGHT], [0, top + GRIDFINITY_LIP_HEIGHT], [2.5, top + GRIDFINITY_LIP_HEIGHT]]);
    expect(gridfinityWallProfile(gridfinityPlan(bin({ gridfinityLip: false, height: 21, gridfinityWallThickness: 4 }))).slice(2)).toEqual([[4, 21], [4, 5.95]]);
  });

  it("raises the highest floor with the wall up to the ledge, and leaves a 1-unit bin's floor alone until it can be raised", () => {
    const max = (w: number, fields = {}) => gridfinityFloorMaxHeight(bin({ ...fields, gridfinityWallThickness: w }));
    expect(max(0.95)).toBeCloseTo(19.35, 9);
    expect(max(1.75)).toBeCloseTo(ledge, 9);
    expect(max(2.5)).toBeCloseTo(ledge, 9);
    expect(max(2.5, { gridfinityLip: false, height: 21 })).toBe(21);
    const unit = { height: 7 + GRIDFINITY_LIP_HEIGHT };
    expect(max(1, unit)).toBe(5.95);
    // Within 0.05 mm of the floor there is nothing to raise: up to a wall of 1.6 mm, and from just over it there is.
    expect(max(1.6, unit)).toBe(5.95);
    // A stacked bin leaves no room, but the floor can still fill the lip (#1126).
    expect(gridfinityFloorFits(bin({ ...unit, gridfinityWallThickness: 1.6 }))).toBe(true);
    expect(max(1.62, unit)).toBeCloseTo(6.02, 9);
    expect(gridfinityFloorFits(bin({ ...unit, gridfinityWallThickness: 1.62 }))).toBe(true);
    // Where the support runs down to the floor, it never leaves the wall thinner than set.
    expect(gridfinityWallProfile(gridfinityPlan(bin({ ...unit, gridfinityWallThickness: 1.58 }))).at(-1)).toEqual([1.58, 5.95]);
    expect(max(1.7, unit)).toBeCloseTo(6.1, 9);
    expect(max(2.5, unit)).toBeCloseTo(6.15, 9);
    // At 1.55 mm or less the wall of a 1-unit bin with the lip is all support, as before.
    expect(gridfinityTriangles(bin({ ...unit, gridfinityWallThickness: 1.2 }))).toEqual(gridfinityTriangles(bin(unit)));
  });

  it("runs a shelf's end into the wall where the lip's support leans past it, less as the wall grows and not at all from 1.75 mm", () => {
    // The end snaps within 1 mm of the wall's face plus the support's lean at the shelf's top, 1.75 mm less the wall.
    const offset = (w: number, length: number) => gridfinityLabelLimits(bin({ gridfinityWallThickness: w, gridfinityLabelBack: true, gridfinityLabelBackLength: length }), "back").offset;
    // At 2 mm (no lean) a shelf of 77 mm leaves 1.25 mm at each end of the 79.5 mm inside and can move.
    expect(offset(2, 77)).toBe(1);
    // At 0.8 mm (a lean of 0.95) a shelf of 78.1 mm leaves 1.9 mm, within 1.95: it runs from wall to wall.
    expect(offset(0.8, 78.1)).toBe(0);
    // A compartment's label against the bin's wall snaps the same way: 94 % of a 39.15 mm compartment stops short at 2 mm.
    const label = gridfinityCompartmentPieces(bin({ gridfinityWallThickness: 2, gridfinityCompartmentsX: 2, gridfinityCompartmentLabels: [{ column: 0, row: 0, side: "back", length: 94, align: "start" }] }))!
      .cells.find((cell) => cell.column === 0 && cell.row === 0)!.labels!;
    const [{ profile }] = label.shelves;
    expect(profile.to - profile.from).toBeLessThan(39.15 - 1);
  });

  it("never makes a bin open on every side solid, as it has no walls left to meet", () => {
    const open = { gridfinityOpenBack: true, gridfinityOpenFront: true, gridfinityOpenLeft: true, gridfinityOpenRight: true };
    expect(gridfinityWallSolid(bin({ gridfinityWallThickness: 20.5 }))).toBe(true);
    expect(gridfinityWallSolid(bin({ ...open, gridfinityWallThickness: 20.5 }))).toBe(false);
    expect(gridfinityFloorHeight(bin({ ...open, gridfinityWallThickness: 20.5 }))).toBe(5.95);
  });

  it("leaves a bin open on every side as it is whatever wall is set, as it has no wall to set", () => {
    const open = { gridfinityOpenBack: true, gridfinityOpenFront: true, gridfinityOpenLeft: true, gridfinityOpenRight: true, gridfinityCompartmentsX: 3, gridfinityScoopFront: true };
    expect(gridfinityPlan(bin({ ...open, gridfinityWallThickness: 10 })).wallThickness).toBe(0.95);
    expect(gridfinityTriangles(bin({ ...open, gridfinityWallThickness: 10 }))).toEqual(gridfinityTriangles(bin(open)));
    expect(gridfinityCompartmentPieces(bin({ ...open, gridfinityWallThickness: 10 }))).toEqual(gridfinityCompartmentPieces(bin(open)));
  });

  it("cuts the shelves, scoops, compartments and their labels to the bin's own inside", () => {
    for (const w of [0.8, 2.5, 4]) {
      const fields = { gridfinityWallThickness: w };
      const radius = Math.max(0, 3.75 - w);
      const shelves = gridfinityLabelPieces(bin({ ...fields, gridfinityLabelBack: true }))!;
      expect([shelves.inside.hx, shelves.inside.hz, shelves.inside.radius], `${w}`).toEqual([41.75 - w, 20.75 - w, radius]);
      const scoops = gridfinityScoopPieces(bin({ ...fields, gridfinityScoopFront: true }))!;
      expect([scoops.inside.hx, scoops.inside.hz, scoops.inside.radius], `${w}`).toEqual([41.75 - w, 20.75 - w, radius]);
      const compartments = gridfinityCompartmentPieces(bin({ ...fields, gridfinityCompartmentsX: 2, gridfinityScoopFront: true, gridfinityCompartmentLabels: [{ column: 0, row: 0, side: "back" }] }))!;
      expect(compartments.floorRounding, `${w}`).toBe(radius);
      compartments.cells.forEach((cell) => {
        expect(cell.inside.radius, `${w}`).toBe(radius);
        expect(cell.scoops?.inside, `${w}`).toEqual(cell.inside);
      });
      expect(compartments.cells[0].labels!.inside.radius, `${w}`).toBe(radius);
      // An open side's pieces run out the wall's thickness to the outline.
      expect(gridfinityLabelPieces(bin({ ...fields, gridfinityLabelBack: true, gridfinityOpenLeft: true }))!.inside.wallThickness, `${w}`).toBe(w);
    }
    expect(gridfinityPlan(bin({ gridfinityWallThickness: 6 })).reach).toBe(8);
    expect(gridfinityPlan(bin()).reach).toBe(5.75);
  });

  it("draws every wall closed and in one piece, up to a solid bin", () => {
    const setups: Array<Record<string, unknown>> = [
      {},
      { gridfinityLip: false, height: 21 },
      { gridfinityOpenFront: true },
      { gridfinityOpenBack: true, gridfinityOpenFront: true, gridfinityOpenLeft: true, gridfinityOpenRight: true },
      { gridfinityHalfGrid: true, width: 20.5, depth: 41.5 },
      { gridfinityScoopFront: true, gridfinityScoopLeft: true },
      { gridfinityLabelBack: true, gridfinityLabelLeft: true },
      { gridfinityCompartmentsX: 3, gridfinityScoopFront: true },
      { height: 7 + GRIDFINITY_LIP_HEIGHT },
    ];
    // Pairwise: each setup at two or three walls, every wall over several setups.
    const walls = [0.8, 1.75, 2.5, 3.75, 6, 99];
    setups.forEach((fields, i) => {
      for (const w of [walls[i % walls.length], walls[(i + 2) % walls.length], walls[(i + 4) % walls.length]]) {
        const label = `${JSON.stringify(fields)} ${w}`;
        const triangles = gridfinityLabelledTriangles(runtime, bin({ ...fields, gridfinityWallThickness: w }));
        expect(edgeProblems(triangles), label).toBe(0);
        expect(components(triangles), label).toBe(1);
      }
    });
  });

  it("leaves out what a narrow inside has no room for, and builds a bin solid where the walls leave less than 1 mm", () => {
    const half = { gridfinityHalfGrid: true, width: 20.5, depth: 41.5 };
    // A half-size cell 20.5 mm wide with a 6 mm wall is 8.5 mm inside: no shelves, no scoops across, fewer compartments.
    expect(gridfinityLabelFits(bin({ ...half, gridfinityWallThickness: 6 }))).toBe(false);
    expect(gridfinityLabelFits(bin({ ...half, gridfinityWallThickness: 5 }))).toBe(true);
    expect(gridfinityScoopPieces(bin({ ...half, gridfinityWallThickness: 7, gridfinityScoopLeft: true, gridfinityScoopRight: true }))).toBeNull();
    // 12 mm walls leave 17.5 mm: room for two 6 mm compartments beside a 1.2 mm divider, not three.
    expect(gridfinityCompartmentCount(bin({ width: 41.5, depth: 41.5, gridfinityWallThickness: 12, gridfinityCompartmentsX: 4 }), "x")).toBe(2);
    expect(gridfinityCompartmentCount(bin({ width: 41.5, depth: 41.5, gridfinityCompartmentsX: 4 }), "x")).toBe(4);
    // 41.5 wide: walls of 20.3 leave 0.9 mm, solid; the floor goes up to the ledge, or the top without the lip.
    expect(gridfinityWallSolid(bin({ width: 41.5, depth: 41.5, gridfinityWallThickness: 20.3 }))).toBe(true);
    expect(gridfinityWallSolid(bin({ width: 41.5, depth: 41.5, gridfinityWallThickness: 20.2 }))).toBe(false);
    expect(gridfinityPlan(bin({ width: 41.5, depth: 41.5, gridfinityWallThickness: 20.3 })).floor).toBeCloseTo(ledge, 9);
    expect(gridfinityPlan(bin({ width: 41.5, depth: 41.5, gridfinityLip: false, height: 21, gridfinityWallThickness: 99 })).floor).toBe(21);
    // Without the lip a solid bin is the block, its top a ring ending 0.5 mm from the middle.
    const block = gridfinityTriangles(bin({ width: 41.5, depth: 41.5, gridfinityLip: false, height: 21, gridfinityWallThickness: 99 }));
    expect(edgeProblems(block)).toBe(0);
    expect(signedVolume(block)).toBeCloseTo(signedVolume(gridfinityTriangles(bin({ width: 41.5, depth: 41.5, gridfinityLip: false, height: 21, gridfinityFloorHeight: 21 }))), 3);
  });

  it("keeps the wall through a saved project, the settings and the exact body, and refuses nonsense", async () => {
    const settings = { gridfinityWallThickness: 2.5 };
    const shape = canonicalizeShape(binShape(settings));
    expect(workplaneShapesEqual(shape, { ...shape, gridfinityWallThickness: 2.4 })).toBe(false);
    const save = (shapes: WorkplaneShape[]) => exportLylProject({
      projectId: "wall",
      projectName: "Wall",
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
    const asset = toolbarShapeAssets.find((entry) => entry.kind === "gridfinity")!;
    expect(makeShapeFromAsset(asset, { x: 0, z: 0 }, settings)).toMatchObject(settings);
    await expect(importLylProject(await save([{ ...shape, gridfinityWallThickness: "thick" } as unknown as WorkplaneShape]))).rejects.toThrow("gridfinityWallThickness must be a finite number");
    await expect(importLylProject(await save([{ ...shape, gridfinityWallThickness: -1 }]))).rejects.toThrow("gridfinityWallThickness is outside the supported range");
    // The mesh that booleans and exports use has the thicker wall.
    const meshVolume = (s: WorkplaneShape) => { const { vertices, faces } = meshForShape(s); return signedVolume(faces.map((face) => face.map((i) => vertices[i]) as V[])); };
    expect(meshVolume(shape)).toBeGreaterThan(meshVolume(canonicalizeShape(binShape({}))) + 100);
  });
});

describe("gridfinity lip chamfer", () => {
  // The edge tool's chamfer of c on the lip's top: c down the outer wall, c / sqrt 2 in and down the slope (0.1768 at 0.25).
  const chamfered = (c: number) => [[0, 21 + GRIDFINITY_LIP_HEIGHT - c], [c * Math.SQRT1_2, 21 + GRIDFINITY_LIP_HEIGHT - c * Math.SQRT1_2]];

  it("leaves the lip sharp unless a chamfer is set", () => {
    const sharp = gridfinityTriangles(bin());
    for (const value of [0, -0.3, Number.NaN, undefined]) expect(gridfinityTriangles(bin({ gridfinityLipChamfer: value })), `${value}`).toEqual(sharp);
    expect(gridfinityWallProfile(gridfinityPlan(bin()))[1]).toEqual([0, 21 + GRIDFINITY_LIP_HEIGHT]);
  });

  it("takes a chamfer of up to 1 mm, on a bin with the lip only", () => {
    expect(gridfinityLipChamfer(bin({ gridfinityLipChamfer: 0.25 }))).toBe(0.25);
    expect(gridfinityLipChamfer(bin({ gridfinityLipChamfer: 2 }))).toBe(MAX_GRIDFINITY_LIP_CHAMFER);
    expect(gridfinityLipChamfer(bin({ gridfinityLipChamfer: -1 }))).toBe(0);
    expect(gridfinityLipChamfer(bin())).toBe(0);
    expect(gridfinityLipChamfer(bin({ gridfinityLipChamfer: 0.123 }))).toBe(0.12);
    expect(gridfinityLipChamfer(bin({ gridfinityLipChamfer: 1e-6 }))).toBe(0);
    expect(gridfinityTriangles(bin({ gridfinityLipChamfer: 0.004 }))).toEqual(gridfinityTriangles(bin()));
    expect(gridfinityLipChamfer(bin({ gridfinityLip: false, height: 21, gridfinityLipChamfer: 0.5 }))).toBe(0);
    expect(gridfinityLipChamfer(plate({ gridfinityLipChamfer: 0.5 }))).toBe(0);
    expect(gridfinityTriangles(plate({ gridfinityLipChamfer: 0.5 }))).toEqual(gridfinityTriangles(plate()));
    expect(gridfinityTriangles(bin({ gridfinityLip: false, height: 21, gridfinityLipChamfer: 0.5 }))).toEqual(gridfinityTriangles(bin({ gridfinityLip: false, height: 21 })));
  });

  it("chamfers the lip's top as the edge tool does, and leaves the rest of the wall as it is", () => {
    for (const c of [0.25, 1]) {
      const sharp = gridfinityWallProfile(gridfinityPlan(bin()));
      const wall = gridfinityWallProfile(gridfinityPlan(bin({ gridfinityLipChamfer: c })));
      expect(wall.length).toBe(sharp.length + 1);
      expect(wall[0]).toEqual(sharp[0]);
      [0, 1].forEach((k) => wall[1 + k].forEach((n, i) => expect(n, `${c} ${k} ${i}`).toBeCloseTo(chamfered(c)[k][i], 9)));
      expect(wall.slice(3)).toEqual(sharp.slice(2));
    }
    expect(chamfered(0.25)[1][0]).toBeCloseTo(0.1768, 4);
    // The exact body is built from the sharp wall and has the chamfer cut afterwards.
    expect(gridfinityWallProfile(gridfinityPlan(bin({ gridfinityLipChamfer: 0.5 })), 0, 0)).toEqual(gridfinityWallProfile(gridfinityPlan(bin()), 0));
  });

  it("takes off the ring under the chamfer, as calculated by hand", () => {
    const plain = signedVolume(gridfinityTriangles(bin()));
    for (const c of [0.25, 1]) {
      // A triangle of c along the wall and c along the slope, c * c / (2 * sqrt 2), swept round the outline at its centroid, c / (3 * sqrt 2) in.
      const inset = c / (3 * Math.SQRT2);
      const length = 2 * (83.5 - 2 * inset + 41.5 - 2 * inset) - (8 - 2 * Math.PI) * (3.75 - inset);
      const removed = (c * c) / (2 * Math.SQRT2) * length;
      expect((plain - signedVolume(gridfinityTriangles(bin({ gridfinityLipChamfer: c })))) / removed, `${c}`).toBeCloseTo(1, 2);
    }
  });

  it("draws every chamfered bin closed and in one piece, its top lowered by the chamfer", () => {
    const front = { gridfinityOpenFront: true };
    for (const fields of [
      {},
      front,
      { gridfinityOpenLeft: true, gridfinityOpenBack: true },
      { gridfinityHalfGrid: true, width: 20.5, depth: 41.5 },
      { gridfinityMagnets: true, gridfinityScoopFront: true, gridfinityLabelBack: true },
      { gridfinityCompartmentsX: 3, gridfinityCompartmentsZ: 2, gridfinityScoopFront: true },
      { height: 7 + GRIDFINITY_LIP_HEIGHT },
    ]) {
      for (const c of [0.25, 1]) {
        const triangles = gridfinityTriangles(bin({ ...fields, gridfinityLipChamfer: c }));
        const label = `${JSON.stringify(fields)} ${c}`;
        expect(edgeProblems(triangles), label).toBe(0);
        expect(components(triangles), label).toBe(1);
        const height = ((fields as { height?: number }).height ?? 21 + GRIDFINITY_LIP_HEIGHT) - c * Math.SQRT1_2;
        expect(bounds(triangles).max[1], label).toBeCloseTo(height, 9);
      }
    }
  });

  it("keeps the chamfer through a saved project, the settings and the exact body, and refuses nonsense", async () => {
    const settings = { gridfinityLipChamfer: 0.25 };
    const shape = canonicalizeShape(binShape(settings));
    expect(workplaneShapesEqual(shape, { ...shape, gridfinityLipChamfer: 0.3 })).toBe(false);
    const save = (shapes: WorkplaneShape[]) => exportLylProject({
      projectId: "chamfer",
      projectName: "Chamfer",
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
    const asset = toolbarShapeAssets.find((entry) => entry.kind === "gridfinity")!;
    expect(makeShapeFromAsset(asset, { x: 0, z: 0 }, settings)).toMatchObject(settings);
    await expect(importLylProject(await save([{ ...shape, gridfinityLipChamfer: "small" } as unknown as WorkplaneShape]))).rejects.toThrow("gridfinityLipChamfer must be a finite number");
    await expect(importLylProject(await save([{ ...shape, gridfinityLipChamfer: -1 }]))).rejects.toThrow("gridfinityLipChamfer is outside the supported range");
    // The mesh that booleans and exports use has the chamfer.
    const meshVolume = (s: WorkplaneShape) => { const { vertices, faces } = meshForShape(s); return signedVolume(faces.map((face) => face.map((i) => vertices[i]) as V[])); };
    expect(meshVolume(canonicalizeShape(binShape({})))).toBeGreaterThan(meshVolume(shape) + 3);
  });
});

describe("gridfinity lip chamfer on a set wall", () => {
  const top = 21;
  const lipTop = top + GRIDFINITY_LIP_HEIGHT;

  it("chamfers the lip's top the same on a thin wall and above a ledge, and leaves the wall below as it is", () => {
    for (const wall of [1.2, 3]) {
      for (const c of [0.25, 1]) {
        const label = `${wall} ${c}`;
        const sharp = gridfinityWallProfile(gridfinityPlan(bin({ gridfinityWallThickness: wall })));
        const chamfered = gridfinityWallProfile(gridfinityPlan(bin({ gridfinityWallThickness: wall, gridfinityLipChamfer: c })));
        expect(chamfered.length, label).toBe(sharp.length + 1);
        expect(chamfered[0], label).toEqual(sharp[0]);
        [[0, lipTop - c], [c * Math.SQRT1_2, lipTop - c * Math.SQRT1_2]].forEach((point, k) => point.forEach((n, i) => expect(chamfered[1 + k][i], `${label} ${k} ${i}`).toBeCloseTo(n, 9)));
        expect(chamfered.slice(3), label).toEqual(sharp.slice(2));
      }
    }
    // Above 1.75 mm the wall stops at the ledge 0.85 mm under 7 mm per height unit, under the chamfered lip.
    const ledged = gridfinityWallProfile(gridfinityPlan(bin({ gridfinityWallThickness: 3, gridfinityLipChamfer: 1 })));
    expect(ledged).toContainEqual([1.75, top - 0.85]);
    expect(ledged).toContainEqual([3, top - 0.85]);
  });

  it("draws chamfered bins with thick walls closed and in one piece, their top lowered by the chamfer", () => {
    for (const fields of [
      { gridfinityWallThickness: 4, gridfinityLipChamfer: 0.25 },
      { gridfinityWallThickness: 4, gridfinityLipChamfer: 1, gridfinityOpenFront: true },
      { gridfinityWallThickness: 2.5, gridfinityLipChamfer: 0.5, gridfinityCompartmentsX: 2, gridfinityScoopFront: true },
      { gridfinityWallThickness: 4, gridfinityLipChamfer: 1, gridfinityOpenFront: true, gridfinityCompartmentsX: 2, gridfinityCompartmentsZ: 2 },
    ]) {
      const label = JSON.stringify(fields);
      const triangles = gridfinityTriangles(bin(fields));
      expect(edgeProblems(triangles), label).toBe(0);
      expect(components(triangles), label).toBe(1);
      expect(bounds(triangles).max[1], label).toBeCloseTo(lipTop - fields.gridfinityLipChamfer * Math.SQRT1_2, 9);
    }
  });
});

describe("gridfinity partly open side", { timeout: 60_000 }, () => {
  let runtime: ManifoldToplevel;

  beforeAll(async () => {
    runtime = await manifoldModule();
    runtime.setup();
  });

  // A bin of 2 x 1 x 3 units: 83.5 x 41.5, the lip's top at 25.4, the floor at 5.95, the wall 0.95 mm.
  const front = { gridfinityOpenFront: true };
  const opening = (entry: Record<string, unknown>) => ({ ...front, gridfinityOpenings: [{ side: "front", ...entry }] });

  it("opens a switched side in full on a bin its wall makes solid, whatever opening is set", () => {
    const solid = { width: 83.5, depth: 41.5, height: 25.4, gridfinityType: "bin" as const, gridfinityLip: true, gridfinityWallThickness: 20.75, ...front };
    const set = { ...solid, gridfinityOpenings: [{ side: "front", width: 20, depth: 10 }] };
    expect(gridfinityWallSolid(set)).toBe(true);
    expect(gridfinityPlan(set).open.front).toBe(true);
    expect(gridfinityPlan(set).notches).toEqual([]);
    expect(gridfinityTriangles(set)).toEqual(gridfinityTriangles(solid));
  });

  it("never makes a bin switched open on all four sides solid, a partly open one too: its wall leaves the side open in full", () => {
    const tray = { width: 83.5, depth: 41.5, height: 25.4, gridfinityType: "bin" as const, gridfinityLip: true, gridfinityOpenBack: true, gridfinityOpenFront: true, gridfinityOpenLeft: true, gridfinityOpenRight: true, gridfinityWallThickness: 20.75 };
    const set = { ...tray, gridfinityOpenings: [{ side: "left", width: 10, depth: 10 }] };
    const plan = gridfinityPlan(set);
    expect([plan.solid, plan.floor, plan.notches]).toEqual([false, 5.95, []]);
    expect(plan.open).toEqual({ back: true, front: true, left: true, right: true });
    expect(gridfinityTriangles(set)).toEqual(gridfinityTriangles(tray));
  });

  it("opens the long side of a bin switched open on all four sides as set, its wall leaving room there", () => {
    const tray = { width: 83.5, depth: 41.5, height: 25.4, gridfinityType: "bin" as const, gridfinityLip: true, gridfinityOpenBack: true, gridfinityOpenFront: true, gridfinityOpenLeft: true, gridfinityOpenRight: true, gridfinityWallThickness: 20.75 };
    const plan = gridfinityPlan({ ...tray, gridfinityOpenings: [{ side: "front", width: 10, depth: 10 }] });
    expect([plan.solid, plan.floor]).toEqual([false, 5.95]);
    expect(plan.notches).toHaveLength(1);
    expect(plan.notches[0]).toMatchObject({ side: "front", from: -5, to: 5 });
  });

  it("shows the distance as built beside a side open in full, where the opening runs out to the outline", () => {
    // Left open: the front's straight part runs from the outline at -41.75 to the right corner at 38, 79.75 long.
    const fields = bin({ ...opening({ width: 20, depth: 10, align: "start", distance: 58 }), gridfinityOpenLeft: true });
    const [notch] = gridfinityPlan(fields).notches;
    expect(notch.from).toBeCloseTo(-41.75 + 58, 9);
    expect(gridfinityOpening(fields, "front").distance).toBe(58);
    expect(gridfinityOpeningLimits(fields, "front").distance).toBeCloseTo(59.75, 9);
    // Beyond what the side takes, both the opening and the row stop at the end.
    const far = bin({ ...opening({ width: 20, depth: 10, align: "start", distance: 70 }), gridfinityOpenLeft: true });
    expect(gridfinityPlan(far).notches[0].from).toBeCloseTo(-41.75 + 59.75, 9);
    expect(gridfinityOpening(far, "front").distance).toBeCloseTo(59.75, 9);
  });

  it("builds a bin with no opening set, or one at the full depth and the full wall, exactly as before", () => {
    expect(gridfinityPlan(bin({ gridfinityOpenings: [] }))).toEqual(gridfinityPlan(bin()));
    expect(gridfinityTriangles(bin({ gridfinityOpenings: [] }))).toEqual(gridfinityTriangles(bin()));
    for (const entry of [{}, { width: 76, depth: 19.45 }, { width: 75.6 }, { depth: 19.1 }, { align: "start", distance: 3 }]) {
      const label = JSON.stringify(entry);
      expect(gridfinityPlan(bin(opening(entry))), label).toEqual(gridfinityPlan(bin(front)));
      expect(gridfinityTriangles(bin(opening(entry))), label).toEqual(gridfinityTriangles(bin(front)));
    }
    // An entry for a side that is not open is kept and does nothing.
    expect(gridfinityPlan(bin({ gridfinityOpenings: [{ side: "front", width: 20 }] }))).toEqual(gridfinityPlan(bin()));
  });

  it("keeps a valid entry for each side once, within what a saved project takes", () => {
    expect(normalizeGridfinityOpenings(undefined)).toBeUndefined();
    expect(normalizeGridfinityOpenings([
      { side: "front", depth: 10, width: 20, align: "end", distance: 1.4 },
      { side: "front", depth: 3 },
      { side: "top", depth: 3 },
      { side: "left", depth: Number.NaN, width: "wide", align: "sideways", distance: -2 },
      null,
    ])).toEqual([{ side: "front", depth: 10, width: 20, align: "end", distance: 1.4 }, { side: "left", distance: 0 }]);
  });

  it("places an opening on the straight part of its wall, centred or from either end", () => {
    // The front wall's straight part: 83.5 less the two corners of 3.75 mm, from -38 to 38.
    expect(gridfinityPlan(bin(opening({ width: 50, depth: 10 }))).notches).toEqual([{ side: "front", from: -25, to: 25, bottom: 15.4 }]);
    expect(gridfinityPlan(bin(opening({ width: 20, depth: 10, align: "start", distance: 5 }))).notches[0]).toMatchObject({ from: -33, to: -13 });
    expect(gridfinityPlan(bin(opening({ width: 20, depth: 10, align: "end", distance: 5 }))).notches[0]).toMatchObject({ from: 13, to: 33 });
    // A distance that would run off the wall stops at its end.
    expect(gridfinityPlan(bin(opening({ width: 20, depth: 10, align: "start", distance: 100 }))).notches[0]).toMatchObject({ from: 18, to: 38 });
    // The side walls run deep: 41.5 less two corners, from -17 to 17; start is the back.
    const left = gridfinityPlan(bin({ gridfinityOpenLeft: true, gridfinityOpenings: [{ side: "left", width: 10, depth: 10, align: "start", distance: 2 }] }));
    expect(left.notches).toEqual([{ side: "left", from: -15, to: -5, bottom: 15.4 }]);
    expect(left.open.left).toBe(false);
    expect(left.switched.left).toBe(true);
  });

  it("keeps an opening within its sizes and snaps it onto the full wall, the floor and off the ledge", () => {
    const notch = (entry: Record<string, unknown>, more: Record<string, unknown> = {}) => gridfinityPlan(bin({ ...opening(entry), ...more })).notches[0];
    expect(notch({ width: 2, depth: 10 })).toMatchObject({ from: -2.5, to: 2.5 });
    expect(notch({ width: 20, depth: 1 })).toMatchObject({ bottom: 23.4 });
    // A full width with less depth lowers the wall between the corners; a full depth with less width is a slot to the floor.
    expect(notch({ depth: 10 })).toMatchObject({ from: -38, to: 38, bottom: 15.4 });
    expect(notch({ width: 20 })).toMatchObject({ from: -10, to: 10, bottom: 5.95 });
    expect(notch({ width: 20, depth: 19.2 })).toMatchObject({ bottom: 5.95 });
    // Off the ledge and dividers' top, 0.85 mm under 21, so their faces never meet the opening's bottom.
    expect(notch({ width: 20, depth: 5.25 }).bottom).toBeCloseTo(20.2, 9);
    expect(notch({ width: 20, depth: 5.28 }).bottom).toBeCloseTo(20.1, 9);
    // Measured from the lip's top after a chamfer.
    expect(notch({ width: 20, depth: 10 }, { gridfinityLipChamfer: 1 }).bottom).toBeCloseTo(25.4 - Math.SQRT1_2 - 10, 5);
    // A raised floor stops it.
    expect(notch({ width: 20, depth: 15 }, { gridfinityFloorHeight: 12 })).toMatchObject({ bottom: 12 });
  });

  it("keeps an opening off the corners, as wide as the wall is thick, and runs it to an open neighbour's edge", () => {
    expect(gridfinityPlan(bin({ ...opening({ depth: 10 }), gridfinityWallThickness: 4 })).notches[0]).toMatchObject({ from: -37.75, to: 37.75 });
    expect(gridfinityPlan(bin({ ...opening({ depth: 10 }), gridfinityOpenLeft: true })).notches[0]).toMatchObject({ from: -41.75, to: 38 });
    // No opening on a bin built solid by its wall.
    expect(gridfinityPlan(bin({ ...opening({ width: 20, depth: 10 }), gridfinityWallThickness: 20.75 })).notches).toEqual([]);
  });

  it("takes the wall's setting when a side stays partly closed, even with all four switched open", () => {
    const all = { gridfinityOpenBack: true, gridfinityOpenFront: true, gridfinityOpenLeft: true, gridfinityOpenRight: true, gridfinityWallThickness: 2 };
    expect(gridfinityPlan(bin(all)).wallThickness).toBe(0.95);
    expect(gridfinityPlan(bin({ ...all, gridfinityOpenings: [{ side: "front", width: 20 }] })).wallThickness).toBe(2);
  });

  it("leaves shelves and scoops off a side switched open, partly or fully", () => {
    const shelved = { gridfinityLabelFront: true, gridfinityLabelBack: true, gridfinityScoopFront: true };
    expect(gridfinityLabelPieces(bin({ ...opening({ width: 20, depth: 10 }), ...shelved }))!.shelves).toHaveLength(1);
    expect(gridfinityScoopPieces(bin({ ...opening({ width: 20, depth: 10 }), ...shelved }))).toBeNull();
    expect(gridfinityLabelMaxWidth(bin({ ...opening({ width: 20, depth: 10 }), ...shelved }), "back")).toBe(gridfinityLabelMaxWidth(bin({ gridfinityLabelBack: true }), "back"));
    expect(gridfinityHasPieces(bin(opening({ width: 20, depth: 10 })))).toBe(true);
    expect(gridfinityHasPieces(bin(opening({})))).toBe(false);
  });

  it("cuts the wall's own section above the opening's bottom, the floor's rounding with it", () => {
    const plan = gridfinityPlan(bin(opening({ width: 50, depth: 10 })));
    expect(gridfinityOpeningSection(plan, plan.notches[0], 0).map(([u, y]) => [Math.round(u * 1e6) / 1e6, Math.round(y * 1e6) / 1e6])).toEqual([[-2, 15.4], [0.95, 15.4], [0.95, 19.35], [2.6, 21], [1.9, 21.7], [1.9, 23.5], [0, 25.4], [0, 26.4], [-2, 26.4]]);
    const slot = gridfinityPlan(bin(opening({ width: 20 })));
    const rounded = gridfinityOpeningSection(slot, slot.notches[0], 2.8);
    expect(rounded[1][0]).toBeCloseTo(0.95 + 2.8, 9);
    expect(rounded[1][1]).toBeCloseTo(5.95, 9);
    const shallow = gridfinityPlan(bin(opening({ width: 50, depth: 5 })));
    const [, start] = gridfinityOpeningSection(shallow, shallow.notches[0], 0);
    expect(start[0]).toBeCloseTo(0.95 + (20.4 - 19.35), 9);
    expect(start[1]).toBeCloseTo(20.4, 9);
  });

  it("draws the bin again when an opening changes", () => {
    const shape = binShape(opening({ width: 20, depth: 10 }));
    const deeper = { ...shape, gridfinityOpenings: [{ side: "front" as const, width: 20, depth: 12 }] };
    expect(shapeGeometrySignature(deeper)).not.toBe(shapeGeometrySignature(shape));
    expect(tapeShapeTopologyKey(deeper)).not.toBe(tapeShapeTopologyKey(shape));
  });

  it("reads and writes one side's opening as the panel shows it", () => {
    const shape = bin(opening({ width: 20, depth: 10, align: "end", distance: 3 }));
    expect(gridfinityOpening(shape, "front")).toEqual({ depth: 10, width: 20, align: "end", distance: 3 });
    expect(gridfinityOpening(bin(front), "front")).toEqual({ depth: 19.45, width: 76, align: "middle", distance: 0 });
    expect(gridfinityOpeningLimits(shape, "front")).toEqual({ depth: { min: 2, max: 19.45 }, width: { min: 5, max: 76 }, distance: 56 });
    expect(gridfinityOpeningPatch(shape, "front", { width: 30 })).toEqual({ gridfinityOpenings: [{ side: "front", width: 30, depth: 10, align: "end", distance: 3 }] });
    expect(gridfinityOpeningPatch(bin(front), "front", { depth: 8 })).toEqual({ gridfinityOpenings: [{ side: "front", depth: 8 }] });
  });

  it("cuts every width up to half a millimetre under the largest, and the whole side from there, beside an open side too", () => {
    const beside = (width: number) => gridfinityPlan(bin({ ...opening({ width, depth: 10 }), gridfinityOpenLeft: true })).notches[0];
    const widths = Array.from({ length: 71 }, (_, index) => 5 + index).map((width) => beside(width).to - beside(width).from);
    widths.forEach((width, index) => expect(width).toBeCloseTo(5 + index, 9));
    for (const width of [75.5, 76]) expect(beside(width), String(width)).toMatchObject({ from: -41.75, to: 38 });
    expect(gridfinityOpeningLimits(bin({ ...opening({ depth: 10 }), gridfinityOpenLeft: true }), "front").width.max).toBe(76);
  });

  it("opens a side in full where its straight part has no room for the narrowest opening", () => {
    const small = bin({ width: 41.5, ...opening({ width: 10, depth: 5 }), gridfinityWallThickness: 19 });
    expect(gridfinityPlan(small).open.front).toBe(true);
    expect(gridfinityPlan(small).notches).toEqual([]);
    expect(gridfinityOpeningFits(small, "front")).toBe(false);
    expect(gridfinityOpeningFits(bin(opening({ width: 10, depth: 5 })), "front")).toBe(true);
    expect(gridfinityOpeningFits(bin(), "front")).toBe(false);
  });

  it("says why a compartment's label shelf is left out: its side open in full, or switched open", () => {
    const cellOf = (fields: Record<string, unknown>) => gridfinityCompartments(bin({ gridfinityCompartmentsX: 3, gridfinityCompartmentsZ: 2, ...fields }))!.cells.find((cell) => cell.column === 1 && cell.row === 1)!;
    expect(gridfinityCompartmentLabelLeftOut(cellOf(front), "front")).toBe("open");
    expect(gridfinityCompartmentLabelLeftOut(cellOf(opening({ width: 20, depth: 10 })), "front")).toBe("switched");
    expect(gridfinityCompartmentLabelLeftOut(cellOf(opening({ width: 20, depth: 10 })), "back")).toBeNull();
    expect(gridfinityCompartmentLabelLeftOut(cellOf({}), "front")).toBeNull();
  });

  it("keeps the openings through a saved project, the exact body and the MCP, and not as settings, and refuses nonsense", async () => {
    const openings = [{ side: "front" as const, depth: 10, width: 30, align: "end" as const, distance: 3 }, { side: "left" as const, width: 12 }];
    const shape = canonicalizeShape(binShape({ gridfinityOpenFront: true, gridfinityOpenLeft: true, gridfinityOpenings: openings }));
    const [entry, other] = openings;
    for (const change of [
      { gridfinityOpenings: [entry] },
      { gridfinityOpenings: [{ ...entry, side: "back" as const }, other] },
      { gridfinityOpenings: [{ ...entry, depth: 11 }, other] },
      { gridfinityOpenings: [{ ...entry, width: 31 }, other] },
      { gridfinityOpenings: [{ ...entry, align: "start" as const }, other] },
      { gridfinityOpenings: [{ ...entry, distance: 4 }, other] },
    ]) {
      expect(workplaneShapesEqual(shape, { ...shape, ...change }), JSON.stringify(change)).toBe(false);
    }
    expect(workplaneShapesEqual(shape, { ...shape, gridfinityOpenings: [{ ...entry }, { ...other }] })).toBe(true);
    const save = (shapes: WorkplaneShape[]) => exportLylProject({ projectId: "openings", projectName: "Openings", createdAt: 1, modifiedAt: 2, shapes, history: [editorHistoryEntry(shapes, [])], historyIndex: 0, assets: [], workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0 });
    const [loaded] = (await importLylProject(await save([shape]))).shapes;
    expect(workplaneShapesEqual(loaded, shape)).toBe(true);
    expect(loaded.gridfinityOpenings).toEqual(openings);
    for (const wrong of [{ gridfinityOpenings: {} }, { gridfinityOpenings: [{ side: "top" }] }, { gridfinityOpenings: [{ side: "front", depth: "deep" }] }, { gridfinityOpenings: [{ side: "front", width: -1 }] }, { gridfinityOpenings: [{ side: "front", distance: 2e6 }] }, { gridfinityOpenings: [{ side: "front", align: "left" }] }, { gridfinityOpenings: [{ side: "front" }, { side: "front" }] }, { gridfinityOpenings: Array(5).fill({ side: "front" }) }]) {
      await expect(importLylProject(await save([{ ...shape, ...wrong } as unknown as WorkplaneShape])), JSON.stringify(wrong)).rejects.toThrow();
    }
    expect(sceneShape(shape)).toMatchObject({ gridfinityOpenings: openings });
    rememberManifoldRuntime(runtime);
    expect(cadModifierGridfinityForShape(shape)).toMatchObject({ gridfinityOpenings: openings });
    // The openings belong to one bin's size, as the dividers' places do.
    expect(normalizeShapeCustomizations({ gridfinity: { gridfinityOpenings: openings } }, {}).gridfinity ?? {}).not.toHaveProperty("gridfinityOpenings");
    expect(shapeDefaultsFromShape(shape) ?? {}).not.toHaveProperty("gridfinityOpenings");
    // Through the MCP as a list or as the JSON text layerling_read_scene reports.
    expect(mcpShapeSummary(shape).settings).toMatchObject({ gridfinityOpenings: JSON.stringify(openings) });
    expect(gridfinityListPatch(mcpGridfinityListParams({ gridfinityOpenings: JSON.stringify(openings) }))).toStrictEqual({ gridfinityOpenings: openings });
    expect(gridfinityListPatch(mcpGridfinityListParams({ gridfinityOpenings: [] }))).toStrictEqual({ gridfinityOpenings: undefined });
    // What the MCP gives outside what a saved project takes is kept within it, where the bin would clamp it anyway.
    const wide = canonicalizeShape(binShape({ gridfinityOpenFront: true, ...gridfinityListPatch({ gridfinityOpenings: [{ side: "front", depth: -3, width: 2e6, align: "end", distance: -2 }] }) }));
    const [reloaded] = (await importLylProject(await save([wide]))).shapes;
    expect(workplaneShapesEqual(reloaded, wide)).toBe(true);
    expect(gridfinityPlan(reloaded).notches).toEqual(gridfinityPlan(binShape({ gridfinityOpenFront: true, gridfinityOpenings: [{ side: "front", depth: -3, width: 2e6, align: "end", distance: -2 }] })).notches);
    // The mesh that booleans and exports use has the notches.
    const meshVolume = (s: WorkplaneShape) => { const { vertices, faces } = meshForShape(s); return signedVolume(faces.map((face) => face.map((i) => vertices[i]) as V[])); };
    expect(meshVolume(shape)).toBeLessThan(meshVolume({ ...shape, gridfinityOpenFront: false, gridfinityOpenLeft: false }) - 100);
  });

  it("draws a partly open bin closed and in one piece, with the wall's volume taken out", () => {
    for (const fields of [
      opening({ width: 30, depth: 10 }),
      opening({ width: 20 }),
      { ...opening({ depth: 8 }), gridfinityWallThickness: 2.5 },
      { ...opening({ width: 20, depth: 12, align: "start", distance: 1.4 }), gridfinityWallThickness: 4, gridfinityLipChamfer: 0.5 },
      { ...opening({ width: 20 }), gridfinityCompartmentsX: 3 },
      { ...opening({ width: 20 }), gridfinityScoopBack: true },
      { ...opening({ width: 20, depth: 10 }), gridfinityLip: false, height: 21 },
      { gridfinityOpenLeft: true, gridfinityOpenings: [{ side: "left", width: 12, depth: 6 }], gridfinityHalfGrid: true, width: 20.5, depth: 41.5 },
    ]) {
      const label = JSON.stringify(fields);
      const triangles = gridfinityLabelledTriangles(runtime, bin(fields));
      expect(edgeProblems(triangles), label).toBe(0);
      expect(components(triangles), label).toBe(1);
      expect(signedVolume(triangles), label).toBeLessThan(signedVolume(gridfinityLabelledTriangles(runtime, bin({ ...fields, gridfinityOpenFront: false, gridfinityOpenLeft: false }))) - 1);
    }
  });
});

describe("gridfinity notch corners", { timeout: 60_000 }, () => {
  let runtime: ManifoldToplevel;

  beforeAll(async () => {
    runtime = await manifoldModule();
    runtime.setup();
  });

  // A bin of 2 x 1 x 3 units: the lip's top at 25.4, the floor at 5.95, the front's straight part from -38 to 38.
  const opening = (entry: Record<string, unknown>, fields: Record<string, unknown> = {}) => bin({ gridfinityOpenFront: true, gridfinityOpenings: [{ side: "front", ...entry }], ...fields });
  // What the notch follows inside: the floor's rounding (2.8 mm with the wall of 0.95, Discussion #2766) and the compartments' edges.
  const insideOf = (fields: ReturnType<typeof bin>) => gridfinityOpeningInside(gridfinityPlan(fields), gridfinityCompartmentPieces(fields));
  const cornersOf = (fields: ReturnType<typeof bin>) => {
    const plan = gridfinityPlan(fields);
    return gridfinityOpeningCorners(plan, plan.notches[0], insideOf(fields));
  };

  it("keeps a notch's corners square unless a size is set, the same triangles as before", () => {
    const sharp = opening({ width: 20, depth: 10 });
    const plan = gridfinityPlan(sharp);
    expect(gridfinityOpeningCorners(plan, plan.notches[0], insideOf(sharp))).toEqual({ fromTop: 0, fromBottom: 0, toTop: 0, toBottom: 0 });
    expect(gridfinityOpeningOutline(plan, plan.notches[0], insideOf(sharp))).toBeNull();
    const triangles = gridfinityLabelledTriangles(runtime, sharp);
    for (const fields of [{ gridfinityOpeningCornerSize: 0 }, { gridfinityOpeningCorner: "chamfer", gridfinityOpeningCornerSize: 0 }, { gridfinityOpeningCornerSize: 0.45 }]) {
      expect(gridfinityLabelledTriangles(runtime, { ...sharp, ...fields }), JSON.stringify(fields)).toEqual(triangles);
    }
  });

  it("gives each corner the size set, at most what the notch and the wall beside it take", () => {
    expect(cornersOf(opening({ width: 20, depth: 10 }, { gridfinityOpeningCornerSize: 2 }))).toEqual({ fromTop: 2, fromBottom: 2, toTop: 2, toBottom: 2 });
    // The top corners first, as far as the depth; the bottom ones then at most half the width and what the depth leaves.
    expect(cornersOf(opening({ width: 10, depth: 10 }, { gridfinityOpeningCornerSize: 8 }))).toEqual({ fromTop: 8, fromBottom: 2, toTop: 8, toBottom: 2 });
    expect(cornersOf(opening({ width: 10, depth: 15 }, { gridfinityOpeningCornerSize: 8 }))).toEqual({ fromTop: 8, fromBottom: 5, toTop: 8, toBottom: 5 });
    // The top corners stop at the end of the straight part: 2 mm from the right corner here.
    expect(cornersOf(opening({ width: 20, depth: 10, align: "end", distance: 2 }, { gridfinityOpeningCornerSize: 3 }))).toEqual({ fromTop: 3, fromBottom: 3, toTop: 2, toBottom: 3 });
    // A wall lowered between the corners has no top corners; beside a side open in full the notch's end has none at all.
    expect(cornersOf(opening({ depth: 10 }, { gridfinityOpeningCornerSize: 2 }))).toEqual({ fromTop: 0, fromBottom: 2, toTop: 0, toBottom: 2 });
    expect(cornersOf(opening({ depth: 10 }, { gridfinityOpeningCornerSize: 2, gridfinityOpenLeft: true }))).toEqual({ fromTop: 0, fromBottom: 0, toTop: 0, toBottom: 2 });
    expect(cornersOf(opening({ width: 20, depth: 10, align: "start", distance: 1 }, { gridfinityOpeningCornerSize: 2, gridfinityOpenLeft: true }))).toEqual({ fromTop: 1, fromBottom: 2, toTop: 2, toBottom: 2 });
    // To 0.01 mm, never more than set unless what is left would be under 0.01 mm, and square under 0.5 mm.
    expect(cornersOf(opening({ width: 20, depth: 10 }, { gridfinityOpeningCornerSize: 1.237 }))).toEqual({ fromTop: 1.24, fromBottom: 1.24, toTop: 1.24, toBottom: 1.24 });
    expect(cornersOf(opening({ width: 20, depth: 10, align: "end", distance: 0.95 }, { gridfinityOpeningCornerSize: 2 }))).toMatchObject({ toTop: 0.95 });
    expect(cornersOf(opening({ width: 20, depth: 10, align: "end", distance: 0.95 }, { gridfinityOpeningCornerSize: 0.99 }))).toMatchObject({ toTop: 0.95, fromTop: 0.99 });
    expect(cornersOf(opening({ width: 20, depth: 10, align: "end", distance: 1.005 }, { gridfinityOpeningCornerSize: 1 }))).toMatchObject({ toTop: 1.005, fromTop: 1 });
    expect(cornersOf(opening({ width: 20, depth: 10, align: "end", distance: 0.45 }, { gridfinityOpeningCornerSize: 2 }))).toMatchObject({ toTop: 0 });
  });

  it("keeps a slot's top corners above the floor's rounding, which the dividers' check counts on", () => {
    // 2 height units: the lip's top at 18.4, a slot to the floor 12.45 deep, the rounding 2.8 mm.
    const low = { height: 14 + GRIDFINITY_LIP_HEIGHT, gridfinityOpeningCornerSize: 10 };
    expect(cornersOf(opening({ width: 20 }, { ...low, gridfinityCompartmentsX: 3 }))).toEqual({ fromTop: 9.65, fromBottom: 2.8, toTop: 9.65, toBottom: 2.8 });
    // A bin without dividers has the same rounding (Discussion #2766); without one in the section there is nothing to stay above.
    expect(cornersOf(opening({ width: 20 }, low))).toEqual({ fromTop: 9.65, fromBottom: 2.8, toTop: 9.65, toBottom: 2.8 });
    const plan = gridfinityPlan(opening({ width: 20 }, low));
    expect(gridfinityOpeningCorners(plan, plan.notches[0], { rounding: 0 })).toEqual({ fromTop: 10, fromBottom: 2.45, toTop: 10, toBottom: 2.45 });
  });

  it("brings a corner down 0.01 mm at a time while it would end within 0.01 mm of a crease of the wall's section", () => {
    // A bin's slot to the floor: its section's rounding turns at 5.95 + 2.8 (1 - cos 56.25 degrees), 1.2444 up.
    // A corner of 1.25 ends 0.0056 over it, 1.24 0.0044 under it, 1.23 0.0144 under it.
    expect(2.8 * (1 - Math.cos((5 * Math.PI) / 16))).toBeCloseTo(1.2444, 4);
    expect(cornersOf(opening({ width: 20 }, { gridfinityScoopBack: true, gridfinityOpeningCornerSize: 1.25 }))).toMatchObject({ fromBottom: 1.23, toBottom: 1.23 });
    expect(cornersOf(opening({ width: 20 }, { gridfinityOpeningCornerSize: 1.25 }))).toMatchObject({ fromBottom: 1.23, toBottom: 1.23 });
    // Without that rounding the same corner keeps the size set.
    const plan = gridfinityPlan(opening({ width: 20 }, { gridfinityOpeningCornerSize: 1.25 }));
    expect(gridfinityOpeningCorners(plan, plan.notches[0], { rounding: 0 })).toMatchObject({ fromBottom: 1.25, toBottom: 1.25 });
  });

  it("brings a corner down while it would leave a sliver of wall beside the corner's seam or cross a crease just beside it", () => {
    // 1.905 mm of straight wall beside the notch's right end: all of it ends 0.005 mm under the lip's crease at 23.5
    // (25.4 - 1.9), 1.9 leaves 0.005 mm of wall, 1.89 ends 0.01 mm over the crease; 1.88 is clear of both.
    const { toTop } = cornersOf(opening({ width: 20, depth: 10, align: "end", distance: 1.905 }, { gridfinityOpeningCornerSize: 2 }));
    expect(toTop).toBe(1.88);
    // A wall lowered across a 1 x 1 bin, 16 mm from its top: its bottom corners of 10 end on the corners' seams at 17,
    // and the support's foot at 26.35 crosses them 0.05 mm under their end, 0.00013 mm from the seam; they come down
    // until it crosses 0.01 mm or more from it.
    const plan = gridfinityPlan(bin({ width: 41.5, depth: 41.5, height: 28 + GRIDFINITY_LIP_HEIGHT, gridfinityOpenFront: true, gridfinityOpenings: [{ side: "front", depth: 16 }], gridfinityOpeningCornerSize: 10 }));
    const lowered = gridfinityOpeningCorners(plan, plan.notches[0], gridfinityOpeningInside(plan, null));
    const fromBottom = lowered.fromBottom;
    expect(fromBottom).toBeLessThan(10);
    const dy = plan.notches[0].bottom + fromBottom - 26.35;
    expect(dy <= 0 || fromBottom - Math.sqrt(fromBottom ** 2 - dy ** 2) >= 0.01).toBe(true);
  });

  it("keeps a divided bin's corners at the size set, the compartments' edges not counted", () => {
    // A slot to the floor at the right end of a bin with three compartments: its bottom corner there stood square up to 3.
    for (const size of [0.5, 1, 2, 3.5]) {
      expect(cornersOf(opening({ width: 20, align: "end", distance: 0 }, { gridfinityCompartmentsX: 3, gridfinityOpeningCornerSize: size })), String(size)).toMatchObject({ toBottom: size, fromBottom: size });
    }
    // A notch as deep as a 2.5 mm wall and a chamfered lip leave: its top corners of 4 to 6 came out at 3.85.
    for (const size of [4, 5, 6]) {
      expect(cornersOf(opening({ width: 27.5, depth: 21 }, { gridfinityWallThickness: 2.5, gridfinityLipChamfer: 0.5, gridfinityCompartmentsX: 3, gridfinityOpeningCornerSize: size })), String(size)).toMatchObject({ fromTop: size, toTop: size });
    }
  });

  it("draws the outline seen from the front: the flat bottom, the ends, and out over the top", () => {
    const plan = gridfinityPlan(opening({ width: 20, depth: 10 }, { gridfinityOpeningCorner: "chamfer", gridfinityOpeningCornerSize: 2 }));
    const outline = gridfinityOpeningOutline(plan, plan.notches[0], gridfinityOpeningInside(plan, null))!;
    expect(outline.notch).toEqual({ side: "front", from: -12, to: 12, bottom: 15.4 });
    // Along the front from its start at -12; up to 2 mm over the lip's top.
    expect(outline.outline.map(([t, y]) => [Math.round(t * 1e6) / 1e6, Math.round(y * 1e6) / 1e6])).toEqual([
      [0, 27.4], [0, 25.4], [2, 23.4], [2, 17.4], [4, 15.4], [20, 15.4], [22, 17.4], [22, 23.4], [24, 25.4], [24, 27.4],
    ]);
    const round = gridfinityPlan(opening({ width: 20, depth: 10 }, { gridfinityOpeningCornerSize: 2 }));
    const arcs = gridfinityOpeningOutline(round, round.notches[0], gridfinityOpeningInside(round, null))!.outline;
    expect(arcs).toHaveLength(2 + 4 * 9);
    // Halfway round the bottom corner at the start, about its centre 2 mm in and up.
    expect(arcs.some(([t, y]) => Math.abs(t - (4 - Math.SQRT2)) < 1e-9 && Math.abs(y - (17.4 - Math.SQRT2)) < 1e-9)).toBe(true);
  });

  it("puts each corner at its own end of the outline on the back, which runs the other way", () => {
    // A back notch from 16 to 36, 2 mm from the straight part's end at 38: its top corner there takes 2 mm, at 16 3 mm.
    const fields = bin({ gridfinityOpenBack: true, gridfinityOpenings: [{ side: "back", width: 20, depth: 10, align: "end", distance: 2 }], gridfinityOpeningCornerSize: 3 });
    const plan = gridfinityPlan(fields);
    expect(gridfinityOpeningCorners(plan, plan.notches[0], gridfinityOpeningInside(plan, null))).toEqual({ fromTop: 3, fromBottom: 3, toTop: 2, toBottom: 3 });
    // The outline starts from 38 (the frame's start on the back): the 2 mm corner ends 2 along, the 3 mm one 22 along.
    const outline = gridfinityOpeningOutline(plan, plan.notches[0], gridfinityOpeningInside(plan, null))!.outline;
    const has = (t: number, y: number) => outline.some(([u, v]) => Math.abs(u - t) < 1e-9 && Math.abs(v - y) < 1e-9);
    expect(has(2, 25.4 - 2)).toBe(true);
    expect(has(22, 25.4 - 3)).toBe(true);
  });

  it("draws the outline counter-clockwise on every side, whichever way the side runs", () => {
    const area = (points: Array<[number, number]>) => points.reduce((sum, [x0, y0], i) => {
      const [x1, y1] = points[(i + 1) % points.length];
      return sum + (x0 * y1 - x1 * y0) / 2;
    }, 0);
    const areas = (["back", "front", "left", "right"] as const).map((side) => {
      const fields = bin({ ...square, [GRIDFINITY_OPEN_WALL_KEYS[side]]: true, gridfinityOpenings: [{ side, width: 20, depth: 10, align: "start", distance: 4 }], gridfinityOpeningCornerSize: 2 });
      const plan = gridfinityPlan(fields);
      return area(gridfinityOpeningOutline(plan, plan.notches[0], gridfinityOpeningInside(plan, null))!.outline);
    });
    areas.forEach((value) => expect(value).toBeGreaterThan(0));
    areas.forEach((value) => expect(value).toBeCloseTo(areas[0], 9));
  });

  it("offers a corner size up to the largest any corner takes, and shows what is set within it", () => {
    expect(gridfinityOpeningMaxCornerSize(opening({ width: 20, depth: 10 }))).toBe(10);
    expect(gridfinityOpeningMaxCornerSize(opening({ width: 6, depth: 3 }))).toBe(3);
    expect(gridfinityOpeningMaxCornerSize(opening({}))).toBe(0);
    expect(gridfinityOpeningCornerSize(opening({ width: 6, depth: 3 }, { gridfinityOpeningCornerSize: 5 }))).toBe(3);
    expect(gridfinityOpeningCornerSize(opening({ width: 20, depth: 10 }))).toBe(0);
    expect(gridfinityOpeningCornerSize(opening({ width: 20, depth: 10 }, { gridfinityOpeningCornerSize: 1.5 }))).toBe(1.5);
    // As it is built, to 0.01 mm.
    expect(gridfinityOpeningCornerSize(opening({ width: 20, depth: 10 }, { gridfinityOpeningCornerSize: 1.237 }))).toBe(1.24);
  });

  it("draws rounded and chamfered corners closed and in one piece, the notch still cut", () => {
    for (const gridfinityOpeningCorner of ["round", "chamfer"]) {
      for (const fields of [
        opening({ width: 30, depth: 10 }),
        opening({ width: 20 }),
        opening({ depth: 8 }, { gridfinityWallThickness: 2.5 }),
        opening({ width: 20, depth: 12, align: "start", distance: 1.4 }, { gridfinityWallThickness: 4, gridfinityLipChamfer: 0.5 }),
        opening({ width: 20 }, { gridfinityCompartmentsX: 3 }),
        opening({ width: 20, depth: 10 }, { gridfinityLip: false, height: 21 }),
        opening({ width: 20, depth: 10, align: "start" }, { gridfinityOpenLeft: true }),
        bin({ width: 41.5, depth: 41.5, height: 7 + GRIDFINITY_LIP_HEIGHT, gridfinityOpenFront: true, gridfinityOpenings: [{ side: "front", width: 10, depth: 2 }] }),
        bin({ gridfinityOpenLeft: true, gridfinityOpenings: [{ side: "left", width: 12, depth: 6 }], gridfinityHalfGrid: true, width: 20.5, depth: 41.5 }),
      ]) {
        const set = { ...fields, gridfinityOpeningCorner, gridfinityOpeningCornerSize: 2 };
        const label = JSON.stringify(set);
        const triangles = gridfinityLabelledTriangles(runtime, set);
        expect(edgeProblems(triangles), label).toBe(0);
        expect(components(triangles), label).toBe(1);
        expect(signedVolume(triangles), label).toBeLessThan(signedVolume(gridfinityLabelledTriangles(runtime, { ...fields, gridfinityOpenFront: false, gridfinityOpenLeft: false })) - 1);
        expect(triangles, label).not.toEqual(gridfinityLabelledTriangles(runtime, fields));
      }
    }
  });

  it("keeps the corners through a saved project, the exact body, the settings and the MCP, and refuses nonsense", async () => {
    const shape = canonicalizeShape(binShape({ gridfinityOpenFront: true, gridfinityOpenings: [{ side: "front", width: 20, depth: 10 }], gridfinityOpeningCorner: "chamfer", gridfinityOpeningCornerSize: 2 }));
    expect(workplaneShapesEqual(shape, { ...shape, gridfinityOpeningCorner: "round" })).toBe(false);
    expect(workplaneShapesEqual(shape, { ...shape, gridfinityOpeningCornerSize: 2.5 })).toBe(false);
    const save = (shapes: WorkplaneShape[]) => exportLylProject({ projectId: "corners", projectName: "Corners", createdAt: 1, modifiedAt: 2, shapes, history: [editorHistoryEntry(shapes, [])], historyIndex: 0, assets: [], workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0 });
    const [loaded] = (await importLylProject(await save([shape]))).shapes;
    expect(loaded).toMatchObject({ gridfinityOpeningCorner: "chamfer", gridfinityOpeningCornerSize: 2 });
    for (const wrong of [{ gridfinityOpeningCorner: "square" }, { gridfinityOpeningCornerSize: "big" }, { gridfinityOpeningCornerSize: -1 }]) {
      await expect(importLylProject(await save([{ ...shape, ...wrong } as unknown as WorkplaneShape])), JSON.stringify(wrong)).rejects.toThrow();
    }
    expect(sceneShape(shape)).toMatchObject({ gridfinityOpeningCorner: "chamfer", gridfinityOpeningCornerSize: 2 });
    rememberManifoldRuntime(runtime);
    expect(cadModifierGridfinityForShape(shape)).toMatchObject({ gridfinityOpeningCorner: "chamfer", gridfinityOpeningCornerSize: 2 });
    expect(normalizeShapeCustomizations({ gridfinity: { gridfinityOpeningCorner: "chamfer", gridfinityOpeningCornerSize: 2 } }, {}).gridfinity).toMatchObject({ gridfinityOpeningCorner: "chamfer", gridfinityOpeningCornerSize: 2 });
    expect(shapeDefaultsFromShape(shape)).toMatchObject({ gridfinityOpeningCorner: "chamfer", gridfinityOpeningCornerSize: 2 });
    expect(mcpShapeSummary(shape).settings).toMatchObject({ gridfinityOpeningCorner: "chamfer", gridfinityOpeningCornerSize: 2 });
    expect(shapeGeometrySignature(shape)).not.toBe(shapeGeometrySignature({ ...shape, gridfinityOpeningCornerSize: 3 }));
    expect(tapeShapeTopologyKey(shape)).not.toBe(tapeShapeTopologyKey({ ...shape, gridfinityOpeningCorner: "round" }));
  });
});

describe("gridfinity tray", { timeout: 60_000 }, () => {
  let runtime: ManifoldToplevel;

  beforeAll(async () => {
    runtime = await manifoldModule();
    runtime.setup();
  });

  /** A tray of 80 x 40 x 20 mm: walls of 0.95, a floor of 1.2, corners of 3.75 outside and 2.8 inside. */
  const tray = (fields: Record<string, unknown> = {}) => ({ width: 80, depth: 40, height: 20, gridfinityType: "tray" as const, ...fields });
  /** A rounded rectangle's area, and what the mesh's eight steps a quarter take off a round corner of radius r, all four. */
  const area = (w: number, d: number, r: number) => w * d - (4 - Math.PI) * r * r;
  const polygonOff = (r: number) => 4 * r * r * (Math.PI / 4 - 4 * Math.sin(Math.PI / 16));
  /** The exact volume of a tray of this size, wall and floor: the outline over its height less the inside over its depth. */
  const exact = (w: number, d: number, h: number, wall: number, floor: number) => area(w, d, 3.75) * h - area(w - 2 * wall, d - 2 * wall, Math.max(0, 3.75 - wall)) * (h - floor);
  /** The same with the mesh's polygon corners. */
  const meshed = (w: number, d: number, h: number, wall: number, floor: number) => exact(w, d, h, wall, floor) - polygonOff(3.75) * h + polygonOff(Math.max(0, 3.75 - wall)) * (h - floor);

  it("has no grid: no feet, no magnet holes and no lip, whatever is stored, and its walls stand on y = 0", () => {
    for (const fields of [{}, { gridfinityLip: true, gridfinityMagnets: true, gridfinityHalfGrid: true, gridfinityLipChamfer: 1 }]) {
      const plan = gridfinityPlan(tray(fields));
      expect(plan).toMatchObject({ type: "tray", cells: [], magnetHoles: [], lip: false, magnets: false, lipChamfer: 0, top: 20, base: 0, floor: 1.2, dividerTop: 20, size: { width: 80, depth: 40, height: 20 } });
      expect(gridfinityWallProfile(plan)[0]).toEqual([0, 0]);
    }
    expect(normalizeGridfinityType("tray")).toBe("tray");
    expect(normalizeGridfinityType("trays")).toBe("bin");
    expect(normalizeGridfinityType(undefined)).toBe("bin");
    // No grid units: one of each, as the readers that count them expect.
    expect(gridfinityUnits(tray())).toEqual({ x: 1, z: 1, y: 1 });
  });

  it("keeps a set wall on a tray switched open on all four sides with one opened only partly", () => {
    const four = { gridfinityOpenFront: true, gridfinityOpenBack: true, gridfinityOpenLeft: true, gridfinityOpenRight: true };
    expect(gridfinityPlan(tray({ ...four, gridfinityOpenings: [{ side: "front", width: 30, depth: 8 }], gridfinityWallThickness: 2 })).wallThickness).toBe(2);
  });

  it("is closed, wound outwards and one piece, open on a side or all four, with compartments, scoops, shelves, a thick wall or solid", () => {
    for (const fields of [
      {},
      { gridfinityOpenFront: true },
      { gridfinityOpenLeft: true, gridfinityOpenBack: true },
      { gridfinityOpenBack: true, gridfinityOpenFront: true, gridfinityOpenLeft: true, gridfinityOpenRight: true },
      { gridfinityScoopBack: true, gridfinityScoopFront: true, gridfinityScoopLeft: true, gridfinityScoopRight: true },
      { gridfinityCompartmentsX: 3, gridfinityCompartmentsZ: 2 },
      { gridfinityCompartmentsX: 3, gridfinityCompartmentsZ: 2, gridfinityScoopFront: true, gridfinityCompartmentLabels: [{ column: 0, row: 0, side: "back" }] },
      { gridfinityLabelBack: true },
      { gridfinityLabelBack: true, gridfinityLabelLeft: true, gridfinityOpenFront: true },
      { gridfinityWallThickness: 2 },
      { gridfinityWallThickness: 5, gridfinityCompartmentsX: 2 },
      { gridfinityFloorHeight: 8, gridfinityScoopFront: true },
      { gridfinityFloorHeight: 20 },
      { gridfinityOpenFront: true, gridfinityOpenings: [{ side: "front", width: 30, depth: 8 }] },
      { gridfinityOpenFront: true, gridfinityOpenLeft: true, gridfinityOpenings: [{ side: "front", width: 20, depth: 8, align: "end" }, { side: "left", width: 10 }], gridfinityOpeningCornerSize: 2 },
      { width: 10, depth: 10, height: 3 },
      { width: 252, depth: 252, height: 140, gridfinityCompartmentsX: 8, gridfinityCompartmentsZ: 5 },
    ]) {
      const label = JSON.stringify(fields);
      for (const triangles of [gridfinityTriangles(tray(fields)), gridfinityLabelledTriangles(runtime, tray(fields))]) {
        expect(edgeProblems(triangles), label).toBe(0);
        expect(signedVolume(triangles), label).toBeGreaterThan(0);
        expect(components(triangles), label).toBe(1);
      }
    }
  });

  it("stands on y = 0 and fills its box exactly", () => {
    for (const [w, d, h] of [[80, 40, 20], [92.5, 31.2, 7.3], [10, 10, 3], [252, 252, 140]]) {
      const { min, max } = bounds(gridfinityTriangles(tray({ width: w, depth: d, height: h })));
      [min[0] + w / 2, max[0] - w / 2, min[1], max[1] - h, min[2] + d / 2, max[2] - d / 2].forEach((v) => expect(Math.abs(v), `${w} ${d} ${h}`).toBeLessThan(1e-9));
    }
  });

  it("holds the volume of its walls and floor: the outline over its height less the inside over its depth, and the floor's rounding", () => {
    // The floor's edges rounded by the inner corners' radius (Discussion #2766): 2.8 mm, 1.75 with a wall of 2.
    const rounded = (wall: number) => meshedFloorRounded(40 - wall, 20 - wall, 3.75 - wall);
    expect(exact(80, 40, 20, 0.95, 1.2)).toBeCloseTo(7943.63, 2);
    expect(signedVolume(gridfinityTriangles(tray()))).toBeCloseTo(meshed(80, 40, 20, 0.95, 1.2) + rounded(0.95), 6);
    expect(signedVolume(gridfinityTriangles(tray()))).toBeCloseTo(7940.93 + 384.89, 2);
    expect(signedVolume(gridfinityTriangles(tray({ gridfinityWallThickness: 2 })))).toBeCloseTo(meshed(80, 40, 20, 2, 1.2) + rounded(2), 6);
    expect(signedVolume(gridfinityTriangles(tray({ gridfinityFloorHeight: 5 })))).toBeCloseTo(meshed(80, 40, 20, 0.95, 5) + rounded(0.95), 6);
  });

  it("has a flat bottom: one face down at y = 0 over the whole outline", () => {
    const triangles = gridfinityTriangles(tray());
    const bottom = triangles.filter((t) => t.every((v) => Math.abs(v[1]) < 1e-9));
    // Each faces down, and together they cover the outline drawn with the mesh's corners.
    const down = bottom.map(([a, b, c]) => ((b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2])) / 2);
    down.forEach((y) => expect(y).toBeLessThan(0));
    expect(-down.reduce((sum, y) => sum + y, 0)).toBeCloseTo(area(80, 40, 3.75) - polygonOff(3.75), 6);
    // Halfway up a line across it crosses the outer and the inner wall on each side, and nothing else.
    const across = crossings(triangles, 10);
    expect(across).toHaveLength(4);
    [-40, -39.05, 39.05, 40].forEach((x, i) => expect(across[i]).toBeCloseTo(x, 9));
  });

  it("keeps its size in mm and only clamps it to 10 to 504 mm across and deep and 3 to 140 mm high", () => {
    expect(gridfinityFootprintPatch(tray({ width: 80.3, depth: 40.7, height: 20.2 }))).toEqual({ width: 80.3, depth: 40.7, height: 20.2 });
    // A tray for 32 pill boxes, larger than 252 mm, keeps its size (#1917); past 504 mm it is kept to that.
    expect(gridfinityFootprintPatch(tray({ width: 5, depth: 282.1, height: 1 }))).toEqual({ width: 10, depth: 282.1, height: 3 });
    expect(gridfinityFootprintPatch(tray({ width: 600, depth: 400, height: 20 }))).toEqual({ width: 504, depth: 400, height: 20 });
    expect(gridfinityFootprintPatch(tray({ height: 200 }))).toEqual({ width: 80, depth: 40, height: 140 });
  });

  it("keeps the box when a bin becomes a tray, and reads a tray on the grid when it becomes a bin or a baseplate", () => {
    expect(gridfinityShapePatch(bin(), { type: "tray" })).toMatchObject({ gridfinityType: "tray", width: 83.5, depth: 41.5, height: 21 + GRIDFINITY_LIP_HEIGHT });
    // A baseplate keeps no height: turned into a tray it gets the tray's 20 mm.
    expect(gridfinityShapePatch(plate(), { type: "tray" })).toMatchObject({ gridfinityType: "tray", width: 84, depth: 42, height: 20 });
    // 100.5 / 42 is 2.39 units, 50.5 / 42 is 1.2, and (30 - 2.2) / 7 is 3.97 height units.
    const big = tray({ width: 100, depth: 50, height: 30 });
    expect(gridfinityShapePatch(big, { type: "bin" })).toMatchObject({ gridfinityType: "bin", width: 83.5, depth: 41.5, height: 28 + GRIDFINITY_LIP_HEIGHT });
    expect(gridfinityShapePatch(big, { type: "baseplate" })).toMatchObject({ gridfinityType: "baseplate", width: 84, depth: 42, height: 5 });
    expect(gridfinityShapePatch(tray(), { type: "tray" })).toMatchObject({ width: 80, depth: 40, height: 20 });
  });

  it("takes its floor from 1.2 mm up to the top, where it is a solid block", () => {
    expect(gridfinityFloorMinHeight(tray())).toBe(1.2);
    expect(gridfinityFloorMinHeight(bin())).toBeCloseTo(5.95, 9);
    expect(gridfinityFloorMaxHeight(tray())).toBe(20);
    expect(gridfinityFloorFits(tray())).toBe(true);
    expect(gridfinityFloorHeight(tray({ gridfinityFloorHeight: 19.97 }))).toBe(20);
    expect(gridfinityFloorHeight(tray({ gridfinityFloorHeight: 0.5 }))).toBe(1.2);
    expect(gridfinityFloorHeight(tray({ gridfinityFloorHeight: 7 }))).toBe(7);
    // Solid: the outline over the whole height.
    expect(signedVolume(gridfinityTriangles(tray({ gridfinityFloorHeight: 20 })))).toBeCloseTo((area(80, 40, 3.75) - polygonOff(3.75)) * 20, 6);
  });

  it("takes the bin's settings for walls, shelves, scoops and compartments, with no grid to count them by", () => {
    expect(gridfinityWallMaxThickness(tray())).toBe(20);
    // The shelf's underside ends 0.5 mm above the floor from the top: (20 - 1.2 - 1.2 - 0.5) / tan 36 degrees.
    expect(gridfinityLabelFits(tray())).toBe(true);
    expect(gridfinityLabelMaxWidth(tray({ gridfinityLabelBack: true }), "back")).toBeCloseTo((20 - 1.2 - 1.2 - 0.5) / Math.tan((36 * Math.PI) / 180), 9);
    expect(gridfinityLabelMaxWidth(tray({ gridfinityLabelBack: true }), "back")).toBeCloseTo(23.54, 2);
    // At 5 mm there is room for (5 - 2.9) / tan 36 = 2.89 mm of shelf, under the 4 mm one.
    expect(gridfinityLabelFits(tray({ height: 5 }))).toBe(false);
    // Half the depth from the floor to the top.
    expect(gridfinityScoopRadius(tray({ gridfinityScoopFront: true }))).toBeCloseTo(9.4, 9);
    // Dividers stand at least 3 mm above the floor, up to the top.
    expect(gridfinityDividerFits(tray({ height: 4.2 }))).toBe(true);
    expect(gridfinityDividerFits(tray({ height: 4.1 }))).toBe(false);
    expect(gridfinityDividerFits(tray({ height: 5 }))).toBe(true);
    // Only the 6 mm a compartment and the 40 in all: (78.1 + 1.2) / 7.2 is 11 across, (38.1 + 1.2) / 7.2 is 5 deep.
    expect(gridfinityCompartmentMax(tray(), "x")).toBe(11);
    expect(gridfinityCompartmentMax(tray(), "z")).toBe(5);
    expect(gridfinityCompartmentMax(tray({ gridfinityCompartmentsZ: 5 }), "x")).toBe(8);
    expect(gridfinityCompartmentCount(tray({ gridfinityCompartmentsX: 30 }), "x")).toBe(11);
  });

  it("runs its dividers and shelves up to the top, where a bin's stop 0.85 mm under it", () => {
    expect(gridfinityCompartmentPieces(tray({ gridfinityCompartmentsX: 3, gridfinityCompartmentsZ: 2 }))!.top).toBe(20);
    expect(gridfinityLabelPieces(tray({ gridfinityLabelBack: true }))!.top).toBe(20);
    expect(gridfinityCompartmentPieces(bin({ gridfinityCompartmentsX: 3 }))!.top).toBeCloseTo(21 - 0.85, 9);
    expect(gridfinityLabelPieces(bin({ gridfinityLabelBack: true }))!.top).toBeCloseTo(21 - 0.85, 9);
    // The dividers reach the tray's top: a line across at 19.9 mm crosses them and the walls.
    const triangles = gridfinityLabelledTriangles(runtime, tray({ gridfinityCompartmentsX: 3 }));
    expect(crossings(triangles, 19.9)).toHaveLength(8);
    expect(bounds(triangles).max[1]).toBeCloseTo(20, 9);
  });

  it("takes its partial openings from its own top, as a bin without the lip", () => {
    const plan = gridfinityPlan(tray({ gridfinityOpenFront: true, gridfinityOpenings: [{ side: "front", width: 30, depth: 8 }] }));
    expect(plan.notches).toEqual([{ side: "front", from: -15, to: 15, bottom: 12 }]);
    expect(gridfinityOpeningFits(tray({ gridfinityOpenFront: true }), "front")).toBe(true);
  });

  it("keeps a tray through a saved project, a new shape, the settings, the exact body and the MCP, and refuses an unknown type", async () => {
    const asset = toolbarShapeAssets.find((entry) => entry.kind === "gridfinity")!;
    expect(makeShapeFromAsset(asset, { x: 0, z: 0 }, { gridfinityType: "tray" })).toMatchObject({ gridfinityType: "tray", width: 80, depth: 40, height: 20 });
    expect(makeShapeFromAsset(asset, { x: 0, z: 0 }, { gridfinityType: "tray", width: 92.5 })).toMatchObject({ gridfinityType: "tray", width: 92.5, depth: 40, height: 20 });
    const shape = canonicalizeShape(binShape({ gridfinityType: "tray", width: 92.5, depth: 31.2, height: 17.3 }));
    expect(shape).toMatchObject({ width: 92.5, depth: 31.2, height: 17.3 });
    expect(canonicalizeShape({ ...shape, width: 500 })).toMatchObject({ width: 500 });
    expect(canonicalizeShape({ ...shape, width: 600 })).toMatchObject({ width: 504 });
    const save = (shapes: WorkplaneShape[]) => exportLylProject({ projectId: "tray", projectName: "Tray", createdAt: 1, modifiedAt: 2, shapes, history: [editorHistoryEntry(shapes, [])], historyIndex: 0, assets: [], workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0 });
    const [loaded] = (await importLylProject(await save([shape]))).shapes;
    expect(workplaneShapesEqual(loaded, shape)).toBe(true);
    await expect(importLylProject(await save([{ ...shape, gridfinityType: "trays" } as unknown as WorkplaneShape]))).rejects.toThrow("gridfinityType is invalid");
    expect(normalizeShapeCustomizations({ gridfinity: { gridfinityType: "tray" } }, {}).gridfinity).toMatchObject({ gridfinityType: "tray" });
    expect(shapeDefaultsFromShape(shape)).toMatchObject({ gridfinityType: "tray" });
    expect(mcpShapeSummary(shape).settings).toMatchObject({ gridfinityType: "tray" });
    expect(cadModifierGridfinityForShape(shape)).toMatchObject({ gridfinityType: "tray", width: 92.5, depth: 31.2, height: 17.3 });
    // A padded baseplate turned into a tray through the MCP keeps its box across and deep, and its padding for later.
    const padded = canonicalizeShape(binShape({ gridfinityType: "baseplate", width: 94, depth: 42, height: 5, gridfinityPaddingLeft: 10 }));
    expect(mcpGridfinityPaddingPatch(padded, { gridfinityType: "tray" }, { gridfinityType: "tray" })).toMatchObject({ width: 94, depth: 42 });
    expect(canonicalizeShape({ ...padded, gridfinityType: "tray" })).toMatchObject({ width: 94, depth: 42, height: 5, gridfinityPaddingLeft: 10 });
  });
});

describe("gridfinity large plate", () => {
  const wide = (fields: Record<string, unknown> = {}) => plate({ width: 252, depth: 252, ...fields });
  const large = (fields: Record<string, unknown> = {}) => wide({ gridfinityLargePlate: true, ...fields });
  const plateShape = (fields: Record<string, unknown> = {}) => binShape(wide(fields));

  it("lets a baseplate have up to 16 units with the switch on, 6 without, and keeps a bin at 6", () => {
    expect(gridfinityMaxUnits(wide())).toBe(6);
    expect(gridfinityMaxUnits(large())).toBe(16);
    expect(gridfinityMaxUnits({ gridfinityType: "bin", gridfinityLargePlate: true })).toBe(6);
  });

  it("reads a plate's box as up to 16 units with the switch, the padding outside them", () => {
    expect(gridfinityFootprintPatch(wide({ width: 1000, depth: 1000 }))).toMatchObject({ width: 252, depth: 252 });
    expect(gridfinityFootprintPatch(large({ width: 1000, depth: 1000 }))).toEqual({ width: 672, depth: 672, height: 5 });
    // (1000 - 82) / 42 is more than 16: 16 units and the 82 mm of padding.
    expect(gridfinityFootprintPatch(large({ width: 1000, gridfinityPaddingLeft: 41, gridfinityPaddingRight: 41 }))).toMatchObject({ width: 754 });
  });

  it("clamps the units to the switch, and switching it off brings a large plate back to 6 units, its padding kept", () => {
    expect(gridfinityShapePatch(large(), { x: 17 })).toMatchObject({ width: 672 });
    expect(gridfinityShapePatch(large(), { x: 7 })).toMatchObject({ width: 294 });
    expect(gridfinityShapePatch(wide(), { largePlate: true })).toEqual({ gridfinityType: "baseplate", gridfinityLip: true, gridfinityLargePlate: true, width: 252, depth: 252, height: 5 });
    // 10 x 8 units and 5 mm and 3 mm of padding a side.
    const padded = large({ width: 430, depth: 342, gridfinityPaddingLeft: 5, gridfinityPaddingRight: 5, gridfinityPaddingBack: 3, gridfinityPaddingFront: 3 });
    expect(gridfinityShapePatch(padded, { largePlate: false })).toMatchObject({ gridfinityLargePlate: false, width: 262, depth: 258 });
    // A large plate turned into a bin is a bin of at most 6 units; it keeps the switch for when it is a baseplate again.
    const asBin = gridfinityShapePatch(large({ width: 420 }), { type: "bin" });
    expect(asBin).toMatchObject({ gridfinityType: "bin", width: 251.5 });
    expect(asBin).not.toHaveProperty("gridfinityLargePlate");
  });

  it("fits a large plate to a drawer of up to 16 units and 41 mm a side", () => {
    expect(gridfinityDrawerMax(wide())).toBe(334.5);
    // 16 x 42 + 2 x 41 + 0.5.
    expect(gridfinityDrawerMax(large())).toBe(754.5);
    expect(gridfinityDrawerPatch(large(), "x", 754.5)).toEqual({ gridfinityPaddingLeft: 41, gridfinityPaddingRight: 41, width: 754, depth: 252 });
    expect(gridfinityDrawerPatch(large(), "x", 714.5)).toEqual({ gridfinityPaddingLeft: 21, gridfinityPaddingRight: 21, width: 714, depth: 252 });
    // 730 mm: 16 units, 672 mm, and 57.5 mm of padding, 28.75 a side.
    expect(gridfinityDrawerPatch(large(), "x", 730)).toEqual({ gridfinityPaddingLeft: 28.75, gridfinityPaddingRight: 28.75, width: 729.5, depth: 252 });
    expect(gridfinityDrawerPatch(wide(), "x", 700)).toEqual({ gridfinityPaddingLeft: 41, gridfinityPaddingRight: 41, width: 334, depth: 252 });
  });

  it("builds a 16 x 16 plate: 256 sockets, closed, wound outwards and one piece, the editor's mesh as wide", () => {
    const part = large({ width: 672, depth: 672 });
    const plan = gridfinityPlan(part);
    expect(plan.count).toMatchObject({ x: 16, z: 16 });
    const triangles = gridfinityTriangles(part);
    expect(edgeProblems(triangles)).toBe(0);
    expect(signedVolume(triangles)).toBeGreaterThan(0);
    expect(components(triangles)).toBe(1);
    const mesh = meshForShape(canonicalizeShape(plateShape({ gridfinityLargePlate: true, width: 672, depth: 672 })));
    const xs = mesh.vertices.reduce((range, [x]) => ({ min: Math.min(range.min, x), max: Math.max(range.max, x) }), { min: Infinity, max: -Infinity });
    expect(xs.min).toBeCloseTo(-336, 6);
    expect(xs.max).toBeCloseTo(336, 6);
  });

  it("carries the switch to every place that builds or keeps the plate", async () => {
    const shape = canonicalizeShape(plateShape({ gridfinityLargePlate: true, width: 420, depth: 420 }));
    expect(shape).toMatchObject({ width: 420, depth: 420, gridfinityLargePlate: true });
    expect(canonicalizeShape(plateShape({ width: 420, depth: 420 }))).toMatchObject({ width: 252, depth: 252 });
    expect(workplaneShapesEqual(shape, { ...shape, gridfinityLargePlate: false })).toBe(false);
    expect(shapeGeometrySignature(shape)).not.toBe(shapeGeometrySignature({ ...shape, gridfinityLargePlate: false }));
    expect(tapeShapeTopologyKey(shape)).not.toBe(tapeShapeTopologyKey({ ...shape, gridfinityLargePlate: false }));
    // The viewport draws all ten units, not six in a box of ten.
    const drawn = new THREE.Box3().setFromObject(createShapeObject(shape, false, undefined, false));
    expect(drawn.max.x - drawn.min.x).toBeCloseTo(420, 3);
    expect(drawn.max.z - drawn.min.z).toBeCloseTo(420, 3);
    const part = cadModifierGridfinityForShape(shape)!;
    expect(part).toMatchObject({ gridfinityLargePlate: true, width: 420 });
    expect(gridfinityPlan(part).count).toMatchObject({ x: 10, z: 10 });
    expect(sceneShape(shape)).toMatchObject({ gridfinityLargePlate: true });
    expect(mcpShapeSummary(shape)).toMatchObject({ settings: { gridfinityLargePlate: true } });
    expect(normalizeShapeCustomizations({ gridfinity: { gridfinityLargePlate: true } }, {})).toMatchObject({ gridfinity: { gridfinityLargePlate: true } });
    expect(shapeDefaultsFromShape(shape)).toMatchObject({ gridfinityLargePlate: true });
    const asset = toolbarShapeAssets.find((entry) => entry.kind === "gridfinity")!;
    expect(canonicalizeShape(makeShapeFromAsset(asset, { x: 0, z: 0 }, { gridfinityType: "baseplate", gridfinityLargePlate: true, width: 504, depth: 504 }))).toMatchObject({ width: 504, depth: 504 });
    const save = (shapes: WorkplaneShape[]) => exportLylProject({ projectId: "large-plate", projectName: "Large plate", createdAt: 1, modifiedAt: 2, shapes, history: [editorHistoryEntry(shapes, [])], historyIndex: 0, assets: [], workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0 });
    const [loaded] = (await importLylProject(await save([shape]))).shapes;
    expect(loaded).toMatchObject({ width: 420, depth: 420, gridfinityLargePlate: true });
    // The largest plate opens at its size too (Discussion #2663).
    const [largest] = (await importLylProject(await save([{ ...shape, width: 672, depth: 672, size: 672 }]))).shapes;
    expect(largest).toMatchObject({ width: 672, depth: 672, gridfinityLargePlate: true });
    // The same file without the switch opens as a plate of 6 units.
    const [plain] = (await importLylProject(await save([{ ...shape, gridfinityLargePlate: undefined }]))).shapes;
    expect(plain).toMatchObject({ width: 252, depth: 252 });
    await expect(importLylProject(await save([{ ...shape, gridfinityLargePlate: "yes" } as unknown as WorkplaneShape]))).rejects.toThrow("gridfinityLargePlate must be true or false");
  });
});

/*
 * A Gridfinity baseplate fitted into a drawn outline (Discussion #1061): whole
 * 42 mm cells wholly inside it, the rest solid. The outline is stored centred on
 * its bounds and stretched to the plate's box, as a sketch body is.
 */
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
