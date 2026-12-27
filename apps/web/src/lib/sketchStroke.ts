import type { CrossSection, ManifoldToplevel } from "manifold-3d";
import { freeManifold } from "@/lib/manifoldHandle";
import { orderedCadSketchPaths, orientedOpenPath, silhouetteSketchProfile, type OrderedCadSketchPath } from "@/lib/sketchCadProfile";
import type { SketchProfile, SketchStroke, SketchStrokeAlign, SketchStrokeCap, SketchStrokeJoin, SketchStrokeSide } from "@/types/layerling";

export { orientedOpenPath };

/**
 * Stroke for sketches (#154): instead of filling its outlines, a sketch can be drawn as a line of
 * a given width. A closed outline becomes a frame - its wall inside, outside or centred on the
 * drawn line, as in similar tools (a 0.2 mm outside stroke round a dovetail hole is a print
 * tolerance). An open line becomes a stripe with chosen corners and ends, centred or on one side
 * (#3115). The sketch keeps the drawn line; the stroked outline is worked out when the body is built.
 */

export const SKETCH_STROKE_ALIGNS: readonly SketchStrokeAlign[] = ["center", "inside", "outside", "grow", "shrink"];
export const SKETCH_STROKE_SIDES: readonly SketchStrokeSide[] = ["left", "right"];
export const SKETCH_STROKE_JOINS: readonly SketchStrokeJoin[] = ["miter", "round", "bevel"];
export const SKETCH_STROKE_CAPS: readonly SketchStrokeCap[] = ["flat", "square", "round"];
export const DEFAULT_SKETCH_STROKE: SketchStroke = { width: 2, align: "center", join: "miter", cap: "flat" };
export const MIN_SKETCH_STROKE_WIDTH = 0.05;
export const MAX_SKETCH_STROKE_WIDTH = 500;

/** Swaps left and right for a mirrored sketch (#3115); centred stays undefined. */
export function flippedSketchStrokeSide(side: SketchStrokeSide | undefined): SketchStrokeSide | undefined {
  return side === "left" ? "right" : side === "right" ? "left" : undefined;
}

/** The most pieces a curve is cut into, and the fewest; a short or flat curve needs few (#461). */
const CURVE_SAMPLES = 32;
const MIN_CURVE_SAMPLES = 4;
/** How far, in mm, the straight pieces may stray from the curve. */
const CURVE_TOLERANCE = 0.01;
const MITER_LIMIT = 4;

type Vec = { x: number; z: number };

export function normalizeSketchStroke(value: unknown): SketchStroke | undefined {
  if (!value || typeof value !== "object") return undefined;
  const candidate = value as Partial<SketchStroke>;
  const width = Number(candidate.width);
  if (!Number.isFinite(width) || width <= 0) return undefined;
  const edge = Number(candidate.edge);
  const side = candidate.side === "left" || candidate.side === "right" ? candidate.side : undefined;
  return {
    width: Math.max(MIN_SKETCH_STROKE_WIDTH, Math.min(MAX_SKETCH_STROKE_WIDTH, width)),
    align: SKETCH_STROKE_ALIGNS.includes(candidate.align as SketchStrokeAlign) ? candidate.align as SketchStrokeAlign : DEFAULT_SKETCH_STROKE.align,
    join: SKETCH_STROKE_JOINS.includes(candidate.join as SketchStrokeJoin) ? candidate.join as SketchStrokeJoin : DEFAULT_SKETCH_STROKE.join,
    cap: SKETCH_STROKE_CAPS.includes(candidate.cap as SketchStrokeCap) ? candidate.cap as SketchStrokeCap : DEFAULT_SKETCH_STROKE.cap,
    ...(Number.isFinite(edge) && edge > 0 ? { edge: Math.min(MAX_SKETCH_STROKE_WIDTH, edge) } : {}),
    ...(side ? { side } : {}),
  };
}

const lineKindsBySketch = new WeakMap<SketchProfile, { closed: boolean; open: boolean }>();

/**
 * Which kinds of lines the stroke finds in a sketch, walked as the body is built: a closed outline takes the position, an open
 * line is always centred (#3115). The walk the sketch draws with counts otherwise: a square with a spur is one open line there,
 * and a closed outline with a spur here. Kept per sketch, which is replaced on every change, never changed in place.
 */
export function sketchLineKinds(profile: SketchProfile): { closed: boolean; open: boolean } {
  let kinds = lineKindsBySketch.get(profile);
  if (!kinds) {
    const paths = orderedCadSketchPaths(profile);
    kinds = { closed: paths.some((path) => path.closed), open: paths.some((path) => !path.closed) };
    lineKindsBySketch.set(profile, kinds);
  }
  return kinds;
}

/** The stroke of a sketch as it is built: with open lines alone it is centred, whatever position the sketch keeps (#3115). */
export function builtSketchStroke(profile: SketchProfile): SketchStroke | undefined {
  const { stroke } = profile;
  if (!stroke || stroke.align === "center") return stroke;
  const { closed, open } = sketchLineKinds(profile);
  return open && !closed ? { ...stroke, align: "center" } : stroke;
}

/** The narrowest cutting edge, in mm: less is no flat top the kernel can still chamfer down to. */
export const MIN_SKETCH_STROKE_EDGE = 0.1;

/**
 * How far the 45° chamfer of a cutting edge (#982) reaches in from each side of the wall's top, in mm, or 0 for a flat top:
 * half of what the line is wider than its edge, and never more than most of the height. Only a wall has an edge -
 * a line inside, outside or centred; a wider or narrower area does not.
 */
export function strokeEdgeChamfer(stroke: SketchStroke | undefined, height: number): number {
  if (!stroke?.edge || !(stroke.align === "outside" || stroke.align === "inside" || stroke.align === "center")) return 0;
  const edge = Math.max(MIN_SKETCH_STROKE_EDGE, stroke.edge);
  if (edge >= stroke.width) return 0;
  return Math.min((stroke.width - edge) / 2, height * 0.9);
}

/**
 * How many straight pieces a cubic curve is cut into so none strays more than CURVE_TOLERANCE: the
 * error of n pieces is at most (1/8) * |B''| / n^2, with |B''| at most 6 times the larger second
 * difference of the control points. A traced drawing has hundreds of short curves; cutting each
 * into 32 made tens of thousands of edges that the kernel could not build in time (#461).
 */
function curveSampleCount(a: Vec, b: Vec, c: Vec, d: Vec): number {
  const second = Math.max(Math.hypot(a.x - 2 * b.x + c.x, a.z - 2 * b.z + c.z), Math.hypot(b.x - 2 * c.x + d.x, b.z - 2 * c.z + d.z));
  const pieces = Math.ceil(Math.sqrt((0.75 * second) / CURVE_TOLERANCE));
  return Math.max(MIN_CURVE_SAMPLES, Math.min(CURVE_SAMPLES, pieces));
}

/** A path as points, curves broken into short straight pieces; a closed path does not repeat its start. */
export function sampledPath(path: OrderedCadSketchPath): Vec[] {
  const samples: Vec[] = [];
  path.steps.forEach(({ segment, from, to }, stepIndex) => {
    if (stepIndex === 0) samples.push({ x: from.x, z: from.z });
    const forward = segment.startId === from.id;
    const first = forward ? from.handleOut : from.handleIn;
    const second = forward ? to.handleIn : to.handleOut;
    if ((segment.kind ?? "line") === "line" || !first || !second) {
      samples.push({ x: to.x, z: to.z });
      return;
    }
    const pieces = curveSampleCount(from, first, second, to);
    for (let index = 1; index <= pieces; index += 1) {
      const t = index / pieces;
      const u = 1 - t;
      samples.push({
        x: u ** 3 * from.x + 3 * u ** 2 * t * first.x + 3 * u * t ** 2 * second.x + t ** 3 * to.x,
        z: u ** 3 * from.z + 3 * u ** 2 * t * first.z + 3 * u * t ** 2 * second.z + t ** 3 * to.z,
      });
    }
  });
  const cleaned = samples.filter((point, index) => index === 0 || Math.hypot(point.x - samples[index - 1].x, point.z - samples[index - 1].z) > 1e-9);
  if (path.closed && cleaned.length > 1) {
    const last = cleaned[cleaned.length - 1];
    if (Math.hypot(last.x - cleaned[0].x, last.z - cleaned[0].z) < 1e-9) cleaned.pop();
  }
  return cleaned;
}

const toPolygon = (points: Vec[]) => points.map((point) => [point.x, point.z] as [number, number]);

/**
 * Every CrossSection lives in Manifold's WebAssembly memory until it is deleted; the preview
 * builds the stroke again on every edit, so each one is kept here and freed at the end.
 */
export type Keep = <T extends CrossSection>(section: T) => T;

function circleAt(runtime: ManifoldToplevel, keep: Keep, center: Vec, radius: number) {
  return keep(keep(runtime.CrossSection.circle(radius, 48)).translate([center.x, center.z]));
}

/** Positive area (counter-clockwise in x/z) for a triangle or quad, so Manifold keeps it. */
function ccw(points: Vec[]) {
  const area = points.reduce((sum, point, index) => {
    const next = points[(index + 1) % points.length];
    return sum + point.x * next.z - next.x * point.z;
  }, 0);
  return area < 0 ? [...points].reverse() : points;
}

/** Whether two non-adjacent segments properly cross each other (self-crossing open line). */
function segmentsProperlyCross(a1: Vec, a2: Vec, b1: Vec, b2: Vec): boolean {
  const cross = (p: Vec, q: Vec, r: Vec) => (q.x - p.x) * (r.z - p.z) - (q.z - p.z) * (r.x - p.x);
  const o1 = cross(a1, a2, b1);
  const o2 = cross(a1, a2, b2);
  const o3 = cross(b1, b2, a1);
  const o4 = cross(b1, b2, a2);
  return ((o1 > 1e-9 && o2 < -1e-9) || (o1 < -1e-9 && o2 > 1e-9))
    && ((o3 > 1e-9 && o4 < -1e-9) || (o3 < -1e-9 && o4 > 1e-9));
}

/** Squared distance from point (px, pz) to segment [a, b]. */
function distSqToSegment(px: number, pz: number, a: Vec, b: Vec): number {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const lenSq = dx * dx + dz * dz;
  const t = lenSq > 0 ? Math.max(0, Math.min(1, ((px - a.x) * dx + (pz - a.z) * dz) / lenSq)) : 0;
  const rx = px - (a.x + dx * t);
  const rz = pz - (a.z + dz * t);
  return rx * rx + rz * rz;
}

/** Circular sector from unit vector `fromDir` to `toDir` (angle <= pi) around `center` with `radius`. */
function sectorPolygon(center: Vec, fromDir: Vec, toDir: Vec, radius: number, segmentsPerCircle = 48): Vec[] {
  const startAngle = Math.atan2(fromDir.z, fromDir.x);
  const endAngle = Math.atan2(toDir.z, toDir.x);
  let delta = endAngle - startAngle;
  while (delta > Math.PI) delta -= 2 * Math.PI;
  while (delta < -Math.PI) delta += 2 * Math.PI;
  const steps = Math.max(2, Math.ceil((Math.abs(delta) / (2 * Math.PI)) * segmentsPerCircle));
  const pts: Vec[] = [center];
  for (let s = 0; s <= steps; s += 1) {
    const angle = startAngle + (delta * s) / steps;
    pts.push({ x: center.x + Math.cos(angle) * radius, z: center.z + Math.sin(angle) * radius });
  }
  return pts;
}

/** Semicircle over an end edge from `start` to `end` bulging in unit direction `outDir`. */
function semicircleCapPolygon(start: Vec, end: Vec, outDir: Vec, radius: number): Vec[] {
  const center = { x: (start.x + end.x) / 2, z: (start.z + end.z) / 2 };
  const fromDir = { x: (start.x - center.x) / radius, z: (start.z - center.z) / radius };
  const steps = 24;
  // Choose sweep sign so midpoint aligns with `outDir`.
  const cross = fromDir.x * outDir.z - fromDir.z * outDir.x;
  const sign = cross >= 0 ? 1 : -1;
  const startAngle = Math.atan2(fromDir.z, fromDir.x);
  const pts: Vec[] = [];
  for (let s = 0; s <= steps; s += 1) {
    const angle = startAngle + (sign * Math.PI * s) / steps;
    pts.push({ x: center.x + Math.cos(angle) * radius, z: center.z + Math.sin(angle) * radius });
  }
  return pts;
}

/**
 * An open line of `width` lying strictly on one side (`stroke.side`), with the drawn line as its edge (#3115).
 * Ray rule: a point belongs to the stroke if a straight ray from its owner reaches it within the piece's normal
 * extent on the chosen side without crossing another non-crossing segment of the line (along the normal for strips,
 * radially from the vertex for joins and caps). Each piece subtracts only the shadow behind segments that hit it:
 * starting `WELD` behind a segment hit from its forbidden side so pieces weld seamlessly to that segment's strip,
 * or cutting exactly at the line when hit from its allowed side.
 */
function strokeOpenPathOneSided(runtime: ManifoldToplevel, keep: Keep, points: Vec[], stroke: SketchStroke): CrossSection | null {
  if (points.length < 2 || !stroke.side) return null;
  const w = stroke.width;
  const half = w / 2;
  const WELD = 1e-4;
  // In sketch coordinates (+x right, +z down): left of travel (dx, dz) is (dz, -dx); right is (-dz, dx).
  const sideSign = stroke.side === "left" ? -1 : 1;
  const segCount = points.length - 1;
  const segLens = new Float64Array(segCount);
  const dirs: Vec[] = [];
  const normals: Vec[] = [];
  for (let i = 0; i < segCount; i += 1) {
    const dx = points[i + 1].x - points[i].x;
    const dz = points[i + 1].z - points[i].z;
    const len = Math.hypot(dx, dz) || 1;
    segLens[i] = Math.hypot(dx, dz);
    const d = { x: dx / len, z: dz / len };
    dirs.push(d);
    normals.push({ x: -d.z * sideSign, z: d.x * sideSign });
  }
  const isOuter = new Array<boolean>(points.length).fill(false);
  const isFoldback = new Array<boolean>(points.length).fill(false);
  const isCollinear = new Array<boolean>(points.length).fill(false);
  for (let i = 1; i + 1 < points.length; i += 1) {
    const turn = dirs[i - 1].x * dirs[i].z - dirs[i - 1].z * dirs[i].x;
    if (turn * sideSign < -1e-9) isOuter[i] = true;
    else if (turn * sideSign <= 1e-9) {
      const dot = dirs[i - 1].x * dirs[i].x + dirs[i - 1].z * dirs[i].z;
      if (dot < 0) isFoldback[i] = true;
      else isCollinear[i] = true;
    }
  }

  // Precompute segment bounding boxes sorted along the wider axis (with prefix max) so crossing detection
  // and nearby-segment lookup stay near-linear instead of quadratic on long polylines (#3115).
  const segMinX = new Float64Array(segCount);
  const segMaxX = new Float64Array(segCount);
  const segMinZ = new Float64Array(segCount);
  const segMaxZ = new Float64Array(segCount);
  let totalMinX = Infinity;
  let totalMaxX = -Infinity;
  let totalMinZ = Infinity;
  let totalMaxZ = -Infinity;
  for (let i = 0; i < segCount; i += 1) {
    const a = points[i];
    const b = points[i + 1];
    const minX = a.x < b.x ? a.x : b.x;
    const maxX = a.x > b.x ? a.x : b.x;
    const minZ = a.z < b.z ? a.z : b.z;
    const maxZ = a.z > b.z ? a.z : b.z;
    segMinX[i] = minX;
    segMaxX[i] = maxX;
    segMinZ[i] = minZ;
    segMaxZ[i] = maxZ;
    if (minX < totalMinX) totalMinX = minX;
    if (maxX > totalMaxX) totalMaxX = maxX;
    if (minZ < totalMinZ) totalMinZ = minZ;
    if (maxZ > totalMaxZ) totalMaxZ = maxZ;
  }
  const sweepX = (totalMaxX - totalMinX) >= (totalMaxZ - totalMinZ);
  const pMin = sweepX ? segMinX : segMinZ;
  const pMax = sweepX ? segMaxX : segMaxZ;
  const sMin = sweepX ? segMinZ : segMinX;
  const sMax = sweepX ? segMaxZ : segMaxX;
  const sortedSegs = Array.from({ length: segCount }, (_, i) => i).sort((a, b) => pMin[a] - pMin[b]);
  const sortedMin = new Float64Array(segCount);
  const prefixMax = new Float64Array(segCount);
  let runningMax = -Infinity;
  for (let k = 0; k < segCount; k += 1) {
    const idx = sortedSegs[k];
    sortedMin[k] = pMin[idx];
    if (pMax[idx] > runningMax) runningMax = pMax[idx];
    prefixMax[k] = runningMax;
  }

  // Track self-crossing segment pairs so a line crossing itself stays a union as today.
  const crossingPairs = new Set<string>();
  const pairKey = (i: number, j: number) => (i < j ? `${i}:${j}` : `${j}:${i}`);
  for (let a = 0; a < segCount; a += 1) {
    const i = sortedSegs[a];
    const maxPrimary = pMax[i];
    const minSecondary = sMin[i];
    const maxSecondary = sMax[i];
    for (let b = a + 1; b < segCount; b += 1) {
      if (sortedMin[b] > maxPrimary) break;
      const j = sortedSegs[b];
      if (Math.abs(i - j) < 2) continue;
      if (sMax[j] < minSecondary || sMin[j] > maxSecondary) continue;
      if (segmentsProperlyCross(points[i], points[i + 1], points[j], points[j + 1])) {
        crossingPairs.add(pairKey(i, j));
      }
    }
  }
  const hasCrossings = crossingPairs.size > 0;
  const crosses = (a: number, b: number) => hasCrossings && crossingPairs.has(pairKey(a, b));

  const upperBound = (queryMaxP: number): number => {
    let lo = 0;
    let hi = segCount;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (sortedMin[mid] <= queryMaxP) lo = mid + 1;
      else hi = mid;
    }
    return lo;
  };

  const clipStrip = (i: number, uMin: number, uMax: number): CrossSection | null => {
    const a = points[i];
    const t = dirs[i];
    const n = normals[i];
    const pt = (u: number, v: number): Vec => ({ x: a.x + t.x * u + n.x * v, z: a.z + t.z * u + n.z * v });
    const rawPoly = [pt(uMin, 0), pt(uMax, 0), pt(uMax, w), pt(uMin, w)];
    let polyMinX = Infinity, polyMaxX = -Infinity, polyMinZ = Infinity, polyMaxZ = -Infinity;
    for (const p of rawPoly) {
      if (p.x < polyMinX) polyMinX = p.x;
      if (p.x > polyMaxX) polyMaxX = p.x;
      if (p.z < polyMinZ) polyMinZ = p.z;
      if (p.z > polyMaxZ) polyMaxZ = p.z;
    }
    const queryMinP = (sweepX ? polyMinX : polyMinZ) - WELD;
    const queryMaxP = (sweepX ? polyMaxX : polyMaxZ) + WELD;
    const queryMinS = (sweepX ? polyMinZ : polyMinX) - WELD;
    const queryMaxS = (sweepX ? polyMaxZ : polyMaxX) + WELD;

    const shadows: CrossSection[] = [];
    for (let k = upperBound(queryMaxP) - 1; k >= 0; k -= 1) {
      if (prefixMax[k] < queryMinP) break;
      const j = sortedSegs[k];
      if (j === i || pMax[j] < queryMinP || sMax[j] < queryMinS || sMin[j] > queryMaxS) continue;
      if (crosses(i, j)) continue;

      const aj = points[j];
      const bj = points[j + 1];
      let u1 = (aj.x - a.x) * t.x + (aj.z - a.z) * t.z;
      let v1 = (aj.x - a.x) * n.x + (aj.z - a.z) * n.z;
      let u2 = (bj.x - a.x) * t.x + (bj.z - a.z) * t.z;
      let v2 = (bj.x - a.x) * n.x + (bj.z - a.z) * n.z;
      let idx1 = j;
      let idx2 = j + 1;
      if (u1 > u2) {
        const tu = u1; u1 = u2; u2 = tu;
        const tv = v1; v1 = v2; v2 = tv;
        const ti = idx1; idx1 = idx2; idx2 = ti;
      }
      if (u2 <= uMin + 1e-12 || u1 >= uMax - 1e-12 || u2 - u1 <= 1e-12) continue;
      // Weld adjacent monotonic shadows at shared interior vertices and overhang strip edges slightly so Clipper2
      // leaves no 1e-7 collinear needle slivers.
      const SHADOW_WELD = 1e-5;
      const EDGE_OVERHANG = 1e-4;
      const slope = (v2 - v1) / (u2 - u1);
      if (idx1 > 0 && idx1 < segCount) {
        const other = idx1 === j ? points[j - 1] : points[j + 2];
        const uOther = (other.x - a.x) * t.x + (other.z - a.z) * t.z;
        if (uOther < u1 - 1e-12) {
          const pad = Math.min(SHADOW_WELD, (u1 - uOther) * 0.25);
          u1 -= pad;
          v1 -= slope * pad;
        }
      }
      if (idx2 > 0 && idx2 < segCount) {
        const other = idx2 === j + 1 ? points[j + 2] : points[j - 1];
        const uOther = (other.x - a.x) * t.x + (other.z - a.z) * t.z;
        if (uOther > u2 + 1e-12) {
          const pad = Math.min(SHADOW_WELD, (uOther - u2) * 0.25);
          u2 += pad;
          v2 += slope * pad;
        }
      }
      const clipMin = uMin - EDGE_OVERHANG;
      const clipMax = uMax + EDGE_OVERHANG;
      if (u1 < clipMin) {
        const f = (clipMin - u1) / (u2 - u1);
        v1 += (v2 - v1) * f;
        u1 = clipMin;
      }
      if (u2 > clipMax) {
        const f = (clipMax - u1) / (u2 - u1);
        v2 = v1 + (v2 - v1) * f;
        u2 = clipMax;
      }
      if (u2 - u1 <= 1e-12) continue;
      if (v1 <= 1e-12 && v2 <= 1e-12) continue;
      if (v1 < 0) {
        const f = -v1 / (v2 - v1);
        u1 += (u2 - u1) * f;
        v1 = 0;
      } else if (v2 < 0) {
        const f = v1 / (v1 - v2);
        u2 = u1 + (u2 - u1) * f;
        v2 = 0;
      }
      if (u2 - u1 <= 1e-12) continue;

      const hitFromForbidden = n.x * normals[j].x + n.z * normals[j].z > 0;
      const vShift = hitFromForbidden ? WELD : 0;
      const sv1 = v1 + vShift;
      const sv2 = v2 + vShift;
      if (sv1 >= w - 1e-12 && sv2 >= w - 1e-12) continue;

      const farV = Math.max(w + 1, sv1 + 1, sv2 + 1);
      const shadow = ccw([pt(u1, sv1), pt(u2, sv2), pt(u2, farV), pt(u1, farV)]);
      shadows.push(keep(new runtime.CrossSection([toPolygon(shadow)])));
    }

    let section = keep(new runtime.CrossSection([toPolygon(ccw(rawPoly))]));
    if (shadows.length > 0) {
      const shadowUnion = shadows.length === 1 ? shadows[0] : keep(runtime.CrossSection.union(shadows));
      section = keep(section.subtract(shadowUnion));
      if (section.isEmpty() || section.area() <= 1e-12) return null;
    }
    return section;
  };

  const clipRadial = (rawPoly: Vec[], origin: Vec, skipA: number, skipB: number): CrossSection | null => {
    let area2 = 0;
    let polyMinX = origin.x, polyMaxX = origin.x, polyMinZ = origin.z, polyMaxZ = origin.z;
    let reach = 0;
    for (let idx = 0; idx < rawPoly.length; idx += 1) {
      const p = rawPoly[idx];
      const next = rawPoly[(idx + 1) % rawPoly.length];
      area2 += p.x * next.z - next.x * p.z;
      if (p.x < polyMinX) polyMinX = p.x;
      if (p.x > polyMaxX) polyMaxX = p.x;
      if (p.z < polyMinZ) polyMinZ = p.z;
      if (p.z > polyMaxZ) polyMaxZ = p.z;
      const d = Math.hypot(p.x - origin.x, p.z - origin.z);
      if (d > reach) reach = d;
    }
    if (Math.abs(area2) * 0.5 <= 1e-12) return null;
    const ordered = area2 < 0 ? [...rawPoly].reverse() : rawPoly;
    const reachSq = (reach + WELD) * (reach + WELD);
    const queryMinP = (sweepX ? polyMinX : polyMinZ) - WELD;
    const queryMaxP = (sweepX ? polyMaxX : polyMaxZ) + WELD;
    const queryMinS = (sweepX ? polyMinZ : polyMinX) - WELD;
    const queryMaxS = (sweepX ? polyMaxZ : polyMaxX) + WELD;

    const shadows: CrossSection[] = [];
    for (let k = upperBound(queryMaxP) - 1; k >= 0; k -= 1) {
      if (prefixMax[k] < queryMinP) break;
      const j = sortedSegs[k];
      if (j === skipA || j === skipB || pMax[j] < queryMinP || sMax[j] < queryMinS || sMin[j] > queryMaxS) continue;
      if (crosses(skipA, j) || (skipB >= 0 && crosses(skipB, j))) continue;

      let aj = points[j];
      let bj = points[j + 1];
      if (distSqToSegment(origin.x, origin.z, aj, bj) >= reachSq) continue;

      let vAx = aj.x - origin.x;
      let vAz = aj.z - origin.z;
      let vBx = bj.x - origin.x;
      let vBz = bj.z - origin.z;
      let dA = Math.hypot(vAx, vAz);
      let dB = Math.hypot(vBx, vBz);
      if (dA < 1e-12 || dB < 1e-12) continue;
      const cross = vAx * vBz - vAz * vBx;
      // Collinear segment (origin on segment j's line, e.g. a 180-deg foldback return segment with a cap origin
      // 1e-6 along the start/end segment): compare |cross|/segLens[j] against coordinate-scaled float64 noise too,
      // otherwise rounding in bj - origin makes a nearly-opposite pair cast a half-plane shadow over the cap.
      const coordScale = Math.max(1, Math.abs(origin.x), Math.abs(origin.z), Math.abs(aj.x), Math.abs(aj.z), Math.abs(bj.x), Math.abs(bj.z));
      if (Math.abs(cross) <= Math.max(1e-12 * dA * dB, 1e-11 * segLens[j] * coordScale)) continue;

      // Weld adjacent monotonic radial shadows at shared interior vertices so Clipper2 leaves no 1e-7 needle slits.
      const RADIAL_WELD = 1e-5;
      if (j > 0) {
        const prev = points[j - 1];
        const prevCross = (prev.x - origin.x) * vAz - (prev.z - origin.z) * vAx;
        if (prevCross * cross > 1e-12 * dA * dB) {
          const pad = Math.min(RADIAL_WELD, segLens[j - 1] * 0.25);
          aj = { x: aj.x - dirs[j].x * pad, z: aj.z - dirs[j].z * pad };
          vAx = aj.x - origin.x;
          vAz = aj.z - origin.z;
          dA = Math.hypot(vAx, vAz);
        }
      }
      if (j + 1 < segCount) {
        const next = points[j + 2];
        const nextCross = vBx * (next.z - origin.z) - vBz * (next.x - origin.x);
        if (nextCross * cross > 1e-12 * dA * dB) {
          const pad = Math.min(RADIAL_WELD, segLens[j + 1] * 0.25);
          bj = { x: bj.x + dirs[j].x * pad, z: bj.z + dirs[j].z * pad };
          vBx = bj.x - origin.x;
          vBz = bj.z - origin.z;
          dB = Math.hypot(vBx, vBz);
        }
      }
      if (dA < 1e-12 || dB < 1e-12) continue;

      const uAx = vAx / dA;
      const uAz = vAz / dA;
      const uBx = vBx / dB;
      const uBz = vBz / dB;
      const signedO = (origin.x - aj.x) * normals[j].x + (origin.z - aj.z) * normals[j].z;
      const shift = signedO < 0 ? WELD : 0;
      const sA = { x: aj.x + uAx * shift, z: aj.z + uAz * shift };
      const sB = { x: bj.x + uBx * shift, z: bj.z + uBz * shift };
      const farR = Math.max(reach * 2 + 10, dA + reach + 1, dB + reach + 1);
      const farA = { x: origin.x + uAx * farR, z: origin.z + uAz * farR };
      const farB = { x: origin.x + uBx * farR, z: origin.z + uBz * farR };

      let shadowPoly: Vec[];
      if (uAx * uBx + uAz * uBz > 0) {
        shadowPoly = [sA, sB, farB, farA];
      } else {
        let bisX = uAx + uBx;
        let bisZ = uAz + uBz;
        const bisLen = Math.hypot(bisX, bisZ);
        if (bisLen > 1e-6) {
          bisX /= bisLen;
          bisZ /= bisLen;
        } else {
          // Angle near pi: perpendicular to segment j pointing away from origin.
          bisX = -dirs[j].z;
          bisZ = dirs[j].x;
          if (bisX * vAx + bisZ * vAz < 0) {
            bisX = -bisX;
            bisZ = -bisZ;
          }
        }
        const farMid = { x: origin.x + bisX * (farR * 1.5), z: origin.z + bisZ * (farR * 1.5) };
        shadowPoly = [sA, sB, farB, farMid, farA];
      }
      shadows.push(keep(new runtime.CrossSection([toPolygon(ccw(shadowPoly))])));
    }

    let section = keep(new runtime.CrossSection([toPolygon(ordered)]));
    if (shadows.length > 0) {
      const shadowUnion = shadows.length === 1 ? shadows[0] : keep(runtime.CrossSection.union(shadows));
      section = keep(section.subtract(shadowUnion));
      if (section.isEmpty() || section.area() <= 1e-12) return null;
    }
    return section;
  };

  const pieces: CrossSection[] = [];
  for (let i = 0; i < segCount; i += 1) {
    const uMin = i > 0 && isCollinear[i] ? -Math.min(WELD, segLens[i - 1] * 0.5) : 0;
    const piece = clipStrip(i, uMin, segLens[i]);
    if (piece) pieces.push(piece);
  }

  for (let i = 1; i + 1 < points.length; i += 1) {
    const corner = points[i];
    if (isFoldback[i]) {
      if (stroke.join !== "round") continue;
      const ov = Math.min(WELD, segLens[i - 1] * 0.5, segLens[i] * 0.5);
      const start = { x: corner.x + normals[i - 1].x * w, z: corner.z + normals[i - 1].z * w };
      const end = { x: corner.x + normals[i].x * w, z: corner.z + normals[i].z * w };
      const foldPoly = semicircleCapPolygon(start, end, dirs[i - 1], w);
      if (ov > 1e-9) {
        foldPoly.push(
          { x: end.x - dirs[i - 1].x * ov, z: end.z - dirs[i - 1].z * ov },
          { x: start.x - dirs[i - 1].x * ov, z: start.z - dirs[i - 1].z * ov },
        );
      }
      const piece = clipRadial(foldPoly, corner, i - 1, i);
      if (piece) pieces.push(piece);
      continue;
    }
    if (!isOuter[i]) continue;
    const ovA = Math.min(WELD, segLens[i - 1] * 0.5);
    const ovB = Math.min(WELD, segLens[i] * 0.5);
    const outerBefore = { x: corner.x + normals[i - 1].x * w, z: corner.z + normals[i - 1].z * w };
    const outerAfter = { x: corner.x + normals[i].x * w, z: corner.z + normals[i].z * w };
    let arcPts: Vec[];
    if (stroke.join === "round") {
      arcPts = sectorPolygon(corner, normals[i - 1], normals[i], w, 48).slice(1);
    } else {
      arcPts = [outerBefore, outerAfter];
      if (stroke.join === "miter") {
        const bisector = { x: outerBefore.x + outerAfter.x - 2 * corner.x, z: outerBefore.z + outerAfter.z - 2 * corner.z };
        const bisectorLength = Math.hypot(bisector.x, bisector.z);
        const cosHalf = bisectorLength / (2 * w);
        const miterLength = cosHalf > 1e-6 ? w / cosHalf : Number.POSITIVE_INFINITY;
        if (miterLength <= w * MITER_LIMIT && bisectorLength > 1e-9) {
          const tip = { x: corner.x + (bisector.x / bisectorLength) * miterLength, z: corner.z + (bisector.z / bisectorLength) * miterLength };
          arcPts.splice(1, 0, tip);
        }
      }
    }
    // Overlap the join by `WELD` into each adjacent strip along the strip, never across the drawn line.
    const joinPoly: Vec[] = [corner];
    if (ovA > 1e-9) {
      joinPoly.push(
        { x: corner.x - dirs[i - 1].x * ovA, z: corner.z - dirs[i - 1].z * ovA },
        { x: outerBefore.x - dirs[i - 1].x * ovA, z: outerBefore.z - dirs[i - 1].z * ovA },
      );
    }
    joinPoly.push(...arcPts);
    if (ovB > 1e-9) {
      joinPoly.push(
        { x: outerAfter.x + dirs[i].x * ovB, z: outerAfter.z + dirs[i].z * ovB },
        { x: corner.x + dirs[i].x * ovB, z: corner.z + dirs[i].z * ovB },
      );
    }
    const piece = clipRadial(joinPoly, corner, i - 1, i);
    if (piece) pieces.push(piece);
  }

  if (stroke.cap === "square" || stroke.cap === "round") {
    const ovStart = Math.min(WELD, segLens[0] * 0.5);
    const epsStart = Math.min(1e-6, segLens[0] * 0.25);
    const startOrigin = { x: points[0].x + dirs[0].x * epsStart, z: points[0].z + dirs[0].z * epsStart };
    const startEdgeEnd = { x: points[0].x + normals[0].x * w, z: points[0].z + normals[0].z * w };
    const startPoly: Vec[] = stroke.cap === "square"
      ? [
        { x: points[0].x + dirs[0].x * ovStart, z: points[0].z + dirs[0].z * ovStart },
        { x: startEdgeEnd.x + dirs[0].x * ovStart, z: startEdgeEnd.z + dirs[0].z * ovStart },
        { x: startEdgeEnd.x - dirs[0].x * half, z: startEdgeEnd.z - dirs[0].z * half },
        { x: points[0].x - dirs[0].x * half, z: points[0].z - dirs[0].z * half },
      ]
      : [
        ...semicircleCapPolygon(points[0], startEdgeEnd, { x: -dirs[0].x, z: -dirs[0].z }, half),
        ...(ovStart > 1e-9
          ? [
            { x: startEdgeEnd.x + dirs[0].x * ovStart, z: startEdgeEnd.z + dirs[0].z * ovStart },
            { x: points[0].x + dirs[0].x * ovStart, z: points[0].z + dirs[0].z * ovStart },
          ]
          : []),
      ];
    const startCap = clipRadial(startPoly, startOrigin, 0, -1);
    if (startCap) pieces.push(startCap);

    const last = points.length - 1;
    const lastSeg = segCount - 1;
    const ovEnd = Math.min(WELD, segLens[lastSeg] * 0.5);
    const epsEnd = Math.min(1e-6, segLens[lastSeg] * 0.25);
    const endOrigin = { x: points[last].x - dirs[lastSeg].x * epsEnd, z: points[last].z - dirs[lastSeg].z * epsEnd };
    const endEdgeEnd = { x: points[last].x + normals[lastSeg].x * w, z: points[last].z + normals[lastSeg].z * w };
    const endPoly: Vec[] = stroke.cap === "square"
      ? [
        { x: points[last].x - dirs[lastSeg].x * ovEnd, z: points[last].z - dirs[lastSeg].z * ovEnd },
        { x: endEdgeEnd.x - dirs[lastSeg].x * ovEnd, z: endEdgeEnd.z - dirs[lastSeg].z * ovEnd },
        { x: endEdgeEnd.x + dirs[lastSeg].x * half, z: endEdgeEnd.z + dirs[lastSeg].z * half },
        { x: points[last].x + dirs[lastSeg].x * half, z: points[last].z + dirs[lastSeg].z * half },
      ]
      : [
        ...semicircleCapPolygon(points[last], endEdgeEnd, dirs[lastSeg], half),
        ...(ovEnd > 1e-9
          ? [
            { x: endEdgeEnd.x - dirs[lastSeg].x * ovEnd, z: endEdgeEnd.z - dirs[lastSeg].z * ovEnd },
            { x: points[last].x - dirs[lastSeg].x * ovEnd, z: points[last].z - dirs[lastSeg].z * ovEnd },
          ]
          : []),
      ];
    const endCap = clipRadial(endPoly, endOrigin, lastSeg, -1);
    if (endCap) pieces.push(endCap);
  }

  if (!pieces.length) return null;
  return keep(runtime.CrossSection.union(pieces));
}

/** An open line of `width`, centred on it or on one side: one bar per piece, the corners and ends filled as chosen. */
function strokeOpenPath(runtime: ManifoldToplevel, keep: Keep, points: Vec[], stroke: SketchStroke): CrossSection | null {
  if (stroke.side) return strokeOpenPathOneSided(runtime, keep, points, stroke);
  if (points.length < 2) return null;
  const half = stroke.width / 2;
  const pieces: CrossSection[] = [];
  const direction = (a: Vec, b: Vec) => {
    const length = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    return { x: (b.x - a.x) / length, z: (b.z - a.z) / length };
  };
  const ends = points.map((point) => ({ ...point }));
  if (stroke.cap === "square") {
    const startDirection = direction(ends[1], ends[0]);
    ends[0] = { x: ends[0].x + startDirection.x * half, z: ends[0].z + startDirection.z * half };
    const last = ends.length - 1;
    const endDirection = direction(ends[last - 1], ends[last]);
    ends[last] = { x: ends[last].x + endDirection.x * half, z: ends[last].z + endDirection.z * half };
  }
  for (let index = 0; index + 1 < ends.length; index += 1) {
    const a = ends[index];
    const b = ends[index + 1];
    const d = direction(a, b);
    const n = { x: -d.z * half, z: d.x * half };
    pieces.push(keep(new runtime.CrossSection([toPolygon(ccw([
      { x: a.x + n.x, z: a.z + n.z },
      { x: b.x + n.x, z: b.z + n.z },
      { x: b.x - n.x, z: b.z - n.z },
      { x: a.x - n.x, z: a.z - n.z },
    ]))])));
  }
  for (let index = 1; index + 1 < points.length; index += 1) {
    const corner = points[index];
    if (stroke.join === "round") {
      pieces.push(circleAt(runtime, keep, corner, half));
      continue;
    }
    const before = direction(points[index - 1], corner);
    const after = direction(corner, points[index + 1]);
    const turn = before.x * after.z - before.z * after.x;
    if (Math.abs(turn) < 1e-9) continue;
    // The gap opens on the outer side of the turn.
    const side = turn > 0 ? -1 : 1;
    const outerBefore = { x: corner.x - before.z * half * side, z: corner.z + before.x * half * side };
    const outerAfter = { x: corner.x - after.z * half * side, z: corner.z + after.x * half * side };
    const wedge = [corner, outerBefore, outerAfter];
    if (stroke.join === "miter") {
      const bisector = { x: outerBefore.x + outerAfter.x - 2 * corner.x, z: outerBefore.z + outerAfter.z - 2 * corner.z };
      const bisectorLength = Math.hypot(bisector.x, bisector.z);
      const cosHalf = bisectorLength / (2 * half);
      const miterLength = cosHalf > 1e-6 ? half / cosHalf : Number.POSITIVE_INFINITY;
      if (miterLength <= half * MITER_LIMIT && bisectorLength > 1e-9) {
        const tip = { x: corner.x + (bisector.x / bisectorLength) * miterLength, z: corner.z + (bisector.z / bisectorLength) * miterLength };
        wedge.splice(2, 0, tip);
      }
    }
    pieces.push(keep(new runtime.CrossSection([toPolygon(ccw(wedge))])));
  }
  if (stroke.cap === "round") {
    pieces.push(circleAt(runtime, keep, points[0], half), circleAt(runtime, keep, points[points.length - 1], half));
  }
  return keep(runtime.CrossSection.union(pieces));
}

/**
 * A filled region as the stroke asks: a frame of `width` inside, outside or centred on its
 * edge, or ("grow", #215) the region itself widened by `width`, or ("shrink", #558) narrowed by it - a filled base layer under a
 * text or logo for a multicolour print. Text fills (textFill.ts) use this for their letters.
 */
export function strokeRegion(keep: Keep, region: CrossSection, stroke: SketchStroke): CrossSection {
  const joinType = stroke.join === "round" ? "Round" : stroke.join === "bevel" ? "Square" : "Miter";
  const grow = (delta: number) => (delta === 0 ? region : keep(region.offset(delta, joinType, MITER_LIMIT, 48)));
  if (stroke.align === "grow") return grow(stroke.width);
  if (stroke.align === "shrink") return grow(-stroke.width);
  const [outerDelta, innerDelta] = stroke.align === "inside"
    ? [0, -stroke.width]
    : stroke.align === "outside"
      ? [stroke.width, 0]
      : [stroke.width / 2, -stroke.width / 2];
  return keep(grow(outerDelta).subtract(grow(innerDelta)));
}

/** The closed outlines as a frame of `width`: inside, outside or centred on the drawn line, or widened. */
function strokeClosedPaths(runtime: ManifoldToplevel, keep: Keep, loops: Vec[][], stroke: SketchStroke): CrossSection | null {
  if (!loops.length) return null;
  const region = keep(new runtime.CrossSection(loops.map(toPolygon), "EvenOdd"));
  return strokeRegion(keep, region, stroke);
}

/**
 * The outline the stroked sketch fills, as a sketch of straight lines the usual extrusion builds.
 * Null when there is nothing to stroke (no stroke set, or the lines left no area).
 */
export function strokedSketchProfile(runtime: ManifoldToplevel, profile: SketchProfile, options: { clipToRevolveSide?: boolean } = {}): SketchProfile | null {
  const stroke = normalizeSketchStroke(profile.stroke);
  if (!stroke) return null;
  const paths = orderedCadSketchPaths(profile);
  const closed = paths.filter((path) => path.closed).map(sampledPath).filter((loop) => loop.length >= 3);
  const open = paths.filter((path) => !path.closed).map((path) => sampledPath(stroke.side ? orientedOpenPath(path, profile.segments) : path)).filter((line) => line.length >= 2);
  const made: CrossSection[] = [];
  const keep: Keep = (section) => {
    made.push(section);
    return section;
  };
  let polygons: ReturnType<CrossSection["toPolygons"]>;
  try {
    const parts = [strokeClosedPaths(runtime, keep, closed, stroke), ...open.map((line) => strokeOpenPath(runtime, keep, line, stroke))]
      .filter((part): part is CrossSection => Boolean(part));
    if (!parts.length) return null;
    const stroked = keep(keep(runtime.CrossSection.union(parts)).simplify(1e-6));
    // A revolve turns what lies left of its axis (x <= 0); a wide line near the axis may reach across it.
    const result = options.clipToRevolveSide
      ? keep(stroked.intersect(keep(new runtime.CrossSection([[[-1e6, -1e6], [0, -1e6], [0, 1e6], [-1e6, 1e6]]]))))
      : stroked;
    polygons = result.toPolygons();
    if (!polygons.length || result.area() <= 1e-9) return null;
  } finally {
    new Set(made).forEach(freeManifold);
  }
  const points: SketchProfile["points"] = [];
  const segments: SketchProfile["segments"] = [];
  polygons.forEach((polygon, loopIndex) => {
    const ids = polygon.map((_, index) => `stroke-${loopIndex}-${index}`);
    polygon.forEach(([x, z], index) => points.push({ id: ids[index], x, z }));
    ids.forEach((id, index) => segments.push({ id: `stroke-${loopIndex}-s${index}`, startId: id, endId: ids[(index + 1) % ids.length], kind: "line" }));
  });
  return { points, segments };
}

/**
 * A sketch with No holes and a "Wider" line (#215) whose wider parts close a pocket between
 * them: the polygon stroke of its outline with only the outer rings kept, so the pocket is filled
 * as for a text. Null when no pocket closes - the exact build of the line is the better one then -
 * or when the line leaves nothing. `profile` is the sketch with its own holes already left out.
 */
export function filledGrowPockets(runtime: ManifoldToplevel, profile: SketchProfile): SketchProfile | null {
  if (builtSketchStroke(profile)?.align !== "grow") return null;
  const stroked = strokedSketchProfile(runtime, profile);
  if (!stroked) return null;
  const filled = silhouetteSketchProfile(stroked);
  const closedRings = (sketch: SketchProfile) => orderedCadSketchPaths(sketch).filter((path) => path.closed).length;
  return closedRings(filled) < closedRings(stroked) ? filled : null;
}

/** How high one step of a stepped cutting edge is, in mm: half a usual print layer, so the printer draws it as a slope. */
const EDGE_STEP = 0.1;

/**
 * A wall with its cutting edge in fine steps, as a mesh (#982), where the kernel cannot chamfer the outline - a logo's sharp
 * points and pieces a hundredth of a millimetre long. Below the edge the wall is the stroke of the closed outlines; above it,
 * `chamfer` mm high, come steps of EDGE_STEP mm, each set in by one step on both sides, so the top is as narrow as the 45°
 * chamfer would leave it. A 0.2 mm print layer cannot tell the steps from the slope. The polygon offsets (Manifold) do not
 * fail where the kernel's chamfer does. Positions with y up, from 0 to `height`; null without a closed outline, for a stroke
 * that is no wall, or when a step leaves nothing.
 */
export function steppedEdgeWall(runtime: ManifoldToplevel, profile: SketchProfile, height: number, chamfer: number): { positions: Float32Array; indices: Uint32Array } | null {
  const stroke = normalizeSketchStroke(profile.stroke);
  if (!stroke || !(stroke.align === "outside" || stroke.align === "inside" || stroke.align === "center")) return null;
  if (!(chamfer > 0) || chamfer >= height) return null;
  const paths = orderedCadSketchPaths(profile);
  if (paths.some((path) => !path.closed)) return null;
  const loops = paths.map(sampledPath).filter((loop) => loop.length >= 3);
  if (!loops.length) return null;
  const made: Array<{ delete(): void }> = [];
  const keep = <T extends { delete(): void }>(item: T) => {
    made.push(item);
    return item;
  };
  try {
    const region = keep(new runtime.CrossSection(loops.map(toPolygon), "EvenOdd"));
    const joinType = stroke.join === "round" ? "Round" : stroke.join === "bevel" ? "Square" : "Miter";
    const grow = (delta: number) => (Math.abs(delta) < 1e-9 ? region : keep(region.offset(delta, joinType, MITER_LIMIT, 48)));
    const [outer, inner] = stroke.align === "inside" ? [0, -stroke.width] : stroke.align === "outside" ? [stroke.width, 0] : [stroke.width / 2, -stroke.width / 2];
    const ring = (inset: number) => keep(grow(outer - inset).subtract(grow(inner + inset)));
    const steps = Math.max(2, Math.min(12, Math.round(chamfer / EDGE_STEP)));
    const rise = chamfer / steps;
    const pieces = [keep(ring(0).extrude(height - chamfer))];
    for (let step = 1; step <= steps; step += 1) {
      const section = ring((chamfer * step) / steps);
      if (section.area() <= 1e-9) return null;
      pieces.push(keep(keep(section.extrude(rise)).translate([0, 0, height - chamfer + rise * (step - 1)])));
    }
    const mesh = keep(runtime.Manifold.union(pieces)).getMesh();
    const count = mesh.vertProperties.length / mesh.numProp;
    const positions = new Float32Array(count * 3);
    // The section lies in x and the sketch's z, the extrusion runs along z: y up is (x, extrusion, sketch z).
    for (let vertex = 0; vertex < count; vertex += 1) {
      positions[vertex * 3] = mesh.vertProperties[vertex * mesh.numProp];
      positions[vertex * 3 + 1] = mesh.vertProperties[vertex * mesh.numProp + 2];
      positions[vertex * 3 + 2] = mesh.vertProperties[vertex * mesh.numProp + 1];
    }
    // Swapping two axes mirrors the mesh, so each triangle turns the other way round to keep facing out.
    const indices = new Uint32Array(mesh.triVerts.length);
    for (let index = 0; index < mesh.triVerts.length; index += 3) {
      indices[index] = mesh.triVerts[index];
      indices[index + 1] = mesh.triVerts[index + 2];
      indices[index + 2] = mesh.triVerts[index + 1];
    }
    return indices.length ? { positions, indices } : null;
  } finally {
    new Set(made).forEach(freeManifold);
  }
}
