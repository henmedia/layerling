import type { SectionLoop, SectionPoint } from "@/lib/sectionSvg";
import { sectionPointFromFrame, type SectionFrame, type SectionPlaneAxis } from "@/lib/sectionView";

/**
 * Messen auf der Schnittebene: Wandstaerken, Spalte und Passungen direkt am
 * aufgeschnittenen Teil. Gerechnet wird in den Blattkoordinaten des
 * Schnitt-SVG (u nach rechts, v nach unten, siehe projectSectionPoint), damit
 * Messung und SVG dieselben Umrisse sehen.
 */

/** The way back from projectSectionPoint: a point of the sheet onto the plane, editor world (y up). */
export function sectionPointToWorld(point: SectionPoint, axis: SectionPlaneAxis, offset: number): [number, number, number] {
  if (axis === "x") return [offset, -point.v, -point.u];
  if (axis === "y") return [point.u, offset, point.v];
  return [point.u, -point.v, offset];
}

export type SectionSnapKind = "perpendicular" | "corner" | "outline" | "center" | "opposite" | "free";
export type SectionSnap = { point: SectionPoint; kind: SectionSnapKind };

/** Whether the scene's shape list changed in membership or object identity (ignoring pure selection re-renders). */
export function sectionMeasureShapesChanged(prev: readonly unknown[], next: readonly unknown[]): boolean {
  if (prev === next) return false;
  if (prev.length !== next.length) return true;
  for (let i = 0; i < prev.length; i += 1) {
    if (prev[i] !== next[i] && !sameCut(prev[i], next[i])) return true;
  }
  return false;
}

/** What does not change a body's cut: its colour, name or lock (the cut lines stay the same; a hidden body leaves the cut). */
const CUT_NEUTRAL_KEYS = new Set(["color", "name", "nameTyped", "defaultNameOf", "locked"]);

function sameCutValue(a: unknown, b: unknown, depth = 0): boolean {
  if (Object.is(a, b)) return true;
  if (!a || !b || typeof a !== "object" || typeof b !== "object" || depth >= 4) return false;
  if (ArrayBuffer.isView(a) || ArrayBuffer.isView(b)) return false;
  if (Array.isArray(a) || Array.isArray(b)) {
    if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false;
    for (let i = 0; i < a.length; i += 1) {
      if (!sameCutValue(a[i], b[i], depth + 1)) return false;
    }
    return true;
  }
  const left = a as Record<string, unknown>;
  const right = b as Record<string, unknown>;
  const keys = new Set([...Object.keys(left), ...Object.keys(right)]);
  for (const key of keys) {
    if (!sameCutValue(left[key], right[key], depth + 1)) return false;
  }
  return true;
}

function sameCut(a: unknown, b: unknown): boolean {
  if (!a || !b || typeof a !== "object" || typeof b !== "object") return false;
  const left = a as Record<string, unknown>;
  const right = b as Record<string, unknown>;
  const keys = new Set([...Object.keys(left), ...Object.keys(right)]);
  for (const key of keys) {
    if (CUT_NEUTRAL_KEYS.has(key)) continue;
    if (!sameCutValue(left[key], right[key])) return false;
  }
  return true;
}

/** Where on segment a-b the point p falls, as a share 0..1 of its length (unclamped). */
function along(p: SectionPoint, a: SectionPoint, b: SectionPoint) {
  const du = b.u - a.u;
  const dv = b.v - a.v;
  const lengthSq = du * du + dv * dv;
  return lengthSq < 1e-18 ? 0 : ((p.u - a.u) * du + (p.v - a.v) * dv) / lengthSq;
}

function lerp(a: SectionPoint, b: SectionPoint, t: number): SectionPoint {
  return { u: a.u + (b.u - a.u) * t, v: a.v + (b.v - a.v) * t };
}

function distance(a: SectionPoint, b: SectionPoint) {
  return Math.hypot(a.u - b.u, a.v - b.v);
}

/** `partial` marks a circle found only along an arc of a longer outline, such as one wall of a ring with a slit (#2123). */
export type SectionCircle = { center: SectionPoint; radius: number; partial?: boolean };

const circleCache = new WeakMap<SectionLoop, SectionCircle | null>();
const arcCache = new WeakMap<SectionLoop, SectionCircle[]>();
type LoopBounds = { minU: number; maxU: number; minV: number; maxV: number };
const boundsCache = new WeakMap<SectionLoop, LoopBounds | null>();

function loopBounds(loop: SectionLoop): LoopBounds | null {
  if (boundsCache.has(loop)) return boundsCache.get(loop) ?? null;
  const { points } = loop;
  if (points.length === 0) {
    boundsCache.set(loop, null);
    return null;
  }
  let minU = Infinity;
  let maxU = -Infinity;
  let minV = Infinity;
  let maxV = -Infinity;
  for (let i = 0; i < points.length; i += 1) {
    const p = points[i];
    if (!Number.isFinite(p.u) || !Number.isFinite(p.v)) {
      const unbounded = { minU: -Infinity, maxU: Infinity, minV: -Infinity, maxV: Infinity };
      boundsCache.set(loop, unbounded);
      return unbounded;
    }
    if (p.u < minU) minU = p.u;
    if (p.u > maxU) maxU = p.u;
    if (p.v < minV) minV = p.v;
    if (p.v > maxV) maxV = p.v;
  }
  const bounds = { minU, maxU, minV, maxV };
  boundsCache.set(loop, bounds);
  return bounds;
}

/**
 * The circle a closed outline lies on, or null when it is not one (#375). A cut through a cylinder,
 * a hole or a revolved body is a polygon with all its corners on one circle; fitting the circle
 * through them gives the true centre and radius, which the polygon's corners alone cannot. Fewer
 * than twelve corners are never taken for a circle, so a square or a hexagon stays a polygon.
 */
export function circleOfLoop(loop: SectionLoop): SectionCircle | null {
  if (circleCache.has(loop)) return circleCache.get(loop) ?? null;
  const circle = fitCircle(loop);
  circleCache.set(loop, circle);
  return circle;
}

function fitCircle(loop: SectionLoop): SectionCircle | null {
  const { points } = loop;
  const count = points.length;
  if (!loop.closed || count < 12) return null;
  const fit = kasaFit(points);
  if (!fit) return null;
  const { center, radius } = fit;
  const tolerance = Math.max(0.004 * radius, 1e-4);
  if (points.some((point) => Math.abs(distance(point, center) - radius) > tolerance)) return null;
  // The corners must go all the way round: a D-shape with a long straight side is not a circle.
  const angles = points.map((point) => Math.atan2(point.v - center.v, point.u - center.u)).sort((a, b) => a - b);
  let widestGap = angles[0] + 2 * Math.PI - angles[count - 1];
  for (let index = 1; index < count; index += 1) widestGap = Math.max(widestGap, angles[index] - angles[index - 1]);
  if (widestGap > (100 * Math.PI) / 180) return null;
  return { center, radius };
}

/** The circle that fits the points best (Kasa), on points moved to their mean so large offsets cost no precision. */
function kasaFit(points: readonly SectionPoint[]): SectionCircle | null {
  const count = points.length;
  let meanU = 0;
  let meanV = 0;
  points.forEach((point) => {
    meanU += point.u;
    meanV += point.v;
  });
  meanU /= count;
  meanV /= count;
  let suu = 0;
  let svv = 0;
  let suv = 0;
  let suuu = 0;
  let svvv = 0;
  let suvv = 0;
  let svuu = 0;
  points.forEach((point) => {
    const x = point.u - meanU;
    const y = point.v - meanV;
    suu += x * x;
    svv += y * y;
    suv += x * y;
    suuu += x * x * x;
    svvv += y * y * y;
    suvv += x * y * y;
    svuu += y * x * x;
  });
  const det = suu * svv - suv * suv;
  if (Math.abs(det) < 1e-12) return null;
  const rightU = 0.5 * (suuu + suvv);
  const rightV = 0.5 * (svvv + svuu);
  const centerU = (rightU * svv - rightV * suv) / det;
  const centerV = (suu * rightV - suv * rightU) / det;
  const radius = Math.sqrt(centerU * centerU + centerV * centerV + (suu + svv) / count);
  if (!Number.isFinite(radius) || radius < 1e-6) return null;
  return { center: { u: meanU + centerU, v: meanV + centerV }, radius };
}

/**
 * Every circle an outline has to offer (#2123): the circle of a round outline, or, when the outline is
 * not one, the circles of its long arcs. A ring cut open by a slit is one outline of an outer arc, an
 * inner arc and two straight ends, so no circle fits all of it, yet each wall is a true circle and
 * measures like one. An arc needs at least eight corners and more than 100 degrees, so the rounded
 * corner of a box is not taken for one.
 */
export function circlesOfLoop(loop: SectionLoop): SectionCircle[] {
  const whole = circleOfLoop(loop);
  if (whole) return [whole];
  const cached = arcCache.get(loop);
  if (cached) return cached;
  const arcs = fitArcs(loop);
  arcCache.set(loop, arcs);
  return arcs;
}

function sameCircle(a: SectionCircle, b: SectionCircle) {
  return distance(a.center, b.center) <= 0.01 * a.radius && Math.abs(a.radius - b.radius) <= 0.01 * a.radius;
}

/** How far the wall from `before` to `after` turns round `circle`, in radians. */
function segmentTurn(before: SectionPoint, after: SectionPoint, circle: SectionCircle) {
  let turn = Math.atan2(after.v - circle.center.v, after.u - circle.center.u) - Math.atan2(before.v - circle.center.v, before.u - circle.center.u);
  while (turn > Math.PI) turn -= 2 * Math.PI;
  while (turn < -Math.PI) turn += 2 * Math.PI;
  return Math.abs(turn);
}

/**
 * The long arcs of an outline as circles. A circle is fitted to a few corners in a row and grown corner
 * by corner while the next one still lies on it, which does not mind a little noise in the corners the
 * way a circle through three neighbours does. On a closed outline the growing goes on past the end of
 * the list, so a wall is not cut where the list starts. Pieces of one wall, cut apart by notches, are
 * joined again, each wall of the outline counted once; an arc counts when it turns more than 100 degrees.
 */
function fitArcs(loop: SectionLoop): SectionCircle[] {
  const { points } = loop;
  const count = points.length;
  if (count < 8) return [];
  const closed = loop.closed;
  const seed = 6;
  let minU = Infinity;
  let maxU = -Infinity;
  let minV = Infinity;
  let maxV = -Infinity;
  points.forEach((point) => {
    minU = Math.min(minU, point.u);
    maxU = Math.max(maxU, point.u);
    minV = Math.min(minV, point.v);
    maxV = Math.max(maxV, point.v);
  });
  // A circle far larger than the outline is a straight run of corners, not an arc.
  const largest = 4 * Math.max(maxU - minU, maxV - minV, 1e-6);
  // Tight, so that the shifted circles along a slightly oval outline are not taken for arcs.
  const toleranceOf = (circle: SectionCircle) => Math.max(0.002 * circle.radius, 1e-4);
  const at = (index: number) => points[index % count];
  const onCircle = (circle: SectionCircle, index: number) => Math.abs(distance(at(index), circle.center) - circle.radius) <= toleranceOf(circle);
  // The wall to the corner before lies on the circle too: a straight chord between two corners does not.
  const wallOn = (circle: SectionCircle, index: number) => Math.abs(distance(lerp(at(index - 1), at(index), 0.5), circle.center) - circle.radius) <= 0.05 * circle.radius;
  const end = closed ? count : count - seed + 1;
  const pieces: Array<{ circle: SectionCircle; first: number; last: number }> = [];
  let from = 0;
  while (from < end) {
    const reach = closed ? from + count : count;
    if (from + seed > reach) break;
    const indices = Array.from({ length: seed }, (_, step) => from + step);
    let circle = kasaFit(indices.map(at));
    if (!circle || circle.radius > largest || !indices.every((index) => onCircle(circle as SectionCircle, index)) || !indices.slice(1).every((index) => wallOn(circle as SectionCircle, index))) {
      from += 1;
      continue;
    }
    let next = from + seed;
    while (next < reach && onCircle(circle, next) && wallOn(circle, next)) {
      indices.push(next);
      next += 1;
      if (indices.length % 8 === 0) circle = kasaFit(indices.map(at)) ?? circle;
    }
    const refit = kasaFit(indices.map(at));
    if (refit && indices.every((index) => onCircle(refit, index))) circle = refit;
    // Each third of the arc must give the same circle: along an oval the circle drifts, along a true arc it does not.
    const size = Math.max(3, Math.floor(indices.length / 3));
    const middle = Math.floor((indices.length - size) / 2);
    const steady = [indices.slice(0, size), indices.slice(middle, middle + size), indices.slice(indices.length - size)].every((part) => {
      const local = kasaFit(part.map(at));
      return local !== null && distance(local.center, circle.center) <= 0.005 * circle.radius && Math.abs(local.radius - circle.radius) <= 0.005 * circle.radius;
    });
    if (steady) {
      pieces.push({ circle, first: from, last: next - 1 });
      from = next - 1;
    } else {
      // A seed that started a few corners early on a curve leading into a true arc ran over the whole arc and failed
      // at its start: start again a little later, not behind the arc.
      from += Math.max(1, Math.floor(size / 2));
    }
  }
  // The same wall in several pieces counts once; each stretch of wall between two corners only once.
  const walls: Array<{ circle: SectionCircle; longest: number; stretches: Set<number> }> = [];
  pieces.forEach(({ circle, first, last }) => {
    let wall = walls.find((other) => sameCircle(other.circle, circle));
    if (!wall) {
      wall = { circle, longest: last - first, stretches: new Set<number>() };
      walls.push(wall);
    }
    // The fit over the longest piece is the best one: a short piece at the start of the list is only its tail.
    if (last - first > wall.longest) {
      wall.circle = circle;
      wall.longest = last - first;
    }
    for (let index = first; index < last; index += 1) wall.stretches.add(index % count);
  });
  return walls
    .filter((wall) => {
      let span = 0;
      wall.stretches.forEach((index) => {
        span += segmentTurn(at(index), at(index + 1), wall.circle);
      });
      return span > (100 * Math.PI) / 180;
    })
    .map((wall) => ({ ...wall.circle, partial: true }));
}

function circleTolerance(circle: SectionCircle) {
  return Math.min(Math.max(0.004 * circle.radius, 1e-3), circle.radius * 0.25);
}

/**
 * How much farther than the other snaps the point across a circle catches the pointer (#2123): it
 * is shown as soon as the first point lies on the circle, so the pointer only has to come near it.
 */
export const SECTION_OPPOSITE_REACH = 2.5;

/** Whether a point lies on the wall of one of the outlines, within `tolerance`. */
function lies(point: SectionPoint, loops: readonly SectionLoop[], tolerance: number) {
  const pad = tolerance + Math.max(1e-9, Math.abs(tolerance) * 1e-12);
  for (let l = 0; l < loops.length; l += 1) {
    const loop = loops[l];
    const { points } = loop;
    if (points.length === 0) continue;
    if (points.length === 1) {
      if (distance(points[0], point) <= tolerance) return true;
      continue;
    }
    const bounds = loopBounds(loop);
    if (
      bounds &&
      (point.u < bounds.minU - pad || point.u > bounds.maxU + pad || point.v < bounds.minV - pad || point.v > bounds.maxV + pad)
    ) {
      continue;
    }
    const count = loop.closed ? points.length : points.length - 1;
    for (let i = 0; i < count; i += 1) {
      const a = points[i];
      const b = points[i + 1 === points.length ? 0 : i + 1];
      const minU = a.u < b.u ? a.u : b.u;
      const maxU = a.u > b.u ? a.u : b.u;
      const minV = a.v < b.v ? a.v : b.v;
      const maxV = a.v > b.v ? a.v : b.v;
      if (point.u < minU - pad || point.u > maxU + pad || point.v < minV - pad || point.v > maxV + pad) continue;
      const clampedT = Math.min(1, Math.max(0, along(point, a, b)));
      const cu = a.u + (b.u - a.u) * clampedT;
      const cv = a.v + (b.v - a.v) * clampedT;
      if (Math.hypot(cu - point.u, cv - point.v) <= tolerance) return true;
    }
  }
  return false;
}

/**
 * The points across the centre from `from`, one for each round outline `from` lies on (#2123).
 * Shown while the second point is still open, so it is clear where to click for the diameter.
 */
export function sectionPointsAcross(from: SectionPoint, loops: readonly SectionLoop[]): SectionPoint[] {
  const across: SectionPoint[] = [];
  loops.forEach((loop) => {
    circlesOfLoop(loop).forEach((circle) => {
      const fromAway = distance(from, circle.center);
      if (fromAway < circleTolerance(circle) || Math.abs(fromAway - circle.radius) > circleTolerance(circle)) return;
      const point = { u: 2 * circle.center.u - from.u, v: 2 * circle.center.v - from.v };
      // Across an arc there may be no wall at all (the slit of a ring): then there is nothing to show.
      if (circle.partial && !lies(point, loops, 3 * circleTolerance(circle))) return;
      across.push(point);
    });
  });
  return across;
}

/**
 * Snap a point of the cutting plane onto the cut's outline, `radius` in sheet
 * millimetres. A corner right under the cursor wins. Then, with a first point
 * `from`, the foot of the perpendicular from it onto the wall near the cursor
 * - wherever along that wall the cursor is, so a click anywhere on the
 * opposite wall gives the wall thickness or the gap. Then the nearest point of
 * the outline; off the outline the point stays where it is.
 *
 * Round outlines add three snaps (#375), all before the corners: the centre of the circle; with a
 * first point on the circle, the point exactly across the centre, so two clicks give the diameter;
 * and with the centre as the first point, the point of the circle in the direction of the cursor,
 * so two clicks give the radius.
 */
export function snapSectionPoint(target: SectionPoint, loops: readonly SectionLoop[], radius: number, from: SectionPoint | null = null): SectionSnap {
  let perpendicular: SectionPoint | null = null;
  let perpendicularDistance = radius;
  let corner: SectionPoint | null = null;
  let cornerDistance = radius * 0.6;
  let nearest: SectionPoint | null = null;
  let nearestDistance = radius;
  let nearestCircle: SectionCircle | null = null;
  const circles = loops.flatMap(circlesOfLoop);
  if (from) {
    for (const circle of circles) {
      const fromAway = distance(from, circle.center);
      if (fromAway < circleTolerance(circle)) {
        const targetAway = distance(target, circle.center);
        if (targetAway > 1e-9 && Math.abs(targetAway - circle.radius) <= radius) {
          const scale = circle.radius / targetAway;
          const onCircle = { u: circle.center.u + (target.u - circle.center.u) * scale, v: circle.center.v + (target.v - circle.center.v) * scale };
          // Not into the slit of a ring: there is no wall there to measure to.
          if (circle.partial && !lies(onCircle, loops, 3 * circleTolerance(circle))) continue;
          return { point: onCircle, kind: "outline" };
        }
      } else if (Math.abs(fromAway - circle.radius) <= circleTolerance(circle)) {
        const across = { u: 2 * circle.center.u - from.u, v: 2 * circle.center.v - from.v };
        if (circle.partial && !lies(across, loops, 3 * circleTolerance(circle))) continue;
        if (distance(across, target) <= radius * SECTION_OPPOSITE_REACH) return { point: across, kind: "opposite" };
      }
    }
  }
  // A circle smaller than the reach would take every click, so its centre only snaps on larger ones.
  let center: SectionPoint | null = null;
  let centerDistance = radius * 0.6;
  circles.forEach((circle) => {
    if (circle.radius <= radius * 1.5) return;
    const away = distance(circle.center, target);
    if (away <= centerDistance) {
      centerDistance = away;
      center = circle.center;
    }
  });
  if (center) return { point: center, kind: "center" };
  const pad = radius + Math.max(1e-9, Math.abs(radius) * 1e-12);
  for (let l = 0; l < loops.length; l += 1) {
    const loop = loops[l];
    const { points } = loop;
    if (points.length === 0) continue;
    if (points.length === 1) {
      const only = points[0];
      if (distance(only, target) <= cornerDistance) {
        corner = only;
        cornerDistance = distance(only, target);
      }
      continue;
    }
    const bounds = loopBounds(loop);
    if (
      bounds &&
      (target.u < bounds.minU - pad || target.u > bounds.maxU + pad || target.v < bounds.minV - pad || target.v > bounds.maxV + pad)
    ) {
      continue;
    }
    let loopCircles: SectionCircle[] | null = null;
    const count = loop.closed ? points.length : points.length - 1;
    for (let i = 0; i < count; i += 1) {
      const a = points[i];
      const b = points[i + 1 === points.length ? 0 : i + 1];
      const minU = a.u < b.u ? a.u : b.u;
      const maxU = a.u > b.u ? a.u : b.u;
      const minV = a.v < b.v ? a.v : b.v;
      const maxV = a.v > b.v ? a.v : b.v;
      if (target.u < minU - pad || target.u > maxU + pad || target.v < minV - pad || target.v > maxV + pad) continue;
      const t = along(target, a, b);
      const clampedT = Math.min(1, Math.max(0, t));
      const closestU = a.u + (b.u - a.u) * clampedT;
      const closestV = a.v + (b.v - a.v) * clampedT;
      const away = Math.hypot(closestU - target.u, closestV - target.v);
      if (away > radius) continue;
      if (away < nearestDistance) {
        nearestDistance = away;
        nearest = { u: closestU, v: closestV };
        if (loopCircles === null) loopCircles = circlesOfLoop(loop);
        nearestCircle = loopCircles.find((circle) => Math.abs(distance(a, circle.center) - circle.radius) <= circleTolerance(circle) && Math.abs(distance(b, circle.center) - circle.radius) <= circleTolerance(circle) && Math.abs(distance(lerp(a, b, 0.5), circle.center) - circle.radius) <= 0.05 * circle.radius) ?? null;
      }
      const aAway = distance(a, target);
      if (aAway < cornerDistance) {
        cornerDistance = aAway;
        corner = a;
      }
      const bAway = distance(b, target);
      if (bAway < cornerDistance) {
        cornerDistance = bAway;
        corner = b;
      }
      if (from) {
        // Only a foot that lands on a non-degenerate segment itself: then the line from
        // `from` meets this wall square. On a curved wall that is the one
        // segment across from it; segments beside `from` on its own wall never
        // qualify, and its own segment gives back `from`, which measures nothing.
        const du = b.u - a.u;
        const dv = b.v - a.v;
        if (du * du + dv * dv < 1e-18) continue;
        const footShare = along(from, a, b);
        if (footShare < 0 || footShare > 1) continue;
        const foot = lerp(a, b, footShare);
        if (distance(foot, from) < 1e-6) continue;
        if (away < perpendicularDistance) {
          perpendicularDistance = away;
          perpendicular = foot;
        }
      }
    }
  }
  if (corner) return { point: corner, kind: "corner" };
  if (perpendicular) return { point: perpendicular, kind: "perpendicular" };
  if (nearest) {
    // On a round outline the point goes onto the true circle, not onto a side of the polygon it is
    // drawn as, so that a point across the centre from it is exactly one diameter away.
    const circle = nearestCircle as SectionCircle | null;
    const found = nearest as SectionPoint;
    if (circle) {
      const away = distance(found, circle.center);
      if (away > 1e-9 && Math.abs(away - circle.radius) <= 0.05 * circle.radius) {
        const scale = circle.radius / away;
        return { point: { u: circle.center.u + (found.u - circle.center.u) * scale, v: circle.center.v + (found.v - circle.center.v) * scale }, kind: "outline" };
      }
    }
    return { point: found, kind: "outline" };
  }
  return { point: { ...target }, kind: "free" };
}

/**
 * The distance between two points of the cut, and its parts along the
 * editor's axes as the position fields name them: X (width), Y (depth, z in
 * the scene) and Z (height, y in the scene).
 */
export function sectionMeasurement(
  a: SectionPoint,
  b: SectionPoint,
  axis: SectionPlaneAxis,
  offset: number,
  loops: readonly SectionLoop[] = [],
  frame: SectionFrame | null = null,
) {
  const [ax, ay, az] = sectionPointFromFrame(sectionPointToWorld(a, axis, offset), frame);
  const [bx, by, bz] = sectionPointFromFrame(sectionPointToWorld(b, axis, offset), frame);
  const deltaX = bx - ax;
  const deltaDepth = bz - az;
  const deltaHeight = by - ay;
  return {
    distance: Math.hypot(deltaX, deltaDepth, deltaHeight),
    deltaX,
    deltaDepth,
    deltaHeight,
    circle: circleMeasureKind(a, b, loops),
  };
}

/**
 * Whether two points measure a circle of the cut: "diameter" when they lie across the centre of one,
 * "radius" when one is the centre and the other lies on it. The panel then says Ø or R.
 */
export function circleMeasureKind(a: SectionPoint, b: SectionPoint, loops: readonly SectionLoop[]): "diameter" | "radius" | null {
  for (const circle of loops.flatMap(circlesOfLoop)) {
    const tolerance = circleTolerance(circle);
    const aAway = distance(a, circle.center);
    const bAway = distance(b, circle.center);
    if (Math.abs(aAway - circle.radius) <= tolerance && Math.abs(bAway - circle.radius) <= tolerance && distance(a, b) >= 2 * circle.radius - 2 * tolerance) return "diameter";
    if ((aAway <= tolerance && Math.abs(bAway - circle.radius) <= tolerance) || (bAway <= tolerance && Math.abs(aAway - circle.radius) <= tolerance)) return "radius";
  }
  return null;
}
