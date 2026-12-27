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

/** Sutherland-Hodgman clip of a polygon to the closed half-plane `(p - origin) . normal >= 0`. */
function clipPolygonByHalfPlane(poly: Vec[], origin: Vec, normal: Vec): Vec[] {
  if (poly.length < 3) return [];
  const out: Vec[] = [];
  const signed = (p: Vec) => (p.x - origin.x) * normal.x + (p.z - origin.z) * normal.z;
  let prev = poly[poly.length - 1];
  let prevDist = signed(prev);
  for (const curr of poly) {
    const currDist = signed(curr);
    const prevIn = prevDist >= -1e-12;
    const currIn = currDist >= -1e-12;
    if (currIn !== prevIn) {
      const denom = prevDist - currDist;
      const t = Math.abs(denom) > 1e-15 ? Math.max(0, Math.min(1, prevDist / denom)) : 0.5;
      out.push({ x: prev.x + (curr.x - prev.x) * t, z: prev.z + (curr.z - prev.z) * t });
    }
    if (currIn) out.push(curr);
    prev = curr;
    prevDist = currDist;
  }
  return out;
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

/** Unsigned area of a simple polygon. */
function polyAreaAbs(poly: Vec[]): number {
  if (poly.length < 3) return 0;
  let sum = 0;
  for (let i = 0; i < poly.length; i += 1) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    sum += a.x * b.z - b.x * a.z;
  }
  return Math.abs(sum) * 0.5;
}

/** Clip convex polygon `subject` against the interior of CCW convex polygon `clipper`. */
function clipConvexByConvex(subject: Vec[], clipper: Vec[]): Vec[] {
  let out = subject;
  for (let i = 0; i < clipper.length && out.length >= 3; i += 1) {
    const p = clipper[i];
    const q = clipper[(i + 1) % clipper.length];
    const ex = q.x - p.x;
    const ez = q.z - p.z;
    const len = Math.hypot(ex, ez);
    if (len < 1e-12) continue;
    // Inward normal for CCW polygon in (x, z) is (-ez, ex) / len.
    out = clipPolygonByHalfPlane(out, p, { x: -ez / len, z: ex / len });
  }
  return out;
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

type PieceOwner =
  | { kind: "strip"; seg: number }
  | { kind: "join"; segA: number; segB: number; vertexIdx: number; vertex: Vec; reach: number }
  | { kind: "cap"; seg: number; vertexIdx: number; vertex: Vec; baseEnd: Vec; reach: number };

/**
 * An open line of `width` lying strictly on one side (`stroke.side`), with the drawn line as its edge (#3115).
 * Each piece (strip, outer corner join, or end cap) is clipped against the Voronoi-bounded forbidden regions of
 * all non-crossing segments, inner corners, and open endpoints within reach, keeping only components connected
 * to the piece's owner. Nothing leaks onto the opposite side or leaves floating islands even on tight U-curves,
 * short chords, touching ends, or acute corners.
 */
function strokeOpenPathOneSided(runtime: ManifoldToplevel, keep: Keep, points: Vec[], stroke: SketchStroke): CrossSection | null {
  if (points.length < 2 || !stroke.side) return null;
  const w = stroke.width;
  const half = w / 2;
  // In sketch coordinates (+x right, +z down): left of travel (dx, dz) is (dz, -dx); right is (-dz, dx).
  const sideSign = stroke.side === "left" ? -1 : 1;
  const direction = (a: Vec, b: Vec) => {
    const length = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    return { x: (b.x - a.x) / length, z: (b.z - a.z) / length };
  };
  const segCount = points.length - 1;
  const dirs: Vec[] = [];
  const normals: Vec[] = [];
  for (let i = 0; i < segCount; i += 1) {
    const d = direction(points[i], points[i + 1]);
    dirs.push(d);
    normals.push({ x: -d.z * sideSign, z: d.x * sideSign });
  }
  const isOuter = new Array<boolean>(points.length).fill(false);
  const isInner = new Array<boolean>(points.length).fill(false);
  const isFoldback = new Array<boolean>(points.length).fill(false);
  for (let i = 1; i + 1 < points.length; i += 1) {
    const turn = dirs[i - 1].x * dirs[i].z - dirs[i - 1].z * dirs[i].x;
    if (turn * sideSign < -1e-9) isOuter[i] = true;
    else if (turn * sideSign > 1e-9) isInner[i] = true;
    else if (dirs[i - 1].x * dirs[i].x + dirs[i - 1].z * dirs[i].z < 0) isFoldback[i] = true;
  }

  // Precompute segment bounding boxes sorted along the wider axis (with prefix max) so crossing detection
  // and nearby-barrier lookup stay near-linear instead of quadratic on long polylines (#3115).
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
  const ownerCrosses = (owner: PieceOwner, j: number): boolean => {
    if (!hasCrossings) return false;
    if (owner.kind === "join") return crossingPairs.has(pairKey(owner.segA, j)) || crossingPairs.has(pairKey(owner.segB, j));
    return crossingPairs.has(pairKey(owner.seg, j));
  };

  const clipVertexBarrier = (sector: Vec[], pb: Vec, owner: PieceOwner): Vec[] => {
    if (owner.kind === "strip") {
      const p0 = points[owner.seg];
      const n0 = normals[owner.seg];
      const t0 = dirs[owner.seg];
      const h = (pb.x - p0.x) * n0.x + (pb.z - p0.z) * n0.z;
      if (h <= 1e-9) return [];
      const uF = (pb.x - p0.x) * t0.x + (pb.z - p0.z) * t0.z;
      // Exact Voronoi region closer to vertex `pb` than to line `(p0, n0)` is the convex parabola
      // y >= h/2 + (u - uF)^2 / (2h). Intersect `sector` with tangent half-planes of that parabola.
      let out = sector;
      for (const s of [-2.4, -1.2, -0.5, 0, 0.5, 1.2, 2.4]) {
        if (out.length < 3) return [];
        const du = s * h;
        const u = uF + du;
        const y = h * (0.5 + 0.5 * s * s);
        const origin = { x: p0.x + t0.x * u + n0.x * y, z: p0.z + t0.z * u + n0.z * y };
        const inv = 1 / Math.hypot(s, 1);
        const normal = { x: (-s * t0.x + n0.x) * inv, z: (-s * t0.z + n0.z) * inv };
        out = clipPolygonByHalfPlane(out, origin, normal);
      }
      return out;
    }
    const dx = pb.x - owner.vertex.x;
    const dz = pb.z - owner.vertex.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 1e-9) return [];
    const mid = { x: (owner.vertex.x + pb.x) * 0.5, z: (owner.vertex.z + pb.z) * 0.5 };
    return clipPolygonByHalfPlane(sector, mid, { x: dx / dist, z: dz / dist });
  };

  const componentTouchesOwner = (comp: CrossSection, owner: PieceOwner): boolean => {
    const tolSq = 1e-6;
    const rings = comp.toPolygons();
    for (const ring of rings) {
      for (const [x, z] of ring) {
        if (owner.kind === "strip") {
          if (distSqToSegment(x, z, points[owner.seg], points[owner.seg + 1]) <= tolSq) return true;
        } else if (owner.kind === "join") {
          const dx = x - owner.vertex.x;
          const dz = z - owner.vertex.z;
          if (dx * dx + dz * dz <= tolSq) return true;
          if (distSqToSegment(x, z, points[owner.segA], points[owner.segA + 1]) <= tolSq) return true;
          if (distSqToSegment(x, z, points[owner.segB], points[owner.segB + 1]) <= tolSq) return true;
        } else {
          if (distSqToSegment(x, z, owner.vertex, owner.baseEnd) <= tolSq) return true;
        }
      }
    }
    return false;
  };

  const clipPiece = (rawPoly: Vec[], owner: PieceOwner): CrossSection | null => {
    let area2 = 0;
    let polyMinX = Infinity;
    let polyMaxX = -Infinity;
    let polyMinZ = Infinity;
    let polyMaxZ = -Infinity;
    for (let i = 0; i < rawPoly.length; i += 1) {
      const pt = rawPoly[i];
      const next = rawPoly[(i + 1) % rawPoly.length];
      area2 += pt.x * next.z - next.x * pt.z;
      if (pt.x < polyMinX) polyMinX = pt.x;
      if (pt.x > polyMaxX) polyMaxX = pt.x;
      if (pt.z < polyMinZ) polyMinZ = pt.z;
      if (pt.z > polyMaxZ) polyMaxZ = pt.z;
    }
    if (Math.abs(area2) * 0.5 <= 1e-12) return null;
    const ordered = area2 < 0 ? [...rawPoly].reverse() : rawPoly;
    const reach = (owner.kind === "strip" ? w : owner.reach) + 1e-4;
    const polyMinP = sweepX ? polyMinX : polyMinZ;
    const polyMaxP = sweepX ? polyMaxX : polyMaxZ;
    const polyMinS = sweepX ? polyMinZ : polyMinX;
    const polyMaxS = sweepX ? polyMaxZ : polyMaxX;
    const queryMinP = polyMinP - reach;
    const queryMaxP = polyMaxP + reach;
    const queryMinS = polyMinS - reach;
    const queryMaxS = polyMaxS + reach;

    const polyOverlapsOrdered = (cand: Vec[]): boolean => {
      if (cand.length < 3) return false;
      let cMinX = Infinity, cMaxX = -Infinity, cMinZ = Infinity, cMaxZ = -Infinity;
      for (const p of cand) {
        if (p.x < cMinX) cMinX = p.x;
        if (p.x > cMaxX) cMaxX = p.x;
        if (p.z < cMinZ) cMinZ = p.z;
        if (p.z > cMaxZ) cMaxZ = p.z;
      }
      if (cMaxX < polyMinX || cMinX > polyMaxX || cMaxZ < polyMinZ || cMinZ > polyMaxZ) return false;
      if (polyAreaAbs(cand) <= 1e-12) return false;
      if (ordered.length <= 8) return polyAreaAbs(clipConvexByConvex(cand, ordered)) > 1e-12;
      return true;
    };

    // Binary search upper bound where sortedMin[k] <= queryMaxP, then scan backwards while prefixMax[k] >= queryMinP.
    let lo = 0;
    let hi = segCount;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (sortedMin[mid] <= queryMaxP) lo = mid + 1;
      else hi = mid;
    }

    const barriers: CrossSection[] = [];
    const checkedCorners = new Set<number>();
    const considerInnerCorner = (c: number) => {
      if (c <= 0 || c >= points.length - 1 || !isInner[c] || checkedCorners.has(c)) return;
      checkedCorners.add(c);
      if (owner.kind === "join" && owner.vertexIdx === c) return;
      if (ownerCrosses(owner, c - 1) || ownerCrosses(owner, c)) return;
      const pc = points[c];
      if (pc.x + reach < polyMinX || pc.x - reach > polyMaxX || pc.z + reach < polyMinZ || pc.z - reach > polyMaxZ) return;
      const sector = clipVertexBarrier(
        ccw(sectorPolygon(pc, { x: -normals[c - 1].x, z: -normals[c - 1].z }, { x: -normals[c].x, z: -normals[c].z }, reach, 24)),
        pc,
        owner,
      );
      if (polyOverlapsOrdered(sector)) {
        barriers.push(keep(new runtime.CrossSection([toPolygon(ccw(sector))])));
      }
    };

    for (let k = lo - 1; k >= 0; k -= 1) {
      if (prefixMax[k] < queryMinP) break;
      const j = sortedSegs[k];
      if (pMax[j] < queryMinP || sMax[j] < queryMinS || sMin[j] > queryMaxS) continue;
      if (owner.kind === "join" ? (j === owner.segA || j === owner.segB) : j === owner.seg) continue;
      if (ownerCrosses(owner, j)) continue;

      if (isInner[j]) considerInnerCorner(j);
      if (isInner[j + 1]) considerInnerCorner(j + 1);

      // Fast pure-JS AABB check on forbidden quad of segment j before any array allocation.
      const a = points[j];
      const b = points[j + 1];
      const nj = normals[j];
      const fnx = -nj.x * reach;
      const fnz = -nj.z * reach;
      const x0 = a.x, x1 = b.x, x2 = b.x + fnx, x3 = a.x + fnx;
      const z0 = a.z, z1 = b.z, z2 = b.z + fnz, z3 = a.z + fnz;
      const bMinX = Math.min(x0, x1, x2, x3);
      const bMaxX = Math.max(x0, x1, x2, x3);
      if (bMaxX < polyMinX || bMinX > polyMaxX) continue;
      const bMinZ = Math.min(z0, z1, z2, z3);
      const bMaxZ = Math.max(z0, z1, z2, z3);
      if (bMaxZ < polyMinZ || bMinZ > polyMaxZ) continue;

      // Skip if every vertex of `ordered` lies on the allowed side of segment j.
      let entersForbidden = false;
      for (let v = 0; v < ordered.length; v += 1) {
        if ((ordered[v].x - a.x) * nj.x + (ordered[v].z - a.z) * nj.z < -1e-9) {
          entersForbidden = true;
          break;
        }
      }
      if (!entersForbidden) continue;

      let quad: Vec[] = ccw([a, b, { x: x2, z: z2 }, { x: x3, z: z3 }]);
      if (owner.kind === "strip") {
        const pi = points[owner.seg];
        const ni = normals[owner.seg];
        const bx = ni.x + nj.x;
        const bz = ni.z + nj.z;
        const rhs = pi.x * ni.x + pi.z * ni.z + a.x * nj.x + a.z * nj.z;
        const bLen = Math.hypot(bx, bz);
        if (bLen < 1e-9) {
          // Anti-parallel normals: keep if separated (tight U), skip if coincident (180-deg foldback).
          if (rhs >= -1e-9) continue;
        } else {
          const invLen2 = 1 / (bLen * bLen);
          quad = clipPolygonByHalfPlane(quad, { x: bx * rhs * invLen2, z: bz * rhs * invLen2 }, { x: bx / bLen, z: bz / bLen });
        }
      } else {
        const signed = (owner.vertex.x - a.x) * nj.x + (owner.vertex.z - a.z) * nj.z;
        if (signed < -1e-9) {
          // Exact Voronoi region closer to segment j than to `owner.vertex` (at depth h > 0 on j's forbidden side):
          // depth y <= min(reach, h/2 + (u - uF)^2 / (2h)) along segment j.
          const h = -signed;
          const tj = dirs[j];
          const segLen = Math.hypot(b.x - a.x, b.z - a.z);
          const uF = (owner.vertex.x - a.x) * tj.x + (owner.vertex.z - a.z) * tj.z;
          const samples = 8;
          const poly: Vec[] = [a, b];
          for (let s = samples; s >= 0; s -= 1) {
            const u = (segLen * s) / samples;
            const du = u - uF;
            const depth = Math.min(reach, h * 0.5 + (du * du) / (2 * h));
            poly.push({ x: a.x + tj.x * u - nj.x * depth, z: a.z + tj.z * u - nj.z * depth });
          }
          quad = ccw(poly);
        }
      }
      if (polyOverlapsOrdered(quad)) {
        barriers.push(keep(new runtime.CrossSection([toPolygon(ccw(quad))])));
      }
    }

    // Forbidden back-quadrant barriers at the two open endpoints prevent tilted chords from poking behind open ends.
    const lastIdx = points.length - 1;
    const ownsStart = owner.kind === "join" ? owner.segA === 0 : owner.seg === 0;
    if (!ownsStart && !ownerCrosses(owner, 0)) {
      const p0 = points[0];
      if (p0.x + reach >= polyMinX && p0.x - reach <= polyMaxX && p0.z + reach >= polyMinZ && p0.z - reach <= polyMaxZ) {
        const ep = clipVertexBarrier(
          ccw(sectorPolygon(p0, { x: -normals[0].x, z: -normals[0].z }, { x: -dirs[0].x, z: -dirs[0].z }, reach, 12)),
          p0,
          owner,
        );
        if (polyOverlapsOrdered(ep)) barriers.push(keep(new runtime.CrossSection([toPolygon(ccw(ep))])));
      }
    }
    const ownsEnd = owner.kind === "join" ? owner.segB === segCount - 1 : owner.seg === segCount - 1;
    if (!ownsEnd && !ownerCrosses(owner, segCount - 1)) {
      const pe = points[lastIdx];
      if (pe.x + reach >= polyMinX && pe.x - reach <= polyMaxX && pe.z + reach >= polyMinZ && pe.z - reach <= polyMaxZ) {
        const ep = clipVertexBarrier(
          ccw(sectorPolygon(pe, { x: -normals[segCount - 1].x, z: -normals[segCount - 1].z }, dirs[segCount - 1], reach, 12)),
          pe,
          owner,
        );
        if (polyOverlapsOrdered(ep)) barriers.push(keep(new runtime.CrossSection([toPolygon(ccw(ep))])));
      }
    }

    let section = keep(new runtime.CrossSection([toPolygon(ordered)]));
    if (barriers.length > 0) {
      const barrier = barriers.length === 1 ? barriers[0] : keep(runtime.CrossSection.union(barriers));
      section = keep(section.subtract(barrier));
      if (section.isEmpty() || section.area() <= 1e-12) return null;
      const comps = section.decompose().map((comp) => keep(comp));
      if (comps.length > 1) {
        const attached = comps.filter((comp) => comp.area() > 1e-12 && componentTouchesOwner(comp, owner));
        if (!attached.length) return null;
        section = attached.length === 1 ? attached[0] : keep(runtime.CrossSection.union(attached));
      }
    }
    return section;
  };

  const maxDistFrom = (poly: Vec[], origin: Vec): number => {
    let maxD = 0;
    for (const p of poly) {
      const d = Math.hypot(p.x - origin.x, p.z - origin.z);
      if (d > maxD) maxD = d;
    }
    return maxD;
  };

  const pieces: CrossSection[] = [];
  for (let i = 0; i < segCount; i += 1) {
    const a = points[i];
    const b = points[i + 1];
    const n = { x: normals[i].x * w, z: normals[i].z * w };
    const piece = clipPiece([
      a,
      b,
      { x: b.x + n.x, z: b.z + n.z },
      { x: a.x + n.x, z: a.z + n.z },
    ], { kind: "strip", seg: i });
    if (piece) pieces.push(piece);
  }

  for (let i = 1; i + 1 < points.length; i += 1) {
    const corner = points[i];
    if (isFoldback[i]) {
      if (stroke.join !== "round") continue;
      const start = { x: corner.x + normals[i - 1].x * w, z: corner.z + normals[i - 1].z * w };
      const end = { x: corner.x + normals[i].x * w, z: corner.z + normals[i].z * w };
      const foldPoly = semicircleCapPolygon(start, end, dirs[i - 1], w);
      const piece = clipPiece(foldPoly, { kind: "join", segA: i - 1, segB: i, vertexIdx: i, vertex: corner, reach: w });
      if (piece) pieces.push(piece);
      continue;
    }
    if (!isOuter[i]) continue;
    let joinPoly: Vec[];
    if (stroke.join === "round") {
      joinPoly = sectorPolygon(corner, normals[i - 1], normals[i], w, 48);
    } else {
      const outerBefore = { x: corner.x + normals[i - 1].x * w, z: corner.z + normals[i - 1].z * w };
      const outerAfter = { x: corner.x + normals[i].x * w, z: corner.z + normals[i].z * w };
      joinPoly = [corner, outerBefore, outerAfter];
      if (stroke.join === "miter") {
        const bisector = { x: outerBefore.x + outerAfter.x - 2 * corner.x, z: outerBefore.z + outerAfter.z - 2 * corner.z };
        const bisectorLength = Math.hypot(bisector.x, bisector.z);
        const cosHalf = bisectorLength / (2 * w);
        const miterLength = cosHalf > 1e-6 ? w / cosHalf : Number.POSITIVE_INFINITY;
        if (miterLength <= w * MITER_LIMIT && bisectorLength > 1e-9) {
          const tip = { x: corner.x + (bisector.x / bisectorLength) * miterLength, z: corner.z + (bisector.z / bisectorLength) * miterLength };
          joinPoly.splice(2, 0, tip);
        }
      }
    }
    const piece = clipPiece(joinPoly, { kind: "join", segA: i - 1, segB: i, vertexIdx: i, vertex: corner, reach: maxDistFrom(joinPoly, corner) });
    if (piece) pieces.push(piece);
  }

  if (stroke.cap === "square") {
    const startEdgeEnd = { x: points[0].x + normals[0].x * w, z: points[0].z + normals[0].z * w };
    const startPoly: Vec[] = [
      points[0],
      startEdgeEnd,
      { x: startEdgeEnd.x - dirs[0].x * half, z: startEdgeEnd.z - dirs[0].z * half },
      { x: points[0].x - dirs[0].x * half, z: points[0].z - dirs[0].z * half },
    ];
    const startCap = clipPiece(startPoly, { kind: "cap", seg: 0, vertexIdx: 0, vertex: points[0], baseEnd: startEdgeEnd, reach: maxDistFrom(startPoly, points[0]) });
    if (startCap) pieces.push(startCap);
    const last = points.length - 1;
    const endEdgeEnd = { x: points[last].x + normals[segCount - 1].x * w, z: points[last].z + normals[segCount - 1].z * w };
    const endPoly: Vec[] = [
      points[last],
      endEdgeEnd,
      { x: endEdgeEnd.x + dirs[segCount - 1].x * half, z: endEdgeEnd.z + dirs[segCount - 1].z * half },
      { x: points[last].x + dirs[segCount - 1].x * half, z: points[last].z + dirs[segCount - 1].z * half },
    ];
    const endCap = clipPiece(endPoly, { kind: "cap", seg: segCount - 1, vertexIdx: last, vertex: points[last], baseEnd: endEdgeEnd, reach: maxDistFrom(endPoly, points[last]) });
    if (endCap) pieces.push(endCap);
  } else if (stroke.cap === "round") {
    const startEdgeEnd = { x: points[0].x + normals[0].x * w, z: points[0].z + normals[0].z * w };
    const startPoly = semicircleCapPolygon(points[0], startEdgeEnd, { x: -dirs[0].x, z: -dirs[0].z }, half);
    const startCap = clipPiece(startPoly, { kind: "cap", seg: 0, vertexIdx: 0, vertex: points[0], baseEnd: startEdgeEnd, reach: maxDistFrom(startPoly, points[0]) });
    if (startCap) pieces.push(startCap);
    const last = points.length - 1;
    const endEdgeEnd = { x: points[last].x + normals[segCount - 1].x * w, z: points[last].z + normals[segCount - 1].z * w };
    const endPoly = semicircleCapPolygon(points[last], endEdgeEnd, dirs[segCount - 1], half);
    const endCap = clipPiece(endPoly, { kind: "cap", seg: segCount - 1, vertexIdx: last, vertex: points[last], baseEnd: endEdgeEnd, reach: maxDistFrom(endPoly, points[last]) });
    if (endCap) pieces.push(endCap);
  }

  if (!pieces.length) return null;
  let result = keep(runtime.CrossSection.union(pieces));
  if (!hasCrossings) {
    const comps = result.decompose().map((comp) => keep(comp));
    if (comps.length > 1) {
      const tolSq = 1e-4;
      const attached = comps.filter((comp) => {
        if (comp.area() <= 1e-12) return false;
        const rings = comp.toPolygons();
        for (const ring of rings) {
          for (const [x, z] of ring) {
            for (let i = 0; i < segCount; i += 1) {
              if (distSqToSegment(x, z, points[i], points[i + 1]) <= tolSq) return true;
            }
          }
        }
        return false;
      });
      if (!attached.length) return null;
      result = attached.length === 1 ? attached[0] : keep(runtime.CrossSection.union(attached));
    }
  }
  return result;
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
