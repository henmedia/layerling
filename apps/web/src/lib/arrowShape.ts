import * as THREE from "three";
import { toCreasedNormals } from "@/lib/creasedNormals";
import { extrudeOutlineGeometry, type OutlinePoint } from "@/lib/outlineExtrusion";
import type { WorkplaneShape } from "@/types/layerling";

/**
 * Arrow (Discussion #2961): a flat arrow seen from above, straight or curved round a circle, with one head or two,
 * for showing a direction such as which way a knob turns.
 *
 * A straight arrow points to +x: the box's width is its length, its depth the width of the head. A curved arrow keeps
 * the full circle as its frame like the sector (sectorGeometry.ts), so the box is as wide as the outer edge of its head
 * and its middle stays the middle of the circle, and it runs clockwise from twelve o'clock seen from above, or
 * anticlockwise when mirrored by its setting.
 *
 * One outline, straight lines and true arcs, gives both the display mesh here and the exact CAD body
 * (cadProfileExtrusion.ts).
 */
export type ArrowStyle = "straight" | "curved";

export const DEFAULT_ARROW_LENGTH = 40;
export const DEFAULT_ARROW_WIDTH = 20;
export const DEFAULT_ARROW_HEIGHT = 3;
export const DEFAULT_ARROW_DIAMETER = 40;
export const DEFAULT_ARROW_SHAFT = 8;
export const DEFAULT_ARROW_HEAD = 12;
export const DEFAULT_ARROW_HEAD_WIDTH = 10;
export const DEFAULT_ARROW_ANGLE = 270;
export const MIN_ARROW_ANGLE = 10;
export const MAX_ARROW_ANGLE = 340;
export const MIN_ARROW_SHAFT = 0.1;
export const MIN_ARROW_HEAD = 0.5;
/** The largest share of the length or sweep one head may take, and each of two heads. */
const ONE_HEAD_SHARE = 0.9;
const TWO_HEAD_SHARE = 0.45;
/** Points per full turn on the display mesh. */
const SEGMENTS_PER_TURN = 128;

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function finiteOr(value: unknown, fallback: number) {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

export function normalizeArrowStyle(value: unknown): ArrowStyle {
  return value === "curved" ? "curved" : "straight";
}

export function normalizeArrowAngle(value: unknown) {
  return clamp(finiteOr(value, DEFAULT_ARROW_ANGLE), MIN_ARROW_ANGLE, MAX_ARROW_ANGLE);
}

export type ArrowShapeFields = Pick<WorkplaneShape, "width" | "depth" | "arrowStyle" | "arrowShaft" | "arrowHead" | "arrowHeadWidth" | "arrowAngle" | "arrowDouble" | "arrowReverse">;

export type ArrowMeasures = {
  style: ArrowStyle;
  /** The box: length x head width when straight, the diameter both ways when curved (a stretched box gives an oval). */
  width: number;
  depth: number;
  shaft: number;
  /** The head's length, along the arc's middle line when curved. */
  head: number;
  headWidth: number;
  /** Degrees of the circle the curved arrow covers, tip to tip. */
  angle: number;
  double: boolean;
  reverse: boolean;
};

/** The head's widest it can be on a curved arrow of this diameter, leaving a bore in the middle. */
export function maxArrowHeadWidth(diameter: number) {
  return Math.max(0.2, diameter / 2 - 0.1);
}

/** The longest head an arrow of this box takes: the same limit the geometry clamps to, so a slider ends where the arrow stops growing. */
function longestHead(style: ArrowStyle, width: number, headWidth: number, angle: number, double: boolean) {
  const share = double ? TWO_HEAD_SHARE : ONE_HEAD_SHARE;
  if (style !== "curved") return width * share;
  // A head of more than a quarter turn would leave no arc to run along.
  return (width - headWidth) / 2 * Math.min((angle * Math.PI / 180) * share, Math.PI / 2);
}

export function maxArrowHead(shape: ArrowShapeFields) {
  const m = arrowMeasures(shape);
  return longestHead(m.style, m.width, m.headWidth, m.angle, m.double);
}

export function arrowMeasures(shape: ArrowShapeFields): ArrowMeasures {
  const style = normalizeArrowStyle(shape.arrowStyle);
  const double = Boolean(shape.arrowDouble);
  const width = Math.max(0.5, finiteOr(shape.width, style === "curved" ? DEFAULT_ARROW_DIAMETER : DEFAULT_ARROW_LENGTH));
  const depth = Math.max(0.5, finiteOr(shape.depth, style === "curved" ? width : DEFAULT_ARROW_WIDTH));
  const headWidth = style === "curved" ? clamp(finiteOr(shape.arrowHeadWidth, DEFAULT_ARROW_HEAD_WIDTH), 0.2, maxArrowHeadWidth(width)) : depth;
  const mostShaft = Math.max(MIN_ARROW_SHAFT, headWidth - 0.1);
  const shaft = clamp(finiteOr(shape.arrowShaft, DEFAULT_ARROW_SHAFT), Math.min(MIN_ARROW_SHAFT, mostShaft), mostShaft);
  const angle = normalizeArrowAngle(shape.arrowAngle);
  const mostHead = longestHead(style, width, headWidth, angle, double);
  const head = clamp(finiteOr(shape.arrowHead, DEFAULT_ARROW_HEAD), Math.min(MIN_ARROW_HEAD, mostHead), mostHead);
  return { style, width, depth, shaft, head, headWidth, angle, double, reverse: style === "curved" && Boolean(shape.arrowReverse) };
}

/** A piece of the outline seen from above (x along the width, z along the depth): a corner, or an arc of an axis-aligned ellipse. */
export type ArrowPiece =
  | { kind: "point"; x: number; z: number }
  | { kind: "arc"; cx: number; cz: number; rx: number; rz: number; start: number; end: number };

/** The outline, once round. */
export function arrowOutline(shape: ArrowShapeFields): ArrowPiece[] {
  const m = arrowMeasures(shape);
  const point = (x: number, z: number): ArrowPiece => ({ kind: "point", x, z });
  if (m.style === "straight") {
    const left = -m.width / 2;
    const right = m.width / 2;
    const s = m.shaft / 2;
    const w = m.headWidth / 2;
    const neck = right - m.head;
    const tail = m.double
      ? [point(left, 0), point(left + m.head, -w), point(left + m.head, -s)]
      : [point(left, -s)];
    const tailBack = m.double
      ? [point(left + m.head, s), point(left + m.head, w)]
      : [point(left, s)];
    return [...tail, point(neck, -s), point(neck, -w), point(right, 0), point(neck, w), point(neck, s), ...tailBack];
  }

  const middle = (m.width - m.headWidth) / 2;
  const outer = middle + m.shaft / 2;
  const inner = middle - m.shaft / 2;
  const scale = m.depth / m.width;
  const mirror = m.reverse ? -1 : 1;
  // Twelve o'clock is -z; angles grow clockwise seen from above (the profile's parametric angle minus a quarter turn).
  const at = (radius: number, turn: number): ArrowPiece => {
    const phi = turn - Math.PI / 2;
    return point(mirror * radius * Math.cos(phi), radius * Math.sin(phi) * scale);
  };
  const arc = (radius: number, from: number, to: number): ArrowPiece => {
    const start = from - Math.PI / 2;
    const end = to - Math.PI / 2;
    return { kind: "arc", cx: 0, cz: 0, rx: radius, rz: radius * scale, start: m.reverse ? Math.PI - start : start, end: m.reverse ? Math.PI - end : end };
  };
  const sweep = (m.angle * Math.PI) / 180;
  const headAngle = m.head / middle;
  const wide = middle + m.headWidth / 2;
  const narrow = middle - m.headWidth / 2;
  const from = m.double ? headAngle : 0;
  const to = sweep - headAngle;
  return [
    ...(m.double ? [at(middle, 0), at(wide, from)] : []),
    arc(outer, from, to),
    at(wide, to),
    at(middle, sweep),
    at(narrow, to),
    arc(inner, to, from),
    ...(m.double ? [at(narrow, from)] : []),
  ];
}

/** The outline as points, arcs walked in small steps; x along the width, y along the depth. */
export function arrowOutlinePoints(shape: ArrowShapeFields): OutlinePoint[] {
  const points: OutlinePoint[] = [];
  const push = (x: number, y: number) => {
    const last = points[points.length - 1];
    if (!last || Math.hypot(last.x - x, last.y - y) > 1e-6) points.push({ x, y });
  };
  for (const piece of arrowOutline(shape)) {
    if (piece.kind === "point") {
      push(piece.x, piece.z);
      continue;
    }
    const sweep = piece.end - piece.start;
    const steps = Math.max(2, Math.ceil((Math.abs(sweep) / (Math.PI * 2)) * SEGMENTS_PER_TURN));
    for (let i = 0; i <= steps; i += 1) {
      const angle = piece.start + (sweep * i) / steps;
      push(piece.cx + piece.rx * Math.cos(angle), piece.cz + piece.rz * Math.sin(angle));
    }
  }
  return points;
}

export function createArrowGeometry(shape: ArrowShapeFields & { height: number }): THREE.BufferGeometry {
  return toCreasedNormals(extrudeOutlineGeometry([arrowOutlinePoints(shape)], shape.height), THREE.MathUtils.degToRad(30));
}

/**
 * What changing the style does to the box: a curved arrow's box is its circle, so a straight arrow's length becomes
 * the diameter and its head width moves to a setting of its own, and back.
 */
export function arrowStylePatch(shape: ArrowShapeFields, style: ArrowStyle): Partial<WorkplaneShape> {
  const current = arrowMeasures(shape);
  if (current.style === style) return {};
  if (style === "curved") {
    const diameter = Math.max(current.width, 10);
    const headWidth = Math.min(current.depth, maxArrowHeadWidth(diameter), diameter * 0.3);
    return { arrowStyle: style, width: diameter, depth: diameter, arrowHeadWidth: headWidth, arrowShaft: Math.min(current.shaft, headWidth * 0.6) };
  }
  return { arrowStyle: style, depth: current.headWidth };
}

/**
 * The settings of an arrow whose box is stretched, so that it stays the arrow it is drawn as: a straight one's shaft runs
 * along the depth and its head along the width, and everything on a curved one follows its diameter, which is the width.
 */
export function arrowScaledPatch(shape: ArrowShapeFields, scaleX: number, scaleZ: number): Partial<WorkplaneShape> {
  const m = arrowMeasures(shape);
  if (m.style === "straight") return { arrowShaft: m.shaft * scaleZ, arrowHead: m.head * scaleX };
  return { arrowShaft: m.shaft * scaleX, arrowHead: m.head * scaleX, arrowHeadWidth: m.headWidth * scaleX };
}
