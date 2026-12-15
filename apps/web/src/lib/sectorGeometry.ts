import * as THREE from "three";
import { extrudeOutlineGeometry } from "@/lib/outlineExtrusion";
import type { WorkplaneShape } from "@/types/layerling";

/**
 * Sector: a disc cut back like a clock hand from a full turn (the angle), hollowed from the middle
 * outward into a ring (the inner diameter), with the two ends of a ring segment rounded (the end
 * radius) - a curved slot for a part that turns, such as a monitor mount. The shape keeps the full
 * circle as its frame, so its middle stays the middle of the circle and a turn of the shape turns
 * it about that middle; the piece starts at twelve o'clock and runs clockwise seen from above.
 */
export const DEFAULT_SECTOR_DIAMETER = 40;
export const DEFAULT_SECTOR_HEIGHT = 5;
export const DEFAULT_SECTOR_ANGLE = 360;
export const DEFAULT_SECTOR_INNER_DIAMETER = 0;
export const DEFAULT_SECTOR_END_RADIUS = 0;
export const MIN_SECTOR_ANGLE = 1;
export const MAX_SECTOR_ANGLE = 360;
export const SECTOR_SEGMENTS_PER_TURN = 128;
/** With sides (Discussion #2687) the circles become regular polygons, a corner at twelve o'clock like the Tube's. */
export const MIN_SECTOR_SIDES = 3;
export const MAX_SECTOR_SIDES = 64;
/** What switching Round off gives: a hexagon, as the Polygon starts. */
export const DEFAULT_SECTOR_SIDES = 6;

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function finiteOr(value: number | undefined, fallback: number) {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

/** The side count, or undefined for the round piece; whole numbers from 3 to 64. */
export function normalizeSectorSides(value?: number) {
  if (value === undefined || !Number.isFinite(value)) return undefined;
  return clamp(Math.round(value), MIN_SECTOR_SIDES, MAX_SECTOR_SIDES);
}

export function normalizeSectorAngle(value?: number) {
  return clamp(Number.isFinite(value) ? (value as number) : DEFAULT_SECTOR_ANGLE, MIN_SECTOR_ANGLE, MAX_SECTOR_ANGLE);
}

/** The bore's diameter, 0 for a solid piece; it leaves at least a tenth of a millimetre of wall. */
export function normalizeSectorInnerDiameter(value: number | undefined, diameter: number) {
  const safeDiameter = Math.max(0.01, finiteOr(diameter, DEFAULT_SECTOR_DIAMETER));
  return clamp(Number.isFinite(value) ? (value as number) : DEFAULT_SECTOR_INNER_DIAMETER, 0, Math.max(0, safeDiameter - 0.2));
}

/** The largest end radius that fits: half the wall of a ring, and the two ends of a short piece must not meet. */
export function maxSectorEndRadius(diameter: number, innerDiameter: number, angle: number, sides?: number) {
  const safeDiameter = Math.max(0.01, finiteOr(diameter, DEFAULT_SECTOR_DIAMETER));
  const polygonSides = normalizeSectorSides(sides);
  if (polygonSides !== undefined) return polygonSectorEndRadiusLimit(safeDiameter, innerDiameter, angle, polygonSides);
  const outer = Math.max(0.01, safeDiameter / 2);
  const inner = Math.max(0, normalizeSectorInnerDiameter(innerDiameter, safeDiameter) / 2);
  const sweep = normalizeSectorAngle(angle);
  if (sweep >= MAX_SECTOR_ANGLE) return 0;
  const half = Math.sin(THREE.MathUtils.degToRad(Math.min(sweep, 180)) / 2);
  let limit = inner > 0 ? (outer - inner) / 2 : outer / 2;
  limit = Math.min(limit, (outer * half) / (1 + half));
  if (inner > 0 && half < 1) limit = Math.min(limit, (inner * half) / (1 - half));
  return Math.max(0, limit * 0.999);
}

export function normalizeSectorEndRadius(value: number | undefined, diameter: number, innerDiameter: number, angle: number, sides?: number) {
  return clamp(Number.isFinite(value) ? (value as number) : DEFAULT_SECTOR_END_RADIUS, 0, maxSectorEndRadius(diameter, innerDiameter, angle, sides));
}

export function sectorSettings(shape: Pick<WorkplaneShape, "width" | "sectorAngle" | "sectorInnerDiameter" | "sectorEndRadius" | "sides">) {
  const diameter = Math.max(0.01, finiteOr(shape.width, DEFAULT_SECTOR_DIAMETER));
  const angle = normalizeSectorAngle(shape.sectorAngle);
  const innerDiameter = normalizeSectorInnerDiameter(shape.sectorInnerDiameter, diameter);
  const sides = normalizeSectorSides(shape.sides);
  return { angle, innerDiameter, sides, endRadius: normalizeSectorEndRadius(shape.sectorEndRadius, diameter, innerDiameter, angle, sides) };
}

type Point2D = { x: number; y: number };

/** A point at `radius` from the middle in the direction `theta` (0 = twelve o'clock, growing clockwise seen from above). */
function polar(theta: number, radius: number): Point2D {
  return { x: radius * Math.sin(theta), y: -radius * Math.cos(theta) };
}

function arcSteps(sweep: number) {
  return Math.max(2, Math.ceil((Math.abs(sweep) / (Math.PI * 2)) * SECTOR_SEGMENTS_PER_TURN));
}

/** Points along the circle of `radius` round the middle from theta0 to theta1, both ends included. */
function circleArc(radius: number, theta0: number, theta1: number): Point2D[] {
  const steps = arcSteps(theta1 - theta0);
  return Array.from({ length: steps + 1 }, (_, i) => polar(theta0 + ((theta1 - theta0) * i) / steps, radius));
}

/** Points round `center` from `from` to `to` (both on its circle), the shorter way, both ends included. */
function filletArc(center: Point2D, from: Point2D, to: Point2D): Point2D[] {
  const radius = Math.hypot(from.x - center.x, from.y - center.y);
  const a0 = Math.atan2(from.y - center.y, from.x - center.x);
  let delta = Math.atan2(to.y - center.y, to.x - center.x) - a0;
  while (delta > Math.PI) delta -= Math.PI * 2;
  while (delta < -Math.PI) delta += Math.PI * 2;
  const steps = Math.max(2, arcSteps(delta));
  return Array.from({ length: steps + 1 }, (_, i) => {
    const a = a0 + (delta * i) / steps;
    return { x: center.x + radius * Math.cos(a), y: center.y + radius * Math.sin(a) };
  });
}

function pushPoints(target: Point2D[], points: Point2D[]) {
  points.forEach((p) => {
    const last = target[target.length - 1];
    if (!last || Math.hypot(last.x - p.x, last.y - p.y) > 1e-6) target.push(p);
  });
}

/**
 * The outline of the piece seen from above, in mm round the middle of the circle: `outer`, and
 * `hole` for a full ring. A piece cut back has no hole; its bore is part of the outline.
 */
export function buildSectorOutline(diameter: number, innerDiameter: number, angle: number, endRadius: number, sides?: number): { outer: Point2D[]; hole: Point2D[] | null } {
  const safeDiameter = Math.max(0.01, finiteOr(diameter, DEFAULT_SECTOR_DIAMETER));
  const polygonSides = normalizeSectorSides(sides);
  if (polygonSides !== undefined) return buildPolygonSectorOutline(safeDiameter, innerDiameter, angle, endRadius, polygonSides);
  const outerR = Math.max(0.005, safeDiameter / 2);
  const innerD = normalizeSectorInnerDiameter(innerDiameter, safeDiameter);
  const innerR = innerD / 2;
  const sweepDeg = normalizeSectorAngle(angle);
  if (sweepDeg >= MAX_SECTOR_ANGLE) {
    const outer = circleArc(outerR, 0, Math.PI * 2).slice(0, -1);
    const hole = innerR > 0 ? circleArc(innerR, 0, Math.PI * 2).slice(0, -1) : null;
    return { outer, hole };
  }
  const sweep = THREE.MathUtils.degToRad(sweepDeg);
  const e = normalizeSectorEndRadius(endRadius, diameter, innerD, sweepDeg);
  const theta0 = 0;
  const theta1 = sweep;
  const points: Point2D[] = [];
  const deltaOuter = e > 0 ? Math.asin(Math.min(1, e / (outerR - e))) : 0;
  const deltaInner = e > 0 && innerR > 0 ? Math.asin(Math.min(1, e / (innerR + e))) : 0;

  // Outer arc, then the far end (theta1) from the outside in.
  pushPoints(points, circleArc(outerR, theta0 + deltaOuter, theta1 - deltaOuter));
  const endCorner = (theta: number, side: 1 | -1, outward: boolean) => {
    // side: -1 for the far end (centres lie back towards smaller angles), +1 for the start end.
    if (outward) {
      if (e <= 0) return [polar(theta, outerR)];
      const centre = polar(theta + side * deltaOuter, outerR - e);
      const onCircle = polar(theta + side * deltaOuter, outerR);
      const onLine = polar(theta, (outerR - e) * Math.cos(deltaOuter));
      return side < 0 ? filletArc(centre, onCircle, onLine) : filletArc(centre, onLine, onCircle);
    }
    if (innerR <= 0) return [{ x: 0, y: 0 }];
    if (e <= 0) return [polar(theta, innerR)];
    const centre = polar(theta + side * deltaInner, innerR + e);
    const onCircle = polar(theta + side * deltaInner, innerR);
    const onLine = polar(theta, (innerR + e) * Math.cos(deltaInner));
    return side < 0 ? filletArc(centre, onLine, onCircle) : filletArc(centre, onCircle, onLine);
  };
  pushPoints(points, endCorner(theta1, -1, true));
  pushPoints(points, endCorner(theta1, -1, false));
  if (innerR > 0) pushPoints(points, circleArc(innerR, theta1 - deltaInner, theta0 + deltaInner));
  pushPoints(points, endCorner(theta0, 1, false));
  pushPoints(points, endCorner(theta0, 1, true));
  const first = points[0];
  const last = points[points.length - 1];
  if (points.length > 1 && Math.hypot(first.x - last.x, first.y - last.y) < 1e-6) points.pop();
  return { outer: points, hole: null };
}

/** Where the polygon of `sides` corners on a circle of `radius` (one corner at twelve o'clock) meets the direction `theta`. */
function polygonPoint(theta: number, radius: number, sides: number): Point2D {
  const step = (Math.PI * 2) / sides;
  const middle = (Math.floor(theta / step) + 0.5) * step;
  return polar(theta, (radius * Math.cos(step / 2)) / Math.cos(theta - middle));
}

/** The polygon's boundary from theta0 to theta1 (clockwise): both cut points and the corners between them. */
function polygonArc(radius: number, sides: number, theta0: number, theta1: number): Point2D[] {
  const step = (Math.PI * 2) / sides;
  const eps = 1e-9;
  const points = [polygonPoint(theta0, radius, sides)];
  for (let k = Math.floor(theta0 / step + eps) + 1; k * step < theta1 - eps; k += 1) points.push(polar(k * step, radius));
  points.push(polygonPoint(theta1, radius, sides));
  return points;
}

function distance(a: Point2D, b: Point2D) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/** The angle at `corner` between the ways to `a` and to `b`. */
function cornerAngle(corner: Point2D, a: Point2D, b: Point2D) {
  const ua = Math.atan2(a.y - corner.y, a.x - corner.x);
  let delta = Math.abs(Math.atan2(b.y - corner.y, b.x - corner.x) - ua);
  if (delta > Math.PI) delta = Math.PI * 2 - delta;
  return delta;
}

/**
 * A corner rounded with `radius`, tangent to the straight ways to `a` and to `b` (as the CAD profiles round theirs):
 * from the touch point towards `a` to the touch point towards `b`.
 */
function roundedCorner(corner: Point2D, a: Point2D, b: Point2D, radius: number): Point2D[] {
  const angle = cornerAngle(corner, a, b);
  if (radius <= 0 || angle <= 1e-6 || angle >= Math.PI - 1e-6) return [corner];
  const reach = radius / Math.tan(angle / 2);
  const toA = { x: (a.x - corner.x) / distance(a, corner), y: (a.y - corner.y) / distance(a, corner) };
  const toB = { x: (b.x - corner.x) / distance(b, corner), y: (b.y - corner.y) / distance(b, corner) };
  const bisector = { x: toA.x + toB.x, y: toA.y + toB.y };
  const length = Math.hypot(bisector.x, bisector.y) || 1;
  const away = radius / Math.sin(angle / 2);
  const centre = { x: corner.x + (bisector.x / length) * away, y: corner.y + (bisector.y / length) * away };
  return filletArc(centre, { x: corner.x + toA.x * reach, y: corner.y + toA.y * reach }, { x: corner.x + toB.x * reach, y: corner.y + toB.y * reach });
}

/**
 * The four (or, without a bore, two) corners where the cut ends meet the polygons, each with the two points it is
 * rounded towards and how far it may reach along each way: half of the cut end (the other half belongs to the corner at
 * its other end), and up to the next polygon corner or, when both ends cut one side, half of what is left of it.
 */
function polygonSectorCorners(diameter: number, innerDiameter: number, angle: number, sides: number) {
  const outerR = Math.max(0.005, diameter / 2);
  const innerR = normalizeSectorInnerDiameter(innerDiameter, diameter) / 2;
  const sweep = THREE.MathUtils.degToRad(normalizeSectorAngle(angle));
  const outerArc = polygonArc(outerR, sides, 0, sweep);
  const innerArc = innerR > 0 ? polygonArc(innerR, sides, 0, sweep) : null;
  const along = (arc: Point2D[], fromStart: boolean) => {
    if (arc.length > 2) return fromStart ? distance(arc[0], arc[1]) : distance(arc[arc.length - 1], arc[arc.length - 2]);
    return distance(arc[0], arc[1]) / 2;
  };
  const ends = [
    { outer: outerArc[outerArc.length - 1], inner: innerArc ? innerArc[innerArc.length - 1] : null, outerNext: outerArc[outerArc.length - 2], innerNext: innerArc ? innerArc[innerArc.length - 2] : null, outerRoom: along(outerArc, false), innerRoom: innerArc ? along(innerArc, false) : 0 },
    { outer: outerArc[0], inner: innerArc ? innerArc[0] : null, outerNext: outerArc[1], innerNext: innerArc ? innerArc[1] : null, outerRoom: along(outerArc, true), innerRoom: innerArc ? along(innerArc, true) : 0 },
  ];
  return { outerArc, innerArc, ends };
}

/** The largest end rounding that fits every corner of a piece with sides; 0 for a full turn. */
function polygonSectorEndRadiusLimit(diameter: number, innerDiameter: number, angle: number, sides: number) {
  if (normalizeSectorAngle(angle) >= MAX_SECTOR_ANGLE) return 0;
  const { ends } = polygonSectorCorners(diameter, innerDiameter, angle, sides);
  let limit = Infinity;
  ends.forEach((end) => {
    const centre = { x: 0, y: 0 };
    const cut = end.inner ? distance(end.outer, end.inner) / 2 : distance(end.outer, centre);
    const outerAngle = cornerAngle(end.outer, end.outerNext, end.inner ?? centre);
    limit = Math.min(limit, Math.min(cut, end.outerRoom) * Math.tan(outerAngle / 2));
    if (end.inner && end.innerNext) {
      const innerAngle = cornerAngle(end.inner, end.outer, end.innerNext);
      limit = Math.min(limit, Math.min(cut, end.innerRoom) * Math.tan(innerAngle / 2));
    }
  });
  return Number.isFinite(limit) ? Math.max(0, limit * 0.999) : 0;
}

/** One stretch of a piece with sides' outline: straight points, or a corner to round with `radius` towards `a` and `b`. */
export type PolygonSectorPart = { points: Point2D[] } | { corner: Point2D; a: Point2D; b: Point2D; radius: number };

/** The outline of a piece with sides (a part turn) in order, so the mesh and the exact CAD profile round the same corners. */
export function polygonSectorParts(diameter: number, innerDiameter: number, angle: number, endRadius: number, rawSides: number): PolygonSectorPart[] {
  const sides = normalizeSectorSides(rawSides) ?? MIN_SECTOR_SIDES;
  const innerD = normalizeSectorInnerDiameter(innerDiameter, diameter);
  const sweepDeg = normalizeSectorAngle(angle);
  const e = normalizeSectorEndRadius(endRadius, diameter, innerD, sweepDeg, sides);
  const { outerArc, innerArc } = polygonSectorCorners(diameter, innerD, sweepDeg, sides);
  const centre = { x: 0, y: 0 };
  // As the round piece: the outer boundary, the far end from the outside in, the bore back, the start end outwards.
  const outerLast = outerArc[outerArc.length - 1];
  const innerLast = innerArc ? innerArc[innerArc.length - 1] : centre;
  const parts: PolygonSectorPart[] = [{ points: outerArc.slice(1, -1) }, { corner: outerLast, a: outerArc[outerArc.length - 2], b: innerLast, radius: e }];
  if (innerArc) {
    const back = [...innerArc].reverse();
    parts.push({ corner: back[0], a: outerLast, b: back[1], radius: e });
    parts.push({ points: back.slice(1, -1) });
    parts.push({ corner: back[back.length - 1], a: back[back.length - 2], b: outerArc[0], radius: e });
  } else {
    parts.push({ points: [centre] });
  }
  parts.push({ corner: outerArc[0], a: innerArc ? innerArc[0] : centre, b: outerArc[1], radius: e });
  return parts;
}

/** The outline of a piece with sides: the round one's, with polygons for the circles and straight cut ends. */
function buildPolygonSectorOutline(diameter: number, innerDiameter: number, angle: number, endRadius: number, sides: number): { outer: Point2D[]; hole: Point2D[] | null } {
  const outerR = Math.max(0.005, diameter / 2);
  const innerD = normalizeSectorInnerDiameter(innerDiameter, diameter);
  const innerR = innerD / 2;
  const sweepDeg = normalizeSectorAngle(angle);
  const corners = (radius: number) => Array.from({ length: sides }, (_, k) => polar((k * Math.PI * 2) / sides, radius));
  if (sweepDeg >= MAX_SECTOR_ANGLE) return { outer: corners(outerR), hole: innerR > 0 ? corners(innerR) : null };
  const points: Point2D[] = [];
  polygonSectorParts(diameter, innerD, sweepDeg, endRadius, sides).forEach((part) => {
    pushPoints(points, "points" in part ? part.points : roundedCorner(part.corner, part.a, part.b, part.radius));
  });
  const first = points[0];
  const last = points[points.length - 1];
  if (points.length > 1 && Math.hypot(first.x - last.x, first.y - last.y) < 1e-6) points.pop();
  return { outer: points, hole: null };
}

export type SectorGeometryOptions = {
  width: number;
  depth: number;
  height: number;
  sectorAngle?: number;
  sectorInnerDiameter?: number;
  sectorEndRadius?: number;
  /** Discussion #2687: the circles as polygons of this many sides; left out, round. */
  sides?: number;
};

/** A closed, watertight body: the outline (with its hole, for a full ring) raised by the height. */
export function createSectorGeometry({ width, depth, height, sectorAngle, sectorInnerDiameter, sectorEndRadius, sides }: SectorGeometryOptions): THREE.BufferGeometry {
  const diameter = Math.max(0.01, finiteOr(width, DEFAULT_SECTOR_DIAMETER));
  const scaleY = Math.max(0.01, finiteOr(depth, diameter)) / diameter;
  const safeHeight = Math.max(0.01, finiteOr(height, DEFAULT_SECTOR_HEIGHT));
  const { outer, hole } = buildSectorOutline(diameter, sectorInnerDiameter ?? 0, sectorAngle ?? DEFAULT_SECTOR_ANGLE, sectorEndRadius ?? 0, sides);
  const loops = [outer, ...(hole ? [hole] : [])].map((loop) => loop.map((p) => ({ x: p.x, y: p.y * scaleY })));
  return extrudeOutlineGeometry(loops, safeHeight);
}
