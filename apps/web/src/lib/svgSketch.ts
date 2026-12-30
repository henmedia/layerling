import * as THREE from "three";
import {
  analyzeTriangleSoup,
  parseSvgForImport,
  SVG_TOUCH_CLOSING,
  SVG_TOUCH_CLOSING_LARGER,
  svgHasVisibleText,
  svgProfilePaths,
  svgSketchPaths,
} from "@/lib/svgImport";
import { physicalSvgFactor, scaleSvgText } from "@/lib/svgScale";
import { cadSketchRegions, finelySampledPath } from "@/lib/sketchCadProfile";
import { freeManifold, noteManifoldFault } from "@/lib/manifoldHandle";
import type { ManifoldToplevel } from "manifold-3d";
import type { SketchPoint, SketchProfile, SketchSegment, WorkplaneShape } from "@/types/layerling";

/*
 * An SVG as a sketch (#197): its outlines become sketch lines and Bézier curves, so the body is an
 * exact extrusion with a fill that can be changed afterwards - an area, a stroke outside or inside
 * its lines, a silhouette - and its points can be edited in sketch mode. Quadratic curves and arcs
 * become cubic curves; an arc is cut into quarters at most, which keeps it within a hair of the
 * true ellipse. Too many pieces, or a curve of a kind the loader does not draw, and the import
 * keeps the mesh.
 */
export const MAX_SVG_SKETCH_SEGMENTS = 10000;

type SvgPoint = { x: number; y: number };
type SvgPiece = { start: SvgPoint; c1?: SvgPoint; c2?: SvgPoint; end: SvgPoint };

/** An arc or ellipse as cubic curves of a quarter turn at most. */
export function ellipsePieces(curve: THREE.EllipseCurve): SvgPiece[] {
  // The sweep exactly as EllipseCurve.getPoint works it out.
  const twoPi = Math.PI * 2;
  let delta = curve.aEndAngle - curve.aStartAngle;
  // Angles that are no number, or so large that taking a turn off changes nothing, never left the loops below (Antigravity
  // round 32). Beyond a few turns the remainder is taken at once, exactly; up to there the loops run as EllipseCurve's.
  if (!Number.isFinite(delta)) return [];
  const fullTurn = Math.abs(delta) >= twoPi - 1e-12;
  const samePoints = Math.abs(delta) < Number.EPSILON;
  if (Math.abs(delta) > 4 * twoPi) delta %= twoPi;
  while (delta < 0) delta += twoPi;
  while (delta > twoPi) delta -= twoPi;
  if (delta < (fullTurn ? 1e-12 : Number.EPSILON)) delta = samePoints ? 0 : twoPi;
  if (curve.aClockwise && !samePoints) delta = (delta === twoPi || (fullTurn && twoPi - delta < 1e-12)) ? -twoPi : delta - twoPi;
  if (Math.abs(delta) < 1e-12) return [];
  const cos = Math.cos(curve.aRotation);
  const sin = Math.sin(curve.aRotation);
  const turn = (x: number, y: number) => ({ x: x * cos - y * sin, y: x * sin + y * cos });
  const at = (angle: number) => {
    const offset = turn(curve.xRadius * Math.cos(angle), curve.yRadius * Math.sin(angle));
    return { x: curve.aX + offset.x, y: curve.aY + offset.y };
  };
  const tangent = (angle: number) => turn(-curve.xRadius * Math.sin(angle), curve.yRadius * Math.cos(angle));
  const count = Math.max(1, Math.ceil(Math.abs(delta) / (Math.PI / 2) - 1e-9));
  const step = delta / count;
  const handle = (4 / 3) * Math.tan(step / 4);
  const pieces: SvgPiece[] = [];
  for (let index = 0; index < count; index += 1) {
    const from = curve.aStartAngle + step * index;
    const to = from + step;
    const start = at(from);
    const end = at(to);
    const startTangent = tangent(from);
    const endTangent = tangent(to);
    pieces.push({
      start,
      c1: { x: start.x + handle * startTangent.x, y: start.y + handle * startTangent.y },
      c2: { x: end.x - handle * endTangent.x, y: end.y - handle * endTangent.y },
      end,
    });
  }
  return pieces;
}

function curvePieces(curve: THREE.Curve<THREE.Vector2>): SvgPiece[] | null {
  const point = (vector: THREE.Vector2) => ({ x: vector.x, y: vector.y });
  if (curve instanceof THREE.LineCurve) return [{ start: point(curve.v1), end: point(curve.v2) }];
  if (curve instanceof THREE.CubicBezierCurve) {
    return [{ start: point(curve.v0), c1: point(curve.v1), c2: point(curve.v2), end: point(curve.v3) }];
  }
  if (curve instanceof THREE.QuadraticBezierCurve) {
    const { v0, v1, v2 } = curve;
    return [{
      start: point(v0),
      c1: { x: v0.x + (2 / 3) * (v1.x - v0.x), y: v0.y + (2 / 3) * (v1.y - v0.y) },
      c2: { x: v2.x + (2 / 3) * (v1.x - v2.x), y: v2.y + (2 / 3) * (v1.y - v2.y) },
      end: point(v2),
    }];
  }
  if (curve instanceof THREE.EllipseCurve) return ellipsePieces(curve);
  return null;
}

const distance = (a: SvgPoint, b: SvgPoint) => Math.hypot(a.x - b.x, a.y - b.y);

/** A piece cut in two at its middle. */
export function splitPiece(piece: SvgPiece): [SvgPiece, SvgPiece] {
  return splitPieceAt(piece, 0.5);
}

/** A piece cut in two at `share` of its parameter; both together are the piece itself. */
function splitPieceAt(piece: SvgPiece, share: number): [SvgPiece, SvgPiece] {
  const mid = (a: SvgPoint, b: SvgPoint) => ({ x: a.x + (b.x - a.x) * share, y: a.y + (b.y - a.y) * share });
  if (!piece.c1 || !piece.c2) {
    const centre = mid(piece.start, piece.end);
    return [{ start: piece.start, end: centre }, { start: centre, end: piece.end }];
  }
  // de Casteljau.
  const a = mid(piece.start, piece.c1);
  const b = mid(piece.c1, piece.c2);
  const c = mid(piece.c2, piece.end);
  const d = mid(a, b);
  const e = mid(b, c);
  const centre = mid(d, e);
  return [{ start: piece.start, c1: a, c2: d, end: centre }, { start: centre, c1: e, c2: c, end: piece.end }];
}

/** One closed ring of pieces from a sub-path, closed with a line where the drawing left it open; null when a curve cannot be read. */
function subPathRing(path: THREE.Path, tolerance: number): SvgPiece[] | null {
  const pieces: SvgPiece[] = [];
  for (const curve of path.curves) {
    const converted = curvePieces(curve as THREE.Curve<THREE.Vector2>);
    if (!converted) return null;
    for (const piece of converted) {
      const curved = Boolean(piece.c1 && piece.c2)
        && distance(piece.c1!, piece.start) + distance(piece.c2!, piece.end) > tolerance;
      if (distance(piece.start, piece.end) <= tolerance && !curved) continue;
      const previous = pieces[pieces.length - 1];
      if (previous && distance(piece.start, previous.end) > tolerance) pieces.push({ start: previous.end, end: piece.start });
      if (previous) piece.start = pieces[pieces.length - 1].end;
      pieces.push(piece);
    }
  }
  if (!pieces.length) return [];
  const first = pieces[0];
  const last = pieces[pieces.length - 1];
  // Inkscape ends an outline of arcs a hair short of its start: the hair closes onto the start.
  if (distance(last.end, first.start) <= tolerance * 1000) last.end = first.start;
  else pieces.push({ start: last.end, end: first.start });
  // A sketch outline needs three steps to count as closed: halve the longest piece until it has them.
  while (pieces.length < 3) {
    let longest = 0;
    pieces.forEach((piece, index) => {
      if (distance(piece.start, piece.end) > distance(pieces[longest].start, pieces[longest].end)) longest = index;
    });
    pieces.splice(longest, 1, ...splitPiece(pieces[longest]));
  }
  return pieces;
}

/**
 * Below this many degrees, two pieces of an outline meeting at a curve are taken as running smoothly
 * on (#996). A tracer such as VTracer joins its curves with kinks of up to 10 degrees where the
 * picture runs on smoothly, and puts its real corners well above that (17 degrees and more in the
 * file of #996). The kernel cannot chamfer or fillet along such a kink: too small for a corner, too
 * large for a smooth run, it fails every edge treatment along the whole outline.
 */
const SMOOTH_JOIN_DEGREES = 12;

/**
 * A ring with its near-smooth joins made smooth: where a curve meets another piece at a kink below
 * {@link SMOOTH_JOIN_DEGREES}, its handle turns onto the line through the join (the line's own
 * direction, or between both curves' handles), keeping its length. Straight lines and real corners
 * stay as drawn.
 */
function smoothedRing(ring: SvgPiece[]): SvgPiece[] {
  const limit = Math.cos((SMOOTH_JOIN_DEGREES * Math.PI) / 180);
  const unit = (from: SvgPoint, to: SvgPoint) => {
    const length = distance(from, to);
    return length > 0 ? { x: (to.x - from.x) / length, y: (to.y - from.y) / length, length } : null;
  };
  return ring.map((piece, index) => {
    const next = ring[(index + 1) % ring.length];
    const join = piece.end;
    // How the piece arrives at the join and how the next one leaves it; a curve's handle can turn, a line cannot.
    const arriving = piece.c2 ? unit(piece.c2, join) : unit(piece.start, join);
    const leaving = next.c1 ? unit(join, next.c1) : unit(join, next.end);
    if (!arriving || !leaving || (!piece.c2 && !next.c1)) return piece;
    const cos = arriving.x * leaving.x + arriving.y * leaving.y;
    if (cos < limit || cos > 1 - 1e-15) return piece;
    const along = !piece.c2 ? arriving : !next.c1 ? leaving : unit({ x: 0, y: 0 }, { x: arriving.x + leaving.x, y: arriving.y + leaving.y });
    if (!along) return piece;
    if (piece.c2) piece.c2 = { x: join.x - along.x * arriving.length, y: join.y - along.y * arriving.length };
    if (next.c1) next.c1 = { x: join.x + along.x * leaving.length, y: join.y + along.y * leaving.length };
    return piece;
  });
}

/**
 * The SVG's visible outlines as a sketch, read as the top view shows the plate: x across, the
 * drawing's y down the page running to the front (+z), centred on the middle of its outline - so a
 * letter reads right from above. Null when the drawing cannot become a sketch, so the import keeps
 * the mesh. `asDrawn`: its near-smooth joins stay kinks (see sketchProfileFromSvgPaths).
 */
export function sketchProfileFromSvg(source: string, asDrawn = false): SketchProfile | null {
  return sketchProfileFromSvgPaths(svgProfilePaths(parseSvgForImport(source).paths), asDrawn);
}

/**
 * The sketch of some of a drawing's profile paths, as {@link sketchProfileFromSvg} reads them: one colour of it, say (#818).
 * `asDrawn` leaves the near-smooth joins alone. Turning the long handle of a wide curve, a hull running from its straight
 * side into the bow, moves the outline by millimetres; the body is then refused, and as drawn it is right (Discussion #3164).
 */
export function sketchProfileFromSvgPaths(profilePaths: readonly THREE.ShapePath[], asDrawn = false): SketchProfile | null {
  let extent = 1;
  profilePaths.forEach((path) => path.subPaths.forEach((subPath) => subPath.curves.forEach((curve) => {
    const point = (curve as THREE.Curve<THREE.Vector2>).getPoint(0);
    extent = Math.max(extent, Math.abs(point.x), Math.abs(point.y));
  })));
  const tolerance = extent * 1e-9;
  const rings: SvgPiece[][] = [];
  let total = 0;
  for (const path of profilePaths) {
    for (const subPath of path.subPaths) {
      const ring = subPathRing(subPath, tolerance);
      if (ring === null) return null;
      if (ring.length < 3) continue;
      total += ring.length;
      if (total > MAX_SVG_SKETCH_SEGMENTS) return null;
      rings.push(asDrawn ? ring : smoothedRing(ring));
    }
  }
  if (!rings.length) return null;
  let minX = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  for (const ring of rings) {
    for (const piece of ring) {
      for (const point of [piece.start, piece.end, piece.c1, piece.c2]) {
        if (!point) continue;
        if (!Number.isFinite(point.x) || !Number.isFinite(point.y)) return null;
      }
      for (const { x, y } of [piece.start, piece.end]) {
        minX = Math.min(minX, x);
        maxX = Math.max(maxX, x);
        minY = Math.min(minY, y);
        maxY = Math.max(maxY, y);
      }
    }
  }
  if (![minX, maxX, minY, maxY].every(Number.isFinite)) return null;
  const centreX = (minX + maxX) / 2;
  const centreY = (minY + maxY) / 2;
  return sketchFromPieceRings(rings, ({ x, y }) => ({ x: x - centreX, z: y - centreY }));
}

/** A run of an outline: a straight line from start to end, or a cubic curve with its two handles. */
export type SketchPiece = SvgPiece;

/** Closed rings of pieces as sketch points and lines, each piece's handles kept apart as drawn, `place` putting a point into the sketch. */
export function sketchFromPieceRings(
  rings: readonly SketchPiece[][],
  place: (point: SvgPoint) => { x: number; z: number },
  prefix = "svg",
): SketchProfile {
  const points: SketchPoint[] = [];
  const segments: SketchSegment[] = [];
  rings.forEach((ring, ringIndex) => {
    const ids = ring.map((_, index) => `${prefix}-${ringIndex}-${index}`);
    const ringPoints: SketchPoint[] = ring.map((piece, index) => ({ id: ids[index], ...place(piece.start) }));
    ring.forEach((piece, index) => {
      const next = (index + 1) % ring.length;
      const curved = Boolean(piece.c1 && piece.c2);
      if (curved) {
        ringPoints[index].handleOut = place(piece.c1!);
        ringPoints[next].handleIn = place(piece.c2!);
      }
      segments.push({ id: `${prefix}-${ringIndex}-s${index}`, startId: ids[index], endId: ids[next], kind: curved ? "bezier" : "line" });
    });
    // Each handle moves on its own, as drawn: the outline stays the drawing's (an SVG's with its near-smooth joins made smooth).
    ringPoints.forEach((point) => {
      if (point.handleIn || point.handleOut) point.mode = "split";
    });
    points.push(...ringPoints);
  });
  return { points, segments };
}

/** Pieces shorter than this (in mm) are dropped when importing an SVG into the sketch editor (Discussion #2650). */
const MIN_SKETCH_SVG_PIECE_MM = 0.01;

export type SvgSketchImportErrorCode = "invalid" | "empty" | "text-only" | "too-complex";

export class SvgSketchImportError extends Error {
  readonly code: SvgSketchImportErrorCode;
  readonly limit?: number;

  constructor(code: SvgSketchImportErrorCode, message: string, limit?: number) {
    super(message);
    this.name = "SvgSketchImportError";
    this.code = code;
    this.limit = limit;
  }
}

function pieceSpan(piece: SvgPiece): number {
  const chord = distance(piece.start, piece.end);
  if (!piece.c1 || !piece.c2) return chord;
  const poly = distance(piece.start, piece.c1) + distance(piece.c1, piece.c2) + distance(piece.c2, piece.end);
  return Math.max(chord, poly);
}

/** How far turning one handle at a near-smooth join may move the outline in the sketch editor, in mm. */
const SMOOTH_JOIN_SHIFT_MM = 0.05;

/**
 * Smooths near-smooth joins along a closed ring or an open chain (never wrapping an open chain's ends), and stays with
 * the drawing: turning a whole long handle moves the outline by millimetres, so such a curve is cut a little way from
 * the join, exactly on itself, and only the short handle there turns. With no segments left for the cut (`extraBudget`)
 * the handle stays as drawn.
 */
function smoothedChain(chain: SvgPiece[], closed: boolean, extraBudget = Number.POSITIVE_INFINITY): SvgPiece[] {
  if (chain.length < 2) return chain;
  const limit = Math.cos((SMOOTH_JOIN_DEGREES * Math.PI) / 180);
  const unit = (from: SvgPoint, to: SvgPoint) => {
    const length = distance(from, to);
    return length > 0 ? { x: (to.x - from.x) / length, y: (to.y - from.y) / length, length } : null;
  };
  // Where each piece's handles turn to at its ends, all read from the drawing before anything is cut.
  const turns = chain.map((): { start?: { x: number; y: number; length: number }; end?: { x: number; y: number; length: number } } => ({}));
  // A handle of length l turned by the chord c between both directions moves its end by l * c, and the curve by 4/9 of that at most.
  // One only a little too long turns whole: cutting it would leave a sliver of a piece.
  const kept = (length: number, from: SvgPoint, to: SvgPoint) => {
    const allowed = (SMOOTH_JOIN_SHIFT_MM * 9) / 4 / Math.max(1e-12, distance(from, to));
    return allowed > length * 0.9 ? length : allowed;
  };
  for (let index = 0; index < (closed ? chain.length : chain.length - 1); index += 1) {
    const following = (index + 1) % chain.length;
    const piece = chain[index];
    const next = chain[following];
    const join = piece.end;
    const arriving = piece.c2 ? unit(piece.c2, join) : unit(piece.start, join);
    const leaving = next.c1 ? unit(join, next.c1) : unit(join, next.end);
    if (!arriving || !leaving || (!piece.c2 && !next.c1)) continue;
    const cos = arriving.x * leaving.x + arriving.y * leaving.y;
    if (cos < limit || cos > 1 - 1e-15) continue;
    const along = !piece.c2 ? arriving : !next.c1 ? leaving : unit({ x: 0, y: 0 }, { x: arriving.x + leaving.x, y: arriving.y + leaving.y });
    if (!along) continue;
    if (piece.c2) turns[index].end = { x: along.x, y: along.y, length: kept(arriving.length, arriving, along) };
    if (next.c1) turns[following].start = { x: along.x, y: along.y, length: kept(leaving.length, leaving, along) };
  }
  let remainingBudget = extraBudget;
  return chain.flatMap((piece, index) => {
    const { start, end } = turns[index];
    const pieces = [piece];
    if (start) {
      const startHandle = distance(piece.start, pieces[0].c1!);
      const share = startHandle > 0 ? start.length / startHandle : 1;
      let canTurn = share > 0.9;
      if (!canTurn && remainingBudget > 0) {
        const split = splitPieceAt(pieces[0], share);
        if (pieceSpan(split[0]) >= MIN_SKETCH_SVG_PIECE_MM && pieceSpan(split[1]) >= MIN_SKETCH_SVG_PIECE_MM) {
          pieces.splice(0, 1, ...split);
          remainingBudget -= 1;
          canTurn = true;
        }
      }
      if (canTurn) {
        const length = distance(piece.start, pieces[0].c1!);
        pieces[0].c1 = { x: piece.start.x + start.x * length, y: piece.start.y + start.y * length };
      }
    }
    if (end) {
      const last = pieces.length - 1;
      const tailHandle = distance(pieces[last].c2!, piece.end);
      const share = tailHandle > 0 ? end.length / tailHandle : 1;
      let canTurn = share > 0.9;
      if (!canTurn && remainingBudget > 0) {
        const split = splitPieceAt(pieces[last], 1 - share);
        if (pieceSpan(split[0]) >= MIN_SKETCH_SVG_PIECE_MM && pieceSpan(split[1]) >= MIN_SKETCH_SVG_PIECE_MM) {
          pieces.splice(last, 1, ...split);
          remainingBudget -= 1;
          canTurn = true;
        }
      }
      if (canTurn) {
        const cut = pieces[pieces.length - 1];
        const length = distance(cut.c2!, piece.end);
        cut.c2 = { x: piece.end.x - end.x * length, y: piece.end.y - end.y * length };
      }
    }
    return pieces;
  });
}

/** One closed ring or open chain from a sub-path, dropping sub-0.01 mm pieces and merging near-coincident ends. */
function subPathChain(path: THREE.Path, closed: boolean, tolerance: number): SvgPiece[] | null {
  const mergeTolerance = Math.max(MIN_SKETCH_SVG_PIECE_MM, tolerance * 1000);
  const pieces: SvgPiece[] = [];
  for (const curve of path.curves) {
    const converted = curvePieces(curve as THREE.Curve<THREE.Vector2>);
    if (!converted) return null;
    for (const raw of converted) {
      if (pieceSpan(raw) < MIN_SKETCH_SVG_PIECE_MM) continue;
      const piece: SvgPiece = {
        start: { ...raw.start },
        end: { ...raw.end },
        ...(raw.c1 && raw.c2 ? { c1: { ...raw.c1 }, c2: { ...raw.c2 } } : {}),
      };
      const previous = pieces[pieces.length - 1];
      if (previous) {
        const gap = distance(piece.start, previous.end);
        if (gap <= mergeTolerance) {
          const dx = previous.end.x - piece.start.x;
          const dy = previous.end.y - piece.start.y;
          piece.start = { ...previous.end };
          if (piece.c1) piece.c1 = { x: piece.c1.x + dx, y: piece.c1.y + dy };
        } else {
          pieces.push({ start: { ...previous.end }, end: { ...piece.start } });
        }
      }
      if (pieceSpan(piece) < MIN_SKETCH_SVG_PIECE_MM) continue;
      pieces.push(piece);
    }
  }
  if (!pieces.length) return [];
  if (closed) {
    const first = pieces[0];
    const last = pieces[pieces.length - 1];
    const closeGap = distance(last.end, first.start);
    if (closeGap <= mergeTolerance) {
      const dx = first.start.x - last.end.x;
      const dy = first.start.y - last.end.y;
      last.end = { ...first.start };
      if (last.c2) last.c2 = { x: last.c2.x + dx, y: last.c2.y + dy };
    } else {
      pieces.push({ start: { ...last.end }, end: { ...first.start } });
    }
    while (pieces.length < 3) {
      let longest = 0;
      pieces.forEach((piece, index) => {
        if (distance(piece.start, piece.end) > distance(pieces[longest].start, pieces[longest].end)) longest = index;
      });
      pieces.splice(longest, 1, ...splitPiece(pieces[longest]));
    }
  }
  return pieces;
}

/**
 * Imports an SVG into the sketch editor (Discussion #2650): supports both closed outlines and open
 * strokes (e.g. a sweep path), keeps the same mm sizing convention as the 3D SVG import, drops
 * zero-length / sub-0.01 mm pieces, merges near-coincident consecutive endpoints into one connected
 * chain, and optionally marks every imported segment as a construction line. A filled path without a
 * closing command is closed, as browsers show it; as construction lines, which fill nothing, it stays
 * the open path it is drawn as.
 */
export function sketchImportFromSvg(
  source: string,
  options: {
    construction?: boolean;
    makeId?: (prefix: string) => string;
    center?: { x: number; z: number };
  } = {},
): { points: SketchPoint[]; segments: SketchSegment[] } {
  let parsed: ReturnType<typeof parseSvgForImport>;
  try {
    // A file that states its page size in mm, cm, in or pt comes in at that size (#2694), as in the 3D import.
    const physical = physicalSvgFactor(source);
    parsed = parseSvgForImport(physical ? scaleSvgText(source, physical, true) : source);
  } catch (error) {
    const message = error instanceof Error ? error.message : "SVG is not valid XML";
    if (/too (?:many|complex|large)/i.test(message)) {
      throw new SvgSketchImportError("too-complex", message, MAX_SVG_SKETCH_SEGMENTS);
    }
    throw new SvgSketchImportError("invalid", message);
  }

  const subPaths = svgSketchPaths(parsed.paths, { closeFilled: !options.construction });
  if (!subPaths.length) {
    if (svgHasVisibleText(parsed.xml)) {
      throw new SvgSketchImportError("text-only", "SVG contains only text. Convert the text to paths before importing");
    }
    throw new SvgSketchImportError("empty", "SVG has no drawable paths");
  }

  let extent = 1;
  subPaths.forEach(({ subPath }) => subPath.curves.forEach((curve) => {
    const point = (curve as THREE.Curve<THREE.Vector2>).getPoint(0);
    extent = Math.max(extent, Math.abs(point.x), Math.abs(point.y));
  }));
  const tolerance = extent * 1e-9;

  const rawChains: Array<{ chain: SvgPiece[]; closed: boolean }> = [];
  let totalSegments = 0;
  for (const { subPath, closed } of subPaths) {
    const chain = subPathChain(subPath, closed, tolerance);
    if (!chain || !chain.length) continue;
    totalSegments += chain.length;
    if (totalSegments > MAX_SVG_SKETCH_SEGMENTS) {
      throw new SvgSketchImportError(
        "too-complex",
        `SVG has too many segments (maximum ${MAX_SVG_SKETCH_SEGMENTS})`,
        MAX_SVG_SKETCH_SEGMENTS,
      );
    }
    rawChains.push({ chain, closed });
  }
  let extraBudget = MAX_SVG_SKETCH_SEGMENTS - totalSegments;
  const chains = rawChains.map(({ chain, closed }) => {
    const pieces = smoothedChain(chain, closed, extraBudget);
    extraBudget -= pieces.length - chain.length;
    return { pieces, closed };
  });
  if (!chains.length) {
    throw new SvgSketchImportError("empty", "SVG has no drawable paths");
  }

  let minX = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  for (const { pieces } of chains) {
    for (const piece of pieces) {
      for (const point of [piece.start, piece.end, piece.c1, piece.c2]) {
        if (!point) continue;
        if (!Number.isFinite(point.x) || !Number.isFinite(point.y)) {
          throw new SvgSketchImportError("invalid", "SVG contains non-finite coordinates");
        }
      }
      for (const { x, y } of [piece.start, piece.end]) {
        minX = Math.min(minX, x);
        maxX = Math.max(maxX, x);
        minY = Math.min(minY, y);
        maxY = Math.max(maxY, y);
      }
    }
  }
  const width = maxX - minX;
  const depth = maxY - minY;
  if (![minX, maxX, minY, maxY, width, depth].every(Number.isFinite)) {
    throw new SvgSketchImportError("invalid", "SVG contains non-finite coordinates");
  }
  const centreX = minX / 2 + maxX / 2;
  const centreY = minY / 2 + maxY / 2;
  const target = options.center ?? { x: 0, z: 0 };
  const place = ({ x, y }: SvgPoint) => {
    const px = x - centreX + target.x;
    const pz = y - centreY + target.z;
    if (!Number.isFinite(px) || !Number.isFinite(pz)) {
      throw new SvgSketchImportError("invalid", "SVG contains non-finite coordinates");
    }
    return { x: px, z: pz };
  };
  const construction = Boolean(options.construction);
  const points: SketchPoint[] = [];
  const segments: SketchSegment[] = [];

  chains.forEach(({ pieces, closed }, chainIndex) => {
    const makePointId = (index: number) => options.makeId ? options.makeId("sketch-point") : `svg-${chainIndex}-${index}`;
    const makeSegmentId = (index: number) => options.makeId ? options.makeId("sketch-segment") : `svg-${chainIndex}-s${index}`;
    const chainPoints: SketchPoint[] = pieces.map((piece, index) => ({
      id: makePointId(index),
      ...place(piece.start),
      mode: "corner",
    }));
    if (!closed) {
      chainPoints.push({
        id: makePointId(pieces.length),
        ...place(pieces[pieces.length - 1].end),
        mode: "corner",
      });
    }
    pieces.forEach((piece, index) => {
      const nextIndex = closed ? (index + 1) % pieces.length : index + 1;
      const curved = Boolean(piece.c1 && piece.c2);
      if (curved) {
        chainPoints[index].handleOut = place(piece.c1!);
        chainPoints[nextIndex].handleIn = place(piece.c2!);
      }
      segments.push({
        id: makeSegmentId(index),
        startId: chainPoints[index].id,
        endId: chainPoints[nextIndex].id,
        kind: curved ? "bezier" : "line",
        ...(construction ? { construction: true } : {}),
      });
    });
    chainPoints.forEach((point) => {
      if (point.handleIn || point.handleOut) point.mode = "split";
    });
    points.push(...chainPoints);
  });

  return { points, segments };
}

/**
 * Whether the sketch body came out as the mesh import would have: the same footprint and area. `area` holds the body
 * to an area of its own instead of the mesh's: an untangled sketch's, which the mesh does not fill alike (Discussion #2210).
 * `overlap`: how much of the sketch's area lies in two of its bodies (svgBarOverlap); the mesh has it once.
 */
export function svgSketchMatchesMesh(sketch: WorkplaneShape, mesh: WorkplaneShape, area?: number, overlap = 0) {
  const sketchPositions = sketch.importedMesh?.positions;
  const meshPositions = mesh.importedMesh?.positions;
  if (!sketchPositions?.length || !meshPositions?.length) return false;
  if (!sameLength(sketch.width, mesh.width) || !sameLength(sketch.depth, mesh.depth)) return false;
  return sameArea(extrudedArea(sketchPositions, sketch.height) - overlap, area ?? extrudedArea(meshPositions, mesh.height));
}

const sameLength = (a: number, b: number) => Math.abs(a - b) <= Math.max(0.05, Math.max(a, b) * 0.01);
const sameArea = (a: number, b: number) => Math.abs(a - b) <= Math.max(b * 0.03, 0.01);

/**
 * Whether the mesh is smaller than the sketch body only by what its build trims off: to part outlines that touch in a
 * corner it shrinks the drawing by a hair and grows it back, and a tip that runs out thinner than that is gone - half a
 * millimetre of the bow of a ship's rib, enough for svgSketchMatchesMesh to refuse the sketch (Discussion #3164). The
 * sketch's own outline is trimmed the same way and held to the mesh, and the sketch body to its untrimmed outline.
 * Gives how far the middle of the whole outline lies from the middle of the trimmed one, for a drawing that keeps its
 * place; null when it is another body, or when the mesh went without a part that is trimmed away altogether, which the
 * import says.
 */
export function svgSketchTrimmedInMesh(runtime: ManifoldToplevel, profile: SketchProfile, sketch: WorkplaneShape, mesh: WorkplaneShape, overlap = 0): { x: number; z: number } | null {
  const sketchPositions = sketch.importedMesh?.positions;
  const meshPositions = mesh.importedMesh?.positions;
  if (!sketchPositions?.length || !meshPositions?.length) return null;
  const made: Array<InstanceType<ManifoldToplevel["CrossSection"]>> = [];
  const keep = <Section extends InstanceType<ManifoldToplevel["CrossSection"]>>(section: Section) => {
    made.push(section);
    return section;
  };
  try {
    const regions = cadSketchRegions(profile).map(({ outer, holes }) => keep(new runtime.CrossSection(
      [outer, ...holes].map((path) => finelySampledPath(path).map(({ x, z }) => [x, z] as [number, number])), "EvenOdd",
    )));
    if (!regions.length) return null;
    const whole = keep(runtime.CrossSection.union(regions));
    if (!sameArea(extrudedArea(sketchPositions, sketch.height) - overlap, whole.area())) return null;
    let parts: typeof made | null = null;
    const wholeBox = whole.bounds();
    const meshArea = extrudedArea(meshPositions, mesh.height);
    for (const trim of [SVG_TOUCH_CLOSING, ...SVG_TOUCH_CLOSING_LARGER]) {
      const trimmed = keep(keep(whole.offset(-trim, "Miter", 2, 0)).offset(trim, "Round", 2, 8));
      if (trimmed.isEmpty()) return null;
      // A part thinner than the trim is gone altogether; the mesh's build puts it back as drawn where it stands clear.
      parts ??= whole.decompose().map(keep);
      const lost = parts.filter((part) => keep(part.offset(-trim, "Miter", 2, 0)).isEmpty());
      const kept = lost.length ? keep(runtime.CrossSection.union([trimmed, ...lost])) : trimmed;
      if (lost.length && Math.abs(kept.area() - meshArea) >= Math.abs(trimmed.area() - meshArea)) return null;
      const box = kept.bounds();
      if (!sameLength(box.max[0] - box.min[0], mesh.width) || !sameLength(box.max[1] - box.min[1], mesh.depth) || !sameArea(kept.area(), meshArea)) continue;
      const middle = (bounds: typeof box, axis: 0 | 1) => (bounds.min[axis] + bounds.max[axis]) / 2;
      return { x: middle(wholeBox, 0) - middle(box, 0), z: middle(wholeBox, 1) - middle(box, 1) };
    }
    return null;
  } catch (error) {
    noteManifoldFault(error);
    return null;
  } finally {
    made.forEach(freeManifold);
  }
}

function extrudedArea(positions: readonly number[], height: number) {
  return Math.abs(analyzeTriangleSoup(positions).volume) / Math.max(1e-9, height);
}

/**
 * Whether the sketch body has the outlines the mesh left out because they cross themselves in the middle: an untangled
 * sketch fills them, or cuts them out of the outline round them, and its area differs by what they enclose.
 */
export function svgSketchHasCrossingOutlines(sketch: WorkplaneShape, mesh: WorkplaneShape, crossingArea: number) {
  const sketchPositions = sketch.importedMesh?.positions;
  const meshPositions = mesh.importedMesh?.positions;
  if (!sketchPositions?.length || !meshPositions?.length) return false;
  return Math.abs(extrudedArea(sketchPositions, sketch.height) - extrudedArea(meshPositions, mesh.height)) > crossingArea / 2;
}

/**
 * How much area the bodies of a sketch have in common, where one lies across another as a bar over a U: the sketch body has
 * it in both, the mesh joins them. 0 for any other sketch - one whose outlines merely cross stays the mesh it always was.
 */
export function svgBarOverlap(runtime: ManifoldToplevel, profile: SketchProfile): number {
  const across: Array<{ inner: number; outer: number }> = [];
  const regions = cadSketchRegions(profile, across);
  if (across.length === 0) return 0;
  const sections: Array<InstanceType<ManifoldToplevel["CrossSection"]>> = [];
  try {
    for (const { outer, holes } of regions) {
      sections.push(new runtime.CrossSection([outer, ...holes].map((path) => finelySampledPath(path).map(({ x, z }) => [x, z] as [number, number])), "EvenOdd"));
    }
    const added = sections.reduce((sum, section) => sum + section.area(), 0);
    const joined = runtime.CrossSection.union(sections);
    sections.push(joined);
    return added - joined.area();
  } finally {
    sections.forEach(freeManifold);
  }
}

/** Whether the sketch body's mesh is closed. A body with gaps is refused by every cut and by the SVG export as "Not manifold" (#2045). */
export function svgSketchIsClosed(sketch: WorkplaneShape) {
  const positions = sketch.importedMesh?.positions;
  return Boolean(positions?.length) && analyzeTriangleSoup(positions!).boundaryEdges === 0;
}

/** A ring counts as a sliver when its mean width is below this share of half its length. */
const SLIVER_SHARE = 0.01;

/**
 * The sketch without its slivers, or null when it has none (#2045): a curve that runs out and almost the same way back,
 * left over from editing, is an outline the kernel cannot mesh. Only for a sketch that did not become a closed body.
 */
export function withoutSliverRings(profile: SketchProfile): SketchProfile | null {
  const byId = new Map(profile.points.map((point) => [point.id, point]));
  const ringOf = (id: string) => id.slice(0, id.lastIndexOf("-"));
  const rings = new Map<string, { area: number; length: number }>();
  const steps = 16;
  for (const segment of profile.segments) {
    const start = byId.get(segment.startId);
    const end = byId.get(segment.endId);
    if (!start || !end) return null;
    const ring = rings.get(ringOf(start.id)) ?? { area: 0, length: 0 };
    rings.set(ringOf(start.id), ring);
    const c1 = segment.kind === "bezier" && start.handleOut ? start.handleOut : start;
    const c2 = segment.kind === "bezier" && end.handleIn ? end.handleIn : end;
    let from = { x: start.x, z: start.z };
    for (let step = 1; step <= steps; step += 1) {
      const t = step / steps;
      const u = 1 - t;
      const mix = (a: number, b: number, c: number, d: number) => u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c + t * t * t * d;
      const to = { x: mix(start.x, c1.x, c2.x, end.x), z: mix(start.z, c1.z, c2.z, end.z) };
      ring.area += (from.x * to.z - to.x * from.z) / 2;
      ring.length += Math.hypot(to.x - from.x, to.z - from.z);
      from = to;
    }
  }
  const slivers = new Set([...rings].filter(([, { area, length }]) => Math.abs(area) * 4 < SLIVER_SHARE * length * length).map(([id]) => id));
  if (!slivers.size || slivers.size === rings.size) return null;
  return {
    ...profile,
    points: profile.points.filter((point) => !slivers.has(ringOf(point.id))),
    segments: profile.segments.filter((segment) => !slivers.has(ringOf(segment.startId))),
  };
}

/**
 * The sketch with outlines that cross one another untangled, and the area it fills, or null when there is nothing to do it
 * with (Discussion #2210). A traced picture can bring an outline that runs a hair across a hole in it, or two holes that
 * overlap: the kernel refuses such a sketch, and the import fell back to the mesh, without the fill settings and without
 * Make layers - and the mesh fills crossing outlines wrongly too, a whole ring as solid or hole, so a line drawing came in
 * with some of its gaps filled. The outlines are filled even-odd, as the drawing says, and read back as outlines that do not
 * cross. Only for a sketch of straight lines, as a traced picture is: curves would come back as lines.
 */
export function untangledSketchProfile(runtime: ManifoldToplevel, profile: SketchProfile): { profile: SketchProfile; area: number } | null {
  if (!profile.segments.length || profile.segments.some((segment) => (segment.kind ?? "line") !== "line")) return null;
  const byId = new Map(profile.points.map((point) => [point.id, point]));
  const next = new Map(profile.segments.map((segment) => [segment.startId, segment.endId]));
  const seen = new Set<string>();
  const loops: Array<Array<[number, number]>> = [];
  for (const segment of profile.segments) {
    if (seen.has(segment.startId)) continue;
    const loop: Array<[number, number]> = [];
    let id: string | undefined = segment.startId;
    while (id !== undefined && !seen.has(id)) {
      const point = byId.get(id);
      if (!point) return null;
      seen.add(id);
      loop.push([point.x, point.z]);
      id = next.get(id);
    }
    // An outline that does not run back to its start is no area to fill.
    if (id !== segment.startId) return null;
    if (loop.length >= 3) loops.push(loop);
  }
  if (!loops.length) return null;
  const section = new runtime.CrossSection(loops, "EvenOdd");
  try {
    const polygons = section.toPolygons().filter((polygon) => polygon.length >= 3);
    if (!polygons.length) return null;
    const rings = polygons.map((polygon) => polygon.map(([x, y], index) => {
      const [nx, ny] = polygon[(index + 1) % polygon.length];
      return { start: { x, y }, end: { x: nx, y: ny } };
    }));
    return { profile: { ...profile, ...sketchFromPieceRings(rings, ({ x, y }) => ({ x, z: y })) }, area: section.area() };
  } finally {
    freeManifold(section);
  }
}
