import type { CrossSection, ManifoldToplevel, Mat4, Rect } from "manifold-3d";
import { BREAKAWAY_BASE, BREAKAWAY_FOOT_MM, standsOnBreakawayBase } from "@/lib/breakawayBase";
import type { ClearanceBox, ClearanceVec3 } from "@/lib/clearanceCheck";
import { clearanceCheckShapes, rightWayRound } from "@/lib/clearanceCheck";
import { disposeManifold, exportBundleScopeOf, shapeToManifoldSolid } from "@/lib/editorBooleans";
import { getManifoldRuntime } from "@/lib/editorMeshCore";
import { overlappingExportClusters } from "@/lib/exportUnion";
import { sortFindings, type Finding, type FindingKind, type FindingLevel, type FindingRegion, type FindingUnit } from "@/lib/findings";
import { layerPartSets, layerPartsOf, LAYER_CHECK_TOUCH, type LayerPart } from "@/lib/layerCheckParts";
import type { ManifoldSolid } from "@/lib/manifoldSplit";
import { hasThickness } from "@/lib/manifoldSkin";
import { OVERHANG_PLATE_TOLERANCE } from "@/lib/overhangLimits";
import { printCheckOpenMeshes } from "@/lib/printCheck";
import { ensureVasePatternMapsForShapes } from "@/lib/vasePatternMaps";
import { displayShapeName } from "@/lib/shapeCatalog";
import { supportRibHolds } from "@/lib/supportRibMark";
import { noteManifoldFault } from "@/lib/manifoldHandle";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * The layer check (Druckanalyse): the bodies cut into the layers a printer lays down, and every layer compared with the
 * one below it, in one go. What it finds comes back as a list of findings (lib/findings.ts), each layer's cross-section
 * as figures and outlines for the layer view. It only reads: the design does not change.
 *
 * First the whole: does a part reach into the plate (layers below the plate are not counted), float above it, is a mesh
 * open, is it larger than the printer. Then layer by layer, each at its middle height:
 *
 * - unsupported: a place that begins with nothing under it, or reaches flat out from what is under it on one side only
 *   (the arms of a T): a problem, the printer lays it into the air;
 * - overhang: a place that reaches out further than the overhang angle lets it (45 degrees from the vertical, a hint;
 *   from 60, a problem), the angle measured from how far it reaches out over one layer's height;
 * - bridge: a flat place held on two sides or all round (a ceiling): a hint when its span is over 10 mm;
 * - thin wall: a place narrower than two lines of the nozzle, which the slicer drops or prints as one weak line;
 * - small island: a separate place under 2 mm² that goes on for at least 2 mm of height, a thin pin that wobbles;
 * - adhesion: a first layer too small for the part's height, which can come loose.
 *
 * What carries a place is its own part, not the one printed beside it with a gap: under a slope the neighbour's layer
 * below lies just as near as the slope's own. Another part carries only what it lies directly under with less than a
 * layer of air between them, as a support or a table does. Parts that touch are one part (lib/layerCheckParts.ts).
 *
 * Places under 0.05 mm² are not rated (a tip, a top layer, the slivers rounding leaves); of a slope just past the angle
 * the whole step over the layer below counts for that, not the sliver of it that reaches out too far. The same thing found on layer
 * after layer at the same place makes one finding. Everything is measured with Manifold's cross-sections, z up.
 */

export type LayerCheckOptions = {
  /** The layer height, mm. */
  layerHeight: number;
  /** The nozzle, mm: a wall needs two lines of it. */
  nozzle: number;
  /** From this angle on (degrees from the vertical; one right at it is none yet, see ANGLE_TOLERANCE) an overhang is a hint ... */
  overhangHint: number;
  /** ... and from this one on, one right at it too, a problem. */
  overhangProblem: number;
  /** A bridge spanning more than this, mm, is a hint. */
  bridgeSpan: number;
  /** A wall thinner than this, mm, is a hint; 0 takes two lines of the nozzle. */
  minWall: number;
  /** A separate place smaller than this, mm², is a small island. */
  smallIsland: number;
  /** Places smaller than this, mm², are not rated. */
  minArea: number;
  /** The printer's build volume, mm (width, depth, height); null when no printer is chosen. */
  buildVolume: [number, number, number] | null;
  /**
   * The middles of the build plates in the scene (x, z) when the design has more than one: each part is held against
   * the build volume on the plate it stands on, not all plates side by side (round 23). Null or one: the design is one plate.
   */
  plateCenters?: Array<[number, number]> | null;
  /** The plate is a circle `width` across (a delta printer's, #1024): a part fits when the circle round its footprint does (round 30). */
  round?: boolean;
};

export const LAYER_CHECK_DEFAULTS: LayerCheckOptions = {
  layerHeight: 0.2, nozzle: 0.4, overhangHint: 45, overhangProblem: 60, bridgeSpan: 10, minWall: 0, smallIsland: 2, minArea: 0.05, buildVolume: null,
};

export const LAYER_CHECK_LIMITS = {
  layerHeight: [0.04, 1], nozzle: [0.1, 2], overhangHint: [30, 75], overhangProblem: [35, 85], bridgeSpan: [1, 100], minWall: [0, 10], smallIsland: [0.1, 50], minArea: [0.001, 5],
} as const;

/** At most this many layers are cut: a tall part at a fine layer height is cut at a coarser one, and the result says so. */
export const LAYER_CHECK_MAX_LAYERS = 4000;
/** A finding keeps the outline of at most this many of its layers, spread over it, to paint it. */
const REGION_LAYERS = 120;
/** A small island must go on this high (mm) before it counts: the tip of a cone is no wobbly pin. */
const SMALL_ISLAND_MIN_HEIGHT = 2;
/** Below this footprint (mm²) for each mm of height a part may come loose, as the print check says (lib/printCheck.ts). */
const ADHESION_MM2_PER_MM = 0.5;
/** A first layer smaller than this (mm²) holds a part badly whatever its height. */
const ADHESION_MIN_MM2 = 10;
/** A place reaching out this steeply or more (degrees from the vertical) counts as flat: a bridge or unsupported. */
const FLAT_DEGREES = 80;
/**
 * A slope this much (degrees) past the angle of a hint still lies on it: a 45 degree chamfer of a rounded mesh is none
 * that hangs over, as the overhang hatching has it too (OVERHANG_ANGLE_TOLERANCE, lib/overhangLimits.ts).
 */
const ANGLE_TOLERANCE = 0.5;
/** What of a slope just past the limit sticks out of its layer is a sliver: below this (mm²) it is rounding. */
const SLIVER_MIN_MM2 = 1e-3;
/** Such a sliver runs along the slope, this many times as long as the layer may reach out. Shorter, it is the corner of a slope at the limit. */
const SLIVER_REACHES = 4;
/** A slope that only slivers tell of must go on this high (mm): a layer or two of it print as well as the limit does. */
const SLIVER_MIN_HEIGHT = 1;
/** A flat place held on this much of its rim or more is a bridge (a ceiling), not a ledge. */
const BRIDGE_RIM_SHARE = 0.45;
/** A thin wall is at least this many times as long as it is thick: a small round top is no wall. */
const THIN_WALL_ASPECT = 4;

const SCENE_TO_UP: Mat4 = [1, 0, 0, 0, 0, 0, 1, 0, 0, -1, 0, 0, 0, 0, 0, 1];

function clampNumber(value: unknown, [min, max]: readonly [number, number], fallback: number) {
  const number = typeof value === "number" ? value : typeof value === "string" && value.trim() !== "" ? Number(value) : Number.NaN;
  return Number.isFinite(number) ? Math.min(max, Math.max(min, number)) : fallback;
}

export function normalizeLayerCheckOptions(given: Partial<Record<keyof LayerCheckOptions, unknown>> = {}): LayerCheckOptions {
  const pick = (key: keyof typeof LAYER_CHECK_LIMITS) => clampNumber(given[key], LAYER_CHECK_LIMITS[key], LAYER_CHECK_DEFAULTS[key]);
  const overhangHint = pick("overhangHint");
  const volume = Array.isArray(given.buildVolume) && given.buildVolume.length === 3 && given.buildVolume.every((value) => typeof value === "number" && Number.isFinite(value) && value > 0)
    ? (given.buildVolume as [number, number, number]) : null;
  return {
    layerHeight: pick("layerHeight"),
    nozzle: pick("nozzle"),
    overhangHint,
    overhangProblem: Math.max(overhangHint, pick("overhangProblem")),
    bridgeSpan: pick("bridgeSpan"),
    minWall: pick("minWall"),
    smallIsland: pick("smallIsland"),
    minArea: pick("minArea"),
    buildVolume: volume,
    plateCenters: Array.isArray(given.plateCenters) && given.plateCenters.length > 1
      && given.plateCenters.every((center) => Array.isArray(center) && center.length === 2 && center.every((value) => typeof value === "number" && Number.isFinite(value)))
      ? (given.plateCenters as Array<[number, number]>) : null,
    round: given.round === true,
  };
}

/**
 * The diameter of the smallest circle round points `xy` (x, y, x, y, ...): their hull first, then Welzl's walk over
 * it in a shuffled order. Where a part stands on a round plate does not count, as for a square one: whether it fits.
 */
export function enclosingCircleDiameter(xy: ArrayLike<number>) {
  const points: Array<[number, number]> = [];
  for (let index = 0; index + 1 < xy.length; index += 2) points.push([xy[index], xy[index + 1]]);
  if (points.length < 2) return 0;
  // The convex hull (monotone chain): only its corners can touch the circle.
  points.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o: [number, number], a: [number, number], b: [number, number]) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower: Array<[number, number]> = [];
  for (const point of points) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], point) <= 0) lower.pop();
    lower.push(point);
  }
  const upper: Array<[number, number]> = [];
  for (let index = points.length - 1; index >= 0; index -= 1) {
    const point = points[index];
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], point) <= 0) upper.pop();
    upper.push(point);
  }
  const hull = [...lower.slice(0, -1), ...upper.slice(0, -1)];
  if (hull.length < 2) return 0;
  // A fixed shuffle, so the same part always measures the same.
  let seed = 1;
  for (let index = hull.length - 1; index > 0; index -= 1) {
    seed = (seed * 16807) % 2147483647;
    const other = seed % (index + 1);
    [hull[index], hull[other]] = [hull[other], hull[index]];
  }
  type Circle = { x: number; y: number; r: number };
  const EPS = 1e-7;
  const inside = (c: Circle, p: [number, number]) => Math.hypot(p[0] - c.x, p[1] - c.y) <= c.r + EPS;
  const fromTwo = (a: [number, number], b: [number, number]): Circle => ({ x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, r: Math.hypot(a[0] - b[0], a[1] - b[1]) / 2 });
  const fromThree = (a: [number, number], b: [number, number], c: [number, number]): Circle => {
    const d = 2 * (a[0] * (b[1] - c[1]) + b[0] * (c[1] - a[1]) + c[0] * (a[1] - b[1]));
    if (Math.abs(d) < 1e-12) {
      // In a line: the two farthest apart.
      return [fromTwo(a, b), fromTwo(a, c), fromTwo(b, c)].reduce((best, next) => (next.r > best.r ? next : best));
    }
    const a2 = a[0] * a[0] + a[1] * a[1];
    const b2 = b[0] * b[0] + b[1] * b[1];
    const c2 = c[0] * c[0] + c[1] * c[1];
    const x = (a2 * (b[1] - c[1]) + b2 * (c[1] - a[1]) + c2 * (a[1] - b[1])) / d;
    const y = (a2 * (c[0] - b[0]) + b2 * (a[0] - c[0]) + c2 * (b[0] - a[0])) / d;
    return { x, y, r: Math.hypot(a[0] - x, a[1] - y) };
  };
  let circle: Circle = { x: hull[0][0], y: hull[0][1], r: 0 };
  for (let i = 1; i < hull.length; i += 1) {
    if (inside(circle, hull[i])) continue;
    circle = { x: hull[i][0], y: hull[i][1], r: 0 };
    for (let j = 0; j < i; j += 1) {
      if (inside(circle, hull[j])) continue;
      circle = fromTwo(hull[i], hull[j]);
      for (let k = 0; k < j; k += 1) {
        if (!inside(circle, hull[k])) circle = fromThree(hull[i], hull[j], hull[k]);
      }
    }
  }
  return circle.r * 2;
}

/** The thinnest wall that prints well: the one asked for, or two lines of the nozzle. */
export function layerCheckMinimumWall(options: Pick<LayerCheckOptions, "minWall" | "nozzle">) {
  return options.minWall > 0 ? options.minWall : 2 * options.nozzle;
}

/** One layer as the layer view shows it. */
export type LayerInfo = {
  /** Counted from 1. */
  number: number;
  bottom: number;
  top: number;
  areaMm2: number;
  islands: number;
};

export type LayerCheckResult = {
  layerHeight: number;
  /** The layer height asked for was coarsened so no more than LAYER_CHECK_MAX_LAYERS were cut. */
  coarsened: boolean;
  layers: LayerInfo[];
  /** Each layer's cross-section as polygons (kernel frame, x and the scene's -z), flat, for the cut face of the layer view. */
  outlines: number[][][];
  findings: Finding[];
  /** The checked bodies' box in the scene's frame. */
  box: ClearanceBox | null;
  minimumWallMm: number;
  /** Objects that are no closed body the kernel can read: not cut into layers. */
  unchecked: Array<{ id: string; name: string }>;
  /** How long the cutting took, ms (for the report; not shown). */
  millis: number;
  triangles: number;
};

export type LayerCheckHooks = {
  /** Called now and then with how far it got, 0 to 1. */
  progress?: (fraction: number) => void;
  /** Asked now and then; true stops the check (it throws a LayerCheckStopped). */
  stopped?: () => boolean;
};

export class LayerCheckStopped extends Error {
  constructor() {
    super("stopped");
    this.name = "LayerCheckStopped";
  }
}

/**
 * Who each part of the design is, to name the part a finding lies on: its box in the scene's frame, and its volume,
 * which tells an object of one part from a group with loose pieces inside the same box.
 */
export type LayerCheckOwner = {
  id: string; name: string; box: ClearanceBox; volume?: number;
  /** The body itself (the scene's frame), where it stands on a breakaway base: its foot hangs over the socket on purpose (#1633). */
  onBreakawayBase?: ManifoldSolid;
};
/** Two volumes no further apart than this, mm³, and a hundred-billionth of them are the same. */
const SAME_VOLUME = 1e-3;

type Raw = {
  kind: FindingKind;
  level: FindingLevel;
  layer: number;
  area: number;
  value: number;
  unit: FindingUnit;
  rect: [number, number, number, number];
  polygons: number[][];
  centroid: [number, number];
  /** Which island of its layer the place lies on: places of one kind on one island are one place (the two arms of a T). */
  group: number;
  /** The part it lies on, by its box; null where the design is one part. Places of two parts never make one finding. */
  part: Rect | null;
  /** Exact reach (mm) that produced `value` for an overhang run, to skip bisection on later layers covered within it. */
  maxD?: number;
  /** Only a sliver of it sticks out too far (see SLIVER_REACHES); a run that is nothing else must go on for some height. */
  sliver?: boolean;
};

type Run = Omit<Raw, "layer" | "polygons" | "centroid"> & {
  from: number;
  to: number;
  /** Area of the current (latest) layer of this run, and the largest single-layer area seen across the run. */
  layerArea: number;
  peak: number;
  regions: FindingRegion[];
  /** The centroid of the largest layer, weighted. */
  sum: [number, number, number];
};

/** How a value of a kind is kept when layers join: the steepest angle and the widest span, the thinnest wall, the smallest island. */
const KEEP_LOWEST = new Set<FindingKind>(["thinWall", "smallIsland"]);

/**
 * The feet of the pins of a body (z up) on a breakaway base: the islands of its cut at the foot's height that lie
 * inside a socket, and the heights between which they hang. A socket is a hole of the cut just under the feet with a nub
 * standing in it, so a tab or a cap of the same body is no foot, and neither is a pin that something joins to the wall.
 */
function breakawayFeet(runtime: ManifoldToplevel, body: ManifoldSolid, keep: <T extends { delete?: () => void }>(value: T) => T) {
  const bottom = body.boundingBox().min[2];
  const signedArea = (ring: ReadonlyArray<readonly [number, number]>) => ring.reduce((sum, [x, y], at) => {
    const [nextX, nextY] = ring[(at + 1) % ring.length];
    return sum + x * nextY - nextX * y;
  }, 0) / 2;
  const boxOf = (ring: ReadonlyArray<readonly [number, number]>): Rect => ring.reduce<Rect>((box, [x, y]) => ({
    min: [Math.min(box.min[0], x), Math.min(box.min[1], y)], max: [Math.max(box.max[0], x), Math.max(box.max[1], y)],
  }), { min: [Infinity, Infinity], max: [-Infinity, -Infinity] });
  const rings = keep(body.slice(bottom + (BREAKAWAY_BASE.floor + BREAKAWAY_BASE.lift) / 2)).toPolygons().map((ring) => ({ area: signedArea(ring), box: boxOf(ring) }));
  const sockets = rings.filter(({ area, box }) => area < 0 && rings.some((nub) => nub.area > 0 && rectHolds(box, nub.box)));
  if (!sockets.length) return null;
  const high = bottom + BREAKAWAY_FOOT_MM;
  const islands = keep(body.slice(high)).decompose().map(keep);
  const pins = islands.filter((island) => {
    const at = island.bounds();
    return sockets.some(({ box }) => rectHolds(box, at));
  });
  return pins.length ? { low: bottom + BREAKAWAY_BASE.floor, high, section: keep(runtime.CrossSection.compose(pins)) } : null;
}

function flatten(section: CrossSection): number[][] {
  return section.toPolygons().map((polygon) => {
    const flat: number[] = [];
    for (const point of polygon) flat.push(point[0], point[1]);
    return flat;
  });
}

function perimeterOf(polygons: number[][]) {
  let length = 0;
  for (const flat of polygons) {
    for (let index = 0; index < flat.length; index += 2) {
      const next = (index + 2) % flat.length;
      length += Math.hypot(flat[next] - flat[index], flat[next + 1] - flat[index + 1]);
    }
  }
  return length;
}

function centroidOf(polygons: number[][]): [number, number] {
  let area = 0;
  let cx = 0;
  let cy = 0;
  for (const flat of polygons) {
    for (let index = 0; index < flat.length; index += 2) {
      const next = (index + 2) % flat.length;
      const cross = flat[index] * flat[next + 1] - flat[next] * flat[index + 1];
      area += cross;
      cx += (flat[index] + flat[next]) * cross;
      cy += (flat[index + 1] + flat[next + 1]) * cross;
    }
  }
  if (Math.abs(area) < 1e-12) {
    const first = polygons[0] ?? [0, 0];
    return [first[0], first[1]];
  }
  return [cx / (3 * area), cy / (3 * area)];
}

function rectsTouch(a: Raw["rect"], b: Raw["rect"], margin: number) {
  return a[0] - margin <= b[2] && b[0] - margin <= a[2] && a[1] - margin <= b[3] && b[1] - margin <= a[3];
}

function rectsMeet(a: Rect, b: Rect) {
  return a.min[0] <= b.max[0] && a.max[0] >= b.min[0] && a.min[1] <= b.max[1] && a.max[1] >= b.min[1];
}

function rectHolds(outer: Rect, inner: Rect) {
  return inner.min[0] >= outer.min[0] - 0.01 && inner.max[0] <= outer.max[0] + 0.01 && inner.min[1] >= outer.min[1] - 0.01 && inner.max[1] <= outer.max[1] + 0.01;
}

/** A cut taken apart into its islands, each with its box read once when it is first asked for. */
class CutIslands {
  private read: Rect[] | null = null;
  constructor(readonly islands: readonly CrossSection[]) {}
  get boxes() {
    return (this.read ??= this.islands.map((island) => island.bounds()));
  }
  /** The islands whose box meets one of `boxes`; what lies further away has nothing in common with a shape inside them. */
  near(...boxes: readonly Rect[]) {
    const own = this.boxes;
    return this.islands.filter((_, index) => boxes.some((box) => rectsMeet(own[index], box)));
  }
}

/** Shells whose boxes, seen from above, come near each other: what a layer cuts from one stand says nothing about another. */
type Stand = {
  box: Rect;
  /**
   * For each layer at least the area (mm²) it has over the one below it: straight down from a point of the layer that
   * has nothing under it lies a face looking down, between the middles of the two layers.
   */
  hanging: Float64Array;
  /** The share of it in faces past the overhang limit: where there is enough, a sliver that sticks out is looked at too. */
  steep: Float64Array;
  /** Every face between the middles of the two layers stands exactly upright: both are cut to the same outline. */
  upright: Uint8Array;
  /** The last layer whose walls were looked at has hardly anything thinner than the minimum wall. */
  wallsFine: boolean;
};

/** Parts of which none stands near another, cut on their own where the design has parts near each other. */
type PartSet = {
  solid: ManifoldSolid;
  parts: Array<{ box: Rect; hanging: Float64Array; steep: Float64Array }>;
  /** Its cut in the layer looked at last. */
  cut: { index: number; section: CrossSection; islands: CutIslands } | null;
};

/**
 * Places of `parts` that reach out over what carries them: `reach` is what does, grown by how far a layer may reach.
 * `steep`: some of their faces here are past the overhang limit, so slivers count as well.
 */
type Loose = { steep: boolean; cut: CrossSection; cutIslands: CutIslands; loose: CrossSection; reach: CrossSection | null; below: CrossSection | null; belowIslands: CutIslands; parts: ReadonlyArray<{ box: Rect }> };

/** With more shells than this, or more figures than this for all layers, the whole design is one stand. */
const STAND_SHELLS = 3000;
const STAND_FIGURES = 4_000_000;

function standsOf(up: ManifoldSolid, shells: readonly ManifoldSolid[], layerHeight: number, count: number, apart: number, steeper: number): Stand[] {
  type Pile = { shells: ManifoldSolid[]; box: Rect };
  let piles: Pile[] = shells.map((shell) => {
    const { min, max } = shell.boundingBox();
    return { shells: [shell], box: { min: [min[0], min[1]], max: [max[0], max[1]] } };
  });
  // Joined until no two boxes come near each other: the box round an L of two bars can hold a part of another pile,
  // and an island is told by its box which pile it belongs to.
  for (let before = 0; piles.length > 1 && piles.length <= STAND_SHELLS && before !== piles.length;) {
    before = piles.length;
    const near = overlappingExportClusters(piles.map(({ box }) => ({ minX: box.min[0], minY: box.min[1], minZ: 0, maxX: box.max[0], maxY: box.max[1], maxZ: 0 })), apart);
    piles = near.map((indices) => indices.map((index) => piles[index]).reduce((one, next) => ({
      shells: one.shells.concat(next.shells),
      box: {
        min: [Math.min(one.box.min[0], next.box.min[0]), Math.min(one.box.min[1], next.box.min[1])],
        max: [Math.max(one.box.max[0], next.box.max[0]), Math.max(one.box.max[1], next.box.max[1])],
      },
    })));
  }
  if (piles.length < 2 || piles.length > STAND_SHELLS || piles.length * count > STAND_FIGURES) {
    const { min, max } = up.boundingBox();
    piles = [{ shells: [up], box: { min: [min[0], min[1]], max: [max[0], max[1]] } }];
  }
  return piles.map((pile) => ({ box: pile.box, ...facesBetweenLayers(pile.shells, layerHeight, count, steeper), wallsFine: false }));
}

/** `steeper`: the downward share of a face's normal from which on it is past the overhang limit. */
function facesBetweenLayers(shells: readonly ManifoldSolid[], layerHeight: number, count: number, steeper: number) {
  const hanging = new Float64Array(count + 1);
  const steep = new Float64Array(count + 1);
  const leaning = new Int32Array(count + 1);
  for (const shell of shells) {
    const mesh = shell.getMesh();
    const { numProp, vertProperties: at, triVerts } = mesh;
    for (let index = 0; index < triVerts.length; index += 3) {
      const a = triVerts[index] * numProp, b = triVerts[index + 1] * numProp, c = triVerts[index + 2] * numProp;
      // Twice the area the face covers seen from above, below zero for one that looks down.
      const turn = (at[b] - at[a]) * (at[c + 1] - at[a + 1]) - (at[c] - at[a]) * (at[b + 1] - at[a + 1]);
      if (turn === 0) continue;
      // The mesh comes in 32 bits: a face counts for a layer it only nearly reaches.
      const low = Math.min(at[a + 2], at[b + 2], at[c + 2]), high = Math.max(at[a + 2], at[b + 2], at[c + 2]);
      const room = 1e-4 + Math.max(Math.abs(low), Math.abs(high)) * 1e-6;
      const from = Math.max(0, Math.ceil((low - room) / layerHeight - 0.5));
      const to = Math.min(count - 1, Math.floor((high + room) / layerHeight - 0.5) + 1);
      if (from > to) continue;
      leaning[from] += 1;
      leaning[to + 1] -= 1;
      if (turn > 0) continue;
      // A band of a triangle's height holds at most twice its share of the area.
      const area = (-turn / 2) * Math.min(1, (2 * (layerHeight + 2 * room)) / Math.max(1e-9, high - low));
      hanging[from] += area;
      hanging[to + 1] -= area;
      const ux = at[b] - at[a], uy = at[b + 1] - at[a + 1], uz = at[b + 2] - at[a + 2];
      const vx = at[c] - at[a], vy = at[c + 1] - at[a + 1], vz = at[c + 2] - at[a + 2];
      if (-turn <= steeper * Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, turn)) continue;
      steep[from] += area;
      steep[to + 1] -= area;
    }
    disposeManifold(mesh);
  }
  const upright = new Uint8Array(count);
  let faces = 0;
  let area = 0;
  let past = 0;
  for (let layer = 0; layer < count; layer += 1) {
    faces += leaning[layer];
    area += hanging[layer];
    hanging[layer] = area;
    past += steep[layer];
    steep[layer] = past;
    upright[layer] = faces === 0 ? 1 : 0;
  }
  return { hanging, steep, upright };
}

/** The separate shells of the body (z up): decomposed as a whole, or group by group where the groups lie apart. */
function shellsOf(up: ManifoldSolid, groups: readonly ManifoldSolid[], keep: <T extends { delete?: () => void }>(value: T) => T): ManifoldSolid[] {
  if (groups.length < 2) return up.decompose().map(keep);
  // Decomposing walks over all triangles again for every shell, so 200 balls joined took 4 s, one by one 0.13 s.
  const shells = groups.flatMap((group) => keep(group.transform(SCENE_TO_UP)).decompose().map(keep));
  // In the order the whole would give them: by their first corner in its mesh.
  const mesh = up.getMesh();
  try {
    const { numProp, vertProperties: at, triVerts } = mesh;
    const count = at.length / numProp;
    const root = new Int32Array(count);
    for (let index = 0; index < count; index += 1) root[index] = index;
    const find = (index: number) => {
      let top = index;
      while (root[top] !== top) top = root[top];
      while (root[index] !== top) [root[index], index] = [top, root[index]];
      return top;
    };
    for (let index = 0; index < triVerts.length; index += 3) {
      const first = find(triVerts[index]);
      for (let corner = 1; corner < 3; corner += 1) {
        const other = find(triVerts[index + corner]);
        const own = find(first);
        if (own < other) root[other] = own;
        else root[own] = other;
      }
    }
    const boxes = new Map<number, number[]>();
    for (let index = 0; index < count; index += 1) {
      const own = find(index);
      let box = boxes.get(own);
      if (!box) boxes.set(own, (box = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity]));
      for (let axis = 0; axis < 3; axis += 1) {
        const value = at[index * numProp + axis];
        if (value < box[axis]) box[axis] = value;
        if (value > box[axis + 3]) box[axis + 3] = value;
      }
    }
    const place = new Map<string, number>();
    for (const [first, box] of boxes) place.set(box.join(), first);
    const ranked = shells.map((shell) => {
      const { min, max } = shell.boundingBox();
      return { shell, first: place.get([...min, ...max].map(Math.fround).join()) };
    });
    // Two shells of one box, or one that is not found: taken apart as a whole. So is a design sunk into the plate: the
    // cut at the plate is measured on the shell itself, and its last digits hang on the order of the shell's corners.
    const sunk = ranked.some(({ shell }) => shell.boundingBox().min[2] < -OVERHANG_PLATE_TOLERANCE);
    if (sunk || place.size !== boxes.size || shells.length !== boxes.size || ranked.some(({ first }) => first === undefined)) return up.decompose().map(keep);
    return ranked.sort((p, q) => p.first! - q.first!).map(({ shell }) => shell);
  } finally {
    disposeManifold(mesh);
  }
}

/**
 * The layer check of one solid in the scene's frame (y up, the plate at y = 0). `owners` name the part a finding lies on;
 * `extra` are findings made before (open meshes), put in the same list. `groups`, when given, are the bodies the solid
 * was joined from, those that touch or overlap joined already: the same result, sooner with many parts. `ribs` are
 * support ribs with the part each holds: one part, whatever gap parts them.
 */
export function checkLayersOfSolid(
  runtime: ManifoldToplevel,
  body: ManifoldSolid,
  given: Partial<LayerCheckOptions>,
  owners: readonly LayerCheckOwner[] = [],
  hooks: LayerCheckHooks = {},
  extra: Finding[] = [],
  groups: readonly ManifoldSolid[] = [],
  ribs: ReadonlyArray<readonly [ManifoldSolid, ManifoldSolid]> = [],
): LayerCheckResult {
  const started = Date.now();
  const options = normalizeLayerCheckOptions(given);
  const minimumWall = layerCheckMinimumWall(options);
  const result: LayerCheckResult = {
    layerHeight: options.layerHeight, coarsened: false, layers: [], outlines: [], findings: [], box: null, minimumWallMm: minimumWall, unchecked: [], millis: 0,
    triangles: body.numTri(),
  };
  const created: { delete?: () => void }[] = [];
  const lasting = new Set<{ delete?: () => void }>();
  const keep = <T extends { delete?: () => void }>(value: T): T => {
    created.push(value);
    return value;
  };
  let findingNumber = 0;
  const findings: Finding[] = [...extra];
  const ownerOf = (point: ClearanceVec3, among: readonly LayerCheckOwner[] = owners) => {
    const inside = among.filter(({ box }) => point.every((value, axis) => value >= box.min[axis] - 0.5 && value <= box.max[axis] + 0.5));
    const pool = inside.length ? inside : among;
    if (!pool.length) return null;
    const size = ({ box }: LayerCheckOwner) => (box.max[0] - box.min[0]) * (box.max[1] - box.min[1]) * (box.max[2] - box.min[2]);
    const distance = ({ box }: LayerCheckOwner) => Math.hypot(...point.map((value, axis) => Math.max(box.min[axis] - value, 0, value - box.max[axis])));
    return [...pool].sort((a, b) => distance(a) - distance(b) || size(a) - size(b))[0];
  };
  const add = (finding: Omit<Finding, "id" | "partIds" | "partName"> & { partIds?: string[]; partName?: string }, among?: readonly LayerCheckOwner[]) => {
    const owner = finding.partIds ? null : ownerOf(finding.point, among);
    const partIds = [...new Set(finding.partIds ?? (owner ? [owner.id] : []))];
    findings.push({ ...finding, id: `finding-${++findingNumber}`, partIds, partName: finding.partName ?? owner?.name ?? "" });
  };
  try {
    const up = keep(body.transform(SCENE_TO_UP));
    if (up.isEmpty()) {
      result.findings = sortFindings(findings);
      return result;
    }
    const bounds = up.boundingBox();
    const [x0, y0, z0] = bounds.min;
    const [x1, y1, z1] = bounds.max;
    // Back to the scene's frame: x, z up is y, the kernel's y is the scene's -z.
    const scenePoint = (x: number, y: number, z: number): ClearanceVec3 => [x, z, -y];
    const sceneBox = (rect: Raw["rect"], low: number, high: number): ClearanceBox => ({ min: [rect[0], low, -rect[3]], max: [rect[2], high, -rect[1]] });
    result.box = { min: [x0, z0, -y1], max: [x1, z1, -y0] };

    const floats = z0 > OVERHANG_PLATE_TOLERANCE;
    // The parts of the design that do not touch, each with its box. The hollow inside a closed body comes out as a part
    // of its own, turned inside out: it is no part, and is left out.
    // A skin thinner than a micrometre left in an imported mesh is no part either (#2510).
    const shells = shellsOf(up, groups, keep);
    const pieces = shells.filter((piece) => piece.volume() > 0 && hasThickness(piece)).map((piece) => ({ piece, box: piece.boundingBox() }));
    // They are needed after the layers too: freeing what a layer made leaves them.
    for (const { piece } of pieces) lasting.add(piece);
    // The parts that are named for a piece: those whose box meets it, a neighbour printed a gap apart left out; only when
    // none meets it closely, those within half a millimetre.
    const ownersOfBox = (box: { min: ClearanceVec3; max: ClearanceVec3 }) => {
      const scene = { min: [box.min[0], box.min[2], -box.max[1]], max: [box.max[0], box.max[2], -box.min[1]] };
      const within = (margin: number) => owners.filter((owner) => [0, 1, 2].every((axis) => owner.box.min[axis] <= scene.max[axis] + margin && owner.box.max[axis] >= scene.min[axis] - margin));
      const close = within(LAYER_CHECK_TOUCH);
      return close.length ? close : within(0.5);
    };
    // A part of its own that floats above the plate with nothing under it (round 23): compute per piece even when the
    // whole design floats so every floating part gets its own finding and Drop-to-plate action.
    const floating = pieces.filter(({ box }, index) => box.min[2] > OVERHANG_PLATE_TOLERANCE && !pieces.some((other, at) => at !== index
      && other.box.min[2] < box.min[2] && other.box.min[0] < box.max[0] && other.box.max[0] > box.min[0] && other.box.min[1] < box.max[1] && other.box.max[1] > box.min[1]));

    // The whole first.
    if (z0 < -OVERHANG_PLATE_TOLERANCE) {
      const hasCavities = shells.some((shell) => shell.volume() < 0 && hasThickness(shell));
      const bedCut = hasCavities ? keep(up.slice(0)) : null;
      for (const { piece, box } of pieces) {
        if (box.min[2] >= -OVERHANG_PLATE_TOLERANCE) continue;
        const cut = bedCut
          ? (pieces.length === 1 ? bedCut : keep(keep(piece.slice(0)).intersect(bedCut)))
          : keep(piece.slice(0));
        // Wholly below the plate: it has no cut there, and a part standing above it is nearer to the plate than it is.
        const below = box.max[2] <= LAYER_CHECK_TOUCH;
        const named = below ? ownersOfBox(box).filter((owner) => owner.box.min[1] < box.max[2] - LAYER_CHECK_TOUCH) : [];
        add({
          kind: "inBed", level: "problem", areaMm2: below ? 0 : cut.area(), value: -box.min[2], unit: "mm",
          point: scenePoint((box.min[0] + box.max[0]) / 2, (box.min[1] + box.max[1]) / 2, 0),
          box: { min: [box.min[0], box.min[2], -box.max[1]], max: [box.max[0], 0, -box.min[1]] }, action: "dropToPlate",
          ...(named.length ? { partIds: named.map((owner) => owner.id), partName: named.map((owner) => owner.name).join(" + ") } : {}),
        });
      }
    } else if (floats && !floating.length) {
      add({ kind: "floatsAbove", level: "problem", areaMm2: 0, value: z0, unit: "mm", point: scenePoint((x0 + x1) / 2, (y0 + y1) / 2, z0), box: result.box, action: "dropToPlate" });
    }
    for (const { box } of floating) {
      const named = ownersOfBox(box);
      add({
        kind: "floatsAbove", level: "problem", areaMm2: 0, value: box.min[2], unit: "mm", point: scenePoint((box.min[0] + box.max[0]) / 2, (box.min[1] + box.max[1]) / 2, box.min[2]),
        box: { min: [box.min[0], box.min[2], -box.max[1]], max: [box.max[0], box.max[2], -box.min[1]] }, action: "dropToPlate",
        ...(named.length ? { partIds: named.map((owner) => owner.id), partName: named.map((owner) => owner.name).join(" + ") } : {}),
      });
    }
    if (options.buildVolume) {
      const [width, depth, height] = options.buildVolume;
      // With several plates, what stands on each plate is one print: each part goes to the plate whose middle is nearest
      // the middle of its box, as the plates sort parts (a group or a text whose pieces lie apart stays whole).
      const centers = options.plateCenters;
      type Bounds = { min: ClearanceVec3; max: ClearanceVec3 };
      let prints: Bounds[] = [bounds];
      if (centers && centers.length > 1 && owners.length > 1) {
        const byPlate = new Map<number, Bounds>();
        for (const { box: scene } of owners) {
          // The part's box in the frame here: x, the scene's -z, up.
          const box: Bounds = { min: [scene.min[0], -scene.max[2], scene.min[1]], max: [scene.max[0], -scene.min[2], scene.max[1]] };
          const x = (scene.min[0] + scene.max[0]) / 2;
          const z = (scene.min[2] + scene.max[2]) / 2;
          let plate = 0;
          centers.forEach(([cx, cz], index) => {
            if (Math.hypot(x - cx, z - cz) < Math.hypot(x - centers[plate][0], z - centers[plate][1])) plate = index;
          });
          const known = byPlate.get(plate);
          byPlate.set(plate, known ? {
            min: [0, 1, 2].map((axis) => Math.min(known.min[axis], box.min[axis])) as ClearanceVec3,
            max: [0, 1, 2].map((axis) => Math.max(known.max[axis], box.max[axis])) as ClearanceVec3,
          } : box);
        }
        prints = [...byPlate.values()];
      }
      // On a round plate the footprint's corners count, from the body's own points (round 30): the box of a part as
      // wide as the plate's square reaches past the circle at its corners.
      let corners: Float32Array | null = null;
      if (options.round) {
        const mesh = up.getMesh();
        const count = mesh.vertProperties.length / mesh.numProp;
        corners = new Float32Array(count * 2);
        for (let index = 0; index < count; index += 1) {
          corners[index * 2] = mesh.vertProperties[index * mesh.numProp];
          corners[index * 2 + 1] = mesh.vertProperties[index * mesh.numProp + 1];
        }
      }
      const footprintDiameter = (print: Bounds) => {
        if (!corners) return 0;
        if (prints.length === 1) return enclosingCircleDiameter(corners);
        const within: number[] = [];
        for (let index = 0; index + 1 < corners.length; index += 2) {
          const x = corners[index];
          const y = corners[index + 1];
          if (x >= print.min[0] - 1e-6 && x <= print.max[0] + 1e-6 && y >= print.min[1] - 1e-6 && y <= print.max[1] + 1e-6) within.push(x, y);
        }
        return enclosingCircleDiameter(within);
      };
      for (const print of prints) {
        const [a0, b0, c0] = print.min;
        const [a1, b1, c1] = print.max;
        const size = [a1 - a0, b1 - b0, c1 - Math.max(0, c0)];
        const across = options.round ? footprintDiameter(print) : 0;
        // Turned a quarter on the plate it may still fit.
        const fits = size[2] <= height + 1e-6 && (options.round
          ? across <= width + 1e-6
          : (size[0] <= width + 1e-6 && size[1] <= depth + 1e-6) || (size[0] <= depth + 1e-6 && size[1] <= width + 1e-6));
        if (!fits) {
          const share = options.round
            ? Math.max(across / width, size[2] / height)
            : Math.max(Math.min(Math.max(size[0] / width, size[1] / depth), Math.max(size[0] / depth, size[1] / width)), size[2] / height);
          add({
            kind: "tooLarge", level: "problem", areaMm2: 0, value: share * 100, unit: "percent",
            point: scenePoint((a0 + a1) / 2, (b0 + b1) / 2, (c0 + c1) / 2), box: { min: [a0, c0, -b1], max: [a1, c1, -b0] },
          });
        }
      }
    }

    // The layers: from the plate (never below it) to the top.
    const top = z1;
    let layerHeight = options.layerHeight;
    // Manifold vertices are 32-bit float (e.g. 0.6 -> 0.6000000238), so a top sitting on a layer boundary can exceed
    // an exact multiple by Float32 rounding; trim that sub-micrometre noise so no phantom extra layer is added.
    const topRounding = (step: number) => Math.min(step * 1e-3, Math.max(1e-5, top * 1e-6));
    if ((top - topRounding(layerHeight)) / layerHeight > LAYER_CHECK_MAX_LAYERS) {
      layerHeight = Math.ceil((top / LAYER_CHECK_MAX_LAYERS) * 100) / 100;
      result.coarsened = true;
    }
    result.layerHeight = layerHeight;
    const count = top > 0 ? Math.max(1, Math.ceil((top - topRounding(layerHeight)) / layerHeight)) : 0;
    const hintReach = layerHeight * Math.tan(((options.overhangHint + ANGLE_TOLERANCE) * Math.PI) / 180);
    const steeper = Math.sin(((options.overhangHint + ANGLE_TOLERANCE) * Math.PI) / 180);
    const flatReach = layerHeight * Math.tan((FLAT_DEGREES * Math.PI) / 180);
    const erode = (minimumWall / 2) * 0.98;
    const lowest = Math.max(0, z0);
    let lowestLayer = Math.floor(lowest / layerHeight + 1e-9);
    if (lowestLayer + 1 < count && Math.min(top - 1e-4, (lowestLayer + 0.5) * layerHeight) <= lowest + 1e-9) {
      lowestLayer += 1;
    }

    const stands = standsOf(up, shells, layerHeight, count, hintReach + 0.25, steeper);
    // The parts each held against themselves: in one cut where they stand apart, else in a cut for each set of them.
    let parts: LayerPart[] = [];
    let sets: PartSet[] = [];
    // Past this many the figures of each part would take too much memory: the whole design is one part, as ever.
    if (pieces.length > 1 && pieces.length <= STAND_SHELLS) {
      const cavities = shells.filter((shell) => shell.volume() < 0 && hasThickness(shell));
      parts = layerPartsOf(runtime, pieces.map(({ piece }) => piece), cavities, ribs.map(([rib, part]) => [keep(rib.transform(SCENE_TO_UP)), keep(part.transform(SCENE_TO_UP))] as const), keep);
      const apart = layerPartSets(parts, hintReach + 0.25);
      if (apart.length > 1) {
        if (parts.length * count > STAND_FIGURES) parts = [];
        else {
          sets = apart.map((set) => {
            const solid = keep(runtime.Manifold.union(set.flatMap((part) => part.solids())));
            lasting.add(solid);
            return { solid, parts: set.map((part) => {
              const { hanging, steep } = facesBetweenLayers(part.shells, layerHeight, count, steeper);
              return { box: part.box, hanging, steep };
            }), cut: null };
          });
          // A set the kernel could not join would be cut to nothing, and its findings lost.
          if (sets.some(({ solid }) => solid.status() !== "NoError" || solid.isEmpty())) {
            sets = [];
            parts = [];
          }
        }
      }
    }
    /** The objects that are a whole part each: the same box and the same volume. */
    const partsOfOwner = new Map<LayerCheckOwner, Set<Rect>>();
    if (parts.length > 1 && owners.length > 1) {
      const byPlace = new Map<number, LayerCheckOwner[]>();
      for (const owner of owners) {
        const place = Math.round(owner.box.min[0]);
        byPlace.set(place, [...(byPlace.get(place) ?? []), owner]);
      }
      for (const { shells: own, box } of parts) {
        const heights = own.map((shell) => shell.boundingBox());
        const scene = [box.min[0], Math.min(...heights.map(({ min }) => min[2])), -box.max[1], box.max[0], Math.max(...heights.map(({ max }) => max[2])), -box.min[1]];
        let volume: number | undefined;
        for (const place of new Set([Math.round(scene[0] - LAYER_CHECK_TOUCH), Math.round(scene[0] + LAYER_CHECK_TOUCH)])) {
          for (const owner of byPlace.get(place) ?? []) {
            if (owner.volume === undefined || ![...owner.box.min, ...owner.box.max].every((value, at) => Math.abs(value - scene[at]) <= LAYER_CHECK_TOUCH)) continue;
            // The hollows are shells turned inside out and count below zero.
            volume ??= own.reduce((sum, shell) => sum + shell.volume(), 0);
            if (Math.abs(volume - owner.volume) <= SAME_VOLUME + volume * 1e-11) partsOfOwner.set(owner, (partsOfOwner.get(owner) ?? new Set()).add(box));
          }
        }
      }
    }
    // The feet of pins on a breakaway base hang over their sockets on purpose: the print check leaves them out as well.
    const feet = owners.flatMap(({ onBreakawayBase }) => {
      const foot = onBreakawayBase && breakawayFeet(runtime, keep(onBreakawayBase.transform(SCENE_TO_UP)), keep);
      return foot ? [foot] : [];
    });
    for (const { section } of feet) lasting.add(section);
    /** Whether a place that hangs in this layer is such a foot and nothing else. What hangs beside it, or joined to it, is not. */
    const isFoot = (place: CrossSection, from: number, to: number) => feet.some(({ low, high, section }) => {
      if (from >= high || to <= low) return false;
      // A layer cut further up shows what leans out from the foot by less than an overhang as well.
      const lean = Math.max(0, to - high) * Math.tan(((options.overhangHint + ANGLE_TOLERANCE) * Math.PI) / 180) + 0.01;
      return keep(place.subtract(keep(section.offset(lean, "Round", 2, 32)))).area() <= 1e-4;
    });
    let previous: CrossSection | null = null;
    let previousMiddle = 0;
    let previousIslands = new CutIslands([]);
    let previousArea = 0;
    // What the layer cuts from the stands that have to be looked at; the whole cut when that is most of them.
    const cutOf = (whole: CrossSection, islands: CutIslands, asked: ReadonlyArray<{ box: Rect }>, all = stands.length) => {
      if (asked.length * 5 > all * 4) return whole;
      return keep(runtime.CrossSection.compose(islands.near(...asked.map(({ box }) => box))));
    };
    const cutOfSet = (set: PartSet, index: number, height: number) => {
      if (set.cut?.index === index) return set.cut;
      const section = keep(set.solid.slice(height));
      return { index, section, islands: new CutIslands(section.decompose().map(keep)) };
    };
    /** The part a place of this layer lies on. One box alone holds it, or the cuts of the sets tell (a ball in its socket). */
    const partOf = (place: CrossSection, box: Rect, index: number, height: number): Rect | null => {
      if (parts.length < 2) return null;
      const holding = parts.filter((part) => rectHolds(part.box, box));
      if (holding.length < 2) return holding[0]?.box ?? null;
      let most = 0;
      let found: Rect | null = null;
      for (const set of sets) {
        const own = set.parts.find((part) => rectHolds(part.box, box));
        if (!own) continue;
        set.cut = cutOfSet(set, index, height);
        const shared = set.cut.islands.near(box).reduce((sum, island) => sum + keep(island.intersect(place)).area(), 0);
        if (shared <= most) continue;
        most = shared;
        found = own.box;
      }
      return found;
    };
    /** From how much on what sticks out is looked at: where faces here are past the limit, a sliver says so. */
    const leastLoose = (steep: boolean) => (steep ? Math.min(SLIVER_MIN_MM2, options.minArea) : options.minArea);
    const steepAt = (index: number) => ({ steep }: { steep: Float64Array }) => steep[index] >= options.minArea;
    /** What reaches out in this layer of the parts of one set. */
    const looseOfSet = (set: PartSet, index: number, height: number): Loose | null => {
      const hanging = set.parts.filter((part) => part.hanging[index] >= options.minArea * 0.5);
      if (!hanging.length) return null;
      const steep = hanging.some(steepAt(index));
      const own = cutOfSet(set, index - 1, previousMiddle);
      set.cut = cutOfSet(set, index, height);
      const cut = cutOf(set.cut.section, set.cut.islands, hanging, set.parts.length);
      const grown = (section: CrossSection) => keep(section.offset(hintReach, "Round", 2, 32));
      let below: CrossSection | null = own.section.isEmpty() ? null : own.section;
      let belowIslands = own.islands;
      let reach = below ? grown(cutOf(below, belowIslands, hanging, set.parts.length)) : null;
      let loose = reach ? keep(cut.subtract(reach)) : cut;
      if (loose.area() < leastLoose(steep)) return null;
      // Another part carries what it lies directly under; a sliver of it, less than a quarter of a line wide, does not.
      if (previous && previousArea > 0) {
        const others = keep(keep(runtime.CrossSection.compose(previousIslands.near(...hanging.map(({ box }) => box)))).intersect(cut));
        const under = keep(own.section.isEmpty() ? others : others.subtract(own.section)).decompose().map(keep).filter((place) => !keep(place.offset(-options.nozzle / 8, "Round", 2, 16)).isEmpty());
        if (under.length) {
          const carrying = grown(under.length === 1 ? under[0] : keep(runtime.CrossSection.compose(under)));
          loose = keep(loose.subtract(carrying));
          reach = reach ? keep(reach.add(carrying)) : carrying;
          below = keep(runtime.CrossSection.compose([own.section, ...under]));
          belowIslands = new CutIslands(below.decompose().map(keep));
        }
      }
      return { steep, cut, cutIslands: set.cut.islands, loose, reach, below, belowIslands, parts: set.parts };
    };
    const open: Run[] = [];
    const closed: Run[] = [];
    const stride = Math.max(1, Math.floor(count / REGION_LAYERS));
    const close = (run: Run) => {
      closed.push(run);
    };
    const report = (raw: Raw) => {
      const sameLayer = open.find((candidate) => candidate.kind === raw.kind && candidate.to === raw.layer && candidate.group === raw.group && candidate.part === raw.part);
      const region: FindingRegion = { layer: raw.layer, z: (raw.layer - 0.5) * layerHeight, polygons: raw.polygons };
      if (sameLayer) {
        // Another place of the same kind on the same island in this layer: the same finding, its outline added.
        sameLayer.area += raw.area;
        sameLayer.layerArea += raw.area;
        sameLayer.value = KEEP_LOWEST.has(raw.kind) ? Math.min(sameLayer.value, raw.value) : Math.max(sameLayer.value, raw.value);
        sameLayer.sliver &&= raw.sliver;
        if (raw.maxD !== undefined) sameLayer.maxD = Math.max(sameLayer.maxD ?? 0, raw.maxD);
        if (raw.level === "problem") sameLayer.level = "problem";
        sameLayer.rect = [Math.min(sameLayer.rect[0], raw.rect[0]), Math.min(sameLayer.rect[1], raw.rect[1]), Math.max(sameLayer.rect[2], raw.rect[2]), Math.max(sameLayer.rect[3], raw.rect[3])];
        sameLayer.sum[0] += raw.centroid[0] * raw.area;
        sameLayer.sum[1] += raw.centroid[1] * raw.area;
        sameLayer.sum[2] += region.z * raw.area;
        const last = sameLayer.regions[sameLayer.regions.length - 1];
        if (last?.layer === raw.layer) last.polygons.push(...raw.polygons);
        return;
      }
      const run = open.find((candidate) => candidate.kind === raw.kind && candidate.to === raw.layer - 1 && candidate.part === raw.part && rectsTouch(candidate.rect, raw.rect, 1));
      if (!run) {
        open.push({
          kind: raw.kind, level: raw.level, area: raw.area, layerArea: raw.area, peak: raw.area, value: raw.value, unit: raw.unit, rect: [...raw.rect], from: raw.layer, to: raw.layer, group: raw.group, part: raw.part, sliver: raw.sliver,
          ...(raw.maxD !== undefined ? { maxD: raw.maxD } : {}),
          regions: [region], sum: [raw.centroid[0] * raw.area, raw.centroid[1] * raw.area, region.z * raw.area],
        });
        return;
      }
      run.to = raw.layer;
      run.group = raw.group;
      run.peak = Math.max(run.peak, run.layerArea);
      run.layerArea = raw.area;
      run.area += raw.area;
      run.value = KEEP_LOWEST.has(raw.kind) ? Math.min(run.value, raw.value) : Math.max(run.value, raw.value);
      run.sliver &&= raw.sliver;
      if (raw.maxD !== undefined) run.maxD = Math.max(run.maxD ?? 0, raw.maxD);
      if (raw.level === "problem") run.level = "problem";
      run.rect = [Math.min(run.rect[0], raw.rect[0]), Math.min(run.rect[1], raw.rect[1]), Math.max(run.rect[2], raw.rect[2]), Math.max(run.rect[3], raw.rect[3])];
      run.sum[0] += raw.centroid[0] * raw.area;
      run.sum[1] += raw.centroid[1] * raw.area;
      run.sum[2] += region.z * raw.area;
      if ((raw.layer - run.from) % stride === 0 || run.regions.length < 4) run.regions.push(region);
    };
    let islandsHere = new CutIslands([]);
    // `knownGroup`: the island the place is (a small island is one of them), so no cut is needed to find it.
    const rawOf = (kind: FindingKind, level: FindingLevel, layer: number, section: CrossSection, area: number, value: number, unit: FindingUnit, partAt: (box: Rect) => Rect | null, knownGroup?: number, precomputedPolygons?: Raw["polygons"], precomputedBounds?: Rect, matchArea = area): Raw => {
      const polygons = precomputedPolygons ?? flatten(section);
      const b = precomputedBounds ?? section.bounds();
      let group = 0;
      const { islands } = islandsHere;
      if (knownGroup !== undefined) group = islands.length > 1 ? knownGroup : 0;
      else if (islands.length > 1) {
        const { boxes } = islandsHere;
        group = islands.findIndex((island, at) => {
          // An island whose box lies apart from the place has nothing in common with it: no cut needed to know that.
          if (!rectsMeet(boxes[at], b)) return false;
          return keep(island.intersect(section)).area() > matchArea * 0.5;
        });
      }
      return { kind, level, layer, area, value, unit, rect: [b.min[0], b.min[1], b.max[0], b.max[1]], polygons, centroid: centroidOf(polygons), group, part: partAt(b) };
    };

    for (let index = 0; index < count; index += 1) {
      if (index % 8 === 0) {
        if (hooks.stopped?.()) throw new LayerCheckStopped();
        hooks.progress?.(index / Math.max(1, count));
      }
      const layer = index + 1;
      const middle = Math.min(top - 1e-4, (index + 0.5) * layerHeight);
      const section = keep(up.slice(middle));
      const area = section.area();
      const islands = area > 0 ? section.decompose().map(keep) : [];
      islandsHere = new CutIslands(islands);
      result.layers.push({ number: layer, bottom: index * layerHeight, top: Math.min(top, layer * layerHeight), areaMm2: area, islands: islands.length });
      result.outlines.push(area > 0 ? flatten(keep(section.simplify(0.01))) : []);

      if (area >= options.minArea) {
        // What holds this layer up: the plate for the first, else the layer below.
        const onPlate = index === 0 || (index === lowestLayer && !floats);
        // Hardly anything here reaches out over the layer below: nothing to rate, whatever the angle.
        const hanging = onPlate || sets.length ? [] : stands.filter((stand) => stand.hanging[index] >= options.minArea * 0.5);
        const reaching: Array<Loose | null> = onPlate ? [] : sets.map((set) => looseOfSet(set, index, middle));
        if (hanging.length) {
          const cut = cutOf(section, islandsHere, hanging);
          const below: CrossSection | null = previous && previousArea > 0 ? previous : null;
          const reach = below ? keep(cutOf(below, previousIslands, hanging).offset(hintReach, "Round", 2, 32)) : null;
          reaching.push({ steep: hanging.some(steepAt(index)), cut, cutIslands: islandsHere, loose: reach ? keep(cut.subtract(reach)) : cut, reach, below, belowIslands: previousIslands, parts });
        }
        for (const found of reaching) {
          if (found && found.loose.area() >= leastLoose(found.steep)) {
            const { cut, cutIslands, loose, reach, below, belowIslands, parts: own } = found;
            // The box of the layer below, read once when the first place of this layer needs it.
            let belowBox: Rect | null = null;
            // With many parts on the plate a place is held against those near it, not each one against all of them.
            const reachIslands = reach && belowIslands.islands.length > 1 ? new CutIslands(reach.decompose().map(keep)) : null;
            const nearOf = (whole: CrossSection, parts: CutIslands | null, box: Rect) => {
              if (!parts || parts.islands.length < 2) return whole;
              const near = parts.near(box);
              return near.length === 1 ? near[0] : near.length === parts.islands.length ? whole : keep(runtime.CrossSection.compose(near));
            };
            for (const place of loose.decompose().map(keep)) {
              const placeArea = place.area();
              const sliver = placeArea < options.minArea;
              if (sliver && (placeArea < leastLoose(found.steep) || perimeterOf(flatten(place)) / 2 < SLIVER_REACHES * hintReach)) continue;
              if (isFoot(place, previousMiddle, middle)) continue;
              // The lowest layer of a floating part: the floating finding says it already.
              if (!below && index === lowestLayer) continue;
              const pb = floating.length || own.length > 1 ? place.bounds() : null;
              // Of the parts cut together here no two come near each other, so the box tells which one it is.
              const part = pb ? own.find(({ box }) => rectHolds(box, pb)) : own[0];
              const onPart = () => (parts.length > 1 ? part?.box ?? null : null);
              if (pb && floating.some(({ box }) => middle >= box.min[2] - 1e-9 && middle - box.min[2] < layerHeight - 1e-9
                && pb.min[0] >= box.min[0] - 0.01 && pb.max[0] <= box.max[0] + 0.01 && pb.min[1] >= box.min[1] - 0.01 && pb.max[1] <= box.max[1] + 0.01)) continue;
              // Its rim, and how much of that lies on what is under it: none, and it begins in the air.
              const rim = below ? keep(keep(place.offset(0.05, "Round", 2, 16)).subtract(place)) : null;
              const held = rim ? keep(rim.intersect(nearOf(reach!, reachIslands, rim.bounds()))) : null;
              if (!below || !rim || !held || !(held.area() > 1e-5)) {
                if (sliver) continue;
                report(rawOf("unsupported", "problem", layer, place, placeArea, 90, "deg", onPart, undefined, undefined, pb ?? undefined));
                continue;
              }
              // How far it reaches out from what is under it: grown until the place is covered.
              const b = pb ?? place.bounds();
              const maxReach = hintReach + Math.hypot(b.max[0] - b.min[0], b.max[1] - b.min[1]) + 1;
              let lo = hintReach;
              let hi = maxReach;
              belowBox ??= below.bounds();
              // What its own part has below, not one further off that a flat place would come near.
              const ownIslands = part ? new CutIslands(belowIslands.near(part.box)) : belowIslands;
              const ownBelow = ownIslands.islands.length === belowIslands.islands.length ? below
                : ownIslands.islands.length === 1 ? ownIslands.islands[0] : keep(runtime.CrossSection.compose([...ownIslands.islands]));
              const nearFor = (reachDist: number) => {
                const far = reachDist + 0.5;
                const within = b.min[0] - far <= belowBox!.min[0] && b.min[1] - far <= belowBox!.min[1] && b.max[0] + far >= belowBox!.max[0] && b.max[1] + far >= belowBox!.max[1];
                if (within) return ownBelow;
                const around: Rect = { min: [b.min[0] - far, b.min[1] - far], max: [b.max[0] + far, b.max[1] + far] };
                return keep(nearOf(ownBelow, ownIslands, around).intersect(keep(runtime.CrossSection.ofPolygons([[
                  [around.min[0], around.min[1]], [around.max[0], around.min[1]], [around.max[0], around.max[1]], [around.min[0], around.max[1]],
                ]]))));
              };
              const coveredBy = (nearSection: CrossSection, dist: number) => keep(place.subtract(keep(nearSection.offset(dist, "Round", 2, 32)))).area() <= 1e-4;
              // Bracket from flatReach upwards so wide parts keep sub-0.01 mm precision without cropping by the full diagonal.
              let probe = Math.min(maxReach, Math.max(flatReach, hintReach * 2));
              let near = nearFor(probe);
              // A thousandth of the layer height: the angle comes out within about a hundredth of a degree.
              const tolerance = layerHeight * 1e-3;
              // If an open overhang run from the previous layer already bounds this place on this layer's exact bisection grid,
              // skip the 40-step bisection: the run keeps max(value) and highest severity, so any reach <= maxD is bit-identical.
              const placeRect: Raw["rect"] = [b.min[0], b.min[1], b.max[0], b.max[1]];
              const existingOverhang = !open.some((candidate) => candidate.kind === "overhang" && candidate.to === layer && candidate.part === onPart())
                ? open.find((candidate) => candidate.kind === "overhang" && candidate.to === layer - 1 && candidate.part === onPart() && rectsTouch(candidate.rect, placeRect, 1))
                : undefined;
              // Reported area of a sloping overhang: the whole step past `below`, not only the sliver past `hintReach`.
              const overhangStepArea = () => {
                const localCut = nearOf(cut, cutIslands, b);
                return Math.max(placeArea, keep(keep(keep(place.offset(hintReach + 0.02, "Round", 2, 32)).intersect(localCut)).subtract(near)).area());
              };
              if (sliver && overhangStepArea() < options.minArea) continue;
              let probeCovered: boolean | undefined;
              if (existingOverhang?.maxD !== undefined && existingOverhang.maxD > hintReach && existingOverhang.maxD < flatReach) {
                let bound = probe;
                if (existingOverhang.maxD < probe) {
                  let gLo = hintReach;
                  let gHi = probe;
                  for (let step = 0; step < 40 && gHi - gLo > tolerance; step += 1) {
                    const mid = (gLo + gHi) / 2;
                    if (mid <= existingOverhang.maxD) gLo = mid;
                    else gHi = mid;
                  }
                  bound = gLo;
                }
                if (bound > hintReach) {
                  const ok = coveredBy(near, bound);
                  if (bound === probe) probeCovered = ok;
                  if (ok) {
                    report({ ...rawOf("overhang", existingOverhang.level, layer, place, overhangStepArea(), existingOverhang.value, "deg", onPart, undefined, undefined, b, placeArea), sliver });
                    continue;
                  }
                }
              }
              if (probeCovered ?? coveredBy(near, probe)) {
                hi = probe;
              } else {
                lo = probe;
                while (probe < maxReach) {
                  probe = Math.min(maxReach, probe * 2);
                  near = nearFor(probe);
                  if (coveredBy(near, probe)) {
                    hi = probe;
                    break;
                  }
                  lo = probe;
                }
              }
              for (let step = 0; step < 40 && hi - lo > tolerance; step += 1) {
                const mid = (lo + hi) / 2;
                if (coveredBy(near, mid)) hi = mid;
                else lo = mid;
              }
              const d = hi;
              const angle = Math.min(90, (Math.atan2(d, layerHeight) * 180) / Math.PI);
              if (d >= flatReach) {
                // Flat: held on two sides or round its rim is a bridge, else a ledge in the air.
                const contacts = held.decompose().map(keep).filter((piece) => piece.area() > 1e-5).length;
                const share = held.area() / Math.max(1e-9, rim.area());
                if (contacts >= 2 || share >= BRIDGE_RIM_SHARE) {
                  const span = 2 * d;
                  if (span > options.bridgeSpan) report(rawOf("bridge", "hint", layer, place, placeArea, span, "mm", onPart, undefined, undefined, b));
                  continue;
                }
                report(rawOf("unsupported", "problem", layer, place, placeArea, angle, "deg", onPart, undefined, undefined, b));
                continue;
              }
              const overhangRaw = rawOf("overhang", angle > options.overhangProblem ? "problem" : "hint", layer, place, overhangStepArea(), angle, "deg", onPart, undefined, undefined, b, placeArea);
              overhangRaw.maxD = d;
              overhangRaw.sliver = sliver;
              report(overhangRaw);
            }
          }
        }

        // Thin walls: what an opening by half the minimum wall takes away.
        // Grown back a hair further, so the round steps of the offset leave no sliver along a straight side.
        // A layer thinner everywhere than the minimum wall opens to nothing: then all of it is thin, no further offset needed.
        // A stand cut to the same outline as in the layer below, where it was fine, is fine here too.
        // A single convex polygon with all interior angles >= 90 deg, no collapsing edge under -erode, and separated by > 0.05 mm
        // from every other island opens to a strictly larger superset under offset(-erode, Round) -> offset(erode + 0.02, Miter),
        // so cut.subtract(grown) is mathematically empty and Clipper2 need not process it.
        const unsure = stands.filter((stand) => !(stand.wallsFine && stand.upright[index]));
        if (unsure.length) {
          const allIslands = unsure.length * 5 > stands.length * 4;
          const allBoxes = islandsHere.boxes;
          const candidateIdx: number[] = [];
          if (allIslands) {
            for (let i = 0; i < islandsHere.islands.length; i += 1) candidateIdx.push(i);
          } else {
            const unsureBoxes = unsure.map(({ box }) => box);
            for (let i = 0; i < islandsHere.islands.length; i += 1) {
              const b = allBoxes[i];
              if (unsureBoxes.some((box) => rectsMeet(b, box))) candidateIdx.push(i);
            }
          }
          const isolated = new Uint8Array(candidateIdx.length).fill(1);
          if (candidateIdx.length > 1) {
            const order = candidateIdx.map((_, i) => i).sort((a, b) => allBoxes[candidateIdx[a]].min[0] - allBoxes[candidateIdx[b]].min[0]);
            const pad = 0.1;
            for (let oi = 0; oi < order.length; oi += 1) {
              const a = order[oi];
              const ba = allBoxes[candidateIdx[a]];
              for (let oj = oi + 1; oj < order.length && allBoxes[candidateIdx[order[oj]]].min[0] - pad <= ba.max[0]; oj += 1) {
                const b = order[oj];
                const bb = allBoxes[candidateIdx[b]];
                if (ba.min[1] - pad <= bb.max[1] && bb.min[1] - pad <= ba.max[1]) {
                  isolated[a] = 0;
                  isolated[b] = 0;
                }
              }
            }
          }
          const activeIslands: CrossSection[] = [];
          for (let i = 0; i < candidateIdx.length; i += 1) {
            const idx = candidateIdx[i];
            const island = islandsHere.islands[idx];
            if (!isolated[i] || !isThickConvexIsland(island, allBoxes[idx], erode)) activeIslands.push(island);
          }
          const hardlyAny = options.minArea * 0.5;
          let thinArea = 0;
          let thin: CrossSection | null = null;
          if (activeIslands.length) {
            const cut = activeIslands.length === islandsHere.islands.length && allIslands
              ? section
              : activeIslands.length === 1
                ? activeIslands[0]
                : keep(runtime.CrossSection.compose(activeIslands));
            const eroded = keep(cut.offset(-erode, "Round", 2, 32));
            thin = eroded.isEmpty() ? cut : keep(cut.subtract(keep(eroded.offset(erode + 0.02, "Miter", 2, 32))));
            thinArea = thin.area();
          }
          for (const stand of unsure) stand.wallsFine = thinArea < hardlyAny;
          if (thin && thinArea >= hardlyAny) {
            const places = new CutIslands(thin.decompose().map(keep));
            for (const place of places.islands) {
              const placeArea = place.area();
              if (thinArea < options.minArea || placeArea < options.minArea) continue;
              const polygons = flatten(place);
              const perimeter = perimeterOf(polygons);
              const half = perimeter / 2;
              const mean = (2 * placeArea) / Math.max(1e-9, perimeter);
              const length = half - mean;
              if (mean >= minimumWall || length < THIN_WALL_ASPECT * mean || length < 1) continue;
              const thickness = polygons.length === 1
                ? (half - Math.sqrt(Math.max(0, half * half - 4 * placeArea))) / 2
                : mean;
              report(rawOf("thinWall", "hint", layer, place, placeArea, thickness, "mm", (box) => partOf(place, box, index, middle), undefined, polygons));
            }
            if (unsure.length > 1) {
              for (const stand of unsure) stand.wallsFine = places.near(stand.box).reduce((sum, place) => sum + place.area(), 0) < hardlyAny;
            }
          }
        }

        // Small islands.
        if (islands.length) {
          islands.forEach((island, islandIndex) => {
            const islandArea = island.area();
            if (islandArea >= options.minArea && islandArea < options.smallIsland) report(rawOf("smallIsland", "hint", layer, island, islandArea, islandArea, "mm2", (box) => partOf(island, box, index, middle), islandIndex));
          });
        }
      } else {
        for (const stand of stands) stand.wallsFine = false;
      }

      // Runs not carried on by this layer are done.
      for (let run = open.length - 1; run >= 0; run -= 1) {
        if (open[run].to < layer) {
          close(open[run]);
          open.splice(run, 1);
        }
      }
      previous = section;
      previousMiddle = middle;
      previousArea = area;
      previousIslands = islandsHere;
      // Free what this layer made, and the layer below, except this cut and its islands: the next layer compares with them.
      const next = new Set<{ delete?: () => void }>([up, section, ...islands]);
      for (const set of sets) {
        if (set.cut?.index !== index) set.cut = null;
        else for (const value of [set.cut.section, ...set.cut.islands.islands]) next.add(value);
      }
      for (const value of new Set(created)) if (!next.has(value) && !lasting.has(value)) value.delete?.();
      created.length = 0;
      for (const value of next) created.push(value);
    }
    closed.push(...open);
    hooks.progress?.(1);

    // Adhesion: the first layer of each part that stands on the plate, for its own height (round 23: a thin pin
    // beside a wide plate holds no better for the plate's footprint).
    const first = result.layers[lowestLayer];
    if (first && !floats && first.areaMm2 > 0) {
      const middle = Math.min(top - 1e-4, (lowestLayer + 0.5) * layerHeight);
      // With several parts each is measured on its own, also one standing beside one that floats: the box and the
      // first layer of the whole would take that one in.
      const several = pieces.length > 1;
      const standing = several ? pieces.filter(({ box }) => box.min[2] <= lowest + OVERHANG_PLATE_TOLERANCE && box.max[2] > middle) : [{ piece: up, box: bounds }];
      // The cut of the whole at that height keeps the hollow inside a closed part, which the part's own outer shell does not.
      const whole = several && standing.length ? new CutIslands(keep(up.slice(middle)).decompose().map(keep)) : null;
      for (const { piece, box } of standing) {
        if (hooks.stopped?.()) throw new LayerCheckStopped();
        // Only the islands near the part: each of a thousand parts was cut with all thousand.
        const near = whole?.near({ min: [box.min[0], box.min[1]], max: [box.max[0], box.max[1]] });
        const section = near ? keep(keep(piece.slice(middle)).intersect(near.length === 1 ? near[0] : keep(runtime.CrossSection.compose(near)))) : null;
        const area = section ? section.area() : first.areaMm2;
        if (!(area > 0)) continue;
        const height = box.max[2] - lowest;
        const ratio = area / Math.max(1e-9, height);
        if (area >= ADHESION_MIN_MM2 && ratio >= ADHESION_MM2_PER_MM) continue;
        const outline = section ? flatten(keep(section.simplify(0.01))) : result.outlines[lowestLayer];
        const [cx, cy] = centroidOf(outline);
        const named = several ? ownersOfBox(box) : [];
        add({
          kind: "adhesion", level: "hint", layerFrom: lowestLayer + 1, layerTo: lowestLayer + 1, zFrom: first.bottom, zTo: first.top, areaMm2: area,
          value: ratio, unit: "ratio", point: scenePoint(cx, cy, first.bottom), box: { min: [box.min[0], first.bottom, -box.max[1]], max: [box.max[0], first.top, -box.min[1]] },
          regions: [{ layer: first.number, z: (first.bottom + first.top) / 2, polygons: outline }], action: "layFlat",
          ...(named.length ? { partIds: named.map((owner) => owner.id), partName: named.map((owner) => owner.name).join(" + ") } : {}),
        });
      }
    }

    // Who a line of one of several parts may name: not an object that is as a whole another part (the ball lies inside its
    // socket's box, and the smaller of two is named). All others count, also a group as large as another part, whose
    // loose piece this one may be: whoever holds a piece of this part is always among them.
    const namesOf = new Map<Rect, LayerCheckOwner[]>();
    for (const { part } of closed) {
      if (!part || namesOf.has(part) || owners.length < 2) continue;
      const allowed = owners.filter((owner) => partsOfOwner.get(owner)?.has(part) ?? true);
      namesOf.set(part, allowed.length ? allowed : [...owners]);
    }
    for (const run of closed) {
      const zFrom = (run.from - 1) * layerHeight;
      const zTo = Math.min(top, run.to * layerHeight);
      if (run.kind === "smallIsland" && zTo - zFrom < SMALL_ISLAND_MIN_HEIGHT - 1e-6) continue;
      if (run.sliver && zTo - zFrom < SLIVER_MIN_HEIGHT - 1e-6) continue;
      const weight = Math.max(1e-9, run.area);
      const point = scenePoint(run.sum[0] / weight, run.sum[1] / weight, run.sum[2] / weight);
      const action = run.kind === "overhang" ? "layFlat" : run.kind === "unsupported" || run.kind === "bridge" ? "supportRib" : undefined;
      add({
        kind: run.kind, level: run.level, layerFrom: run.from, layerTo: run.to, zFrom, zTo,
        areaMm2: KEEP_LOWEST.has(run.kind) ? Math.max(run.peak, run.layerArea) : run.area,
        value: run.value, unit: run.unit,
        point, box: sceneBox(run.rect, zFrom, zTo), regions: run.regions, ...(action ? { action } : {}),
      }, run.part ? namesOf.get(run.part) : undefined);
    }
    result.findings = sortFindings(findings);
    return result;
  } finally {
    const toFree = new Set(created);
    for (const value of lasting) toFree.add(value);
    for (const value of toFree) {
      try {
        value.delete?.();
      } catch {
        // Freed already.
      }
    }
    result.millis = Date.now() - started;
  }
}

/** The bodies among `source` (visible, no holes or rulers), checked layer by layer; the design does not change. */
export async function checkLayers(source: readonly WorkplaneShape[], given: Partial<LayerCheckOptions> = {}, hooks: LayerCheckHooks = {}): Promise<LayerCheckResult> {
  const options = normalizeLayerCheckOptions(given);
  await ensureVasePatternMapsForShapes(source);
  const shapes = await clearanceCheckShapes(source);
  const empty: LayerCheckResult = {
    layerHeight: options.layerHeight, coarsened: false, layers: [], outlines: [], findings: [], box: null, minimumWallMm: layerCheckMinimumWall(options), unchecked: [], millis: 0, triangles: 0,
  };
  // Open meshes: a finding each, and the check goes on with what the kernel can close.
  const openShapes = new Set<WorkplaneShape>();
  const extra: Finding[] = printCheckOpenMeshes(shapes, openShapes).map((mesh, index) => ({
    id: `open-${index + 1}`, kind: "openMesh", level: "problem", areaMm2: 0, value: mesh.openEdges + mesh.nonManifoldEdges, point: [
      (mesh.box.min[0] + mesh.box.max[0]) / 2, (mesh.box.min[1] + mesh.box.max[1]) / 2, (mesh.box.min[2] + mesh.box.max[2]) / 2,
    ], box: mesh.box, partIds: [mesh.id], partName: mesh.name,
  }));
  if (!shapes.length) return { ...empty, findings: extra };
  const runtime = await getManifoldRuntime();
  const created: ManifoldSolid[] = [];
  try {
    const solids: ManifoldSolid[] = [];
    const checked: WorkplaneShape[] = [];
    const owners: LayerCheckOwner[] = [];
    const unchecked: Array<{ id: string; name: string }> = [];
    const stopIfAsked = () => {
      if (hooks.stopped?.()) throw new LayerCheckStopped();
    };
    for (const shape of shapes) {
      stopIfAsked();
      let solid: ManifoldSolid | null = null;
      try {
        solid = shapeToManifoldSolid(runtime, shape, created);
      } catch (error) {
        // Not an open mesh, and every body after it would be called one as well: the check says what happened.
        if (noteManifoldFault(error)) throw error;
        solid = null;
      }
      const ownerId = exportBundleScopeOf(shape) ?? shape.id;
      if (solid) created.push(solid);
      if (!solid || solid.status() !== "NoError" || solid.numTri() === 0) {
        unchecked.push({ id: ownerId, name: displayShapeName(shape) });
        if (!openShapes.has(shape)) {
          extra.push({ id: `unchecked-${unchecked.length}`, kind: "openMesh", level: "problem", areaMm2: 0, point: [0, 0, 0], box: { min: [0, 0, 0], max: [0, 0, 0] }, partIds: [ownerId], partName: displayShapeName(shape) });
        }
        continue;
      }
      solid = rightWayRound(runtime, solid, created);
      const box = solid.boundingBox();
      owners.push({ id: ownerId, name: displayShapeName(shape), box: { min: [box.min[0], box.min[1], box.min[2]], max: [box.max[0], box.max[1], box.max[2]] }, volume: solid.volume(), ...(standsOnBreakawayBase(shape) ? { onBreakawayBase: solid } : {}) });
      solids.push(solid);
      checked.push(shape);
    }
    if (!solids.length) return { ...empty, findings: extra, unchecked };
    stopIfAsked();
    let whole = solids.length === 1 ? solids[0] : runtime.Manifold.union(solids);
    if (whole !== solids[0]) created.push(whole);
    stopIfAsked();
    let groups: ManifoldSolid[] = [];
    if (whole.status() !== "NoError" || (solids.length > 1 && whole.numTri() === 0)) {
      whole = runtime.Manifold.compose(solids);
      created.push(whole);
    } else if (solids.length > 1) {
      const clusters = overlappingExportClusters(owners.map(({ box }) => ({ minX: box.min[0], minY: box.min[1], minZ: box.min[2], maxX: box.max[0], maxY: box.max[1], maxZ: box.max[2] })));
      groups = clusters.length < 2 ? [] : clusters.map((cluster) => {
        if (cluster.length === 1) return solids[cluster[0]];
        stopIfAsked();
        const joined = runtime.Manifold.union(cluster.map((index) => solids[index]));
        created.push(joined);
        return joined;
      });
      // One the kernel could not join on its own: the whole is taken apart instead.
      if (groups.some((group) => group.status() !== "NoError")) groups = [];
    }
    // A support rib stands a gap off the part it holds and carries it all the same.
    const ribs = checked.flatMap((rib, at) => (rib.supportRibFor
      ? checked.flatMap((part, index) => (index !== at && supportRibHolds(rib, part) ? [[solids[at], solids[index]] as const] : [])) : []));
    const result = checkLayersOfSolid(runtime, whole, options, owners, hooks, extra, groups, ribs);
    result.unchecked = unchecked;
    return result;
  } finally {
    for (const solid of new Set(created)) {
      try {
        disposeManifold(solid);
      } catch {
        // Freed already.
      }
    }
  }
}

/**
 * True when `ring` (in CCW order if `sign === 1`, CW if `sign === -1`) is a simple convex polygon whose signed
 * inward distance from `(cx, cy)` to every edge is `> minDist`, and (when `checkMiter > 0`) no chain of edges
 * of cumulative length `<= 2.5 * checkMiter` turns by more than 90 deg (miter factor <= sqrt(2) < 2).
 */
const MAX_CONVEX_WOBBLE = 0.005;

/**
 * Computes a CCW convex hull for an almost-convex simple ring (CCW if `sign === 1`, CW if `sign === -1`)
 * in O(n) time, verifying that every original vertex lies inside the hull within `MAX_CONVEX_WOBBLE` mm
 * of its spanning hull edge. Returns `null` if the ring has any real concavity (> `MAX_CONVEX_WOBBLE`).
 */
function almostConvexHull(ring: readonly [number, number][], sign: 1 | -1): [number, number][] | null {
  const n = ring.length;
  if (n < 3) return null;
  const pts: [number, number][] = sign === 1 ? (ring as [number, number][]) : [...ring].reverse();
  let start = 0;
  for (let i = 1; i < n; i += 1) {
    if (pts[i][1] < pts[start][1] || (pts[i][1] === pts[start][1] && pts[i][0] < pts[start][0])) start = i;
  }
  const stack: number[] = [];
  for (let step = 0; step < n; step += 1) {
    const idx = (start + step) % n;
    const p = pts[idx];
    while (stack.length >= 2) {
      const a = pts[stack[stack.length - 2]];
      const b = pts[stack[stack.length - 1]];
      if ((b[0] - a[0]) * (p[1] - b[1]) - (b[1] - a[1]) * (p[0] - b[0]) <= 0) stack.pop();
      else break;
    }
    stack.push(idx);
  }
  // Close the wrap-around corner at `start`.
  const p0 = pts[stack[0]];
  while (stack.length >= 3) {
    const a = pts[stack[stack.length - 2]];
    const b = pts[stack[stack.length - 1]];
    if ((b[0] - a[0]) * (p0[1] - b[1]) - (b[1] - a[1]) * (p0[0] - b[0]) <= 0) stack.pop();
    else break;
  }
  const m = stack.length;
  if (m < 3) return null;
  // Verify every skipped vertex lies inside the rectangle [0, len] x [0, MAX_CONVEX_WOBBLE] of its hull edge.
  for (let k = 0; k < m; k += 1) {
    const from = stack[k];
    const to = stack[(k + 1) % m];
    let cur = (from + 1) % n;
    if (cur === to) continue;
    const a = pts[from];
    const b = pts[to];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const len = Math.hypot(dx, dy);
    if (!(len > 1e-9)) return null;
    const ux = dx / len;
    const uy = dy / len;
    while (cur !== to) {
      const p = pts[cur];
      const rx = p[0] - a[0];
      const ry = p[1] - a[1];
      const proj = rx * ux + ry * uy;
      const inward = rx * (-uy) + ry * ux;
      if (proj < -1e-6 || proj > len + 1e-6 || inward < 0 || inward > MAX_CONVEX_WOBBLE) return null;
      cur = (cur + 1) % n;
    }
  }
  const hull: [number, number][] = new Array(m);
  for (let k = 0; k < m; k += 1) hull[k] = pts[stack[k]];
  return hull;
}

/**
 * True when `ring` (CCW) is a simple convex polygon whose signed inward distance from `(cx, cy)` to every edge
 * is `> minDist`, and (when `checkMiter > 0`) no chain of edges of cumulative length `<= 2.5 * checkMiter` turns
 * by more than ~87 deg (miter factor <= 1.46 < 2).
 */
function convexRingMetrics(ring: readonly [number, number][], cx: number, cy: number, minDist: number, checkMiter: number): { ok: boolean; ux?: Float64Array; uy?: Float64Array } {
  const n = ring.length;
  if (n < 3) return { ok: false };
  const lengths = new Float64Array(n);
  const ux = new Float64Array(n);
  const uy = new Float64Array(n);
  for (let i = 0; i < n; i += 1) {
    const a = ring[i];
    const b = ring[(i + 1) % n];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const len = Math.hypot(dx, dy);
    if (!(len > 1e-9)) return { ok: false };
    lengths[i] = len;
    ux[i] = dx / len;
    uy[i] = dy / len;
    // Signed inward distance from (cx, cy) to edge (positive inside a CCW ring).
    const dist = (cx - a[0]) * (-uy[i]) + (cy - a[1]) * ux[i];
    if (!(dist > minDist)) return { ok: false };
  }
  let totalTurn = 0;
  for (let i = 0; i < n; i += 1) {
    const prev = (i + n - 1) % n;
    const cross = ux[prev] * uy[i] - uy[prev] * ux[i];
    const dot = ux[prev] * ux[i] + uy[prev] * uy[i];
    if (cross < 0) return { ok: false };
    if (checkMiter > 0 && dot < -0.05) return { ok: false };
    totalTurn += Math.atan2(cross, dot);
  }
  if (Math.abs(totalTurn - 2 * Math.PI) > 1e-3) return { ok: false };
  if (checkMiter > 0) {
    // Any collapsed chain of edges under inward erosion by `checkMiter` with total turn <= 90 deg has arc length <= 2 * checkMiter.
    // Check with 2.5x margin that no edge pair separated by <= 2.5 * checkMiter turns by more than ~87 deg (dot < -0.05).
    const maxArc = 2.5 * checkMiter;
    let totalPerim = 0;
    for (let i = 0; i < n; i += 1) totalPerim += lengths[i];
    if (!(totalPerim > maxArc)) return { ok: false };
    let j = 0;
    let arc = 0;
    for (let i = 0; i < n; i += 1) {
      if (j === i) {
        j = (i + 1) % n;
        arc = 0;
      }
      while (j !== i) {
        const dot = ux[i] * ux[j] + uy[i] * uy[j];
        if (dot < -0.05) return { ok: false };
        const nextArc = arc + lengths[j];
        if (nextArc > maxArc) break;
        arc = nextArc;
        j = (j + 1) % n;
      }
      if (j !== (i + 1) % n) arc -= lengths[(i + 1) % n];
    }
  }
  return { ok: true, ux, uy };
}

/**
 * True when every vertex of convex CCW `inner` lies at distance `> margin` inside every edge of convex CCW `outer`,
 * checked in O(|outer| + |inner|) via monotone support-vertex advance along `inner`.
 */
function convexHoleClearance(outer: readonly [number, number][], ux: Float64Array, uy: Float64Array, inner: readonly [number, number][], margin: number): boolean {
  const n = outer.length;
  const m = inner.length;
  // Find exact support vertex of `inner` for edge 0's outward normal (uy[0], -ux[0]).
  let k = 0;
  let best = -Infinity;
  const nx0 = uy[0];
  const ny0 = -ux[0];
  for (let j = 0; j < m; j += 1) {
    const p = inner[j][0] * nx0 + inner[j][1] * ny0;
    if (p > best) {
      best = p;
      k = j;
    }
  }
  for (let i = 0; i < n; i += 1) {
    const nx = uy[i];
    const ny = -ux[i];
    const h = outer[i][0] * nx + outer[i][1] * ny;
    let cur = inner[k][0] * nx + inner[k][1] * ny;
    // Both `outer` and `inner` are CCW, so as `outer` normals rotate CCW, `inner`'s support vertex advances forward.
    for (let step = 0; step < m; step += 1) {
      const next = (k + 1) % m;
      const val = inner[next][0] * nx + inner[next][1] * ny;
      if (val >= cur) {
        cur = val;
        k = next;
      } else {
        break;
      }
    }
    if (!(h - cur > margin)) return false;
  }
  return true;
}

function ringCentroid(ring: readonly [number, number][]): [number, number] {
  let cx = 0;
  let cy = 0;
  for (let i = 0; i < ring.length; i += 1) {
    cx += ring[i][0];
    cy += ring[i][1];
  }
  return [cx / ring.length, cy / ring.length];
}

function ringSignedArea2(ring: readonly [number, number][]): number {
  let area2 = 0;
  for (let i = 0; i < ring.length; i += 1) {
    const a = ring[i];
    const b = ring[(i + 1) % ring.length];
    area2 += a[0] * b[1] - b[0] * a[1];
  }
  return area2;
}

/**
 * True when `island` is mathematically guaranteed to satisfy `island.subtract(eroded.offset(erode + 0.02, "Miter")) === empty`:
 * either (1) a single thick almost-convex CCW polygon (concavity <= 0.005 mm) whose surviving corners under
 * `-(erode + 0.005)` all have miter factor < 2, or (2) a thick almost-convex CCW outer ring containing a single
 * almost-convex CW hole separated from the outer ring by > 2*erode + 0.1 mm (with `erode <= 1.5` so Round chord
 * sag <= 0.0072 mm and `0.02 - sag - 0.005 > 0.007 mm`).
 */
export function isThickConvexIsland(island: CrossSection, box: Rect, erode: number): boolean {
  const minSpan = 2 * erode + 0.1;
  if (box.max[0] - box.min[0] <= minSpan || box.max[1] - box.min[1] <= minSpan) return false;
  const contours = island.numContour();
  if (contours !== 1 && (contours !== 2 || erode > 1.5)) return false;
  const polys = island.toPolygons();
  if (polys.length !== contours) return false;
  const erodeEff = erode + MAX_CONVEX_WOBBLE;
  if (contours === 1) {
    const hull = almostConvexHull(polys[0], 1);
    if (!hull || hull.length < 4) return false;
    const [cx, cy] = ringCentroid(hull);
    return convexRingMetrics(hull, cx, cy, erodeEff + 0.05, erodeEff).ok;
  }
  const a0 = ringSignedArea2(polys[0]);
  const a1 = ringSignedArea2(polys[1]);
  const outerRaw = a0 > 0 && a1 < 0 ? polys[0] : a1 > 0 && a0 < 0 ? polys[1] : null;
  const innerRaw = outerRaw === polys[0] ? polys[1] : outerRaw === polys[1] ? polys[0] : null;
  if (!outerRaw || !innerRaw) return false;
  const outer = almostConvexHull(outerRaw, 1);
  const inner = almostConvexHull(innerRaw, -1);
  if (!outer || !inner || outer.length < 4 || inner.length < 3) return false;
  const [cx, cy] = ringCentroid(inner);
  if (!convexRingMetrics(inner, cx, cy, 1e-6, 0).ok) return false;
  const outerRes = convexRingMetrics(outer, cx, cy, 2 * erodeEff + 0.1, erodeEff);
  if (!outerRes.ok || !outerRes.ux || !outerRes.uy) return false;
  return convexHoleClearance(outer, outerRes.ux, outerRes.uy, inner, 2 * erodeEff + 0.1);
}

/** The layer a height lies in, counted from 1 (the first for anything below the plate). */
export function layerAtHeight(result: Pick<LayerCheckResult, "layerHeight" | "layers">, height: number) {
  if (!result.layers.length) return 0;
  return Math.min(result.layers.length, Math.max(1, Math.floor(height / result.layerHeight + 1e-9) + 1));
}
