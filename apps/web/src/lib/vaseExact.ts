import * as THREE from "three";
import { DRAW_PROFILE, PROFILES, floorLayout, profileSpline } from "@/lib/vase/vase-geometry.mjs";
import type { CadModifierProfileLoop, CadModifierProfileSegment } from "@/lib/cadModifierTypes";
import { DEFAULT_VASE_SIZE, vaseSettingsInFrame, type VaseSettings } from "@/lib/vaseSettings";

/*
 * The vase as an exact body (Discussion #1007): a plain round vase is a surface of revolution, so its half-section
 * turned once around the axis is the body its display mesh draws with facets. The body shape is a chain of cubic
 * Hermite pieces (profileSpline), and every one of them is exactly a cubic Bezier curve, so the outer wall is the true
 * curve the mesh only samples. The inner wall of a hollow vase stands the wall's thickness in from it, measured across
 * the slope (vaseShape's innerAt); it is followed by Bezier pieces between the same heights, split further until they
 * keep within a fiftieth of a millimetre of it, the tolerance the vase's own standard rows keep.
 *
 * Anything that is not turned the same all round - a polygon, wave or drawn cross-section, a relief, grooves, facets,
 * a pierced wall, a lid's groove or thread, drain holes, recesses, legs, a lamp carrier, a wall rail, rounded or
 * chamfered rims - keeps the vase on its display mesh, which the mesh draws exactly as it is.
 */

/** How far the inner wall's Bezier pieces may stray from the inner wall the mesh is built on (mm). */
export const VASE_EXACT_INNER_TOLERANCE = 0.02;

/** How far up and down the core looks for the slope of the outer wall when it sets the inner wall in (mm). */
const INNER_SLOPE_REACH = 0.5;

/** How far a frame may differ from the true body's size and still be taken as that size (a share). */
const FRAME_SNAP = 2e-3;

/** Fewer pieces than this many per piece of the body shape keep the inner wall a few clean faces. */
const MAX_INNER_SPLITS = 6;

type Point = { x: number; z: number };

/**
 * Why a vase with these settings cannot be turned from one half-section, or null when it can. The reasons are the
 * settings' names; they are for tests and diagnostics, the editor only asks whether there is one.
 */
export function vaseExactBlocker(vase: VaseSettings): string | null {
  if (vase.section !== "kreis" || vase.section2 !== "keiner") return "section";
  if (vase.effect !== "keine") return "effect";
  if (vase.cutout !== "keine") return "cutout";
  if (vase.reinforce !== "keine") return "reinforce";
  if (vase.lidMode !== "keiner") return "lidMode";
  if (vase.lamp !== "keine") return "lamp";
  if (vase.wallMount !== "keine") return "wallMount";
  if (vase.legMode === "angeformt" || vase.legMode === "stecken") return "legMode";
  if (vase.saucerMode === "andock" || vase.saucerMode === "versteckt") return "saucerMode";
  if (vase.rimEdge !== "gerade" || vase.baseEdge !== "gerade") return "edges";
  if (vase.drainHoles > 0) return "drainHoles";
  if (vase.rubberFeet > 0) return "rubberFeet";
  if (vase.footHeight > 0 && vase.body === "hohl") return "footHeight";
  if (vase.floorSlope > 0 && vase.body === "hohl") return "floorSlope";
  return null;
}

/** The body shape's points as the core reads them: the preset's or the drawn ones. */
function profilePointsOf(vase: VaseSettings): number[][] {
  if (vase.profile === "gezeichnet") return (vase.profilePoints as number[][] | null) ?? DRAW_PROFILE.map((point) => [...point]);
  return (PROFILES as Record<string, { points: number[][] }>)[vase.profile]?.points ?? [];
}

/**
 * The outer wall from the bottom up, in the core's coordinates (x the distance from the axis, z the height): one cubic
 * Bezier piece per piece of the body shape, a straight line where the piece is straight. Null when the curve comes
 * near the axis, where the core holds the radius at a floor the curve does not know.
 */
function outerWall(vase: VaseSettings, radiusAt: (z: number) => number): { start: Point; segments: CadModifierProfileSegment[]; knots: number[]; corners: number[] } | null {
  const points = profilePointsOf(vase);
  if (points.length < 2) return null;
  const spline = profileSpline(points);
  const profileMax = Math.max(...points.map((point) => point[1]));
  const height = vase.height;
  const scale = vase.diameter / 2 / profileMax;
  if (Math.abs(spline.xs[0]) > 1e-12 || Math.abs(spline.xs[spline.xs.length - 1] - 1) > 1e-12) return null;
  // The core never lets the radius fall under 2 % of the widest one; a curve that dips there is not this curve.
  for (let k = 0; k <= 400; k += 1) if (spline.at(k / 400) < 0.02 + 1e-6) return null;
  const segments: CadModifierProfileSegment[] = [];
  const knots: number[] = [];
  for (let i = 0; i < spline.xs.length - 1; i += 1) {
    const h = spline.xs[i + 1] - spline.xs[i];
    const z0 = spline.xs[i] * height;
    const z1 = spline.xs[i + 1] * height;
    const r0 = spline.ys[i] * scale;
    const r1 = spline.ys[i + 1] * scale;
    knots.push(z0);
    // A Hermite piece r(s) with s from 0 to 1 over a straight run of z: its Bezier controls stand a third of the
    // tangent in from each end.
    const c0 = { x: r0 + (h * spline.mR[i] * scale) / 3, z: z0 + (z1 - z0) / 3 };
    const c1 = { x: r1 - (h * spline.mL[i + 1] * scale) / 3, z: z1 - (z1 - z0) / 3 };
    const chord = (r1 - r0) / 3;
    const straight = Math.abs(c0.x - (r0 + chord)) < 1e-9 && Math.abs(c1.x - (r1 - chord)) < 1e-9;
    segments.push(straight ? { kind: "line", x: r1, z: z1 } : { kind: "bezier", x: r1, z: z1, controls: [c0, c1] });
  }
  knots.push(height);
  // Where the curve has a corner or a handle, its slope jumps (or may); the inner wall bends there over a millimetre.
  const corners = spline.xs.filter((_, i) => i > 0 && i < spline.xs.length - 1 && Math.abs(spline.mL[i] - spline.mR[i]) > 1e-9).map((x) => x * height);
  const start = { x: spline.ys[0] * scale, z: 0 };
  // The pieces have to be the radius the core builds, also where they meet.
  for (let k = 0; k <= 64; k += 1) {
    const z = (height * k) / 64;
    if (Math.abs(bezierChainRadius(start, segments, z) - radiusAt(z)) > 1e-6 * Math.max(1, vase.diameter)) return null;
  }
  return { start, segments, knots, corners };
}

/** The radius of a chain of pieces that climbs in z, at height z (found by halving: every piece climbs evenly). */
function bezierChainRadius(start: Point, segments: CadModifierProfileSegment[], z: number) {
  let from = start;
  for (const segment of segments) {
    if (z <= segment.z + 1e-12 || segment === segments[segments.length - 1]) {
      if (segment.kind === "line") {
        const span = segment.z - from.z;
        return span <= 1e-12 ? segment.x : from.x + ((segment.x - from.x) * (z - from.z)) / span;
      }
      if (segment.kind !== "bezier") return Number.NaN;
      const [c0, c1] = segment.controls;
      // z runs linearly in the parameter for these pieces (controls a third and two thirds up).
      const s = Math.min(1, Math.max(0, (z - from.z) / Math.max(1e-12, segment.z - from.z)));
      const u = 1 - s;
      return u * u * u * from.x + 3 * u * u * s * c0.x + 3 * u * s * s * c1.x + s * s * s * segment.x;
    }
    from = segment;
  }
  return Number.NaN;
}

/**
 * The inner wall from the top down to `floor`: a Bezier piece between each two of the given heights, with the slope
 * of the wall at either end, halved until it keeps within VASE_EXACT_INNER_TOLERANCE of the wall.
 */
function innerWall(innerAt: (z: number) => number, floor: number, top: number, knots: number[], corners: number[]): CadModifierProfileSegment[] | null {
  // The core measures the wall across the slope it takes over a millimetre (vaseShape's slopeZ), so past a corner of
  // the outer wall the inner one bends twice more, half a millimetre either side of it.
  const heights = [...knots, ...corners.flatMap((z) => [z - INNER_SLOPE_REACH, z + INNER_SLOPE_REACH])];
  const cuts = [...new Set([floor, ...heights.filter((z) => z > floor + 1e-6 && z < top - 1e-6), top])].sort((a, b) => a - b);
  const pieces: Array<{ z0: number; z1: number }> = [];
  const fits = (z0: number, z1: number) => {
    const piece = hermitePiece(innerAt, z0, z1);
    for (let k = 1; k < 16; k += 1) {
      const z = z0 + ((z1 - z0) * k) / 16;
      const s = k / 16;
      const u = 1 - s;
      const r = u * u * u * piece.r0 + 3 * u * u * s * piece.c0 + 3 * u * s * s * piece.c1 + s * s * s * piece.r1;
      if (Math.abs(r - innerAt(z)) > VASE_EXACT_INNER_TOLERANCE) return false;
    }
    return true;
  };
  const split = (z0: number, z1: number, depth: number): boolean => {
    if (fits(z0, z1)) {
      pieces.push({ z0, z1 });
      return true;
    }
    if (depth >= MAX_INNER_SPLITS) return false;
    const middle = (z0 + z1) / 2;
    return split(z0, middle, depth + 1) && split(middle, z1, depth + 1);
  };
  for (let i = 0; i < cuts.length - 1; i += 1) if (!split(cuts[i], cuts[i + 1], 0)) return null;
  // Down from the top: each piece ends at its lower height.
  return pieces.reverse().map(({ z0, z1 }) => {
    const piece = hermitePiece(innerAt, z0, z1);
    return { kind: "bezier", x: piece.r0, z: z0, controls: [{ x: piece.c1, z: z1 - (z1 - z0) / 3 }, { x: piece.c0, z: z0 + (z1 - z0) / 3 }] };
  });
}

/**
 * The cubic piece from z0 to z1 with the wall's value and slope at either end. Each slope is taken from inside the
 * piece only, so a bend of the wall right at a cut does not bend the piece beside it.
 */
function hermitePiece(radiusAt: (z: number) => number, z0: number, z1: number) {
  const r0 = radiusAt(z0);
  const r1 = radiusAt(z1);
  const span = z1 - z0;
  const step = Math.min(1e-3, span / 4);
  const slope0 = (radiusAt(z0 + step) - r0) / step;
  const slope1 = (r1 - radiusAt(z1 - step)) / step;
  return { r0, r1, c0: r0 + (slope0 * span) / 3, c1: r1 - (slope1 * span) / 3 };
}

/**
 * A plain round vase's half-section in the core's coordinates and the matrix that places it in the shape's frame the
 * way vaseShape.ts places the display mesh, or null when the vase is not plain and round (vaseExactBlocker) or its
 * section does not come out as the core builds it.
 */
export function vaseExactSection(shape: { width: number; depth: number; height: number; vase?: unknown }): { loop: CadModifierProfileLoop; height: number; local: THREE.Matrix4 } | null {
  const width = Math.max(0.1, Number.isFinite(shape.width) ? shape.width : DEFAULT_VASE_SIZE.width);
  const depth = Math.max(0.1, Number.isFinite(shape.depth) ? shape.depth : DEFAULT_VASE_SIZE.depth);
  const height = Math.max(0.1, Number.isFinite(shape.height) ? shape.height : DEFAULT_VASE_SIZE.height);
  const vase = vaseSettingsInFrame(shape.vase, width, depth, height);
  if (vaseExactBlocker(vase)) return null;
  const layout = floorLayout(vase);
  const core = layout.shape;
  if (layout.teapot || layout.cutoutZone || layout.notchZone || layout.drains.length || layout.blind.length || layout.legs.length || layout.foot > 0) return null;
  const top = core.H;
  // Round all round: every angle has the same radius, outside and in.
  for (const z of [0, top * 0.37, top * 0.81, top]) {
    for (const theta of [0.3, 1.9, 4.4]) {
      if (Math.abs(core.outerAt(theta, z) - core.R(z)) > 1e-9) return null;
      if (vase.body === "hohl" && Math.abs(core.innerAt(theta, z) - core.innerAt(0, z)) > 1e-9) return null;
    }
  }
  const outer = outerWall({ ...vase, height: top }, (z) => core.R(z));
  if (!outer) return null;
  const segments: CadModifierProfileSegment[] = [{ kind: "line", x: outer.start.x, z: 0 }, ...outer.segments];
  let loop: CadModifierProfileLoop;
  if (vase.body === "hohl") {
    const floor = Math.max(0, layout.floor);
    if (floor >= top - 0.5) return null;
    const innerAt = (z: number) => core.innerAt(0, z);
    // The rim and the inner wall: they must stay apart, or the section would cross itself.
    for (let k = 0; k <= 64; k += 1) {
      const z = floor + ((top - floor) * k) / 64;
      if (!(innerAt(z) < core.R(z) - 0.05)) return null;
    }
    const inner = innerWall(innerAt, floor, top, outer.knots, outer.corners);
    if (!inner) return null;
    segments.push({ kind: "line", x: innerAt(top), z: top }, ...inner);
    if (floor > 0) {
      // Up from the axis through the bottom to the inner floor, and round the inner wall back down to the axis.
      segments.push({ kind: "line", x: 0, z: floor }, { kind: "line", x: 0, z: 0 });
      loop = { x: 0, z: 0, segments };
    } else {
      // No bottom: a ring of wall from top to bottom, open in the middle.
      segments.push({ kind: "line", x: outer.start.x, z: 0 });
      segments.shift();
      loop = { x: outer.start.x, z: 0, segments };
    }
  } else {
    segments.push({ kind: "line", x: 0, z: top }, { kind: "line", x: 0, z: 0 });
    loop = { x: 0, z: 0, segments };
  }
  // Placed in the frame as the display mesh is (fittedVaseMesh): the vase's widest place spans the frame and its height
  // is the frame's. The display mesh measures that on its corners, a hair inside the true curve, so the true curve's own
  // widest radius is used here; for a body shape without handles that is half the diameter itself, nothing is scaled,
  // and the flat bottom and rim stay true planes.
  let widest = 0;
  for (let k = 0; k <= 4000; k += 1) widest = Math.max(widest, core.R((top * k) / 4000));
  outer.knots.forEach((z) => { widest = Math.max(widest, core.R(z)); });
  // A frame taken from the display mesh's corners (vaseNaturalFrame) can be a few ten-thousandths narrower one way than
  // the other; that is the facets, not a stretch, and scaling the body by it would bend its flat faces into B-splines.
  const fit = (size: number, span: number) => (Math.abs(size / span - 1) < FRAME_SNAP ? 1 : size / span);
  const local = new THREE.Matrix4().makeScale(fit(width, 2 * widest), fit(height, top), fit(depth, 2 * widest))
    .multiply(new THREE.Matrix4().makeRotationX(-Math.PI / 2));
  return { loop, height: top, local };
}
