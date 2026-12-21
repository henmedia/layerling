import { MAX_SPLIT_PIECES, modelSplitPlane, splitPiecePositions, type ModelSplitPlane } from "@/lib/modelSplit";
import { connectorEndPlay, dovetailGrooveDepth, plugHeight, snapFinMeasures, splitMagnetPocket, type SplitConnectorKind, type SplitConnectorOptions } from "@/lib/splitConnectors";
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

/** The connectors whose make sense only on a cut that no other plane crosses: a dovetail's tongue, a lip and interlocking teeth run across the whole face. */
export function splitFitConnectorNeedsOneDirection(kind: SplitConnectorKind) {
  return kind === "dovetail" || kind === "lip" || kind === "teeth";
}

/** How far the connectors stand out of the piece they stand on, past the plane, in mm: 0 for loose dowels and magnets. */
export function splitFitConnectorOverhang(options: SplitConnectorOptions) {
  if (options.kind === "plugs" || options.kind === "lip") return Math.max(0, plugHeight(options));
  if (options.kind === "dovetail") return options.dovetailDepth;
  if (options.kind === "teeth") return options.teethDepth;
  if (options.kind === "snaps") return options.snapDepth;
  return 0;
}

/**
 * How far a connector reaches into the half it sits in, along the cut's normal, in mm: what a crossing plane keeps clear
 * of it (`splitFitDivider`), so the holes of two cuts at right angles never run into one another at a corner.
 */
export function splitFitConnectorReach(options: SplitConnectorOptions) {
  if (options.kind === "magnets") return splitMagnetPocket(options).totalDepth;
  if (options.kind === "dowels" || options.kind === "plugs") return options.depth + connectorEndPlay(options.clearance);
  if (options.kind === "snaps") return snapFinMeasures(options).slotDepth;
  if (options.kind === "dovetail") return dovetailGrooveDepth(options);
  if (options.kind === "lip") return options.depth;
  if (options.kind === "teeth") return options.teethDepth / 2;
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
export function splitFitPlan(points: ReadonlyArray<readonly [number, number, number]>, bed: SplitFitBed, margin: number, overhang: number, keepClear: readonly SplitFitKeepClear[] = []): SplitFitPlan | null {
  const straight = splitFitPlanAsLaid(points, bed, margin, overhang);
  const circle = bed.round ? { reach: Math.min(bed.width, bed.depth) - 2 * clampSplitFitMargin(margin), stand: Math.max(0, overhang) } : undefined;
  if (bed.round || bed.width === bed.depth) return splitFitPlanClearOf(points, straight, keepClear, circle);
  const turned = splitFitPlanAsLaid(points, { ...bed, width: bed.depth, depth: bed.width }, margin, overhang);
  const usable = (plan: SplitFitPlan | null) => plan?.status === "ready" || plan?.status === "fits" ? plan : null;
  const [asLaid, across] = [usable(straight), usable(turned)];
  if (!across || (asLaid && asLaid.total <= across.total)) return splitFitPlanClearOf(points, straight, keepClear);
  return { ...splitFitPlanClearOf(points, across, keepClear), turned: true };
}

/**
 * A stretch along one axis, in the scene's numbers, that a plane of Fit printer keeps out of where the room allows:
 * a picture frame's keyhole slot with the connectors' reach round it (Discussion #2873). A plane through the slot
 * leaves its cut face no room for a connector, and the nail's head would hang on the joint.
 */
export type SplitFitKeepClear = { axis: AlignAxis; min: number; max: number; secondary?: boolean };

/**
 * The positions of one direction moved out of the stretches to keep clear of, each to the nearer side of its stretch
 * that still leaves the pieces on both sides no longer than `room`. A position no side fits stays where it was.
 */
export function splitFitPositionsClearOf(positions: readonly number[], min: number, max: number, room: number, spans: ReadonlyArray<{ min: number; max: number }>): number[] {
  if (!positions.length || !spans.length) return [...positions];
  // Stretches that overlap are one: the side of one may lie inside the next.
  const merged: Array<{ min: number; max: number }> = [];
  for (const span of [...spans].filter((each) => each.max > each.min).sort((a, b) => a.min - b.min)) {
    const last = merged[merged.length - 1];
    if (last && span.min <= last.max) last.max = Math.max(last.max, span.max);
    else merged.push({ ...span });
  }
  const moved: number[] = [];
  positions.forEach((position, index) => {
    const before = index > 0 ? moved[index - 1] : min;
    const after = index + 1 < positions.length ? positions[index + 1] : max;
    const span = merged.find((each) => position > each.min && position < each.max);
    if (!span) {
      moved.push(position);
      return;
    }
    const fits = (at: number) => at > before + FIT_TOLERANCE && at < after - FIT_TOLERANCE && at - before <= room + FIT_TOLERANCE && after - at <= room + FIT_TOLERANCE;
    const sides = [span.min, span.max].sort((a, b) => Math.abs(a - position) - Math.abs(b - position));
    moved.push(sides.find(fits) ?? position);
  });
  return moved;
}

/** The plan with its planes moved out of the stretches to keep clear of (splitFitPositionsClearOf). */
function splitFitPlanClearOf<Plan extends SplitFitPlan | null>(
  points: ReadonlyArray<readonly [number, number, number]>,
  plan: Plan,
  keepClear: readonly SplitFitKeepClear[],
  circle?: { reach: number; stand: number },
): Plan {
  if (plan?.status !== "ready" || !keepClear.length) return plan;
  let changed = false;
  let xPieceWithConnector: number | null = null;
  const axes = plan.axes.map((entry) => {
    let room = entry.room;
    // On a round plate X and Z share one circle: once X shifts and grows, Z's room shrinks to keep the corner piece's diagonal inside it.
    if (circle && entry.axis === "z" && xPieceWithConnector !== null) {
      const beside = Math.sqrt(Math.max(0, circle.reach * circle.reach - xPieceWithConnector * xPieceWithConnector)) - (entry.count > 1 ? circle.stand : 0);
      room = Math.min(room, Math.max(0, beside));
    }
    const axisSpans = keepClear.filter((span) => span.axis === entry.axis);
    const primary = axisSpans.filter((span) => !span.secondary);
    let positions = primary.length ? splitFitPositionsClearOf(entry.positions, entry.min, entry.max, room, primary) : [...entry.positions];
    if (primary.length < axisSpans.length) positions = splitFitPositionsClearOf(positions, entry.min, entry.max, room, axisSpans);
    if (positions.some((position, index) => position !== entry.positions[index])) changed = true;
    if (circle && entry.axis === "x") {
      const ends = [entry.min, ...positions, entry.max];
      const longest = Math.max(...ends.slice(1).map((end, index) => end - ends[index]));
      xPieceWithConnector = longest + (entry.count > 1 ? circle.stand : 0);
    }
    return { ...entry, room, positions };
  });
  return changed ? { ...finishedSplitFitPlan(points, axes), ...(plan.turned ? { turned: true } : {}) } as Plan : plan;
}

function splitFitPlanAsLaid(points: ReadonlyArray<readonly [number, number, number]>, bed: SplitFitBed, margin: number, overhang: number): SplitFitPlan | null {
  const square = splitFitPlanOnSquare(points, bed, margin, overhang);
  if (!bed.round) return square;
  // A round plate is planned on its circle (Antigravity round 32): the square in it is only the room of a piece that is
  // as wide as deep, and a part that fits the circle whole, or a strip, was cut for nothing. The square's plan stays the
  // answer when the circle finds none, so its "no room" and "too many" read as before.
  const round = splitFitPlanOnCircle(points, bed, margin, overhang);
  const usable = (plan: SplitFitPlan | null) => plan?.status === "ready" || plan?.status === "fits" ? plan : null;
  const [onSquare, onCircle] = [usable(square), usable(round)];
  // Where the circle found cuts across but refused them (too high, too many pieces), that is the answer: the square's
  // "no room" across was only the smaller room of the square (Antigravity round 33).
  if (!onCircle) return onSquare ?? round ?? square;
  return onSquare && onSquare.total < onCircle.total ? square : onCircle;
}

/**
 * The plan on a round plate: the pieces' footprints, rectangles of the part's reach over the count, must lie inside the
 * circle the margin leaves (their diagonal no longer than its diameter), and the part fits whole when the smallest circle
 * round its own points does. Of the counts along X and Y that fit, the fewest pieces, and of as many the squarest.
 */
function splitFitPlanOnCircle(points: ReadonlyArray<readonly [number, number, number]>, bed: SplitFitBed, margin: number, overhang: number): SplitFitPlan | null {
  const reach = Math.min(bed.width, bed.depth) - 2 * clampSplitFitMargin(margin);
  if (!(reach > FIT_TOLERANCE)) return null;
  const rangeX = modelSplitPlane(points, "x");
  const rangeZ = modelSplitPlane(points, "z");
  const rangeY = modelSplitPlane(points, "y");
  if (!rangeX || !rangeZ || !rangeY) return null;
  const [ex, ez] = [rangeX.max - rangeX.min, rangeZ.max - rangeZ.min];
  const stand = Math.max(0, overhang);
  type Choice = { cx: number; cz: number; px: number; pz: number };
  let best: Choice | null = null;
  if (enclosingCircleDiameter(points) <= reach + FIT_TOLERANCE) best = { cx: 1, cz: 1, px: ex, pz: ez };
  else {
    for (let cx = 1; cx <= MAX_SPLIT_PIECES; cx += 1) {
      const px = cx === 1 ? ex : ex / cx + stand;
      if (px > reach + FIT_TOLERANCE) continue;
      const across = Math.sqrt(Math.max(0, reach * reach - px * px));
      let choice: Choice;
      if (ez <= across + FIT_TOLERANCE) choice = { cx, cz: 1, px, pz: ez };
      else {
        const room = across - stand;
        if (!(room > FIT_TOLERANCE)) continue;
        const cz = Math.max(1, Math.ceil(ez / room - FIT_TOLERANCE));
        if (cz > MAX_SPLIT_PIECES) continue;
        choice = { cx, cz, px, pz: ez / cz + stand };
      }
      const total = choice.cx * choice.cz;
      if (!best || total < best.cx * best.cz || (total === best.cx * best.cz && Math.max(choice.px, choice.pz) < Math.max(best.px, best.pz) - FIT_TOLERANCE)) best = choice;
    }
  }
  if (!best) return null;
  const { cx, cz, px, pz } = best;
  // The room along one direction is what the circle leaves beside the other direction's piece, less the connector where it is cut.
  const roomBeside = (other: number, cut: boolean) => Math.sqrt(Math.max(0, reach * reach - other * other)) - (cut ? stand : 0);
  const axes: SplitFitAxisPlan[] = [];
  for (const axis of SPLIT_FIT_AXES) {
    if (axis === "y") {
      const extent = rangeY.max - rangeY.min;
      const bedRoom = splitFitBedRoom(bed, "y", clampSplitFitMargin(margin));
      const fitsWhole = extent <= bedRoom + FIT_TOLERANCE;
      const room = fitsWhole ? bedRoom : bedRoom - stand;
      if (!fitsWhole && !(room > FIT_TOLERANCE)) return { status: "noRoom", axis, room: Math.max(0, room) };
      const count = fitsWhole ? 1 : Math.max(1, Math.ceil(extent / room - FIT_TOLERANCE));
      if (count > MAX_SPLIT_PIECES) return { status: "tooMany", total: count, axis };
      axes.push({ axis, min: rangeY.min, max: rangeY.max, room, count, positions: count > 1 ? splitPiecePositions(rangeY.min, rangeY.max, count) : [] });
      continue;
    }
    const [range, count, room] = axis === "x" ? [rangeX, cx, roomBeside(pz, cx > 1)] : [rangeZ, cz, roomBeside(px, cz > 1)];
    axes.push({ axis, min: range.min, max: range.max, room, count, positions: count > 1 ? splitPiecePositions(range.min, range.max, count) : [] });
  }
  return finishedSplitFitPlan(points, axes);
}

/** The plan on a rectangular plate, or a round one's square: each direction on its own. */
function splitFitPlanOnSquare(points: ReadonlyArray<readonly [number, number, number]>, bed: SplitFitBed, margin: number, overhang: number): SplitFitPlan | null {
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
  return finishedSplitFitPlan(points, axes);
}

function finishedSplitFitPlan(points: ReadonlyArray<readonly [number, number, number]>, axes: SplitFitAxisPlan[]): SplitFitPlan {
  const total = axes.reduce((product, entry) => product * entry.count, 1);
  if (total > MAX_SPLIT_FIT_PIECES) return { status: "tooMany", total };
  const planes = axes.flatMap((entry) => entry.positions
    .map((position) => modelSplitPlane(points, entry.axis, position))
    .filter((plane): plane is ModelSplitPlane => plane !== null));
  const size = (axis: AlignAxis) => {
    const entry = axes.find((each) => each.axis === axis);
    if (!entry) return 0;
    // Spread evenly, unless a plane was moved clear of a stretch (splitFitPositionsClearOf): then the longest piece.
    const ends = [entry.min, ...entry.positions, entry.max];
    return Math.max(...ends.slice(1).map((end, index) => end - ends[index]));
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
 * The Split session after a change of mode: Fit printer places its planes itself and By colour has none, and both hide
 * Pick face, so a pick still waiting for a face ends, or a click on the model would still turn a plane that is not shown
 * and Escape would end it.
 */
export function splitSessionWithMode<Session extends { mode: string; picking: boolean; error: string | null }>(session: Session, mode: Session["mode"]): Session {
  return { ...session, mode, error: null, picking: mode === "fit" || mode === "colors" ? false : session.picking };
}

/**
 * How many pieces Fit printer makes of these points: 1 when they fit the plate whole, as they lie or turned; null when
 * it finds no plan (no room left by the margin and the connector, or more pieces than it cuts at once). The picture
 * frame's panel says this before Split is opened.
 */
export function splitFitPieceCount(points: ReadonlyArray<readonly [number, number, number]>, bed: SplitFitBed, margin: number, overhang: number): number | null {
  // Keeping clear of a stretch moves the planes only, never adds a piece: the count is the same without it.
  const plan = splitFitPlan(points, bed, margin, overhang);
  return plan?.status === "ready" ? plan.total : plan?.status === "fits" ? 1 : null;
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
 * to spare), and no taller than the build height. On a round plate the smallest circle round its footprint, `across`
 * (splitFitPieceAcross), must fit the diameter; without it, the footprint's diagonal, which asks too much of a round piece.
 */
export function splitFitPieceFits(size: SplitFitPieceSize, bed: SplitFitBed, across?: number) {
  if (bed.height > 0 && size.height > bed.height + MEASURE_TOLERANCE) return false;
  if (bed.round) return (across ?? Math.hypot(size.width, size.depth)) <= Math.min(bed.width, bed.depth) + MEASURE_TOLERANCE;
  const lies = size.width <= bed.width + MEASURE_TOLERANCE && size.depth <= bed.depth + MEASURE_TOLERANCE;
  const turned = size.width <= bed.depth + MEASURE_TOLERANCE && size.depth <= bed.width + MEASURE_TOLERANCE;
  return lies || turned;
}

/** How wide a piece's footprint is on a round plate: the diameter of the smallest circle round its points in X and Y (the scene's x and z), in mm. */
export function splitFitPieceAcross(vertices: ReadonlyArray<readonly [number, number, number]>) {
  return enclosingCircleDiameter(vertices);
}

type FlatPoint = readonly [number, number];

/** The points' outline in x and z (the scene's ground), counter-clockwise, without the points inside it (monotone chain). */
function groundHull(points: ReadonlyArray<readonly [number, number, number]>): FlatPoint[] {
  const flat = points.map((point): FlatPoint => [point[0], point[2]]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (flat.length < 3) return flat;
  const cross = (o: FlatPoint, a: FlatPoint, b: FlatPoint) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower: FlatPoint[] = [];
  for (const point of flat) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], point) <= 0) lower.pop();
    lower.push(point);
  }
  const upper: FlatPoint[] = [];
  for (let index = flat.length - 1; index >= 0; index -= 1) {
    const point = flat[index];
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], point) <= 0) upper.pop();
    upper.push(point);
  }
  return [...lower.slice(0, -1), ...upper.slice(0, -1)];
}

type Circle = { x: number; z: number; r: number };

function circleOfTwo(a: FlatPoint, b: FlatPoint): Circle {
  return { x: (a[0] + b[0]) / 2, z: (a[1] + b[1]) / 2, r: Math.hypot(a[0] - b[0], a[1] - b[1]) / 2 };
}

/** The circle through three points, or the widest of the pairs' circles when they lie on a line. */
function circleOfThree(a: FlatPoint, b: FlatPoint, c: FlatPoint): Circle {
  const d = 2 * (a[0] * (b[1] - c[1]) + b[0] * (c[1] - a[1]) + c[0] * (a[1] - b[1]));
  if (Math.abs(d) < 1e-12) {
    return [circleOfTwo(a, b), circleOfTwo(a, c), circleOfTwo(b, c)].reduce((wide, next) => (next.r > wide.r ? next : wide));
  }
  const [sa, sb, sc] = [a[0] * a[0] + a[1] * a[1], b[0] * b[0] + b[1] * b[1], c[0] * c[0] + c[1] * c[1]];
  const x = (sa * (b[1] - c[1]) + sb * (c[1] - a[1]) + sc * (a[1] - b[1])) / d;
  const z = (sa * (c[0] - b[0]) + sb * (a[0] - c[0]) + sc * (b[0] - a[0])) / d;
  return { x, z, r: Math.hypot(a[0] - x, a[1] - z) };
}

const enclosingDiameterCache = new WeakMap<ReadonlyArray<readonly [number, number, number]>, number>();

/**
 * The diameter of the smallest circle round the points in x and z (Welzl, iterative), on their outline only. The outline
 * is taken in a shuffled order of a fixed seed, so the time stays near linear and the same points give the same answer.
 */
function enclosingCircleDiameter(points: ReadonlyArray<readonly [number, number, number]>) {
  const cached = enclosingDiameterCache.get(points);
  if (cached !== undefined) return cached;
  const hull = groundHull(points);
  if (hull.length === 0) {
    enclosingDiameterCache.set(points, 0);
    return 0;
  }
  let seed = 0x2545f491;
  for (let index = hull.length - 1; index > 0; index -= 1) {
    seed = (Math.imul(seed, 1103515245) + 12345) >>> 0;
    const other = seed % (index + 1);
    [hull[index], hull[other]] = [hull[other], hull[index]];
  }
  const slack = 1e-9;
  const inside = (circle: Circle, point: FlatPoint) => Math.hypot(point[0] - circle.x, point[1] - circle.z) <= circle.r * (1 + 1e-12) + slack;
  let circle: Circle = { x: hull[0][0], z: hull[0][1], r: 0 };
  for (let i = 1; i < hull.length; i += 1) {
    if (inside(circle, hull[i])) continue;
    circle = { x: hull[i][0], z: hull[i][1], r: 0 };
    for (let j = 0; j < i; j += 1) {
      if (inside(circle, hull[j])) continue;
      circle = circleOfTwo(hull[i], hull[j]);
      for (let k = 0; k < j; k += 1) {
        if (!inside(circle, hull[k])) circle = circleOfThree(hull[i], hull[j], hull[k]);
      }
    }
  }
  const diameter = 2 * circle.r;
  enclosingDiameterCache.set(points, diameter);
  return diameter;
}
