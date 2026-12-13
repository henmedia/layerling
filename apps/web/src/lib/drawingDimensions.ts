/**
 * Dimensions picked by hand on the views of a 2D drawing (forum, Lofo 628562): the corners and bores a click
 * snaps to, the straight edges a click measures, and the lines, arrows and numbers a dimension is drawn with.
 * The window that picks them and the sheet both draw a dimension with drawingDimensionPrimitives, so the
 * preview shows exactly what the PDF and SVG get.
 *
 * Two frames are used. A view's own frame is the projection's: mm from the middle of the view's overall size,
 * y down, as the sheet draws. A stored dimension (DrawingDimension, drawingInfo.ts) is in the bore table's
 * frame: mm from the lower-left corner of the view's overall size, y up, so it reads like the table.
 */
import type { DrawingDimension } from "@/lib/drawingInfo";
import type { DrawingPoint, DrawingProjection } from "@/lib/drawingProjection";

export type DimensionStroke = { kind: "line"; a: DrawingPoint; b: DrawingPoint; width: number; dash?: number[] };
export type DimensionLabel = { kind: "text"; at: DrawingPoint; text: string; size: number; anchor?: "middle" };
export type DimensionPrimitive = DimensionStroke | DimensionLabel;

/** What a view gives the dimensions: its projection and its round bores (centre in the view's own frame). */
export type DimensionView = { id: "F" | "T" | "R"; projection: DrawingProjection; holes: ReadonlyArray<{ center: DrawingPoint; diameter: number }> };

/** A straight edge of a view, corner to corner, in the stored frame; a click on it measures its length. */
export type DrawingSnapEdge = { a: DrawingPoint; b: DrawingPoint; hidden: boolean };
/** What a click on a view snaps to, in the stored frame: corners and edge ends, bore centres, straight edges. */
export type DrawingSnapTargets = { points: DrawingPoint[]; bores: Array<{ center: DrawingPoint; diameter: number }>; edges: DrawingSnapEdge[] };

/** A dimension that still fits its view: its points snapped onto the view, and what it measures in mm. */
export type ResolvedDrawingDimension = DrawingDimension & { value: number };

/** How far a stored point may lie from a corner or bore and still be it: the same drawing gives the same points. */
export const DIMENSION_SNAP_TOLERANCE = 0.05;
/** Where two lines meet at a smaller bend than this, the point is part of a curve, not a corner. */
const CORNER_ANGLE = 20 * Math.PI / 180;
/** Segments of one straight edge differ in direction by less than this. */
const STRAIGHT_ANGLE = 0.5 * Math.PI / 180;
const TEXT_SIZE = 3;
const LINE = 0.18;
const THIN = 0.13;

export const formatDimension = (n: number) => (Math.abs(n) < 0.005 ? 0 : n).toFixed(2);

// Helvetica advance widths (in ems) keep centered captions consistent in PDF/SVG.
/**
 * East Asian wide letters, a full em wide; written in the PDF with an East Asian font. Includes every Hangul range
 * `drawingExport` sends to the Korean font (vowel and final jamo, extended jamo, half-width jamo), whose /DW is 1000.
 */
export const WIDE_SHEET_LETTER = /[\u1100-\u11ff\u2e80-\u303e\u3041-\u33ff\u3400-\u4dbf\u4e00-\u9fff\ua960-\ua97f\uac00-\ud7a3\ud7b0-\ud7ff\uf900-\ufaff\ufe30-\ufe4f\uff01-\uff60\uffa0-\uffdc\uffe0-\uffe6]/u;
/** Half-width katakana, half an em wide, also from the Japanese font. */
export const HALF_WIDTH_KANA = /[\uff61-\uff9f]/u;

export function sheetTextWidth(value: string): number {
  const widths = [278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584];
  return [...value].reduce((sum, c) => sum + (c === "—" || WIDE_SHEET_LETTER.test(c) ? 1000 : HALF_WIDTH_KANA.test(c) ? 500 : c === "·" ? 278 : c === "Ø" ? 778 : widths[c.charCodeAt(0) - 32] ?? 556) / 1000, 0);
}

/** A point of the view's own frame in the stored frame, and back. */
export function toStoredFrame(projection: Pick<DrawingProjection, "width" | "height">, [x, y]: DrawingPoint): DrawingPoint {
  return [x + projection.width / 2, projection.height / 2 - y];
}
export function toViewFrame(projection: Pick<DrawingProjection, "width" | "height">, [x, y]: DrawingPoint): DrawingPoint {
  return [x - projection.width / 2, projection.height / 2 - y];
}

const pointKey = ([x, y]: DrawingPoint) => `${Math.round(x * 1000)},${Math.round(y * 1000)}`;

/**
 * The corners, bores and straight edges of a view. A curved edge comes as many short lines; only where lines meet at
 * a real bend (or a line ends, or more than two meet) is a corner, so a click does not stick to every step of an arc.
 * Visible lines win over hidden ones where both lie on the same spot.
 */
export function drawingSnapTargets(view: DimensionView): DrawingSnapTargets {
  const p = view.projection;
  type Node = { at: DrawingPoint; ends: Array<{ other: string; direction: DrawingPoint; hidden: boolean }> };
  const nodes = new Map<string, Node>();
  const node = (at: DrawingPoint) => {
    const key = pointKey(at);
    let entry = nodes.get(key);
    if (!entry) nodes.set(key, entry = { at, ends: [] });
    return { key, entry };
  };
  for (const line of p.lines) {
    if (!Number.isFinite(line.a[0]) || !Number.isFinite(line.a[1]) || !Number.isFinite(line.b[0]) || !Number.isFinite(line.b[1])) continue;
    const dx = line.b[0] - line.a[0], dy = line.b[1] - line.a[1];
    const length = Math.hypot(dx, dy);
    if (!(length >= 1e-6) || !Number.isFinite(length)) continue;
    const a = node(line.a), b = node(line.b);
    if (a.key === b.key) continue;
    a.entry.ends.push({ other: b.key, direction: [dx / length, dy / length], hidden: line.hidden });
    b.entry.ends.push({ other: a.key, direction: [-dx / length, -dy / length], hidden: line.hidden });
  }
  // The ways out of a point: lines leaving it in the same direction are one way - a hidden line cut into short pieces
  // lies under the visible one, and the edge of a back face under that of the front.
  const dot = (a: DrawingPoint, b: DrawingPoint) => a[0] * b[0] + a[1] * b[1];
  const sameWay = Math.cos(STRAIGHT_ANGLE);
  const ways = (ends: Node["ends"]) => {
    const out: DrawingPoint[] = [];
    for (const end of ends) if (!out.some((direction) => dot(direction, end.direction) > sameWay)) out.push(end.direction);
    return out;
  };
  // A corner is where a line ends, more than two ways meet, or the way bends; a curve's small steps are no corners.
  const isCorner = (entry: Node) => {
    const out = ways(entry.ends);
    if (out.length !== 2) return true;
    return -dot(out[0]!, out[1]!) < Math.cos(CORNER_ANGLE);
  };
  const corners = new Set<string>();
  for (const [key, entry] of nodes) if (isCorner(entry)) corners.add(key);
  const points = [...corners].map((key) => toStoredFrame(p, nodes.get(key)!.at));

  // Straight edges: from each corner along each way, on through points that are no corner while the way runs straight on.
  const edges: DrawingSnapEdge[] = [];
  const seen = new Set<string>();
  for (const start of corners) {
    const startEnds = nodes.get(start)!.ends;
    for (const direction of ways(startEnds)) {
      const along = (ends: Node["ends"]) => ends
        .filter((end) => dot(end.direction, direction) > sameWay)
        .sort((a, b) => Number(a.hidden) - Number(b.hidden))[0];
      const first = along(startEnds)!;
      let current = first.other, hidden = first.hidden, straight = true;
      let steps = 0;
      while (!corners.has(current) && steps++ < 100_000) {
        const next = along(nodes.get(current)!.ends);
        if (!next) {
          straight = false;
          break;
        }
        hidden &&= next.hidden;
        current = next.other;
      }
      if (!straight || !corners.has(current) || current === start) continue;
      const key = start < current ? `${start}|${current}` : `${current}|${start}`;
      if (seen.has(key)) continue;
      seen.add(key);
      edges.push({ a: toStoredFrame(p, nodes.get(start)!.at), b: toStoredFrame(p, nodes.get(current)!.at), hidden });
    }
  }
  const bores = view.holes.map((hole) => ({ center: toStoredFrame(p, hole.center), diameter: hole.diameter }));
  return { points, bores, edges };
}

function nearest(points: readonly DrawingPoint[], at: DrawingPoint, tolerance: number): DrawingPoint | null {
  let best: DrawingPoint | null = null, bestDistance = tolerance;
  for (const point of points) {
    const distance = Math.hypot(point[0] - at[0], point[1] - at[1]);
    if (distance <= bestDistance) {
      best = point;
      bestDistance = distance;
    }
  }
  return best;
}

/** What a dimension between these points measures, or null when it measures nothing. */
export function dimensionValue(dimension: Pick<DrawingDimension, "kind" | "a" | "b">, diameter = 0): number | null {
  const { kind, a, b } = dimension;
  const value = kind === "diameter" ? diameter
    : kind === "horizontal" ? Math.abs(b[0] - a[0])
      : kind === "vertical" ? Math.abs(b[1] - a[1])
        : Math.hypot(b[0] - a[0], b[1] - a[1]);
  return Number.isFinite(value) && value >= 0.005 ? value : null;
}

/**
 * The dimensions that still fit the views, snapped onto them, and how many no longer do: a point that is no corner,
 * edge end or bore of its view any more (the part was changed, or only a selection is drawn) drops its dimension.
 */
export function resolveDrawingDimensions(
  views: readonly DimensionView[],
  dimensions: readonly DrawingDimension[],
  /** The views' snap targets when they are at hand already (the window keeps them). */
  targets: ReadonlyMap<DimensionView["id"], DrawingSnapTargets> = new Map(views.map((view) => [view.id, drawingSnapTargets(view)])),
) {
  const resolved: ResolvedDrawingDimension[] = [];
  /** For each dimension given, in order, what it resolved to, or null where it no longer fits. */
  const each: Array<ResolvedDrawingDimension | null> = [];
  let dropped = 0;
  for (const dimension of dimensions) {
    const target = targets.get(dimension.view);
    let entry: ResolvedDrawingDimension | null = null;
    if (target && dimension.kind === "diameter") {
      // Several bores round one centre (a counterbore, a countersink): the one whose diameter `at` keeps; 0, as saved
      // before, is the first.
      const round = target.bores.filter((candidate) => Math.hypot(candidate.center[0] - dimension.a[0], candidate.center[1] - dimension.a[1]) <= DIMENSION_SNAP_TOLERANCE);
      const bore = dimension.at > 0 && round.length > 1
        ? round.reduce((best, candidate) => (Math.abs(candidate.diameter - dimension.at) < Math.abs(best.diameter - dimension.at) ? candidate : best))
        : round[0];
      if (bore) entry = { ...dimension, a: bore.center, value: bore.diameter };
    } else if (target) {
      const all = [...target.points, ...target.bores.map((bore) => bore.center)];
      const a = nearest(all, dimension.a, DIMENSION_SNAP_TOLERANCE), b = nearest(all, dimension.b, DIMENSION_SNAP_TOLERANCE);
      const value = a && b ? dimensionValue({ kind: dimension.kind, a, b }) : null;
      if (a && b && value !== null) entry = { ...dimension, a, b, value };
    }
    each.push(entry);
    if (entry) resolved.push(entry);
    else dropped += 1;
  }
  return { resolved, dropped, each };
}

/**
 * The lines and text of one dimension, in the view's own frame (mm from the middle of the view, y down): extension
 * lines from the points to the dimension line, the line with its arrows and the number on it; for a bore a leader
 * from its rim to the label "Ø …". Computed in the stored frame and turned at the end.
 */
export function drawingDimensionPrimitives(projection: Pick<DrawingProjection, "width" | "height">, dimension: DrawingDimension & { value?: number }, width = LINE): DimensionPrimitive[] {
  const out: DimensionPrimitive[] = [];
  const view = (point: DrawingPoint) => toViewFrame(projection, point);
  const line = (a: DrawingPoint, b: DrawingPoint, lineWidth = width) => out.push({ kind: "line", a: view(a), b: view(b), width: lineWidth });
  // In the stored frame y is up: the text's baseline point is its lower-left corner there too.
  const text = (at: DrawingPoint, value: string, anchor?: "middle") => out.push({ kind: "text", at: view(at), text: value, size: TEXT_SIZE, anchor });
  const arrow = (tip: DrawingPoint, [dx, dy]: DrawingPoint) => {
    line(tip, [tip[0] + dx * 2 - dy * 0.7, tip[1] + dy * 2 + dx * 0.7]);
    line(tip, [tip[0] + dx * 2 + dy * 0.7, tip[1] + dy * 2 - dx * 0.7]);
  };
  const { kind, a, b, at } = dimension;
  // A bore's dimension not resolved yet (the preview while it is placed) measures the diameter `at` keeps.
  const value = dimension.value ?? dimensionValue(dimension, kind === "diameter" ? at : 0);
  if (value === null || value === undefined || !Number.isFinite(value) || !Number.isFinite(at)) return out;
  const label = (kind === "diameter" ? "Ø " : "") + formatDimension(value);
  const labelWidth = sheetTextWidth(label) * TEXT_SIZE;

  if (kind === "diameter") {
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const length = Math.hypot(dx, dy);
    // The leader goes from the middle towards b; with b on the middle it leans up to the right, so the arrow still
    // sits on the rim and not on the centre.
    const u: DrawingPoint = length >= 1e-6 ? [dx / length, dy / length] : [Math.SQRT1_2, Math.SQRT1_2];
    const rim: DrawingPoint = [a[0] + u[0] * value / 2, a[1] + u[1] * value / 2];
    const end: DrawingPoint = length > value / 2 ? b : [a[0] + u[0] * (value / 2 + 6), a[1] + u[1] * (value / 2 + 6)];
    line(rim, end, THIN);
    arrow(rim, u);
    const toLeft = u[0] < 0;
    const shoulder: DrawingPoint = [end[0] + (toLeft ? -1 : 1) * (labelWidth + 2), end[1]];
    line(end, shoulder, THIN);
    text([toLeft ? shoulder[0] + 1 : end[0] + 1, end[1] + 1], label);
    return out;
  }
  if (kind === "horizontal" || kind === "vertical") {
    const along = kind === "horizontal" ? 0 : 1, across = 1 - along;
    const point = (alongValue: number, acrossValue: number): DrawingPoint => (along === 0 ? [alongValue, acrossValue] : [acrossValue, alongValue]);
    for (const end of [a, b]) {
      const side = at >= end[across] ? 1 : -1;
      if (Math.abs(at - end[across]) > 1) line(point(end[along], end[across] + side * 1), point(end[along], at + side * 2), THIN);
    }
    const low = Math.min(a[along], b[along]), high = Math.max(a[along], b[along]);
    line(point(low, at), point(high, at));
    arrow(point(low, at), point(1, 0));
    arrow(point(high, at), point(-1, 0));
    if (kind === "horizontal") text([(low + high) / 2, at + 1.5], label, "middle");
    else {
      // Beside the line, on the far side from the part's middle.
      const outward = at >= projection.width / 2;
      text([outward ? at + 1.5 : at - 1.5 - labelWidth, (low + high) / 2 - TEXT_SIZE / 2], label);
    }
    return out;
  }
  // Aligned: parallel to a-b, `at` to its left looking from a to b.
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const length = Math.hypot(dx, dy);
  if (!(length >= 1e-6) || !Number.isFinite(length)) return out;
  const u: DrawingPoint = [dx / length, dy / length];
  const n: DrawingPoint = [-u[1], u[0]];
  const side = at >= 0 ? 1 : -1;
  const p: DrawingPoint = [a[0] + n[0] * at, a[1] + n[1] * at];
  const q: DrawingPoint = [b[0] + n[0] * at, b[1] + n[1] * at];
  if (Math.abs(at) > 1) {
    line([a[0] + n[0] * side, a[1] + n[1] * side], [p[0] + n[0] * side * 2, p[1] + n[1] * side * 2], THIN);
    line([b[0] + n[0] * side, b[1] + n[1] * side], [q[0] + n[0] * side * 2, q[1] + n[1] * side * 2], THIN);
  }
  line(p, q);
  arrow(p, u);
  arrow(q, [-u[0], -u[1]]);
  // The number stands upright beside the middle of the line, outside it: further out where it would hang into the line.
  const mid: DrawingPoint = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
  const away: DrawingPoint = [n[0] * side, n[1] * side];
  const reach = 1.5 + Math.abs(away[0]) * labelWidth / 2 + (away[1] < 0 ? TEXT_SIZE : 0);
  text([mid[0] + away[0] * reach, mid[1] + away[1] * reach], label, "middle");
  return out;
}

/** How far a view's own dimensions reach past its overall size on each side, in mm (text included). */
export function dimensionRoom(projection: Pick<DrawingProjection, "width" | "height">, primitives: readonly DimensionPrimitive[]) {
  const room = { left: 0, right: 0, top: 0, bottom: 0 };
  const halfWidth = projection.width / 2, halfHeight = projection.height / 2;
  const reach = (x: number, y: number) => {
    room.left = Math.max(room.left, -halfWidth - x);
    room.right = Math.max(room.right, x - halfWidth);
    room.top = Math.max(room.top, -halfHeight - y);
    room.bottom = Math.max(room.bottom, y - halfHeight);
  };
  for (const primitive of primitives) {
    if (primitive.kind === "line") {
      reach(...primitive.a);
      reach(...primitive.b);
    } else {
      const w = sheetTextWidth(primitive.text) * primitive.size;
      const x0 = primitive.anchor === "middle" ? primitive.at[0] - w / 2 : primitive.at[0];
      reach(x0, primitive.at[1] - primitive.size);
      reach(x0 + w, primitive.at[1] + 1);
    }
  }
  return room;
}
