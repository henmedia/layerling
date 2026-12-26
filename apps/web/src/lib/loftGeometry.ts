import * as THREE from "three";
import { toCreasedNormals } from "@/lib/creasedNormals";
import type { CadModifierProfileLoop } from "@/lib/cadModifierTypes";
import { loftEaseShare } from "@/lib/loftEase";
import { regularPolygonFootprintScale } from "@/lib/regularPolygonFootprint";
import { meshYawDegrees, mirrorSign } from "@/lib/workplaneShapes";
import type { LoftMiddleSection, WorkplaneShape } from "@/types/layerling";

/**
 * The transition ("Übergang", a loft, #188): one outline at the bottom, another at the top,
 * joined by a straight-ruled wall - a hose adapter, a square fan onto a round duct, a stand.
 * With a wall thickness it is a tube open at both ends.
 *
 * Both outlines are cut into the same number of pieces at the same angles round their own
 * middles, so piece i at the bottom faces piece i at the top: the exact body (a ruled loft,
 * edge by edge) and the display mesh (sampled piece by piece along the same parameter) are
 * the same surface, and nothing twists.
 */

export type LoftOutline = "round" | "rectangle" | "polygon";

export const DEFAULT_LOFT = {
  bottomOutline: "rectangle" as LoftOutline,
  topOutline: "round" as LoftOutline,
  bottomWidth: 40,
  bottomDepth: 40,
  topWidth: 30,
  topDepth: 30,
  bottomCorner: 3,
  topCorner: 3,
  bottomSides: 6,
  topSides: 6,
  offsetX: 0,
  offsetZ: 0,
  wall: 0,
  bottomLip: 0,
  topLip: 0,
  twist: 0,
  tiltX: 0,
  tiltZ: 0,
  smooth: 0,
  segments: 96,
  height: 30,
};

/** How far the top may turn against the bottom, in degrees either way (#205). */
export const MAX_LOFT_TWIST = 360;
/** How far the top end may tilt about each horizontal axis, in degrees either way (#205). */
export const MAX_LOFT_TILT = 45;

export const MIN_LOFT_SIZE = 1;
export const MIN_LOFT_SIDES = 3;
export const MAX_LOFT_SIDES = 24;
/** How many straight pieces a full circle of a round end or a rounded corner is drawn with (#755). */
export const MIN_LOFT_SEGMENTS = 16;
export const MAX_LOFT_SEGMENTS = 360;
/** At most this many sections between the bottom and the top (#1034). */
export const MAX_LOFT_MIDDLES = 12;
/** A section stands at least this share of the height away from the ends and from its neighbours. */
const MIN_LOFT_GAP = 0.01;
/** Sections a smooth transition through more sections is built with between two of them: the kernel's body and the mesh follow the same. */
export const LOFT_THROUGH_STEPS = 8;
/** What a wall leaves at least of the opening, so the inner outline stays a real outline. */
const MIN_LOFT_OPENING = 0.4;
/** The thinnest wall at the top of a tube: thinner, the top rim would be no edge at all. */
export const MIN_LOFT_TOP_WALL = 0.1;

type Point = { x: number; z: number };

/** One end of the transition: an outline of a kind and size, centred on (cx, cz). */
export type LoftSection = {
  outline: LoftOutline;
  width: number;
  depth: number;
  corner: number;
  sides: number;
  cx: number;
  cz: number;
};

/** The values a person sets, in millimetres: the two ends, how far the top is moved, the wall. */
export type LoftMeasures = {
  bottomOutline: LoftOutline;
  topOutline: LoftOutline;
  bottomWidth: number;
  bottomDepth: number;
  topWidth: number;
  topDepth: number;
  bottomCorner: number;
  topCorner: number;
  bottomSides: number;
  topSides: number;
  offsetX: number;
  offsetZ: number;
  wall: number;
  /**
   * The wall at the top end (Forum 624069): a tube 3 mm thick on the rectangle and 1 mm on the round end. It follows
   * the wall at the bottom until it is set apart; 0 with no wall, as the body is solid then. Sections between the
   * ends take the wall evenly in between, by how high they stand.
   */
  topWall: number;
  /** Straight collar length at the bottom / top end in mm (Discussion #2666); part of the total height. */
  bottomLip: number;
  topLip: number;
  /** Degrees the section turns from bottom to top about the vertical, evenly on the way up (#205). */
  twist: number;
  /** Degrees the top end tilts about the x axis (its front rising) and about the z axis (its right side rising). */
  tiltX: number;
  tiltZ: number;
  /** 0 to 1: how much of an S-curve the sides take between the two ends instead of a straight line (#271). */
  smooth: number;
  /** Straight pieces of a full circle in the mesh of the view and of the exports (#755). */
  segments: number;
  /** Sections between the bottom and the top (#1034), sorted up the height; empty for two ends. */
  middles: LoftMiddle[];
  /** With middles: one smooth surface through all sections, or straight walls between neighbours. */
  through: LoftThrough;
};

export type LoftThrough = "smooth" | "straight";

/** A middle section with every value set (#1034). */
export type LoftMiddle = Required<LoftMiddleSection>;

export type LoftShapeFields = Pick<WorkplaneShape,
  "width" | "depth" | "size" | "height"
  | "loftBottomOutline" | "loftTopOutline" | "loftBottomWidth" | "loftBottomDepth" | "loftTopWidth" | "loftTopDepth"
  | "loftBottomCorner" | "loftTopCorner" | "loftBottomSides" | "loftTopSides" | "loftOffsetX" | "loftOffsetZ" | "loftWall" | "loftTopWall"
  | "loftBottomLip" | "loftTopLip"
  | "loftTwist" | "loftTiltX" | "loftTiltZ" | "loftSmooth" | "loftSegments" | "loftSections" | "loftThrough">;

export function normalizeLoftOutline(value: unknown, fallback: LoftOutline = "round"): LoftOutline {
  return value === "round" || value === "rectangle" || value === "polygon" ? value : fallback;
}

const finite = (value: unknown, fallback: number) => (typeof value === "number" && Number.isFinite(value) ? value : fallback);

export function normalizeLoftSides(value: unknown, fallback = DEFAULT_LOFT.bottomSides) {
  return Math.min(MAX_LOFT_SIDES, Math.max(MIN_LOFT_SIDES, Math.round(finite(value, fallback))));
}

/** A corner rounding fits into the smaller half of its rectangle. */
export function normalizeLoftCorner(value: unknown, width: number, depth: number) {
  return Math.min(Math.min(width, depth) / 2, Math.max(0, finite(value, 0)));
}

/**
 * How far in a wall can go on one section before its opening closes: half its smaller size, and for a regular polygon its
 * inner radius, which is less (a triangle's is about half of that). insetSection shrinks a polygon by its inner radius, so
 * a thicker wall left only a pinhole there (Antigravity, round 20).
 */
function sectionReach(outline: LoftOutline | undefined, width: number, depth: number, sides: number | undefined) {
  const half = Math.min(width, depth) / 2;
  if (outline !== "polygon" || sides === undefined) return half;
  const points = polygonPoints({ outline, width, depth, sides, corner: 0, cx: 0, cz: 0 });
  const middle = sectionMiddle({ outline, width, depth, sides, corner: 0, cx: 0, cz: 0 });
  return Math.min(half, polygonApothem(points, middle));
}

type LoftWallMeasures = Pick<LoftMeasures, "bottomWidth" | "bottomDepth" | "topWidth" | "topDepth">
  & Partial<Pick<LoftMeasures, "bottomOutline" | "topOutline" | "bottomSides" | "topSides">> & { middles?: LoftMiddle[] };

/**
 * The thickest wall at the bottom and at the top that still leaves every opening. Both stay under half the smallest
 * size of all sections, as they always did; a polygon end limits its own wall further, to its inner radius, and a
 * polygon in between both walls, as the wall there lies between them. So a round or square end keeps the wall it had
 * beside a triangle at the other end (Antigravity, round 20).
 */
export function loftWallLimits(measures: LoftWallMeasures) {
  const middles = measures.middles ?? [];
  const halves = Math.min(measures.bottomWidth, measures.bottomDepth, measures.topWidth, measures.topDepth, ...middles.flatMap((middle) => [middle.width, middle.depth])) / 2;
  const between = Math.min(halves, ...middles.map((middle) => sectionReach(middle.outline, middle.width, middle.depth, middle.sides)));
  const bottom = Math.min(between, sectionReach(measures.bottomOutline, measures.bottomWidth, measures.bottomDepth, measures.bottomSides));
  const top = Math.min(between, sectionReach(measures.topOutline, measures.topWidth, measures.topDepth, measures.topSides));
  // An end too small for any wall leaves the transition solid, both ends: a hollow one would have a wall of nothing
  // there (Antigravity, round 20, review round 2).
  // The top's wall is never thinner than MIN_LOFT_TOP_WALL (its slider starts there): a top with less room than that
  // beside its opening is too small as well (Antigravity, round 21).
  if (bottom <= MIN_LOFT_OPENING || top < MIN_LOFT_OPENING + MIN_LOFT_TOP_WALL) return { bottom: 0, top: 0 };
  return { bottom: bottom - MIN_LOFT_OPENING, top: top - MIN_LOFT_OPENING };
}

/** The thickest wall that still leaves every opening at both ends. */
export function maxLoftWall(measures: LoftWallMeasures) {
  const limits = loftWallLimits(measures);
  return Math.min(limits.bottom, limits.top);
}

/** Minimum height left for the transition between the two straight lips (Discussion #2666). */
export function loftMinTransitionHeight(height: number) {
  const h = Math.max(0.01, height);
  return Math.min(1, h * 0.1);
}

/**
 * The bottom and top lip lengths fitted into `height`: non-negative and leaving at least
 * `loftMinTransitionHeight(height)` for the transition. If their sum is larger, both scale down
 * proportionally so a transition always remains.
 */
export function loftEffectiveLips(measures: Pick<LoftMeasures, "bottomLip" | "topLip">, height: number) {
  const h = Math.max(0.01, height);
  const b = Math.max(0, measures.bottomLip);
  const t = Math.max(0, measures.topLip);
  const maxSum = Math.max(0, h - loftMinTransitionHeight(h));
  if (b + t <= maxSum) return { bottomLip: b, topLip: t };
  if (maxSum <= 0 || b + t <= 0) return { bottomLip: 0, topLip: 0 };
  const scale = maxSum / (b + t);
  return { bottomLip: b * scale, topLip: t * scale };
}

/** Maximum length one lip can take on a loft of `height` given the other lip's length. */
export function loftLipLimit(height: number, otherLip: number) {
  const h = Math.max(0.01, height);
  return Math.max(0, h - loftMinTransitionHeight(h) - Math.max(0, otherLip));
}

/**
 * The middle sections in their ranges (#1034): each at least 1 mm, its corner inside it, standing
 * strictly between the ends and apart from its neighbours, sorted up the height; at most MAX_LOFT_MIDDLES.
 */
export function normalizeLoftMiddles(raw: unknown): LoftMiddle[] {
  if (!Array.isArray(raw)) return [];
  const out: LoftMiddle[] = [];
  raw
    .filter((entry): entry is Partial<LoftMiddleSection> => !!entry && typeof entry === "object")
    .map((entry) => {
      const width = Math.max(MIN_LOFT_SIZE, finite(entry.width, 20));
      const depth = Math.max(MIN_LOFT_SIZE, finite(entry.depth, 20));
      const outline = normalizeLoftOutline(entry.outline, "round");
      return {
        at: Math.min(1 - MIN_LOFT_GAP, Math.max(MIN_LOFT_GAP, finite(entry.at, 0.5))),
        outline,
        width,
        depth,
        corner: normalizeLoftCorner(entry.corner ?? DEFAULT_LOFT.bottomCorner, width, depth),
        sides: normalizeLoftSides(entry.sides, DEFAULT_LOFT.bottomSides),
        offsetX: finite(entry.offsetX, 0),
        offsetZ: finite(entry.offsetZ, 0),
      };
    })
    .sort((a, b) => a.at - b.at)
    .forEach((middle) => {
      // Two sections in one place would make a fold: the later one gives way.
      if (out.length < MAX_LOFT_MIDDLES && (!out.length || middle.at - out[out.length - 1].at >= MIN_LOFT_GAP - 1e-9)) out.push(middle);
    });
  return out;
}

/**
 * The middle sections changed to `count` of them (#1034): a new one goes into the middle of the largest
 * gap up the height, its outline that of the section below and its size and offset halfway between its
 * neighbours, so the body hardly changes until it is set; fewer drop the topmost.
 */
export function loftMiddlesWithCount(measures: LoftMeasures, count: number): LoftMiddle[] {
  const target = Math.min(MAX_LOFT_MIDDLES, Math.max(0, Math.round(count)));
  const middles = measures.middles.map((middle) => ({ ...middle }));
  while (middles.length > target) middles.pop();
  while (middles.length < target) {
    const bottom: LoftMiddle = { at: 0, outline: measures.bottomOutline, width: measures.bottomWidth, depth: measures.bottomDepth, corner: measures.bottomCorner, sides: measures.bottomSides, offsetX: 0, offsetZ: 0 };
    const top: LoftMiddle = { at: 1, outline: measures.topOutline, width: measures.topWidth, depth: measures.topDepth, corner: measures.topCorner, sides: measures.topSides, offsetX: measures.offsetX, offsetZ: measures.offsetZ };
    const chain = [bottom, ...middles, top];
    let gap = 0;
    chain.slice(1).forEach((upper, index) => {
      if (upper.at - chain[index].at > chain[gap + 1].at - chain[gap].at) gap = index;
    });
    const lower = chain[gap];
    const upper = chain[gap + 1];
    if (upper.at - lower.at < 2 * MIN_LOFT_GAP) break;
    const half = (a: number, b: number) => (a + b) / 2;
    middles.push({
      at: half(lower.at, upper.at),
      outline: lower.outline,
      width: half(lower.width, upper.width),
      depth: half(lower.depth, upper.depth),
      corner: half(lower.corner, upper.corner),
      sides: lower.sides,
      offsetX: half(lower.offsetX, upper.offsetX),
      offsetZ: half(lower.offsetZ, upper.offsetZ),
    });
    middles.sort((a, b) => a.at - b.at);
  }
  return middles;
}

export function normalizeLoftThrough(value: unknown): LoftThrough {
  return value === "straight" ? "straight" : "smooth";
}

/** Every value in its range: sizes at least 1 mm, corners inside their rectangle, the wall leaving an opening. */
export function normalizeLoftMeasures(raw: Partial<LoftMeasures>): LoftMeasures {
  const bottomWidth = Math.max(MIN_LOFT_SIZE, finite(raw.bottomWidth, DEFAULT_LOFT.bottomWidth));
  const bottomDepth = Math.max(MIN_LOFT_SIZE, finite(raw.bottomDepth, DEFAULT_LOFT.bottomDepth));
  const topWidth = Math.max(MIN_LOFT_SIZE, finite(raw.topWidth, DEFAULT_LOFT.topWidth));
  const topDepth = Math.max(MIN_LOFT_SIZE, finite(raw.topDepth, DEFAULT_LOFT.topDepth));
  const sizes = { bottomWidth, bottomDepth, topWidth, topDepth };
  const middles = normalizeLoftMiddles(raw.middles);
  const bottomOutline = normalizeLoftOutline(raw.bottomOutline, DEFAULT_LOFT.bottomOutline);
  const topOutline = normalizeLoftOutline(raw.topOutline, DEFAULT_LOFT.topOutline);
  const bottomSides = normalizeLoftSides(raw.bottomSides, DEFAULT_LOFT.bottomSides);
  const topSides = normalizeLoftSides(raw.topSides, DEFAULT_LOFT.topSides);
  const limits = loftWallLimits({ ...sizes, bottomOutline, topOutline, bottomSides, topSides, middles });
  const wall = Math.min(limits.bottom, Math.max(0, finite(raw.wall, 0)));
  // Both walls stay under the limit of every section in between, so one there, whose wall lies between them, keeps its
  // opening too.
  const topWall = wall > 0 ? Math.min(limits.top, Math.max(MIN_LOFT_TOP_WALL, finite(raw.topWall, wall))) : 0;
  return {
    bottomOutline,
    topOutline,
    ...sizes,
    bottomCorner: normalizeLoftCorner(raw.bottomCorner ?? DEFAULT_LOFT.bottomCorner, bottomWidth, bottomDepth),
    topCorner: normalizeLoftCorner(raw.topCorner ?? DEFAULT_LOFT.topCorner, topWidth, topDepth),
    bottomSides,
    topSides,
    offsetX: finite(raw.offsetX, 0),
    offsetZ: finite(raw.offsetZ, 0),
    wall,
    topWall,
    bottomLip: Math.max(0, finite(raw.bottomLip, 0)),
    topLip: Math.max(0, finite(raw.topLip, 0)),
    twist: Math.min(MAX_LOFT_TWIST, Math.max(-MAX_LOFT_TWIST, finite(raw.twist, 0))),
    tiltX: Math.min(MAX_LOFT_TILT, Math.max(-MAX_LOFT_TILT, finite(raw.tiltX, 0))),
    tiltZ: Math.min(MAX_LOFT_TILT, Math.max(-MAX_LOFT_TILT, finite(raw.tiltZ, 0))),
    smooth: Math.min(1, Math.max(0, finite(raw.smooth, 0))),
    segments: Math.min(MAX_LOFT_SEGMENTS, Math.max(MIN_LOFT_SEGMENTS, Math.round(finite(raw.segments, DEFAULT_LOFT.segments)))),
    middles,
    through: normalizeLoftThrough(raw.through),
  };
}

/**
 * Whether the sections turn or tilt on the way up, so the sides are no longer ruled lines. A transition
 * through more sections (#1034) neither turns nor tilts: its sections set its shape.
 */
export function loftIsTurned(measures: Pick<LoftMeasures, "twist" | "tiltX" | "tiltZ"> & { middles?: LoftMiddle[] }) {
  if (measures.middles?.length) return false;
  return Math.abs(measures.twist) > 1e-9 || Math.abs(measures.tiltX) > 1e-9 || Math.abs(measures.tiltZ) > 1e-9;
}

/** The stored values of a shape, as set (before the frame stretches them). */
export function loftStoredMeasures(shape: LoftShapeFields): LoftMeasures {
  return normalizeLoftMeasures({
    bottomOutline: shape.loftBottomOutline,
    topOutline: shape.loftTopOutline,
    bottomWidth: shape.loftBottomWidth,
    bottomDepth: shape.loftBottomDepth,
    topWidth: shape.loftTopWidth,
    topDepth: shape.loftTopDepth,
    bottomCorner: shape.loftBottomCorner,
    topCorner: shape.loftTopCorner,
    bottomSides: shape.loftBottomSides,
    topSides: shape.loftTopSides,
    offsetX: shape.loftOffsetX,
    offsetZ: shape.loftOffsetZ,
    wall: shape.loftWall,
    topWall: shape.loftTopWall,
    bottomLip: shape.loftBottomLip,
    topLip: shape.loftTopLip,
    twist: shape.loftTwist,
    tiltX: shape.loftTiltX,
    tiltZ: shape.loftTiltZ,
    smooth: shape.loftSmooth,
    segments: shape.loftSegments,
    middles: shape.loftSections as LoftMiddle[] | undefined,
    through: shape.loftThrough,
  });
}

/**
 * Both ends side by side: [minX, minZ, maxX, maxZ] with the bottom's middle at the origin. Given the
 * frame's height, a tilt that gives way on a low frame (see `loftTurn`) is measured as it is built.
 */
export function loftMeasuresBounds(measures: LoftMeasures, height?: number, repairInverted = true) {
  // Turned or tilted sections reach out differently: measured on the sections themselves.
  if (loftIsTurned(measures)) {
    const { bottom, top } = sectionsAt(measures, 0, 0);
    const rings = sampledRings(pairSections(bottom, top));
    const bottomMiddle = sectionMiddle(bottom);
    const topMiddle = sectionMiddle(top);
    const fitted = height === undefined
      ? measures
      : fittedTiltWithRings(measures, Math.max(0.01, height), rings, bottomMiddle, topMiddle, repairInverted).turned;
    return turnedLoftBoundsWithRings(fitted, rings, bottomMiddle, topMiddle, height);
  }
  if (measures.middles.length) {
    const boxes = [
      [0, 0, measures.bottomWidth, measures.bottomDepth],
      [measures.offsetX, measures.offsetZ, measures.topWidth, measures.topDepth],
      ...measures.middles.map((middle) => [middle.offsetX, middle.offsetZ, middle.width, middle.depth]),
    ];
    return [
      Math.min(...boxes.map(([x, , w]) => x - w / 2)),
      Math.min(...boxes.map(([, z, , d]) => z - d / 2)),
      Math.max(...boxes.map(([x, , w]) => x + w / 2)),
      Math.max(...boxes.map(([, z, , d]) => z + d / 2)),
    ];
  }
  return [
    Math.min(-measures.bottomWidth / 2, measures.offsetX - measures.topWidth / 2),
    Math.min(-measures.bottomDepth / 2, measures.offsetZ - measures.topDepth / 2),
    Math.max(measures.bottomWidth / 2, measures.offsetX + measures.topWidth / 2),
    Math.max(measures.bottomDepth / 2, measures.offsetZ + measures.topDepth / 2),
  ];
}

/**
 * The values as the body shows them. Like every body the transition fills its frame: when the
 * frame was dragged bigger, the stored ends are stretched along with it (corners and wall
 * keep their size), and this is what they measure now.
 */
function loftMeasuresAndBounds(shape: LoftShapeFields): { measures: LoftMeasures; bounds: number[] } {
  const stored = loftStoredMeasures(shape);
  const width = shape.width ?? shape.size;
  const depth = shape.depth ?? shape.size;
  const stretchRatio = (bounds: number[]): [number, number] => [
    Number.isFinite(width) && width > 0 ? width / (bounds[2] - bounds[0]) : 1,
    Number.isFinite(depth) && depth > 0 ? depth / (bounds[3] - bounds[1]) : 1,
  ];
  const bounds0 = loftMeasuresBounds(stored, shape.height, true);
  const first = stretchRatio(bounds0);
  if (Math.abs(first[0] - 1) < 1e-9 && Math.abs(first[1] - 1) < 1e-9) {
    return { measures: stored, bounds: bounds0 };
  }
  if (!loftIsTurned(stored)) {
    const measures = stretchedMeasures(stored, first[0], first[1]);
    return { measures, bounds: loftMeasuresBounds(measures, shape.height) };
  }
  // A stretched saved transition whose unstretched stored measures would invert, yet whose stretched
  // frame is sound, must keep the exact v1.214.0 stretch factors and mesh.
  const rawFirst = stretchRatio(loftMeasuresBounds(stored, shape.height, false));
  const [rawSx, rawSz] = Math.abs(rawFirst[0] - 1) < 1e-9 && Math.abs(rawFirst[1] - 1) < 1e-9
    ? rawFirst
    : frameStretch(stored, shape.height, width, depth, rawFirst[0], rawFirst[1], false);
  const rawMeasures = stretchedMeasures(stored, rawSx, rawSz);
  const rawBounds = loftMeasuresBounds(rawMeasures, shape.height, false);
  const finalBounds = loftMeasuresBounds(rawMeasures, shape.height, true);
  if (rawBounds.every((value, index) => value === finalBounds[index])) {
    return { measures: rawMeasures, bounds: rawBounds };
  }
  const [sx, sz] = frameStretch(stored, shape.height, width, depth, first[0], first[1], true);
  const measures = stretchedMeasures(stored, sx, sz);
  return { measures, bounds: loftMeasuresBounds(measures, shape.height, true) };
}

export function loftMeasures(shape: LoftShapeFields): LoftMeasures {
  return loftMeasuresAndBounds(shape).measures;
}

/**
 * Where the middle section `index` can stand, as shares of the height: between its neighbours, no closer to them than
 * `normalizeLoftMiddles` keeps two sections apart.
 */
export function loftMiddleRange(middles: readonly Pick<LoftMiddle, "at">[], index: number) {
  const min = (middles[index - 1]?.at ?? 0) + MIN_LOFT_GAP;
  const max = (middles[index + 1]?.at ?? 1) - MIN_LOFT_GAP;
  if (min > max && middles[index]) return { min: middles[index].at, max: middles[index].at };
  return { min, max: Math.max(min, max) };
}

/** How far the stored ends, already stretched by (bx, bz), stretch along x and z for the body to fill a frame of width x depth. */
function frameStretch(stored: LoftMeasures, height: number, width: number, depth: number, bx: number, bz: number, repairInverted = true): [number, number] {
  const [minX, minZ, maxX, maxZ] = loftMeasuresBounds(stretchedMeasures(stored, bx, bz), height, repairInverted);
  return [
    Number.isFinite(width) && width > 0 ? (width / (maxX - minX)) * bx : 1,
    Number.isFinite(depth) && depth > 0 ? (depth / (maxZ - minZ)) * bz : 1,
  ];
}

function stretchedMeasures(stored: LoftMeasures, sx: number, sz: number): LoftMeasures {
  if (Math.abs(sx - 1) < 1e-9 && Math.abs(sz - 1) < 1e-9) return stored;
  return normalizeLoftMeasures({
    ...stored,
    bottomWidth: stored.bottomWidth * sx,
    bottomDepth: stored.bottomDepth * sz,
    topWidth: stored.topWidth * sx,
    topDepth: stored.topDepth * sz,
    offsetX: stored.offsetX * sx,
    offsetZ: stored.offsetZ * sz,
    middles: stored.middles.map((middle) => ({ ...middle, width: middle.width * sx, depth: middle.depth * sz, offsetX: middle.offsetX * sx, offsetZ: middle.offsetZ * sz })),
  });
}

/** The frame the measures need: the width and depth of both ends together (at this height, see `loftMeasuresBounds`). */
export function loftFrameSize(measures: LoftMeasures, height?: number) {
  const [minX, minZ, maxX, maxZ] = loftMeasuresBounds(measures, height);
  return { width: maxX - minX, depth: maxZ - minZ, centerX: (minX + maxX) / 2, centerZ: (minZ + maxZ) / 2 };
}

/**
 * The shape fields for changed measures, and how far the frame's middle moves in the shape's
 * own frame (x, z) so the bottom stays where it is - a top moved sideways should not drag the
 * foot along.
 */
export function loftMeasuresPatch(shape: LoftShapeFields, change: Partial<LoftMeasures>) {
  const before = loftMeasures(shape);
  // A top wall not set apart follows the wall (Forum 624069); one set apart keeps its value.
  const follows = change.wall !== undefined && change.topWall === undefined && Math.abs(before.topWall - before.wall) < 1e-9;
  let next = normalizeLoftMeasures({ ...before, ...change, ...(follows ? { topWall: change.wall } : {}) });
  if (change.bottomLip !== undefined || change.topLip !== undefined) {
    if (change.bottomLip !== undefined && change.topLip === undefined) {
      next = { ...next, bottomLip: Math.min(next.bottomLip, loftLipLimit(shape.height, next.topLip)) };
    } else if (change.topLip !== undefined && change.bottomLip === undefined) {
      next = { ...next, topLip: Math.min(next.topLip, loftLipLimit(shape.height, next.bottomLip)) };
    } else {
      const fitted = loftEffectiveLips(next, shape.height);
      next = { ...next, bottomLip: fitted.bottomLip, topLip: fitted.topLip };
    }
  }
  const oldFrame = loftFrameSize(before, shape.height);
  const newFrame = loftFrameSize(next, shape.height);
  return {
    patch: {
      width: newFrame.width,
      depth: newFrame.depth,
      ...loftFieldsFromMeasures(next),
    } satisfies Partial<WorkplaneShape>,
    shift: { x: newFrame.centerX - oldFrame.centerX, z: newFrame.centerZ - oldFrame.centerZ },
  };
}

/**
 * The whole change for a placed shape: the fields, the new frame, and the frame's middle moved
 * in the world - turned and mirrored as the shape is - so the bottom stays put.
 */
export function loftShapePatch(shape: WorkplaneShape, change: Partial<LoftMeasures>): Partial<WorkplaneShape> {
  const { patch, shift } = loftMeasuresPatch(shape, change);
  const offset = new THREE.Vector3(shift.x * mirrorSign(shape.mirrorX), 0, shift.z * mirrorSign(shape.mirrorZ)).applyEuler(new THREE.Euler(
    THREE.MathUtils.degToRad(shape.rotationX ?? 0),
    THREE.MathUtils.degToRad(meshYawDegrees(shape)),
    THREE.MathUtils.degToRad(shape.rotationZ ?? 0),
    "XYZ",
  ));
  // A loft tipped about x or z carries part of that move up or down: without it the foot rose or sank
  // by that much. One standing upright keeps its patch free of a height, as it always was.
  const lift = Math.abs(offset.y) > 1e-9 ? { elevation: (shape.elevation ?? 0) + offset.y } : {};
  return { ...patch, size: Math.max(patch.width, patch.depth), x: shape.x + offset.x, z: shape.z + offset.z, ...lift };
}

export function loftFieldsFromMeasures(measures: LoftMeasures): Partial<WorkplaneShape> {
  return {
    loftBottomOutline: measures.bottomOutline,
    loftTopOutline: measures.topOutline,
    loftBottomWidth: measures.bottomWidth,
    loftBottomDepth: measures.bottomDepth,
    loftTopWidth: measures.topWidth,
    loftTopDepth: measures.topDepth,
    loftBottomCorner: measures.bottomCorner,
    loftTopCorner: measures.topCorner,
    loftBottomSides: measures.bottomSides,
    loftTopSides: measures.topSides,
    loftOffsetX: measures.offsetX,
    loftOffsetZ: measures.offsetZ,
    loftWall: measures.wall,
    // Stored only when it differs, so a top wall that was never set apart goes on following the wall.
    loftTopWall: Math.abs(measures.topWall - measures.wall) > 1e-9 ? measures.topWall : undefined,
    // Stored only when non-zero, so plain lofts stay identical to older saved files.
    loftBottomLip: measures.bottomLip > 1e-9 ? measures.bottomLip : undefined,
    loftTopLip: measures.topLip > 1e-9 ? measures.topLip : undefined,
    loftTwist: measures.twist,
    loftTiltX: measures.tiltX,
    loftTiltZ: measures.tiltZ,
    loftSmooth: measures.smooth,
    loftSegments: measures.segments,
    // Only a transition through more sections carries them: a plain one stays as it was saved.
    loftSections: measures.middles.length ? measures.middles.map((middle) => ({ ...middle })) : undefined,
    loftThrough: measures.middles.length ? measures.through : undefined,
  };
}

/** The two ends in the shape's own frame, the frame's middle at the origin. */
export function loftSections(shape: LoftShapeFields): { bottom: LoftSection; top: LoftSection; wall: number; topWall: number; measures: LoftMeasures } {
  const { measures, bounds: [minX, minZ, maxX, maxZ] } = loftMeasuresAndBounds(shape);
  return { ...sectionsAt(measures, -(minX + maxX) / 2, -(minZ + maxZ) / 2), wall: measures.wall, topWall: measures.topWall, measures };
}

/** The two ends with the bottom's box centred on (cx, cz). */
function sectionsAt(measures: LoftMeasures, cx: number, cz: number): { bottom: LoftSection; top: LoftSection } {
  return {
    bottom: {
      outline: measures.bottomOutline,
      width: measures.bottomWidth,
      depth: measures.bottomDepth,
      corner: measures.bottomCorner,
      sides: measures.bottomSides,
      cx,
      cz,
    },
    top: {
      outline: measures.topOutline,
      width: measures.topWidth,
      depth: measures.topDepth,
      corner: measures.topCorner,
      sides: measures.topSides,
      cx: cx + measures.offsetX,
      cz: cz + measures.offsetZ,
    },
  };
}

/** Every section from the bottom up, with the share of the height each stands at (#1034). */
function chainAt(measures: LoftMeasures, cx: number, cz: number): { sections: LoftSection[]; at: number[] } {
  const { bottom, top } = sectionsAt(measures, cx, cz);
  const middles = measures.middles.map((middle): LoftSection => ({
    outline: middle.outline,
    width: middle.width,
    depth: middle.depth,
    corner: middle.corner,
    sides: middle.sides,
    cx: cx + middle.offsetX,
    cz: cz + middle.offsetZ,
  }));
  return { sections: [bottom, ...middles, top], at: [0, ...measures.middles.map((middle) => middle.at), 1] };
}

// --- Outlines as pieces ----------------------------------------------------------------------

type LinePiece = { kind: "line"; a: Point; b: Point };
/** An arc of the ellipse (cx + rx cos t, cz + rz sin t), t running from t0 up to t1. */
type ArcPiece = { kind: "arc"; cx: number; cz: number; rx: number; rz: number; t0: number; t1: number };
type Piece = LinePiece | ArcPiece;

function pieceAt(piece: Piece, f: number): Point {
  if (piece.kind === "line") return { x: piece.a.x + (piece.b.x - piece.a.x) * f, z: piece.a.z + (piece.b.z - piece.a.z) * f };
  const t = piece.t0 + (piece.t1 - piece.t0) * f;
  return { x: piece.cx + piece.rx * Math.cos(t), z: piece.cz + piece.rz * Math.sin(t) };
}

function subPiece(piece: Piece, f0: number, f1: number): Piece {
  if (piece.kind === "line") return { kind: "line", a: pieceAt(piece, f0), b: pieceAt(piece, f1) };
  return { ...piece, t0: piece.t0 + (piece.t1 - piece.t0) * f0, t1: piece.t0 + (piece.t1 - piece.t0) * f1 };
}

/** A regular polygon fitted into width x depth like the polygon shape, running counter-clockwise (x towards z). */
function polygonPoints(section: LoftSection, scale = 1): Point[] {
  const count = section.sides;
  const fit = regularPolygonFootprintScale(section.width, section.depth, count);
  const middle = { x: section.cx + fit.offsetX, z: section.cz + fit.offsetZ };
  const points = Array.from({ length: count }, (_, index) => {
    const angle = (index / count) * Math.PI * 2;
    return { x: middle.x + Math.sin(angle) * fit.x * scale, z: middle.z + Math.cos(angle) * fit.z * scale };
  });
  return signedArea(points) < 0 ? points.reverse() : points;
}

function signedArea(points: Point[]) {
  let sum = 0;
  points.forEach((point, index) => {
    const next = points[(index + 1) % points.length];
    sum += point.x * next.z - next.x * point.z;
  });
  return sum / 2;
}

/** The middle the polar angles are taken round: a polygon with an odd count is not centred in its box. */
function sectionMiddle(section: LoftSection): Point {
  if (section.outline !== "polygon") return { x: section.cx, z: section.cz };
  const fit = regularPolygonFootprintScale(section.width, section.depth, section.sides);
  return { x: section.cx + fit.offsetX, z: section.cz + fit.offsetZ };
}

/** The outline, counter-clockwise, as lines and arcs. */
function sectionPieces(section: LoftSection): Piece[] {
  const { cx, cz } = section;
  const hw = section.width / 2;
  const hd = section.depth / 2;
  if (section.outline === "round") return [{ kind: "arc", cx, cz, rx: hw, rz: hd, t0: 0, t1: Math.PI * 2 }];
  if (section.outline === "polygon") {
    const points = polygonPoints(section);
    return points.map((point, index) => ({ kind: "line", a: point, b: points[(index + 1) % points.length] }));
  }
  const r = Math.min(section.corner, hw, hd);
  if (r <= 1e-4) {
    const corners = [{ x: cx + hw, z: cz - hd }, { x: cx + hw, z: cz + hd }, { x: cx - hw, z: cz + hd }, { x: cx - hw, z: cz - hd }];
    return corners.map((point, index) => ({ kind: "line", a: point, b: corners[(index + 1) % 4] }));
  }
  const arc = (acx: number, acz: number, from: number): ArcPiece => ({ kind: "arc", cx: acx, cz: acz, rx: r, rz: r, t0: from, t1: from + Math.PI / 2 });
  const pieces: Piece[] = [];
  const corners = [
    arc(cx + hw - r, cz + hd - r, 0),
    arc(cx - hw + r, cz + hd - r, Math.PI / 2),
    arc(cx - hw + r, cz - hd + r, Math.PI),
    arc(cx + hw - r, cz - hd + r, Math.PI * 1.5),
  ];
  corners.forEach((corner, index) => {
    const previous = corners[(index + 3) % 4];
    const from = pieceAt(previous, 1);
    const to = pieceAt(corner, 0);
    // A side shrunk to nothing (a corner as big as the half side) leaves no line between two arcs.
    if (Math.hypot(to.x - from.x, to.z - from.z) > 1e-6) pieces.push({ kind: "line", a: from, b: to });
    pieces.push(corner);
  });
  return pieces;
}

const TWO_PI = Math.PI * 2;
const wrap = (angle: number) => ((angle % TWO_PI) + TWO_PI) % TWO_PI;
const polarOf = (point: Point, middle: Point) => wrap(Math.atan2(point.z - middle.z, point.x - middle.x));

/** Where a piece reaches the polar angle `target` (between its ends), as a fraction along it. */
function fractionAtPolar(piece: Piece, middle: Point, start: number, target: number) {
  let low = 0;
  let high = 1 - 1e-12;
  const span = wrap(target - start);
  for (let step = 0; step < 64; step += 1) {
    const mid = (low + high) / 2;
    if (wrap(polarOf(pieceAt(piece, mid), middle) - start) < span) low = mid;
    else high = mid;
  }
  return (low + high) / 2;
}

/**
 * The outline cut at every polar angle of `cuts` (round its own middle), starting at angle 0:
 * two outlines cut at the same angles have the same number of pieces, piece i of one facing
 * piece i of the other.
 */
function cutAtAngles(pieces: Piece[], middle: Point, cuts: number[]): Piece[] {
  const out: Array<{ piece: Piece; from: number }> = [];
  pieces.forEach((piece) => {
    const start = polarOf(pieceAt(piece, 0), middle);
    const whole = piece.kind === "arc" && Math.abs(Math.abs(piece.t1 - piece.t0) - TWO_PI) < 1e-9;
    const span = whole ? TWO_PI : wrap(polarOf(pieceAt(piece, 1), middle) - start) || TWO_PI;
    const inside = cuts
      .map((cut) => ({ cut, at: wrap(cut - start) }))
      .filter(({ at }) => at > 1e-7 && at < span - 1e-7)
      .sort((a, b) => a.at - b.at);
    const fractions = [0, ...inside.map(({ cut }) => fractionAtPolar(piece, middle, start, cut)), 1];
    for (let index = 0; index + 1 < fractions.length; index += 1) {
      const part = subPiece(piece, fractions[index], fractions[index + 1]);
      out.push({ piece: part, from: polarOf(pieceAt(part, 0), middle) });
    }
  });
  // Start at the piece that begins at angle 0.
  let first = 0;
  let nearest = Infinity;
  out.forEach((entry, index) => {
    const distance = Math.min(entry.from, TWO_PI - entry.from);
    if (distance < nearest) {
      nearest = distance;
      first = index;
    }
  });
  return [...out.slice(first), ...out.slice(0, first)].map((entry) => entry.piece);
}

/** The polar angles where an outline turns a corner or changes from line to arc. */
function cornerAngles(pieces: Piece[], middle: Point) {
  return pieces.map((piece) => polarOf(pieceAt(piece, 0), middle));
}

function uniqueAngles(angles: number[]) {
  const sorted = angles.map(wrap).sort((a, b) => a - b);
  const out: number[] = [];
  sorted.forEach((angle) => {
    if (!out.length || angle - out[out.length - 1] > 1e-7) out.push(angle);
  });
  if (out.length > 1 && TWO_PI - out[out.length - 1] + out[0] <= 1e-7) out.pop();
  return out;
}

/** The nearest any side of a polygon comes to its middle. */
function polygonApothem(points: Point[], middle: Point) {
  return Math.min(...points.map((point, index) => {
    const next = points[(index + 1) % points.length];
    const length = Math.hypot(next.x - point.x, next.z - point.z);
    return Math.abs((next.x - point.x) * (middle.z - point.z) - (next.z - point.z) * (middle.x - point.x)) / length;
  }));
}

/** The section shrunk inwards by the wall: the opening of a tube. */
function insetSection(section: LoftSection, wall: number): LoftSection {
  if (section.outline === "polygon") {
    // A regular polygon shrinks evenly: every side moves in by the wall when the apothem does.
    const middle = sectionMiddle(section);
    const apothem = polygonApothem(polygonPoints(section), middle);
    const scale = Math.max(0.01, (apothem - wall) / apothem);
    return {
      ...section,
      width: section.width * scale,
      depth: section.depth * scale,
      cx: middle.x + (section.cx - middle.x) * scale,
      cz: middle.z + (section.cz - middle.z) * scale,
    };
  }
  return {
    ...section,
    width: section.width - 2 * wall,
    depth: section.depth - 2 * wall,
    corner: Math.max(0, section.corner - wall),
  };
}

export type LoftPieces = { bottom: Piece[]; top: Piece[] };

/**
 * Two outlines cut alike. Angles 0, 90, 180 and 270 degrees are always cuts, so even two
 * circles meet in four pieces and start at the same point.
 */
function pairSections(lower: LoftSection, upper: LoftSection): LoftPieces {
  const lowerMiddle = sectionMiddle(lower);
  const upperMiddle = sectionMiddle(upper);
  const lowerPieces = sectionPieces(lower);
  const upperPieces = sectionPieces(upper);
  const cuts = uniqueAngles([
    0, Math.PI / 2, Math.PI, Math.PI * 1.5,
    ...cornerAngles(lowerPieces.filter((piece) => piece.kind === "line" || Math.abs(piece.t1 - piece.t0) < TWO_PI - 1e-9), lowerMiddle),
    ...cornerAngles(upperPieces.filter((piece) => piece.kind === "line" || Math.abs(piece.t1 - piece.t0) < TWO_PI - 1e-9), upperMiddle),
  ]);
  return { bottom: cutAtAngles(lowerPieces, lowerMiddle, cuts), top: cutAtAngles(upperPieces, upperMiddle, cuts) };
}

function loftPiecesFromSections(sections: { bottom: LoftSection; top: LoftSection; wall: number; topWall: number }): { outer: LoftPieces; inner: LoftPieces | null } {
  const outer = pairSections(sections.bottom, sections.top);
  const inner = sections.wall > 1e-6 ? pairSections(insetSection(sections.bottom, sections.wall), insetSection(sections.top, sections.topWall)) : null;
  return { outer, inner };
}

/** The outer pair of outlines and, with a wall, the inner pair (the opening), each pair cut alike. */
export function loftPieces(shape: LoftShapeFields): { outer: LoftPieces; inner: LoftPieces | null } {
  return loftPiecesFromSections(loftSections(shape));
}

/**
 * Every section of a transition through more sections (#1034) cut alike: at 0, 90, 180 and 270 degrees
 * and at every corner of any of them, round each one's own middle. Piece i of one faces piece i of the
 * next, and every outline starts at the angle 0 - the start points line up, so nothing twists.
 */
function cutChain(sections: LoftSection[]): Piece[][] {
  const middles = sections.map(sectionMiddle);
  const pieces = sections.map(sectionPieces);
  const notWhole = (piece: Piece) => piece.kind === "line" || Math.abs(piece.t1 - piece.t0) < TWO_PI - 1e-9;
  const cuts = uniqueAngles([
    0, Math.PI / 2, Math.PI, Math.PI * 1.5,
    ...pieces.flatMap((list, index) => cornerAngles(list.filter(notWhole), middles[index])),
  ]);
  return pieces.map((list, index) => cutAtAngles(list, middles[index], cuts));
}

/** The sections of a transition through more sections, outer and (with a wall) inner, cut alike, and where each stands. */
export function loftChainPieces(shape: LoftShapeFields) {
  const measures = loftMeasures(shape);
  const frame = loftFrameSize(measures);
  const { sections, at } = chainAt(measures, -frame.centerX, -frame.centerZ);
  const outer = cutChain(sections);
  // The wall goes evenly from the bottom's to the top's, by how high each section stands.
  const wallAt = (share: number) => measures.wall + (measures.topWall - measures.wall) * share;
  const inner = measures.wall > 1e-6 ? cutChain(sections.map((section, index) => insetSection(section, wallAt(at[index])))) : null;
  return { outer, inner, at, measures };
}

/**
 * A monotone cubic through (xs, ys) (Fritsch and Carlson, as PCHIP): it passes through every point and
 * never swings past two neighbours, so a section between two smaller ones does not bulge the body out
 * beyond them. Linear for two points.
 */
export function monotoneCubic(xs: number[], ys: number[]) {
  const n = xs.length;
  const h = xs.slice(1).map((x, k) => x - xs[k]);
  const delta = h.map((step, k) => (ys[k + 1] - ys[k]) / step);
  if (n === 2) return (x: number) => ys[0] + delta[0] * (x - xs[0]);
  const slopes = new Array<number>(n).fill(0);
  for (let k = 1; k < n - 1; k += 1) {
    if (delta[k - 1] * delta[k] <= 0) continue;
    const w1 = 2 * h[k] + h[k - 1];
    const w2 = h[k] + 2 * h[k - 1];
    slopes[k] = (w1 + w2) / (w1 / delta[k - 1] + w2 / delta[k]);
  }
  // The ends: a three-point estimate, kept from turning the curve back.
  const edge = (h0: number, h1: number, d0: number, d1: number) => {
    const d = ((2 * h0 + h1) * d0 - h0 * d1) / (h0 + h1);
    if (Math.sign(d) !== Math.sign(d0)) return 0;
    if (Math.sign(d0) !== Math.sign(d1) && Math.abs(d) > Math.abs(3 * d0)) return 3 * d0;
    return d;
  };
  slopes[0] = edge(h[0], h[1], delta[0], delta[1]);
  slopes[n - 1] = edge(h[n - 2], h[n - 3], delta[n - 2], delta[n - 3]);
  return (x: number) => {
    let k = 0;
    while (k < n - 2 && x > xs[k + 1]) k += 1;
    const t = (x - xs[k]) / h[k];
    const t2 = t * t;
    const t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * ys[k] + (t3 - 2 * t2 + t) * h[k] * slopes[k] + (-2 * t3 + 3 * t2) * ys[k + 1] + (t3 - t2) * h[k] * slopes[k + 1];
  };
}

/** The shares of the height a smooth transition through more sections is built at: LOFT_THROUGH_STEPS between two sections. */
export function loftThroughStations(at: number[]) {
  const stations: number[] = [];
  for (let k = 0; k + 1 < at.length; k += 1) {
    for (let step = 0; step < LOFT_THROUGH_STEPS; step += 1) stations.push(at[k] + ((at[k + 1] - at[k]) * step) / LOFT_THROUGH_STEPS);
  }
  stations.push(at[at.length - 1]);
  return stations;
}

/** A loop of cubic Bezier pieces as its points: the start, then the two handles and the end of every piece. */
function bezierPoints(loop: CadModifierProfileLoop): Point[] {
  return [{ x: loop.x, z: loop.z }, ...loop.segments.flatMap((segment) => {
    if (segment.kind !== "bezier" || segment.controls.length !== 2) throw new Error("A smooth section is made of cubic pieces");
    return [segment.controls[0], segment.controls[1], { x: segment.x, z: segment.z }];
  })];
}

function bezierLoopOf(points: Point[]): CadModifierProfileLoop {
  const segments = [];
  for (let k = 1; k + 2 < points.length; k += 3) {
    segments.push({ kind: "bezier" as const, x: points[k + 2].x, z: points[k + 2].z, controls: [points[k], points[k + 1]] });
  }
  return { x: points[0].x, z: points[0].z, segments };
}

/**
 * The smooth sections between the given ones: every handle of the Bezier pieces follows a monotone
 * cubic up the height through the same handle of every section. Body and mesh are built through
 * the same sections, so they are the same surface.
 */
function smoothStations(chain: Piece[][], at: number[]): { stations: number[]; loops: CadModifierProfileLoop[] } {
  const points = chain.map((pieces) => bezierPoints(piecesToBezierLoop(pieces)));
  const stations = loftThroughStations(at);
  const curves = points[0].map((_, index) => ({
    x: monotoneCubic(at, points.map((list) => list[index].x)),
    z: monotoneCubic(at, points.map((list) => list[index].z)),
  }));
  return { stations, loops: stations.map((t) => bezierLoopOf(curves.map((curve) => ({ x: curve.x(t), z: curve.z(t) })))) };
}

// --- Turning and tilting (#205) ------------------------------------------------------------

/** Degrees between two sections of a turned loft: the kernel's TWIST_SECTION_STEP, so the mesh follows the body's sections. */
const LOFT_SECTION_STEP = 7.5;

/** How many sections a turned or tilted loft is built through, ends included. */
export function loftSectionCount(measures: Pick<LoftMeasures, "twist" | "tiltX" | "tiltZ">) {
  const most = Math.max(Math.abs(measures.twist), Math.abs(measures.tiltX), Math.abs(measures.tiltZ));
  return Math.max(2, Math.ceil(most / LOFT_SECTION_STEP) + 1);
}

type Point3 = { x: number; y: number; z: number };

type TurnedRowTrig = { ct: number; st: number; ca: number; sa: number; cb: number; sb: number; liftT: number };

function turnedRowTrig(t: number, measures: Pick<LoftMeasures, "twist" | "tiltX" | "tiltZ">, lift: number): TurnedRowTrig {
  const twist = THREE.MathUtils.degToRad(measures.twist * t);
  const a = THREE.MathUtils.degToRad(measures.tiltX * t);
  const b = THREE.MathUtils.degToRad(measures.tiltZ * t);
  return {
    ct: Math.cos(twist),
    st: Math.sin(twist),
    ca: Math.cos(a),
    sa: Math.sin(a),
    cb: Math.cos(b),
    sb: Math.sin(b),
    liftT: lift * t,
  };
}

/**
 * Where a point of the section at height share t lands: turned about the vertical through the
 * section's middle by t x twist, then tilted by t x tiltX about the x axis (its front rising) and
 * by t x tiltZ about the z axis (its right side rising), and lifted to t x lift. The kernel
 * places its sections with the same turns (twistedLoftSolid).
 */
function placeTurnedWithTrig(point: Point, middle: Point, trig: TurnedRowTrig): Point3 {
  const rx = point.x - middle.x;
  const rz = point.z - middle.z;
  const x1 = rx * trig.ct - rz * trig.st;
  const z1 = rx * trig.st + rz * trig.ct;
  const y2 = z1 * trig.sa;
  const z2 = z1 * trig.ca;
  return {
    x: middle.x + x1 * trig.cb - y2 * trig.sb,
    y: trig.liftT + x1 * trig.sb + y2 * trig.cb,
    z: middle.z + z2,
  };
}

const mix = (a: Point, b: Point, t: number): Point => ({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t });

/** The unit normal of the tilted top end (pointing upward along the top lip). */
function topLipNormal(measures: Pick<LoftMeasures, "tiltX" | "tiltZ">): Point3 {
  const a = THREE.MathUtils.degToRad(measures.tiltX);
  const b = THREE.MathUtils.degToRad(measures.tiltZ);
  return {
    x: -Math.sin(b) * Math.cos(a),
    y: Math.cos(b) * Math.cos(a),
    z: -Math.sin(a),
  };
}

/** The footprint of a turned or tilted loft, bottom's box centred on the origin: [minX, minZ, maxX, maxZ]. */
function turnedLoftBoundsWithRings(
  measures: LoftMeasures,
  rings: { bottom: Point[]; top: Point[] },
  bottomMiddle: Point,
  topMiddle: Point,
  height?: number,
) {
  const topLip = height === undefined ? Math.max(0, measures.topLip) : loftEffectiveLips(measures, height).topLip;
  const nTop = topLip > 1e-9 ? topLipNormal(measures) : null;
  // Finer than the sections: the mesh draws rows between them, and the frame has to hold those too.
  const count = (loftSectionCount(measures) - 1) * 4 + 1;
  let minX = Infinity;
  let minZ = Infinity;
  let maxX = -Infinity;
  let maxZ = -Infinity;
  for (let step = 0; step < count; step += 1) {
    const t = step / (count - 1);
    const share = loftEaseShare(t, measures.smooth);
    const middle = mix(bottomMiddle, topMiddle, share);
    const trig = turnedRowTrig(t, measures, 0);
    const addTopLip = nTop !== null && step === count - 1;
    for (let index = 0; index < rings.bottom.length; index += 1) {
      const placed = placeTurnedWithTrig(mix(rings.bottom[index], rings.top[index], share), middle, trig);
      minX = Math.min(minX, placed.x);
      maxX = Math.max(maxX, placed.x);
      minZ = Math.min(minZ, placed.z);
      maxZ = Math.max(maxZ, placed.z);
      if (addTopLip) {
        const lx = placed.x + topLip * nTop.x;
        const lz = placed.z + topLip * nTop.z;
        minX = Math.min(minX, lx);
        maxX = Math.max(maxX, lx);
        minZ = Math.min(minZ, lz);
        maxZ = Math.max(maxZ, lz);
      }
    }
  }
  return [minX, minZ, maxX, maxZ];
}

function loftTurnFromSections(
  sections: { bottom: LoftSection; top: LoftSection; measures: LoftMeasures },
  shapeHeight: number,
  outer?: LoftPieces,
) {
  const { bottom, top, measures } = sections;
  const bottomMiddle = sectionMiddle(bottom);
  const topMiddle = sectionMiddle(top);
  const height = Math.max(0.01, finite(shapeHeight, DEFAULT_LOFT.height));
  const { bottomLip, topLip } = loftEffectiveLips(measures, height);
  if (!loftIsTurned(measures)) {
    return { measures, bottomMiddle, topMiddle, lift: Math.max(0.01, height - bottomLip - topLip), bottomLip, topLip, turned: false };
  }
  const rings = sampledRings(outer ?? pairSections(bottom, top));
  const { turned, liftFor, minLift } = fittedTiltWithRings(measures, height, rings, bottomMiddle, topMiddle);
  return { measures: turned, bottomMiddle, topMiddle, lift: Math.max(minLift, liftFor(turned)), bottomLip, topLip, turned: true };
}

/**
 * How the sections turn and how high the top end's middle stands: a tilted top rises on one side,
 * so its middle sits lower and the highest point stays at the frame's height.
 */
export function loftTurn(shape: LoftShapeFields) {
  return loftTurnFromSections(loftSections(shape), shape.height);
}

/** The measures with the tilt a frame of this height leaves of it (see `loftTurn`): as set where it fits. */
export function loftFittedTilt(measures: LoftMeasures, height: number) {
  if (!loftIsTurned(measures)) return measures;
  const { bottom, top } = sectionsAt(measures, 0, 0);
  return fittedTiltWithRings(measures, Math.max(0.01, finite(height, DEFAULT_LOFT.height)), sampledRings(pairSections(bottom, top)), sectionMiddle(bottom), sectionMiddle(top)).turned;
}

/**
 * Closed signed volume of a single turned/tilted loft wall (bottom cap, optional bottom/top lips,
 * wall strips, and top cap) built the same way as `createLoftGeometry`. Positive when facing
 * outward, negative when opposing tilt and sideways offset turn the transition inside out.
 */
function turnedRingSignedVolume(
  rings: { bottom: Point[]; top: Point[] },
  tilted: LoftMeasures,
  bottomMiddle: Point,
  topMiddle: Point,
  lift: number,
  bottomLip: number,
  topLip: number,
) {
  const count = rings.bottom.length;
  const transHeight = Math.max(0.01, lift);
  const smooth = tilted.smooth;
  const turnedRows = Math.max(wallRows(rings, transHeight), (loftSectionCount(tilted) - 1) * 2);
  const rows = smooth > 1e-9 ? Math.max(turnedRows, 24) : turnedRows;
  const nTop = topLip > 1e-9 ? topLipNormal(tilted) : null;
  const ox = bottomMiddle.x;
  const oz = bottomMiddle.z;
  const triSix = (a: Point3, b: Point3, c: Point3) => (
    a.x * (b.y * c.z - b.z * c.y)
    + a.y * (b.z * c.x - b.x * c.z)
    + a.z * (b.x * c.y - b.y * c.x)
  );
  const rowRings: Point3[][] = [];
  if (bottomLip > 1e-9) {
    rowRings.push(rings.bottom.map((b) => ({ x: b.x - ox, y: 0, z: b.z - oz })));
  }
  for (let row = 0; row <= rows; row += 1) {
    const v = row / rows;
    const share = loftEaseShare(v, smooth);
    const middle = mix(bottomMiddle, topMiddle, share);
    const trig = turnedRowTrig(v, tilted, lift);
    rowRings.push(rings.bottom.map((b, i) => {
      const placed = placeTurnedWithTrig(mix(b, rings.top[i], share), middle, trig);
      return { x: placed.x - ox, y: bottomLip + placed.y, z: placed.z - oz };
    }));
  }
  if (nTop && topLip > 1e-9) {
    const topTrig = turnedRowTrig(1, tilted, lift);
    rowRings.push(rings.top.map((topPoint) => {
      const placed = placeTurnedWithTrig(topPoint, topMiddle, topTrig);
      return {
        x: placed.x - ox + topLip * nTop.x,
        y: bottomLip + placed.y + topLip * nTop.y,
        z: placed.z - oz + topLip * nTop.z,
      };
    }));
  }
  let six = 0;
  for (let row = 0; row + 1 < rowRings.length; row += 1) {
    const b = rowRings[row];
    const t = rowRings[row + 1];
    for (let i = 0; i < count; i += 1) {
      const j = (i + 1) % count;
      six += triSix(b[i], t[j], b[j]) + triSix(b[i], t[i], t[j]);
    }
  }
  const topRing = rowRings[rowRings.length - 1];
  let cx = 0;
  let cy = 0;
  let cz = 0;
  for (let i = 0; i < count; i += 1) {
    cx += topRing[i].x;
    cy += topRing[i].y;
    cz += topRing[i].z;
  }
  const topCenter: Point3 = { x: cx / count, y: cy / count, z: cz / count };
  for (let i = 0; i < count; i += 1) {
    const j = (i + 1) % count;
    six += triSix(topRing[i], topCenter, topRing[j]);
  }
  return six / 6;
}

/** Signed volume of the whole turned transition (outer less inner when hollow), matching `createLoftGeometry`. */
function turnedLoftSignedVolume(tilted: LoftMeasures, lift: number, bottomLip: number, topLip: number) {
  const { bottom, top } = sectionsAt(tilted, 0, 0);
  const outer = pairSections(bottom, top);
  const sideSteps = turnedSideSteps(tilted);
  const bm = sectionMiddle(bottom);
  const tm = sectionMiddle(top);
  const outerVol = turnedRingSignedVolume(sampledRings(outer, sideSteps, tilted.segments), tilted, bm, tm, lift, bottomLip, topLip);
  if (tilted.wall <= 1e-6) return outerVol;
  const inner = pairSections(insetSection(bottom, tilted.wall), insetSection(top, tilted.topWall));
  const innerVol = turnedRingSignedVolume(sampledRings(inner, sideSteps, tilted.segments), tilted, bm, tm, lift, bottomLip, topLip);
  return outerVol - innerVol;
}

/**
 * How far the tilt gives way so the wall stays on the plate: its lowest point not under it and the
 * top end's middle at least a twentieth of the transition height up. Where the sections stand does
 * not matter, only their shapes do.
 */
function fittedTiltWithRings(
  measures: LoftMeasures,
  height: number,
  rings: { bottom: Point[]; top: Point[] },
  bottomMiddle: Point,
  topMiddle: Point,
  repairInverted = true,
) {
  const { bottomLip, topLip } = loftEffectiveLips(measures, height);
  const minLift = Math.max(0.01, (height - bottomLip - topLip) * 0.05);
  const liftFor = (tilted: LoftMeasures) => {
    const n = topLipNormal(tilted);
    const trig = turnedRowTrig(1, tilted, 0);
    let maxTopY = 0;
    for (let index = 0; index < rings.top.length; index += 1) {
      const y = placeTurnedWithTrig(rings.top[index], topMiddle, trig).y;
      if (y > maxTopY) maxTopY = y;
    }
    return height - bottomLip - topLip * n.y - maxTopY;
  };
  // The lowest point of the wall: not only the top end, a section a little way up tilts too
  // while it has hardly risen, and with a steep tilt on a low frame it dips under the plate.
  const lowest = (tilted: LoftMeasures, lift: number) => {
    let low = 0;
    for (let step = 1; step <= 24; step += 1) {
      const t = step / 24;
      const share = loftEaseShare(t, tilted.smooth);
      const middle = mix(bottomMiddle, topMiddle, share);
      const trig = turnedRowTrig(t, tilted, lift);
      for (let index = 0; index < rings.bottom.length; index += 1) {
        const y = placeTurnedWithTrig(mix(rings.bottom[index], rings.top[index], share), middle, trig).y;
        if (y < low) low = y;
      }
    }
    return low;
  };
  const fits = (tilted: LoftMeasures) => {
    const lift = liftFor(tilted);
    return lift >= minLift && lowest(tilted, lift) >= 0;
  };
  // A frame made lower after the tilt was set would push the wall under the plate: the tilt then
  // gives way until it fits.
  let turned = measures;
  if (!fits(turned)) {
    let low = 0;
    let high = 1;
    for (let step = 0; step < 30; step += 1) {
      const share = (low + high) / 2;
      if (fits({ ...measures, tiltX: measures.tiltX * share, tiltZ: measures.tiltZ * share })) low = share;
      else high = share;
    }
    turned = { ...measures, tiltX: measures.tiltX * low, tiltZ: measures.tiltZ * low };
  }
  // When tilt opposes sideways offset enough to turn the body inside out (signed volume <= 0), back off
  // the tilt until every step advances forward along its tilted upward normal; sound transitions keep
  // their exact v1.214.0 tilt untouched.
  const dx = topMiddle.x - bottomMiddle.x;
  const dz = topMiddle.z - bottomMiddle.z;
  if (repairInverted && (Math.abs(dx) > 1e-9 || Math.abs(dz) > 1e-9) && (Math.abs(turned.tiltX) > 1e-9 || Math.abs(turned.tiltZ) > 1e-9)) {
    const advances = (tilted: LoftMeasures, lift: number) => {
      const dt = 1 / 24;
      let prevShare = 0;
      let prevNormal = topLipNormal({ tiltX: 0, tiltZ: 0 });
      for (let step = 1; step <= 24; step += 1) {
        const t = step * dt;
        const share = loftEaseShare(t, tilted.smooth);
        const ds = share - prevShare;
        const mx = dx * ds;
        const my = lift * dt;
        const mz = dz * ds;
        const normal = topLipNormal({ tiltX: tilted.tiltX * t, tiltZ: tilted.tiltZ * t });
        if (mx * prevNormal.x + my * prevNormal.y + mz * prevNormal.z <= 1e-6) return false;
        if (mx * normal.x + my * normal.y + mz * normal.z <= 1e-6) return false;
        prevShare = share;
        prevNormal = normal;
      }
      return true;
    };
    const turnedLift = Math.max(minLift, liftFor(turned));
    if (!advances(turned, turnedLift) && turnedLoftSignedVolume(turned, turnedLift, bottomLip, topLip) <= 1e-6) {
      const fitsForward = (tilted: LoftMeasures) => {
        const lift = liftFor(tilted);
        return lift >= minLift
          && lowest(tilted, lift) >= 0
          && advances(tilted, lift)
          && turnedLoftSignedVolume(tilted, lift, bottomLip, topLip) > 1e-6;
      };
      let low = 0;
      let high = 1;
      for (let step = 0; step < 30; step += 1) {
        const share = (low + high) / 2;
        if (fitsForward({ ...turned, tiltX: turned.tiltX * share, tiltZ: turned.tiltZ * share })) low = share;
        else high = share;
      }
      turned = { ...turned, tiltX: turned.tiltX * low, tiltZ: turned.tiltZ * low };
    }
  }
  return { turned, liftFor, minLift };
}

/**
 * The steepest tilt about one axis that still keeps the top end above the plate: its rise and
 * drop together stay within nine tenths of the height, and the tilt is built as set, not given
 * way (see `loftTurn`: a wide bottom under a small top dips under the plate sooner). At most MAX_LOFT_TILT.
 */
export function loftTiltLimit(shape: LoftShapeFields, axis: "x" | "z") {
  const measures = loftMeasures(shape);
  const reach = axis === "x" ? measures.topDepth : measures.topWidth;
  const { bottomLip, topLip } = loftEffectiveLips(measures, shape.height);
  const avail = Math.max(0.01, shape.height - bottomLip - topLip);
  const ratio = Math.min(1, (avail * 0.9) / Math.max(0.01, reach));
  const limit = Math.min(MAX_LOFT_TILT, Math.floor(THREE.MathUtils.radToDeg(Math.asin(ratio))));
  const key = axis === "x" ? "tiltX" : "tiltZ";
  const safeHeight = Math.max(0.01, shape.height);
  const { bottom, top } = sectionsAt(measures, 0, 0);
  const rings = sampledRings(pairSections(bottom, top));
  const bottomMiddle = sectionMiddle(bottom);
  const topMiddle = sectionMiddle(top);
  const built = (tilt: number) => {
    const asked = { ...measures, [key]: tilt };
    if (!loftIsTurned(asked)) return true;
    return Math.abs(fittedTiltWithRings(asked, safeHeight, rings, bottomMiddle, topMiddle).turned[key] - tilt) < 1e-6;
  };
  if (built(limit)) return limit;
  // The other axis's tilt as set: the steepest whole degree this one is still built at.
  let low = 0;
  let high = limit;
  while (high - low > 1) {
    const middle = Math.floor((low + high) / 2);
    if (built(middle)) low = middle;
    else high = middle;
  }
  return low;
}

function piecesToLoop(pieces: Piece[]): CadModifierProfileLoop {
  const start = pieceAt(pieces[0], 0);
  return {
    x: start.x,
    z: start.z,
    segments: pieces.map((piece) => {
      const end = pieceAt(piece, 1);
      if (piece.kind === "line") return { kind: "line" as const, x: end.x, z: end.z };
      return { kind: "arc" as const, x: end.x, z: end.z, cx: piece.cx, cz: piece.cz, rx: piece.rx, rz: piece.rz, start: piece.t0, end: piece.t1 };
    }),
  };
}

/**
 * The same loop with every piece a cubic Bezier curve: a line with its thirds as handles, an arc of
 * at most a quarter turn by the usual handle length (within 0.03 % of its radius). The kernel mixes
 * a turned loft's sections between bottom and top piece by piece, which needs pieces of one kind.
 */
function piecesToBezierLoop(pieces: Piece[]): CadModifierProfileLoop {
  const start = pieceAt(pieces[0], 0);
  return {
    x: start.x,
    z: start.z,
    segments: pieces.map((piece) => {
      const from = pieceAt(piece, 0);
      const end = pieceAt(piece, 1);
      if (piece.kind === "line") {
        return {
          kind: "bezier" as const,
          x: end.x,
          z: end.z,
          controls: [mix(from, end, 1 / 3), mix(from, end, 2 / 3)],
        };
      }
      const span = piece.t1 - piece.t0;
      const k = (4 / 3) * Math.tan(span / 4);
      const tangent = (t: number) => ({ x: -piece.rx * Math.sin(t), z: piece.rz * Math.cos(t) });
      const startTangent = tangent(piece.t0);
      const endTangent = tangent(piece.t1);
      return {
        kind: "bezier" as const,
        x: end.x,
        z: end.z,
        controls: [
          { x: from.x + startTangent.x * k, z: from.z + startTangent.z * k },
          { x: end.x - endTangent.x * k, z: end.z - endTangent.z * k },
        ],
      };
    }),
  };
}

/**
 * The loops of the exact body: outer first, the opening second, bottom and top piece for piece.
 * A turned or tilted loft also says how its sections turn and how high its top's middle stands.
 */
export type LoftProfileLoops = {
  loops: CadModifierProfileLoop[];
  topLoops: CadModifierProfileLoop[];
  smooth?: number;
  twist?: number;
  twistCenter?: Point;
  twistLean?: { x: number; z: number };
  tilt?: { x: number; z: number };
  height?: number;
  /** Through more sections (#1034): every section up the height with its loops, outer first. */
  through?: Array<{ y: number; loops: CadModifierProfileLoop[] }>;
  /** Straight walls between neighbouring sections instead of one smooth surface. */
  throughRuled?: boolean;
  /** Straight collar length at the bottom / top end in mm (Discussion #2666). */
  bottomLip?: number;
  topLip?: number;
};

/** The loops of a transition through more sections (#1034): its own sections when straight, the smooth ones between them when smooth. */
function loftThroughLoops(shape: LoftShapeFields): LoftProfileLoops {
  const { outer, inner, at, measures } = loftChainPieces(shape);
  const height = Math.max(0.01, shape.height);
  const { bottomLip, topLip } = loftEffectiveLips(measures, height);
  const transHeight = Math.max(0.01, height - bottomLip - topLip);
  let through: Array<{ y: number; loops: CadModifierProfileLoop[] }>;
  if (measures.through === "straight") {
    through = at.map((t, index) => ({ y: t * transHeight, loops: [piecesToLoop(outer[index]), ...(inner ? [piecesToLoop(inner[index])] : [])] }));
  } else {
    const outerSmooth = smoothStations(outer, at);
    const innerSmooth = inner ? smoothStations(inner, at) : null;
    through = outerSmooth.stations.map((t, index) => ({ y: t * transHeight, loops: [outerSmooth.loops[index], ...(innerSmooth ? [innerSmooth.loops[index]] : [])] }));
  }
  const hasLips = bottomLip > 1e-9 || topLip > 1e-9;
  return {
    loops: through[0].loops,
    topLoops: through[through.length - 1].loops,
    ...(hasLips ? { height: transHeight } : {}),
    through,
    ...(measures.through === "straight" ? { throughRuled: true } : {}),
    ...(bottomLip > 1e-9 ? { bottomLip } : {}),
    ...(topLip > 1e-9 ? { topLip } : {}),
  };
}

export function loftProfileLoops(shape: LoftShapeFields): LoftProfileLoops {
  if (Array.isArray(shape.loftSections) && shape.loftSections.length > 0 && loftStoredMeasures(shape).middles.length) return loftThroughLoops(shape);
  const sections = loftSections(shape);
  const { outer, inner } = loftPiecesFromSections(sections);
  const turn = loftTurnFromSections(sections, shape.height, outer);
  const smooth = turn.measures.smooth;
  const hasLips = turn.bottomLip > 1e-9 || turn.topLip > 1e-9;
  const lipFields = {
    ...(turn.bottomLip > 1e-9 ? { bottomLip: turn.bottomLip } : {}),
    ...(turn.topLip > 1e-9 ? { topLip: turn.topLip } : {}),
  };
  // A smooth transition is built through sections like a turned one, and the kernel mixes those piece by piece.
  const toLoop = turn.turned || smooth > 1e-9 ? piecesToBezierLoop : piecesToLoop;
  const loops = [toLoop(outer.bottom)];
  const topLoops = [toLoop(outer.top)];
  if (inner) {
    loops.push(toLoop(inner.bottom));
    topLoops.push(toLoop(inner.top));
  }
  if (!turn.turned && smooth <= 1e-9) {
    return hasLips ? { loops, topLoops, height: turn.lift, ...lipFields } : { loops, topLoops };
  }
  return {
    loops,
    topLoops,
    ...(smooth > 1e-9 ? { smooth } : {}),
    twist: turn.measures.twist,
    twistCenter: turn.bottomMiddle,
    twistLean: { x: turn.topMiddle.x - turn.bottomMiddle.x, z: turn.topMiddle.z - turn.bottomMiddle.z },
    tilt: { x: turn.measures.tiltX, z: turn.measures.tiltZ },
    height: turn.lift,
    ...lipFields,
  };
}

// --- Display mesh ----------------------------------------------------------------------------

/**
 * Steps along a piece pair: one for two lines, more for an arc, by how far it turns. A turned
 * loft winds even a straight side, so there every piece gets at least `least` steps - one long
 * twisted quad per row would fold, and its fold showed as a dark streak.
 */
function pieceSteps(a: Piece, b: Piece, least = 1, segments = DEFAULT_LOFT.segments) {
  const steps = (piece: Piece) => (piece.kind === "line" ? 1 : Math.max(2, Math.ceil(Math.abs(piece.t1 - piece.t0) / (TWO_PI / segments))));
  return Math.max(least, steps(a), steps(b));
}

/** Steps a straight side of a turned loft gets: more the further it winds. */
function turnedSideSteps(measures: Pick<LoftMeasures, "twist" | "tiltX" | "tiltZ">) {
  return loftIsTurned(measures) ? Math.min(24, Math.max(4, Math.ceil(Math.abs(measures.twist) / 10))) : 1;
}

/** Both outlines sampled at the same fractions of each piece: ring i of the bottom faces ring i of the top. */
function sampledRings(pair: LoftPieces, least = 1, segments = DEFAULT_LOFT.segments) {
  const bottom: Point[] = [];
  const top: Point[] = [];
  pair.bottom.forEach((piece, index) => {
    const partner = pair.top[index];
    const steps = pieceSteps(piece, partner, least, segments);
    for (let step = 0; step < steps; step += 1) {
      bottom.push(pieceAt(piece, step / steps));
      top.push(pieceAt(partner, step / steps));
    }
  });
  return { bottom, top };
}

/** How many rows up the wall keep the two triangles of every quad within a few degrees of each other. */
function wallRows(rings: { bottom: Point[]; top: Point[] }, height: number) {
  const count = rings.bottom.length;
  let worst = 0;
  for (let i = 0; i < count; i += 1) {
    const j = (i + 1) % count;
    const b0 = rings.bottom[i], b1 = rings.bottom[j], t0 = rings.top[i], t1 = rings.top[j];
    const ax = t1.x - b0.x, ay = height, az = t1.z - b0.z;
    const bx = b1.x - b0.x, bz = b1.z - b0.z;
    const f1x = ay * bz;
    const f1y = az * bx - ax * bz;
    const f1z = -ay * bx;
    const cx = t0.x - b0.x, cy = height, cz = t0.z - b0.z;
    const f2x = cy * az - cz * ay;
    const f2y = cz * ax - cx * az;
    const f2z = cx * ay - cy * ax;
    const len1Sq = f1x * f1x + f1y * f1y + f1z * f1z;
    const len2Sq = f2x * f2x + f2y * f2y + f2z * f2z;
    if (len1Sq < 1e-18 || len2Sq < 1e-18) continue;
    const theta = (f1x * f2x + f1y * f2y + f1z * f2z) / Math.sqrt(len1Sq * len2Sq);
    const angle = Math.acos(Math.min(1, Math.max(-1, theta)));
    if (angle > worst) worst = angle;
  }
  return Math.min(32, Math.max(1, Math.ceil(THREE.MathUtils.radToDeg(worst) / 6)));
}

/** A point of a cubic Bezier piece from `from` through handles a, b to `to`. */
function bezierAt(from: Point, a: Point, b: Point, to: Point, f: number): Point {
  const g = 1 - f;
  return {
    x: g * g * g * from.x + 3 * g * g * f * a.x + 3 * g * f * f * b.x + f * f * f * to.x,
    z: g * g * g * from.z + 3 * g * g * f * a.z + 3 * g * f * f * b.z + f * f * f * to.z,
  };
}

/** How many steps each piece index gets: as many as the roundest of its partners up the chain needs. */
function chainSteps(chain: Piece[][], segments: number) {
  const steps = (piece: Piece) => (piece.kind === "line" ? 1 : Math.max(2, Math.ceil(Math.abs(piece.t1 - piece.t0) / (TWO_PI / segments))));
  return chain[0].map((_, index) => Math.max(...chain.map((pieces) => steps(pieces[index]))));
}

/**
 * One end of a transition on the walls' own rim points. Every section (round, rectangle, regular polygon) is
 * convex, so the end is cut without a general triangulation, which dropped rim points lying in a straight line and
 * left the body open, or gave triangles of no area that faced the wrong way (49 of 117 hollow transitions were no
 * closed body). A full end is a fan from the middle of its rim points, taken in space so that a tilted end stays
 * flat. An end with an opening is a band between the two rims: both are walked round once, each step taking the next
 * point of the outer rim or of the opening, whichever the other rim sees, the shorter diagonal first.
 * Outlines run counter-clockwise (x towards z); a triangle running that way faces down.
 */
function addLoftCap(positions: number[], indices: number[], contour: Point[], contourStart: number, hole: Point[] | null, holeStart: number, up: boolean) {
  const cross = (a: Point, b: Point, c: Point) => (b.x - a.x) * (c.z - a.z) - (c.x - a.x) * (b.z - a.z);
  const dist2 = (a: Point, b: Point) => (a.x - b.x) ** 2 + (a.z - b.z) ** 2;
  const emit = (a: number, b: number, c: number) => {
    if (!up) indices.push(a, b, c);
    else indices.push(a, c, b);
  };
  const n = contour.length;
  if (n < 3) return;
  if (!hole) {
    let cx = 0;
    let cy = 0;
    let cz = 0;
    for (let i = 0; i < n; i += 1) {
      const base = (contourStart + i) * 3;
      cx += positions[base];
      cy += positions[base + 1];
      cz += positions[base + 2];
    }
    const centerIndex = positions.length / 3;
    positions.push(cx / n, cy / n, cz / n);
    for (let i = 0; i < n; i += 1) emit(contourStart + i, contourStart + ((i + 1) % n), centerIndex);
    return;
  }
  const m = hole.length;
  if (m < 3) return;
  // The opening's point to start at: the nearest one the outer rim's first point sees.
  let j0 = 0;
  let best = Infinity;
  for (let k = 0; k < m; k += 1) {
    if (cross(contour[0], hole[(k + 1) % m], hole[k]) <= 1e-12) continue;
    const d = dist2(contour[0], hole[k]);
    if (d < best) {
      best = d;
      j0 = k;
    }
  }
  if (!Number.isFinite(best)) {
    for (let k = 0; k < m; k += 1) {
      const d = dist2(contour[0], hole[k]);
      if (d < best) {
        best = d;
        j0 = k;
      }
    }
  }
  const oPt = (i: number) => contour[i % n];
  const hPt = (j: number) => hole[(j0 + j) % m];
  const oIdx = (i: number) => contourStart + (i % n);
  const hIdx = (j: number) => holeStart + ((j0 + j) % m);
  const seesVertex = (o: Point, j: number) => cross(o, hPt(j + 1), hPt(j)) > 1e-12 || cross(o, hPt(j), hPt(j + m - 1)) > 1e-12;
  const firstSeesRest = (j: number) => {
    for (let k = j; k < m; k += 1) {
      if (cross(oPt(0), hPt(k + 1), hPt(k)) <= 1e-12) return false;
    }
    return true;
  };
  let i = 0;
  let j = 0;
  while (i < n || j < m) {
    if (i === n) {
      emit(oIdx(i), hIdx(j + 1), hIdx(j));
      j += 1;
      continue;
    }
    if (j === m) {
      emit(oIdx(i), oIdx(i + 1), hIdx(j));
      i += 1;
      continue;
    }
    const canJ = cross(oPt(i), hPt(j + 1), hPt(j)) > 1e-12;
    const canI = i < n - 1 ? seesVertex(oPt(i + 1), j) : firstSeesRest(j);
    let advanceJ: boolean;
    if (canJ !== canI) advanceJ = canJ;
    else if (canJ && cross(oPt(i + 1), hPt(j + 1), hPt(j)) <= 1e-12) advanceJ = true;
    else advanceJ = dist2(oPt(i), hPt(j + 1)) <= dist2(oPt(i + 1), hPt(j));
    if (advanceJ) {
      emit(oIdx(i), hIdx(j + 1), hIdx(j));
      j += 1;
    } else {
      emit(oIdx(i), oIdx(i + 1), hIdx(j));
      i += 1;
    }
  }
}

/**
 * The display mesh of a transition through more sections (#1034). Straight: every section sampled
 * at the same fractions of its pieces, rows between neighbours mixed evenly. Smooth: the smooth
 * sections the body is lofted through, each sampled the same way.
 */
function createLoftChainGeometry(shape: LoftShapeFields): THREE.BufferGeometry {
  const height = Math.max(0.01, finite(shape.height, DEFAULT_LOFT.height));
  const { outer, inner, at, measures } = loftChainPieces(shape);
  const { bottomLip, topLip } = loftEffectiveLips(measures, height);
  const transHeight = Math.max(0.01, height - bottomLip - topLip);
  const segments = measures.segments;
  const positions: number[] = [];
  const indices: number[] = [];
  /** Rows of rings up the height for one chain: [y, points]. */
  const rowsOf = (chain: Piece[][]): Array<{ y: number; ring: Point[] }> => {
    const steps = chainSteps(chain, segments);
    let transition: Array<{ t: number; ring: Point[] }>;
    if (measures.through === "smooth") {
      const { stations, loops } = smoothStations(chain, at);
      transition = stations.map((t, index) => {
        const points = bezierPoints(loops[index]);
        const ring: Point[] = [];
        steps.forEach((count, piece) => {
          const [from, a, b, to] = points.slice(piece * 3, piece * 3 + 4);
          for (let step = 0; step < count; step += 1) ring.push(bezierAt(from, a, b, to, step / count));
        });
        return { t, ring };
      });
    } else {
      const rings = chain.map((pieces) => pieces.flatMap((piece, index) => Array.from({ length: steps[index] }, (_, step) => pieceAt(piece, step / steps[index]))));
      transition = [{ t: at[0], ring: rings[0] }];
      for (let k = 0; k + 1 < rings.length; k += 1) {
        const count = wallRows({ bottom: rings[k], top: rings[k + 1] }, transHeight * (at[k + 1] - at[k]));
        for (let row = 1; row <= count; row += 1) {
          const share = row / count;
          transition.push({ t: at[k] + (at[k + 1] - at[k]) * share, ring: rings[k].map((point, index) => mix(point, rings[k + 1][index], share)) });
        }
      }
    }
    const rows = transition.map(({ t, ring }) => ({ y: bottomLip + transHeight * t, ring }));
    if (bottomLip > 1e-9) rows.unshift({ y: 0, ring: transition[0].ring });
    if (topLip > 1e-9) rows.push({ y: height, ring: transition[transition.length - 1].ring });
    return rows;
  };
  const addWall = (rows: Array<{ y: number; ring: Point[] }>, outward: boolean) => {
    const count = rows[0].ring.length;
    const starts = rows.map(({ y, ring }) => {
      const first = positions.length / 3;
      ring.forEach((point) => positions.push(point.x, y, point.z));
      return first;
    });
    for (let row = 0; row + 1 < rows.length; row += 1) {
      const b = starts[row];
      const t = starts[row + 1];
      for (let i = 0; i < count; i += 1) {
        const j = (i + 1) % count;
        if (outward) indices.push(b + i, t + j, b + j, b + i, t + i, t + j);
        else indices.push(b + i, b + j, t + j, b + i, t + j, t + i);
      }
    }
    return { bottom: starts[0], top: starts[starts.length - 1] };
  };
  const outerRows = rowsOf(outer);
  const innerRows = inner ? rowsOf(inner) : null;
  const outerStart = addWall(outerRows, true);
  const innerStart = innerRows ? addWall(innerRows, false) : null;
  addLoftCap(positions, indices, outerRows[0].ring, outerStart.bottom, innerRows?.[0].ring ?? null, innerStart?.bottom ?? 0, false);
  addLoftCap(positions, indices, outerRows[outerRows.length - 1].ring, outerStart.top, innerRows?.[innerRows.length - 1].ring ?? null, innerStart?.top ?? 0, true);
  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  indexed.setIndex(indices);
  const geometry = toCreasedNormals(indexed, THREE.MathUtils.degToRad(30));
  indexed.dispose();
  geometry.computeBoundingBox();
  return geometry;
}

export function createLoftGeometry(shape: LoftShapeFields): THREE.BufferGeometry {
  if (Array.isArray(shape.loftSections) && shape.loftSections.length > 0 && loftStoredMeasures(shape).middles.length) return createLoftChainGeometry(shape);
  const sections = loftSections(shape);
  const { outer, inner } = loftPiecesFromSections(sections);
  const turn = loftTurnFromSections(sections, shape.height, outer);
  const positions: number[] = [];
  const indices: number[] = [];
  const addRing = (points: Point3[]) => {
    const first = positions.length / 3;
    points.forEach((point) => positions.push(point.x, point.y, point.z));
    return first;
  };
  // A turned or tilted loft is built through the kernel's sections: every row of the wall is a
  // section, mixed between bottom and top, turned and tilted by its share and lifted.
  const smooth = turn.measures.smooth;
  const { bottomLip, topLip } = turn;
  const nTop = topLip > 1e-9 ? topLipNormal(turn.measures) : null;
  // The outlines run counter-clockwise (x towards z); seen that way a wall triangle
  // (bottom i, top i+1, bottom i+1) faces outwards, the opening's the other way round.
  // Where a small corner below meets a long side above the wall is twisted, and one quad from
  // bottom to top folds into two triangles up to 60 degrees apart - drawn as a zigzag of edge
  // lines. The wall is then cut into rows up the height, as many as that twist needs.
  const addWall = (rings: { bottom: Point[]; top: Point[] }, outward: boolean) => {
    const count = rings.bottom.length;
    const transHeight = Math.max(0.01, turn.lift);
    const turnedRows = turn.turned ? Math.max(wallRows(rings, transHeight), (loftSectionCount(turn.measures) - 1) * 2) : wallRows(rings, transHeight);
    // The S-curve of a smooth transition needs rows to follow it.
    const rows = smooth > 1e-9 ? Math.max(turnedRows, 24) : turnedRows;
    const starts: number[] = [];
    if (bottomLip > 1e-9) {
      starts.push(addRing(rings.bottom.map((b) => ({ x: b.x, y: 0, z: b.z }))));
    }
    for (let row = 0; row <= rows; row += 1) {
      const v = row / rows;
      const share = loftEaseShare(v, smooth);
      if (!turn.turned) {
        const y = bottomLip + turn.lift * v;
        starts.push(addRing(rings.bottom.map((b, i) => {
          const p = mix(b, rings.top[i], share);
          return { x: p.x, y, z: p.z };
        })));
      } else {
        const middle = mix(turn.bottomMiddle, turn.topMiddle, share);
        const trig = turnedRowTrig(v, turn.measures, turn.lift);
        starts.push(addRing(rings.bottom.map((b, i) => {
          const placed = placeTurnedWithTrig(mix(b, rings.top[i], share), middle, trig);
          return { x: placed.x, y: bottomLip + placed.y, z: placed.z };
        })));
      }
    }
    if (nTop && topLip > 1e-9) {
      const topTrig = turn.turned ? turnedRowTrig(1, turn.measures, turn.lift) : null;
      const topY = bottomLip + turn.lift;
      starts.push(addRing(rings.top.map((topPoint) => {
        const p = topTrig
          ? (() => {
              const placed = placeTurnedWithTrig(topPoint, turn.topMiddle, topTrig);
              return { x: placed.x, y: bottomLip + placed.y, z: placed.z };
            })()
          : { x: topPoint.x, y: topY, z: topPoint.z };
        return { x: p.x + topLip * nTop.x, y: p.y + topLip * nTop.y, z: p.z + topLip * nTop.z };
      })));
    }
    for (let row = 0; row + 1 < starts.length; row += 1) {
      const b = starts[row];
      const t = starts[row + 1];
      for (let i = 0; i < count; i += 1) {
        const j = (i + 1) % count;
        if (outward) indices.push(b + i, t + j, b + j, b + i, t + i, t + j);
        else indices.push(b + i, b + j, t + j, b + i, t + j, t + i);
      }
    }
    return { bottom: starts[0], top: starts[starts.length - 1] };
  };
  const outerRings = sampledRings(outer, turnedSideSteps(turn.measures), turn.measures.segments);
  const innerRings = inner ? sampledRings(inner, turnedSideSteps(turn.measures), turn.measures.segments) : null;
  const outerStart = addWall(outerRings, true);
  const innerStart = innerRings ? addWall(innerRings, false) : null;
  // The two ends on the walls' own rim points, the opening as a hole: facing down at the bottom, up at the top.
  addLoftCap(positions, indices, outerRings.bottom, outerStart.bottom, innerRings?.bottom ?? null, innerStart?.bottom ?? 0, false);
  addLoftCap(positions, indices, outerRings.top, outerStart.top, innerRings?.top ?? null, innerStart?.top ?? 0, true);

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  indexed.setIndex(indices);
  const geometry = toCreasedNormals(indexed, THREE.MathUtils.degToRad(30));
  indexed.dispose();
  geometry.computeBoundingBox();
  return geometry;
}
