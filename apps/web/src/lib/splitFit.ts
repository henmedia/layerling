import { MAX_SPLIT_PIECES, modelSplitPlane, splitPiecePositions, type ModelSplitPlane } from "@/lib/modelSplit";
import { connectorEndPlay, plugHeight, splitMagnetPocket, type SplitConnectorKind, type SplitConnectorOptions } from "@/lib/splitConnectors";
import type { AlignAxis } from "@/types/layerling";

/*
 * Split to fit the printer: a part too large for the build plate is cut into as few pieces as fit it, in X, Y and Z at
 * once, with the planes square to the axes and spread evenly in each direction. It is the Split tool's third mode,
 * beside Split and Stretch, and cuts with the same planes and connectors as Split does - only where the planes go is
 * worked out here, from the plate instead of from the panel's position.
 *
 * The room a piece has on the plate is not the plate itself: it keeps `margin` from every edge of it, so the slicer's
 * skirt and the bed's clips still have room, and a connector that stands out of a piece - the peg of a plug, the tongue
 * of a dovetail, the ring of a lip - makes that piece longer by as much on the side it stands on. The tools on the web
 * that split for a printer divide by the plate alone, and the piece with the peg is then too long for it; here the peg
 * is taken off first:
 *
 *   room = plate - 2 x margin - what the connector stands out
 *
 * A piece carries the pegs of one plane in each direction at most (they stand on the half below each plane), so the
 * connector counts once per direction. The height has no edges and no margin: only the connector comes off it. Each
 * direction then gets the fewest pieces of the same length that fit its room - the same count as any uneven split
 * would need, as an even split into n is the one whose longest piece is shortest. Without a build height (no printer
 * chosen) nothing is cut across the height.
 *
 * What is made is measured again afterwards, on the pieces' own meshes (`splitFitPiecesOverBed`), so a piece that does
 * not fit after all - a turned or slanted part whose cut grows a rim past the plane, a connector the plan did not know -
 * is named rather than found on the plate.
 */

/** The printer's plate as the mode cuts for it, in mm: `height` 0 when there is no build height to cut for. */
export type SplitFitBed = { width: number; depth: number; height: number; round?: boolean };

/** How far a piece stays from every edge of the plate, in mm: the default and the range the panel and the AI take. */
export const SPLIT_FIT_MARGIN_DEFAULT = 5;
export const SPLIT_FIT_MARGIN_MAX = 50;
/** The plate's sides the fields take, in mm. */
export const SPLIT_FIT_BED_MIN = 10;
export const SPLIT_FIT_BED_MAX = 1000;
/** The most pieces the mode cuts into at once: every one is a cut of its own in the worker. */
export const MAX_SPLIT_FIT_PIECES = 64;
/** A hair of room, so a piece exactly as long as its room is not cut once more for the sums' last digits. */
const FIT_TOLERANCE = 1e-6;
/** A hair more for the check afterwards, as the bed check has it (printBed.ts). */
const MEASURE_TOLERANCE = 0.01;

/** The axes in the order the mode cuts them: X, then Y (the scene's z), then Z (the scene's y), as the panel names them. */
export const SPLIT_FIT_AXES: readonly AlignAxis[] = ["x", "z", "y"];

export function clampSplitFitMargin(value: unknown) {
  const margin = typeof value === "number" && Number.isFinite(value) ? value : SPLIT_FIT_MARGIN_DEFAULT;
  return Math.min(SPLIT_FIT_MARGIN_MAX, Math.max(0, margin));
}

/** A side of the plate as the fields take it; a height of 0 (or less) stays 0, no build height. */
export function clampSplitFitBedSide(value: unknown, allowNone = false) {
  if (typeof value !== "number" || !Number.isFinite(value)) return allowNone ? 0 : SPLIT_FIT_BED_MIN;
  if (allowNone && value <= 0) return 0;
  return Math.min(SPLIT_FIT_BED_MAX, Math.max(SPLIT_FIT_BED_MIN, value));
}

/**
 * A build height set on the panel's slider, which runs from 0 (none) on: between 0 and the smallest plate side it goes
 * the way it was moved, down to none from the smallest side or above, up to the smallest side from none, so a step down
 * from 10 mm does not come back to 10.
 */
export function clampSplitFitBedHeight(value: unknown, previous: number) {
  if (typeof value === "number" && value > 0 && value < SPLIT_FIT_BED_MIN) return previous >= SPLIT_FIT_BED_MIN && value < previous ? 0 : SPLIT_FIT_BED_MIN;
  return clampSplitFitBedSide(value, true);
}

/**
 * The plate to cut for: the chosen printer's, or without one the workplane's width and depth with no build height.
 */
export function splitFitBedOf(printer: { width: number; depth: number; height: number; round?: boolean } | null, workspace: { width: number; depth: number }): SplitFitBed {
  if (printer) {
    return {
      width: clampSplitFitBedSide(printer.width),
      depth: clampSplitFitBedSide(printer.round ? printer.width : printer.depth),
      height: clampSplitFitBedSide(printer.height, true),
      ...(printer.round ? { round: true } : {}),
    };
  }
  return { width: clampSplitFitBedSide(workspace.width), depth: clampSplitFitBedSide(workspace.depth), height: 0 };
}

/** The connectors whose make sense only on a cut that no other plane crosses: a dovetail's tongue and a lip run across the whole face. */
export function splitFitConnectorNeedsOneDirection(kind: SplitConnectorKind) {
  return kind === "dovetail" || kind === "lip";
}

/** How far the connectors stand out of the piece they stand on, past the plane, in mm: 0 for loose dowels and magnets. */
export function splitFitConnectorOverhang(options: SplitConnectorOptions) {
  if (options.kind === "plugs" || options.kind === "lip") return Math.max(0, plugHeight(options));
  if (options.kind === "dovetail") return options.dovetailDepth;
  return 0;
}

/**
 * How far a connector reaches into the half it sits in, along the cut's normal, in mm: what a crossing plane keeps clear
 * of it (`splitFitDivider`), so the holes of two cuts at right angles never run into one another at a corner.
 */
export function splitFitConnectorReach(options: SplitConnectorOptions) {
  if (options.kind === "magnets") return splitMagnetPocket(options).totalDepth;
  if (options.kind === "dowels" || options.kind === "plugs") return options.depth + connectorEndPlay(options.clearance);
  return 0;
}

export type SplitFitAxisPlan = {
  axis: AlignAxis;
  /** The selection's reach along the axis, in mm. */
  min: number;
  max: number;
  /** The room a piece has along the axis, in mm; Infinity where nothing limits it (the height without a build height). */
  room: number;
  /** How many pieces along the axis, at least 1. */
  count: number;
  /** Where the planes go, the lowest first; one fewer than `count`. */
  positions: number[];
};

export type SplitFitPlan =
  | {
    status: "ready" | "fits";
    axes: SplitFitAxisPlan[];
    /** All planes, X first, then Y, then Z, each direction the lowest first. */
    planes: ModelSplitPlane[];
    total: number;
    /** The longest a piece is in each direction, in mm, before its connector. */
    pieceSize: { x: number; y: number; z: number };
    /** The pieces fit the plate turned by 90°: its depth along X and its width along Y. */
    turned?: boolean;
  }
  /** The margin and the connector leave no room on the plate in that direction. */
  | { status: "noRoom"; axis: AlignAxis; room: number }
  /** More pieces than the mode cuts into at once (MAX_SPLIT_PIECES in a direction, MAX_SPLIT_FIT_PIECES in all). */
  | { status: "tooMany"; total: number; axis?: AlignAxis };

/** The room a piece has on the plate along a scene axis, in mm, before the connector. A round plate holds a square as wide as its diameter over the square root of 2. */
export function splitFitBedRoom(bed: SplitFitBed, axis: AlignAxis, margin: number) {
  if (axis === "y") return bed.height > 0 ? bed.height : Infinity;
  const side = bed.round ? Math.min(bed.width, bed.depth) / Math.SQRT2 : axis === "x" ? bed.width : bed.depth;
  return side - 2 * margin;
}

/**
 * Where the planes go to cut the points into pieces that fit `bed`, keeping `margin` from its edges, with connectors
 * standing `overhang` mm out of a piece (splitFitConnectorOverhang). A rectangular plate is tried both ways round, and
 * the way that needs fewer pieces is taken (as it lies when both need as many): a part of 120 x 180 mm fits a plate of
 * 200 x 140 turned, whole, and the bed check after the cut takes a piece turned too (splitFitPieceFits).
 */
export function splitFitPlan(points: ReadonlyArray<readonly [number, number, number]>, bed: SplitFitBed, margin: number, overhang: number): SplitFitPlan | null {
  const straight = splitFitPlanAsLaid(points, bed, margin, overhang);
  if (bed.round || bed.width === bed.depth) return straight;
  const turned = splitFitPlanAsLaid(points, { ...bed, width: bed.depth, depth: bed.width }, margin, overhang);
  const usable = (plan: SplitFitPlan | null) => plan?.status === "ready" || plan?.status === "fits" ? plan : null;
  const [asLaid, across] = [usable(straight), usable(turned)];
  if (!across || (asLaid && asLaid.total <= across.total)) return straight;
  return { ...across, turned: true };
}

function splitFitPlanAsLaid(points: ReadonlyArray<readonly [number, number, number]>, bed: SplitFitBed, margin: number, overhang: number): SplitFitPlan | null {
  const axes: SplitFitAxisPlan[] = [];
  for (const axis of SPLIT_FIT_AXES) {
    const range = modelSplitPlane(points, axis);
    if (!range) return null;
    const extent = range.max - range.min;
    const bedRoom = splitFitBedRoom(bed, axis, clampSplitFitMargin(margin));
    // The connector comes off only where there is a cut to put one on: a part that fits whole needs no room for it.
    const fitsWhole = extent <= bedRoom + FIT_TOLERANCE;
    const room = fitsWhole ? bedRoom : bedRoom - Math.max(0, overhang);
    if (!fitsWhole && !(room > FIT_TOLERANCE)) return { status: "noRoom", axis, room: Math.max(0, room) };
    const count = fitsWhole ? 1 : Math.max(1, Math.ceil(extent / room - FIT_TOLERANCE));
    if (count > MAX_SPLIT_PIECES) return { status: "tooMany", total: count, axis };
    axes.push({ axis, min: range.min, max: range.max, room, count, positions: count > 1 ? splitPiecePositions(range.min, range.max, count) : [] });
  }
  const total = axes.reduce((product, entry) => product * entry.count, 1);
  if (total > MAX_SPLIT_FIT_PIECES) return { status: "tooMany", total };
  const planes = axes.flatMap((entry) => entry.positions
    .map((position) => modelSplitPlane(points, entry.axis, position))
    .filter((plane): plane is ModelSplitPlane => plane !== null));
  const size = (axis: AlignAxis) => {
    const entry = axes.find((each) => each.axis === axis);
    return entry ? (entry.max - entry.min) / entry.count : 0;
  };
  return { status: total > 1 ? "ready" : "fits", axes, planes, total, pieceSize: { x: size("x"), y: size("z"), z: size("y") } };
}

/** A plane a cut's connectors keep clear of: a later or earlier cut of the mode that crosses its face. */
export type SplitFitDivider = { normal: [number, number, number]; position: number; clear: number };

/**
 * For each plane of a plan, the planes of the other directions, as dividers its connectors keep `clear` mm from
 * (splitFitConnectorReach): the cut faces of one direction run right through the others', and a peg on the first cut's
 * face where the second one goes would be cut in half.
 */
export function splitFitDividers(planes: ReadonlyArray<Pick<ModelSplitPlane, "axis" | "normal" | "position">>, clear: number): SplitFitDivider[][] {
  return planes.map((plane) => planes
    .filter((other) => other.axis !== plane.axis)
    .map((other) => ({ normal: [other.normal[0], other.normal[1], other.normal[2]] as [number, number, number], position: other.position, clear: Math.max(0, clear) })));
}

/** How many directions a plan cuts in: a dovetail or a lip needs it to be one (splitFitConnectorNeedsOneDirection). */
export function splitFitDirections(plan: SplitFitPlan | null) {
  return plan && (plan.status === "ready" || plan.status === "fits") ? plan.axes.filter((entry) => entry.count > 1).length : 0;
}

/**
 * The piece's place in the grid, counted from 1 along each axis the plan cuts: how many planes of that axis lie below
 * its middle, plus one.
 */
export function splitFitCell(middle: readonly [number, number, number], axes: readonly SplitFitAxisPlan[]) {
  return axes.map((entry) => {
    const along = entry.axis === "x" ? middle[0] : entry.axis === "y" ? middle[1] : middle[2];
    return 1 + entry.positions.filter((position) => position < along).length;
  });
}

/**
 * The Split session after a change of mode: Fit printer places its planes itself and hides Pick face, so a pick still
 * waiting for a face ends, or a click on the model would still turn a plane that is not shown and Escape would end it.
 */
export function splitSessionWithMode<Session extends { mode: string; picking: boolean; error: string | null }>(session: Session, mode: Session["mode"]): Session {
  return { ...session, mode, error: null, picking: mode === "fit" ? false : session.picking };
}

/**
 * The name of a piece: a part cut in one direction counts its pieces as Split's pieces do, "Box (2/3)"; cut in more,
 * each piece says where it lies, "Box (X2 Y1)", with the axes named as the panel names them and only those that are cut.
 */
export function splitFitPieceName(name: string, cell: readonly number[], axes: readonly SplitFitAxisPlan[]) {
  const cut = axes.map((entry, index) => ({ entry, index })).filter(({ entry }) => entry.count > 1);
  if (cut.length === 0) return name;
  if (cut.length === 1) return `${name} (${cell[cut[0].index]}/${cut[0].entry.count})`;
  const label = (axis: AlignAxis) => (axis === "x" ? "X" : axis === "y" ? "Z" : "Y");
  return `${name} (${cut.map(({ entry, index }) => `${label(entry.axis)}${cell[index]}`).join(" ")})`;
}

/** A piece's measures in mm: its reach along X, Y (the scene's z) and Z (the scene's y), on its own mesh. */
export type SplitFitPieceSize = { width: number; depth: number; height: number };

export function splitFitPieceSize(vertices: ReadonlyArray<readonly [number, number, number]>): SplitFitPieceSize | null {
  if (!vertices.length) return null;
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (const vertex of vertices) {
    for (let k = 0; k < 3; k += 1) {
      if (vertex[k] < min[k]) min[k] = vertex[k];
      if (vertex[k] > max[k]) max[k] = vertex[k];
    }
  }
  return { width: max[0] - min[0], depth: max[2] - min[2], height: max[1] - min[1] };
}

/**
 * Whether a piece fits the plate: as it lies or turned a quarter on it, within the plate (not the margin, which is room
 * to spare), and no taller than the build height. On a round plate its footprint's diagonal must fit the diameter.
 */
export function splitFitPieceFits(size: SplitFitPieceSize, bed: SplitFitBed) {
  if (bed.height > 0 && size.height > bed.height + MEASURE_TOLERANCE) return false;
  if (bed.round) return Math.hypot(size.width, size.depth) <= Math.min(bed.width, bed.depth) + MEASURE_TOLERANCE;
  const lies = size.width <= bed.width + MEASURE_TOLERANCE && size.depth <= bed.depth + MEASURE_TOLERANCE;
  const turned = size.width <= bed.depth + MEASURE_TOLERANCE && size.depth <= bed.width + MEASURE_TOLERANCE;
  return lies || turned;
}
