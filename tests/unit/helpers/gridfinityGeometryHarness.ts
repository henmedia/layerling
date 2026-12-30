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

export type V = [number, number, number];

export function weld(triangles: V[][]) {
  const ids = new Map<string, number>();
  const id = (v: V) => {
    const key = v.map((n) => Math.round(n * 1e5)).join(",");
    if (!ids.has(key)) ids.set(key, ids.size);
    return ids.get(key)!;
  };
  return triangles.map((t) => t.map(id) as [number, number, number]);
}

/** Every directed edge appears once and its reverse once: closed, consistently wound, two-manifold. */
export function edgeProblems(triangles: V[][]) {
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

export function signedVolume(triangles: V[][]) {
  return triangles.reduce((sum, [a, b, c]) => sum + (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6, 0);
}

export function components(triangles: V[][]) {
  const faces = weld(triangles);
  const parent = new Map<number, number>();
  const find = (x: number): number => { const p = parent.get(x) ?? x; if (p === x) return x; const r = find(p); parent.set(x, r); return r; };
  faces.forEach(([a, b, c]) => { parent.set(find(b), find(a)); parent.set(find(c), find(a)); });
  return new Set(faces.map(([a]) => find(a))).size;
}

export function bounds(triangles: V[][]) {
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  triangles.flat().forEach((v) => v.forEach((n, i) => { min[i] = Math.min(min[i], n); max[i] = Math.max(max[i], n); }));
  return { min, max };
}

/** Where the solid is along x at height y, on the line z = 0.5 (clear of the mesh's own vertices): the x of every wall the line crosses. */
export function crossings(triangles: V[][], y: number, z = 0.5) {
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
export function meshedFloorRounded(hx: number, hz: number, r: number) {
  const area = (d: number) => 4 * (hx - d) * (hz - d) - 4 * (r - d) ** 2 * (1 - 4 * Math.sin(Math.PI / 16));
  let added = 0;
  for (let k = 0; k < 8; k += 1) {
    const [a, b] = [k, k + 1].map((n) => (n / 8) * (Math.PI / 2));
    const [d0, d1, h] = [r - r * Math.cos(a), r - r * Math.cos(b), r * (Math.sin(b) - Math.sin(a))];
    added += h * area(0) - (h * (area(d0) + 4 * area((d0 + d1) / 2) + area(d1))) / 6;
  }
  return added;
}

export const bin = (fields: Record<string, unknown> = {}) => ({ width: 83.5, depth: 41.5, height: 21 + GRIDFINITY_LIP_HEIGHT, gridfinityType: "bin" as const, gridfinityLip: true, ...fields });
export const plate = (fields: Record<string, unknown> = {}) => ({ width: 84, depth: 42, height: 5, gridfinityType: "baseplate" as const, ...fields });
/** A bin of 2 x 2 x 3 units: 81.6 mm inside both ways. */
export const square = { width: 83.5, depth: 83.5 };
export const piecesOf = (fields: Record<string, unknown>) => gridfinityLabelPieces(bin(fields))!;

export type LabelPieces = ReturnType<typeof piecesOf>;

/** Where the corner pieces stand, [x, z] each. */
export function cornersAt(pieces: LabelPieces) {
  return pieces.corners.map(({ at }) => [at.x, at.z].map((n) => Number(n.toFixed(9))));
}

/** The corner piece standing at (x, z), if there is one. */
export function cornerAt(pieces: LabelPieces, x: number, z: number) {
  return pieces.corners.find(({ at }) => Math.abs(at.x - x) < 1e-9 && Math.abs(at.z - z) < 1e-9);
}

/** A bin of 2 x 1 x 3 units as the editor keeps it. */
export function binShape(fields: Record<string, unknown>) {
  return { id: "g", name: "bin", kind: "gridfinity", x: 0, z: 0, elevation: 0, size: 83.5, width: 83.5, depth: 41.5, height: 25.4, rotation: 0, color: "#4f7fa8", gridfinityType: "bin", ...fields } as WorkplaneShape;
}

