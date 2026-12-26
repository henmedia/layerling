import * as THREE from "three";
import { toCreasedNormals } from "@/lib/creasedNormals";
import type { WorkplaneShape } from "@/types/layerling";
import {
  MIN_BEARING_BORE,
  MAX_BEARING_BORE,
  MIN_BEARING_OUTER_DIAMETER,
  MAX_BEARING_OUTER_DIAMETER,
  MIN_BEARING_WIDTH,
  MAX_BEARING_WIDTH,
  MIN_BEARING_CLEARANCE,
  MAX_BEARING_CLEARANCE,
  MIN_BEARING_RIDGE_DEPTH,
  MAX_BEARING_RIDGE_DEPTH,
} from "@/lib/shapeSettingLimits";

export {
  MIN_BEARING_BORE,
  MAX_BEARING_BORE,
  MIN_BEARING_OUTER_DIAMETER,
  MAX_BEARING_OUTER_DIAMETER,
  MIN_BEARING_WIDTH,
  MAX_BEARING_WIDTH,
  MIN_BEARING_CLEARANCE,
  MAX_BEARING_CLEARANCE,
  MIN_BEARING_RIDGE_DEPTH,
  MAX_BEARING_RIDGE_DEPTH,
} from "@/lib/shapeSettingLimits";

/*
 * Print-in-place plain bearing (Discussion #2894):
 *
 * Two concentric rings — an inner race and an outer race — built as separate closed bodies within one shape
 * so they print together flat on the build plate (axis vertical along +Y, lying from y = 0 to y = width)
 * without supports, stay captive axially, and turn freely against each other.
 *
 * Axial retention uses a symmetric 45-degree V-ridge around the middle of the inner ring that engages a
 * matching 45-degree V-groove inside the outer ring. Because every sloped face sits at 45 degrees from
 * vertical, neither ring has an overhang steeper than 45 degrees.
 *
 * Clearance geometry:
 * The radial clearance `c` is maintained as a true perpendicular offset everywhere between the two rings:
 * - On the vertical cylindrical sections: rOuterBase = rInnerBase + c.
 * - On the 45-degree flanks: shifting a 45-degree line outward along its normal by `c` offsets it radially
 *   by c * sqrt(2), so the groove starts at yMid - d - c * (sqrt(2) - 1) and reaches rInnerPeak + c * sqrt(2).
 * This ensures the true 3D minimum distance between the inner and outer rings equals `c` (not c / sqrt(2)),
 * matching both physical print clearance and the clearance check tool (`clearance.splitParts`).
 *
 * Defaults match the standard 608 bearing (8 mm bore, 22 mm outer diameter, 7 mm width) with 0.4 mm clearance
 * (or the workspace printer's play when measured) and 1.2 mm V-ridge depth. The data model leaves room to add
 * rolling elements (balls/rollers) as a future setting without breaking existing designs.
 */

export const DEFAULT_BEARING_BORE = 8;
export const DEFAULT_BEARING_OUTER_DIAMETER = 22;
export const DEFAULT_BEARING_WIDTH = 7;
export const DEFAULT_BEARING_CLEARANCE = 0.4;
export const DEFAULT_BEARING_RIDGE_DEPTH = 1.2;
export const DEFAULT_BEARING_SEGMENTS = 64;
/** The most sides a new bearing's rings are drawn with; the largest one with the least play takes 316. */
export const MAX_BEARING_SEGMENTS = 320;

/** Minimum radial wall thickness kept on both the inner and outer rings, in mm. */
export const MIN_BEARING_WALL = 0.8;
/** Minimum flat cylindrical shoulder kept above and below the outer ring's V-groove, in mm. */
export const MIN_BEARING_SHOULDER = 0.3;

export type BearingPreset = {
  id: string;
  bore: number;
  outerDiameter: number;
  width: number;
};

/** Standard bearing sizes offered as quick presets in the inspector (608 first). */
export const BEARING_PRESETS: readonly BearingPreset[] = [
  { id: "608", bore: 8, outerDiameter: 22, width: 7 },
  { id: "625", bore: 5, outerDiameter: 16, width: 5 },
  { id: "688", bore: 8, outerDiameter: 16, width: 5 },
  { id: "6001", bore: 12, outerDiameter: 28, width: 8 },
];

export type BearingInput = Partial<Pick<
  WorkplaneShape,
  "bearingBore" | "bearingOuterDiameter" | "bearingWidth" | "bearingClearance" | "bearingRidgeDepth" | "bearingV2" | "width" | "depth" | "height"
>>;

export type BearingMeasures = {
  bore: number;
  outerDiameter: number;
  width: number;
  clearance: number;
  ridgeDepth: number;
  /** Maximum radial clearance that still fits the current bore, outer diameter and width. */
  maxClearance: number;
  /** Maximum ridge depth that still fits the current bore, outer diameter, width and clearance. */
  maxRidgeDepth: number;
  /** Maximum bore diameter that still fits the current outer diameter. */
  maxBore: number;
  rBore: number;
  rOuter: number;
  rInnerBase: number;
  rInnerPeak: number;
  rOuterBase: number;
  rOuterGroove: number;
  yMid: number;
  yRidgeStart: number;
  yRidgeEnd: number;
  yGrooveStart: number;
  yGrooveEnd: number;
  /** Minimum radial wall thickness of the inner ring (rInnerBase - rBore), in mm. */
  wallInner: number;
  /** Minimum radial wall thickness of the outer ring (rOuter - rOuterGroove), in mm. */
  wallOuter: number;
  /** Radial axial-retention interlock (rInnerPeak - rOuterBase = ridgeDepth - clearance), in mm. */
  interlock: number;
};

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function finiteOr(value: number | undefined, fallback: number) {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

/**
 * Clamp and resolve every geometric dimension of a print-in-place plain bearing so both rings are
 * always valid, watertight, non-intersecting, and printable without supports (all overhangs <= 45 deg).
 */
export function bearingMeasures(input: BearingInput = {}): BearingMeasures {
  const outerDiameter = clamp(
    finiteOr(input.bearingOuterDiameter, DEFAULT_BEARING_OUTER_DIAMETER),
    MIN_BEARING_OUTER_DIAMETER,
    MAX_BEARING_OUTER_DIAMETER,
  );
  const width = clamp(
    finiteOr(input.bearingWidth, DEFAULT_BEARING_WIDTH),
    MIN_BEARING_WIDTH,
    MAX_BEARING_WIDTH,
  );

  const rOuter = outerDiameter / 2;
  const minRadialNeed = 2 * MIN_BEARING_WALL + MIN_BEARING_CLEARANCE * Math.SQRT2 + MIN_BEARING_RIDGE_DEPTH;
  const maxBore = Math.max(MIN_BEARING_BORE, Math.min(MAX_BEARING_BORE, outerDiameter - 2 * minRadialNeed));
  const bore = clamp(finiteOr(input.bearingBore, DEFAULT_BEARING_BORE), MIN_BEARING_BORE, maxBore);
  const rBore = bore / 2;

  const radialBudget = Math.max(0, rOuter - rBore - 2 * MIN_BEARING_WALL);
  const maxClearanceRadial = Math.max(MIN_BEARING_CLEARANCE, (radialBudget - MIN_BEARING_RIDGE_DEPTH) / Math.SQRT2);
  const maxClearanceAxial = Math.max(
    MIN_BEARING_CLEARANCE,
    (width / 2 - MIN_BEARING_SHOULDER - MIN_BEARING_RIDGE_DEPTH) / (Math.SQRT2 - 1),
  );
  const maxClearance = clamp(Math.min(maxClearanceRadial, maxClearanceAxial), MIN_BEARING_CLEARANCE, MAX_BEARING_CLEARANCE);
  const clearance = clamp(finiteOr(input.bearingClearance, DEFAULT_BEARING_CLEARANCE), MIN_BEARING_CLEARANCE, maxClearance);

  const maxRidgeRadial = Math.max(MIN_BEARING_RIDGE_DEPTH, radialBudget - clearance * Math.SQRT2);
  const maxRidgeAxial = Math.max(
    MIN_BEARING_RIDGE_DEPTH,
    width / 2 - MIN_BEARING_SHOULDER - clearance * (Math.SQRT2 - 1),
  );
  const maxRidgeDepth = clamp(Math.min(maxRidgeRadial, maxRidgeAxial), MIN_BEARING_RIDGE_DEPTH, MAX_BEARING_RIDGE_DEPTH);
  const ridgeDepth = clamp(finiteOr(input.bearingRidgeDepth, DEFAULT_BEARING_RIDGE_DEPTH), MIN_BEARING_RIDGE_DEPTH, maxRidgeDepth);

  // Balance minimum radial wall thickness equally between the inner and outer rings.
  const rInnerBase = (rBore + rOuter - ridgeDepth - clearance * Math.SQRT2) / 2;
  const rInnerPeak = rInnerBase + ridgeDepth;
  const rOuterBase = rInnerBase + clearance;
  const rOuterGroove = rInnerPeak + clearance * Math.SQRT2;

  const yMid = width / 2;
  const yRidgeStart = yMid - ridgeDepth;
  const yRidgeEnd = yMid + ridgeDepth;
  const axialOffset = clearance * (Math.SQRT2 - 1);
  const yGrooveStart = yRidgeStart - axialOffset;
  const yGrooveEnd = yRidgeEnd + axialOffset;

  return {
    bore,
    outerDiameter,
    width,
    clearance,
    ridgeDepth,
    maxClearance,
    maxRidgeDepth,
    maxBore,
    rBore,
    rOuter,
    rInnerBase,
    rInnerPeak,
    rOuterBase,
    rOuterGroove,
    yMid,
    yRidgeStart,
    yRidgeEnd,
    yGrooveStart,
    yGrooveEnd,
    wallInner: rInnerBase - rBore,
    wallOuter: rOuter - rOuterGroove,
    interlock: rInnerPeak - rOuterBase,
  };
}

/** Bounding box of the bearing in the shape's own frame (flat on the build plate, axis along +Y). */
export function bearingFootprint(input: BearingInput = {}) {
  const { outerDiameter, width } = bearingMeasures(input);
  return { width: outerDiameter, depth: outerDiameter, height: width };
}

/**
 * Derive bearing fields when the user resizes the bearing with the viewport box handles.
 * Keeps the footprint circular (using the changed horizontal dimension) and updates axial width.
 */
export function bearingFromSize(
  shape: BearingInput,
  next: { width?: number; depth?: number; height?: number },
): Partial<WorkplaneShape> {
  const current = bearingMeasures(shape);
  const prevW = typeof shape.width === "number" && Number.isFinite(shape.width) ? shape.width : current.outerDiameter;
  const prevD = typeof shape.depth === "number" && Number.isFinite(shape.depth) ? shape.depth : current.outerDiameter;
  let outerDiameter = current.outerDiameter;
  if (typeof next.width === "number" && Number.isFinite(next.width) && Math.abs(next.width - prevW) > 1e-6) {
    outerDiameter = next.width;
  } else if (typeof next.depth === "number" && Number.isFinite(next.depth) && Math.abs(next.depth - prevD) > 1e-6) {
    outerDiameter = next.depth;
  }
  const bearingWidth = typeof next.height === "number" && Number.isFinite(next.height) ? next.height : current.width;
  const resolved = bearingMeasures({ ...shape, bearingOuterDiameter: outerDiameter, bearingWidth });
  return {
    bearingOuterDiameter: resolved.outerDiameter,
    bearingWidth: resolved.width,
    bearingBore: resolved.bore,
    bearingClearance: resolved.clearance,
    bearingRidgeDepth: resolved.ridgeDepth,
    width: resolved.outerDiameter,
    depth: resolved.outerDiameter,
    height: resolved.width,
    size: resolved.outerDiameter,
  };
}

/**
 * Resize hook shared with `pulleySizedPatch`: converts a bounding-box resize (dragged handle, typed ruler size,
 * scale, align size) into matching bearing outer diameter and axial width.
 */
export function bearingSizedPatch(shape: WorkplaneShape, patch: Partial<WorkplaneShape>): Partial<WorkplaneShape> {
  if (shape.kind !== "bearing") return patch;
  const change = (next: number | undefined, current: number) => (
    Number.isFinite(next) && (next as number) > 0 && current > 0 && Math.abs((next as number) - current) > 1e-6
      ? Math.abs(Math.log((next as number) / current))
      : 0
  );
  const widthChange = change(patch.width, shape.width);
  const depthChange = change(patch.depth, shape.depth ?? shape.width);
  const diameter = depthChange > widthChange ? patch.depth : widthChange > 0 ? patch.width : patch.width ?? patch.depth;
  const sized = bearingFromSize(shape, { width: diameter, height: patch.height });
  return { ...patch, ...sized };
}

/**
 * Scales `bearingOuterDiameter` and `bearingWidth` together when one of them changes with
 * "Keep proportions" on (stopping where either reaches its own min/max limit so the ratio holds).
 */
export function bearingProportionPatch(
  input: BearingInput,
  patch: Partial<WorkplaneShape>,
): Partial<WorkplaneShape> {
  const changed = (["bearingOuterDiameter", "bearingWidth"] as const).filter(
    (key) => typeof patch[key] === "number" && Number.isFinite(patch[key]),
  );
  if (changed.length !== 1) return patch;
  const now = bearingMeasures(input);
  const asked = changed[0] === "bearingOuterDiameter"
    ? (patch.bearingOuterDiameter as number) / now.outerDiameter
    : (patch.bearingWidth as number) / now.width;
  if (!Number.isFinite(asked) || asked <= 0) return patch;
  const minFactor = Math.min(1, Math.max(MIN_BEARING_OUTER_DIAMETER / now.outerDiameter, MIN_BEARING_WIDTH / now.width));
  const maxFactor = Math.max(1, Math.min(MAX_BEARING_OUTER_DIAMETER / now.outerDiameter, MAX_BEARING_WIDTH / now.width));
  const factor = clamp(asked, minFactor, maxFactor);
  return {
    ...patch,
    bearingOuterDiameter: clamp(Math.round(now.outerDiameter * factor * 1e6) / 1e6, MIN_BEARING_OUTER_DIAMETER, MAX_BEARING_OUTER_DIAMETER),
    bearingWidth: clamp(Math.round(now.width * factor * 1e6) / 1e6, MIN_BEARING_WIDTH, MAX_BEARING_WIDTH),
  };
}

/**
 * 2D half-section profiles in the (r, y) plane for both rings, ordered counter-clockwise so that
 * revolving them around +Y yields outward-facing normals. Shared by both the display/boolean mesh
 * and the exact OCCT CAD revolution solid.
 */
export function bearingRingProfiles(measures: BearingMeasures): {
  inner: Array<[number, number]>;
  outer: Array<[number, number]>;
} {
  const {
    rBore,
    rOuter,
    rInnerBase,
    rInnerPeak,
    rOuterBase,
    rOuterGroove,
    width,
    yMid,
    yRidgeStart,
    yRidgeEnd,
    yGrooveStart,
    yGrooveEnd,
  } = measures;

  const inner: Array<[number, number]> = [
    [rBore, 0],
    [rInnerBase, 0],
    [rInnerBase, yRidgeStart],
    [rInnerPeak, yMid],
    [rInnerBase, yRidgeEnd],
    [rInnerBase, width],
    [rBore, width],
  ];

  const outer: Array<[number, number]> = [
    [rOuterBase, 0],
    [rOuter, 0],
    [rOuter, width],
    [rOuterBase, width],
    [rOuterBase, yGrooveEnd],
    [rOuterGroove, yMid],
    [rOuterBase, yGrooveStart],
  ];

  return { inner, outer };
}

/** Exact analytical volume of a CCW 2D polygon revolved 360 deg around r = 0 (Pappus-Guldinus). */
export function revolvedPolygonVolume(points: ReadonlyArray<readonly [number, number]>): number {
  let volume = 0;
  for (let i = 0; i < points.length; i += 1) {
    const [r0, y0] = points[i];
    const [r1, y1] = points[(i + 1) % points.length];
    // Frustum contribution: integral of pi * r^2 dy along the boundary
    volume += (Math.PI / 3) * (r0 * r0 + r0 * r1 + r1 * r1) * (y1 - y0);
  }
  return Math.abs(volume);
}

/** Exact analytical volume of the bearing (inner ring + outer ring), in mm^3. */
export function bearingExactVolumes(measures: BearingMeasures) {
  const { inner, outer } = bearingRingProfiles(measures);
  const innerVolume = revolvedPolygonVolume(inner);
  const outerVolume = revolvedPolygonVolume(outer);
  return { innerVolume, outerVolume, totalVolume: innerVolume + outerVolume };
}

/**
 * How many sides the rings are drawn with. The outer ring's groove is a polygon whose sides reach in towards the inner
 * ring by `r * (1 - cos(pi / sides))`: with 64 sides a wide bearing with little play lost most of it and, from about
 * 190 mm at 0.1 mm, was welded. A new bearing (`bearingV2`) takes as many sides as keep that under 15 % of the play and
 * under 0.015 mm; one saved before keeps its 64.
 */
export function bearingSegments(input: BearingInput = {}): number {
  if (input.bearingV2 !== true) return DEFAULT_BEARING_SEGMENTS;
  const { clearance, rOuterGroove } = bearingMeasures(input);
  const loss = Math.min(0.015, clearance * 0.15);
  const needed = Math.PI / Math.acos(1 - loss / rOuterGroove);
  // A multiple of four, so the box stays the outer diameter both ways.
  return clamp(4 * Math.ceil(needed / 4), DEFAULT_BEARING_SEGMENTS, MAX_BEARING_SEGMENTS);
}

/**
 * Build the watertight, two-part BufferGeometry of the bearing (inner ring + outer ring as separate
 * closed shells with no shared vertices) standing from y = 0 to y = width, centred on x and z.
 */
export function createBearingGeometry(input: BearingInput = {}, segments = bearingSegments(input)): THREE.BufferGeometry {
  const measures = bearingMeasures(input);
  const { inner, outer } = bearingRingProfiles(measures);
  const count = Math.max(16, Math.round(segments));

  const positions: number[] = [];
  const indices: number[] = [];

  const addRevolvedRing = (profile: ReadonlyArray<readonly [number, number]>) => {
    const baseVertex = positions.length / 3;
    const pCount = profile.length;
    for (let s = 0; s < count; s += 1) {
      const theta = (s / count) * Math.PI * 2;
      const cos = Math.cos(theta);
      const sin = Math.sin(theta);
      for (let p = 0; p < pCount; p += 1) {
        const [r, y] = profile[p];
        positions.push(r * cos, y, r * sin);
      }
    }
    for (let s = 0; s < count; s += 1) {
      const sNext = (s + 1) % count;
      const ringA = baseVertex + s * pCount;
      const ringB = baseVertex + sNext * pCount;
      for (let p = 0; p < pCount; p += 1) {
        const pNext = (p + 1) % pCount;
        const a = ringA + p;
        const b = ringA + pNext;
        const c = ringB + pNext;
        const d = ringB + p;
        indices.push(a, b, c, a, c, d);
      }
    }
  };

  addRevolvedRing(inner);
  addRevolvedRing(outer);

  const raw = new THREE.BufferGeometry();
  raw.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  raw.setIndex(indices);
  const creased = toCreasedNormals(raw, Math.PI / 6);
  raw.dispose();
  return creased;
}
