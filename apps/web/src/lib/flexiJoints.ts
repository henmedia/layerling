import type { ManifoldToplevel, Mat4 } from "manifold-3d";
import { disposeManifold, targetsToManifoldSolid } from "@/lib/editorBooleans";
import { getManifoldRuntime, type ManifoldSolid } from "@/lib/editorMeshCore";
import { t } from "@/lib/i18n";
import { formatLengthWithUnit } from "@/lib/measurementUnits";
import { isProgramLoadErrorMessage } from "@/lib/programLoadError";
import { localizedErrorDetail } from "@/lib/userErrors";
import { createLocalId } from "@/lib/localIds";
import { splitShapeFromWorldPositions } from "@/lib/modelSplit";
import { displayShapeName } from "@/lib/shapeCatalog";
import { canonicalizeShape, isNonSolidShape } from "@/lib/workplaneShapes";
import { noteManifoldFault } from "@/lib/manifoldHandle";
import type { WorkplaneShape, WorkplaneWorkspaceSettings } from "@/types/layerling";

export type FlexiLengthWorkspace = Pick<WorkplaneWorkspaceSettings, "units" | "scale" | "accuracy"> & { inchFormat?: WorkplaneWorkspaceSettings["inchFormat"] };
const DEFAULT_FLEXI_WORKSPACE: FlexiLengthWorkspace = { units: "Metric (Default)", scale: "1:1 (millimeters)", accuracy: 1 };

/**
 * Flexi joints: a body lying flat on the plate is cut across its length into links, and every cut gets a joint printed
 * in place, so the links swing to the sides once printed (Liane's mail, 29.10.2026). One link carries a knuckle, an
 * upright column that is wider in the middle than at its ends (cones of 45 degrees, which print without support), on a
 * neck; the next one holds it in a socket round it with the clearance all round, open towards the neck, so the knuckle
 * can neither be pulled out to the side nor slide out upwards. The cut between the links is a V that opens outwards by
 * the swing angle, so the links can turn that far either way before they touch.
 *
 * Everything is worked out in the joint frame: u along the axis the body is cut across, v to the side, w up. The links
 * are meshes, made with Manifold as the split is.
 *
 * The links can instead fold up and down (Michael's mail, 01.11.2026, after HL ModTech's flexi eggs): then the axis of
 * every joint lies flat across the cut, halfway up the body, and the cut is a hinge of knuckles side by side, those of
 * the two links taking turns, with a cone on each knuckle of the one link reaching into the next knuckle of the other.
 * The cut beside the knuckles is a V seen from the side, open upwards and downwards by the fold angle.
 */

/** The axis of the scene the links follow: x, or z (the depth, shown as Y). */
export type FlexiAxis = "x" | "z";

/** Which way the links move: to the sides, in the plate's plane, or up and down, folding about the cut. */
export type FlexiBend = "side" | "fold";

/**
 * How many joints (left out: as many as the body's length and width suggest), the clearance and the swing to either side,
 * in mm and degrees; the knuckle's diameter at its widest (left out: the largest that fits, up to 12 mm); how far the
 * first joint lies from the body's start and the last from its end along the axis, in mm (left out: the links are as long
 * as one another). With `bend` "fold" the swing is how far the links fold up and down, and the hinge takes its size from
 * the body's height.
 */
export type FlexiOptions = {
  axis?: FlexiAxis;
  bend?: FlexiBend;
  joints?: number;
  clearance: number;
  swing: number;
  size?: number;
  start?: number;
  end?: number;
};

export const FLEXI_DEFAULTS: FlexiOptions = { clearance: 0.4, swing: 30 };
export const MIN_FLEXI_CLEARANCE = 0.1;
export const MAX_FLEXI_CLEARANCE = 1;
export const MIN_FLEXI_SWING = 5;
export const MAX_FLEXI_SWING = 60;
/** How far folding links bend up and down at most, and by default. */
export const MAX_FLEXI_FOLD = 90;
export const DEFAULT_FLEXI_FOLD = 45;
/** The lowest body a folding hinge fits in, in mm. */
export const MIN_FOLD_HEIGHT = 3.5;
export const MAX_FLEXI_JOINTS = 30;
/** The knuckle's radius at its widest, in mm: smaller ones break, larger ones the automatic size does not make. */
const MIN_KNUCKLE = 2;
const AUTO_KNUCKLE = 6;
const MAX_KNUCKLE = 15;
/** The flat foot and top of the knuckle below and above its cones, in mm. */
const KNUCKLE_FOOT = 0.4;
/** The bulge of the knuckle must be at least this much to hold it in its socket, in mm. */
const MIN_BULGE = 0.6;
/** Half the neck's width at least, in mm. */
const MIN_NECK = 0.6;
/** How much of the knuckle's wall stays round it beyond the socket, in mm (and a tenth of the knuckle's radius more). */
const RING_WALL = 1.2;

function finiteNumber(value: unknown) {
  if (value === undefined || value === null || value === "") return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

/** The options with a missing, mistyped or out-of-range value replaced by the nearest allowed one. */
export function normalizeFlexiOptions(value?: Partial<Record<keyof FlexiOptions, unknown>> | null): FlexiOptions {
  const result: FlexiOptions = { ...FLEXI_DEFAULTS };
  const axis = typeof value?.axis === "string" ? value.axis.trim().toLowerCase() : "";
  // The panel and the AI name the depth Y, as the Position card does.
  if (axis === "x") result.axis = "x";
  else if (axis === "y" || axis === "z") result.axis = "z";
  const bend = typeof value?.bend === "string" ? value.bend.trim().toLowerCase() : "";
  if (bend === "fold") {
    result.bend = "fold";
    result.swing = DEFAULT_FLEXI_FOLD;
  }
  const joints = finiteNumber(value?.joints);
  if (joints !== null && joints >= 1) result.joints = clamp(Math.round(joints), 1, MAX_FLEXI_JOINTS);
  const clearance = finiteNumber(value?.clearance);
  if (clearance !== null) result.clearance = clamp(clearance, MIN_FLEXI_CLEARANCE, MAX_FLEXI_CLEARANCE);
  const swing = finiteNumber(value?.swing);
  if (swing !== null) result.swing = clamp(swing, MIN_FLEXI_SWING, result.bend === "fold" ? MAX_FLEXI_FOLD : MAX_FLEXI_SWING);
  const size = finiteNumber(value?.size);
  if (size !== null && size > 0) result.size = clamp(size, 2 * MIN_KNUCKLE, 2 * MAX_KNUCKLE);
  const start = finiteNumber(value?.start);
  if (start !== null && start > 0) result.start = start;
  const end = finiteNumber(value?.end);
  if (end !== null && end > 0) result.end = end;
  return result;
}

/** The radial gap between two 45 degree cones that leaves `clearance` measured across their surfaces. */
function coneGap(clearance: number) {
  return clearance * Math.SQRT2;
}

function ringWall(knuckle: number) {
  return RING_WALL + 0.1 * knuckle;
}

/** The outer radius of the socket's ring round a knuckle `knuckle` wide at its widest. */
export function flexiRingRadius(knuckle: number, clearance: number) {
  return knuckle + coneGap(clearance) + ringWall(knuckle);
}

/** The largest knuckle radius whose ring fits in `halfWidth` to either side of the axis. */
export function flexiKnuckleForHalfWidth(halfWidth: number, clearance: number) {
  return (halfWidth - 0.3 - coneGap(clearance) - RING_WALL) / 1.1;
}

/** One joint as it is built. */
export type FlexiJointPlan = {
  /** Where along the axis (u) and to the side (v) the knuckle stands, and from where to where the body reaches there (w). */
  u: number;
  v: number;
  bottom: number;
  top: number;
  /** The knuckle's radius at its widest and at its foot and top, and how high each of its cones is. */
  knuckle: number;
  foot: number;
  bulge: number;
  ring: number;
  /** Half the neck's width, how far the socket is open to either side (radians), and the swing (radians). */
  neck: number;
  opening: number;
  swing: number;
  /** Half the body's width across the cut, from v (the V opens over all of it). */
  halfWidth: number;
  /** Set where the link before the joint comes apart beside it: no smaller joint there would keep it whole. */
  apart?: true;
};

/** The heights of a knuckle `knuckle` wide in a body `height` high: how high each cone is, and its radius at foot and top. */
export function flexiKnuckleProfile(knuckle: number, height: number) {
  const bulge = Math.min(0.45 * knuckle, (height - 2 * KNUCKLE_FOOT) / 2);
  return { bulge, foot: knuckle - bulge };
}

/**
 * How far the socket opens round a knuckle and how wide the neck can be for the swing asked: the socket still holds the
 * knuckle where it is widest, and the neck turned as far as the swing still clears the opening where the socket is
 * narrowest, round the knuckle's foot and top. Null when no neck fits.
 */
export function flexiNeck(knuckle: number, foot: number, clearance: number, swingDegrees: number) {
  const socket = knuckle + coneGap(clearance);
  const narrowest = foot + coneGap(clearance);
  const grip = Math.max(0.5, 0.15 * knuckle);
  const opening = Math.asin(Math.min(0.95, (knuckle - grip) / socket));
  const widest = opening - Math.asin(Math.min(1, (MIN_NECK + clearance) / narrowest));
  const swing = Math.min((swingDegrees * Math.PI) / 180, widest);
  if (swing < (MIN_FLEXI_SWING * Math.PI) / 180) return null;
  const neck = Math.min(narrowest * Math.sin(opening - swing) - clearance, 0.9 * foot);
  return { opening, swing, neck: Math.max(MIN_NECK, neck) };
}

/** Where the joints lie along the axis, the body reaching from `min` to `max` there. */
export function flexiJointPositions(min: number, max: number, count: number, start?: number, end?: number) {
  const length = max - min;
  if (count === 1) {
    if (start !== undefined) return [min + start];
    if (end !== undefined) return [max - end];
    return [min + length / 2];
  }
  const first = start !== undefined ? min + start : min + length / (count + 1);
  const last = end !== undefined ? max - end : max - length / (count + 1);
  return Array.from({ length: count }, (_, index) => first + ((last - first) * index) / (count - 1));
}

/** How far the side of a joint's V lies off its apex along the axis: half the clearance off the V's ray (as jointSides). */
function flexiVShift(swing: number, clearance: number) {
  return clearance / 2 / Math.cos(swing / 2);
}

/**
 * How far apart two neighbouring joints must be, so that neither one's socket nor knuckle reaches into the other's cut,
 * and the two V cuts do not meet anywhere across the body: each opens by tan(swing / 2) over the whole width there, so
 * on a wide body V cuts that crossed left the link between them without its sides (Antigravity round 30, 7).
 */
export function flexiMinimumSpacing(previous: Pick<FlexiJointPlan, "v" | "ring" | "swing" | "halfWidth">, next: Pick<FlexiJointPlan, "v" | "ring" | "swing" | "halfWidth">, clearance: number) {
  const lean = Math.tan(Math.max(previous.swing, next.swing) / 2);
  const side = Math.abs(next.v - previous.v);
  // The link between them is narrowest at the body's edges: the gap there is both V sides' lean from their own apex.
  const edges = [Math.min(previous.v - previous.halfWidth, next.v - next.halfWidth), Math.max(previous.v + previous.halfWidth, next.v + next.halfWidth)];
  const vOpen = Math.max(
    ...edges.map((y) => Math.abs(y - previous.v) * Math.tan(previous.swing / 2) + Math.abs(y - next.v) * Math.tan(next.swing / 2)),
  );
  return Math.max(
    previous.ring + next.ring + 2 * clearance + 0.5,
    next.ring + 2 * clearance + 0.5 + (side + next.ring) * lean,
    previous.ring + 2 * clearance + 0.5 + (side + previous.ring) * lean,
    flexiVShift(previous.swing, clearance) + flexiVShift(next.swing, clearance) + 0.5 + vOpen,
  );
}

export type FlexiError =
  | { code: "notClosed" | "tooShort" | "kernel"; message?: string }
  | { code: "tooThin" | "tooFlat" | "tooClose" | "empty"; joint: number; value?: number }
  | { code: "foldTooThin"; joint: number; value: number; need: number }
  | { code: "foldTwoParts"; joint: number };

type Frame = { along: [number, number, number]; side: [number, number, number] };

/**
 * The joint frame, right-handed so nothing is mirrored: along the axis, to the side, and up (the scene's y). Along x the
 * side is -z, along z it is x.
 */
function frameFor(axis: FlexiAxis): Frame {
  return axis === "x" ? { along: [1, 0, 0], side: [0, 0, -1] } : { along: [0, 0, 1], side: [1, 0, 0] };
}

/** World to joint frame: the frame's axes as rows (column-major). */
function toFrame({ along, side }: Frame): Mat4 {
  return [along[0], side[0], 0, 0, along[1], side[1], 1, 0, along[2], side[2], 0, 0, 0, 0, 0, 1];
}

/** Joint frame to world: the frame's axes as columns. */
function toWorld({ along, side }: Frame): Mat4 {
  return [along[0], along[1], along[2], 0, side[0], side[1], side[2], 0, 0, 1, 0, 0, 0, 0, 0, 1];
}

/** (u, v, w) to (v, w, u): the axis up, so `slice` cuts across it. */
const ALONG_UP: Mat4 = [0, 0, 1, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1];

type Rect = { min: readonly [number, number] | number[]; max: readonly [number, number] | number[] };

/**
 * Where a joint goes in the body's cross-section at `u` (in v and w): in its largest piece, at the middle of the width
 * that piece has halfway up, and from its foot to its top there, and into how many parts the cut goes. Null where the
 * plane misses the body.
 */
function jointSite(runtime: ManifoldToplevel, alongUp: ManifoldSolid, u: number, created: { delete?: () => void }[]) {
  const section = alongUp.slice(u);
  created.push(section);
  const pieces = section.decompose();
  created.push(...pieces);
  const piece = pieces.reduce<(typeof pieces)[number] | null>((best, candidate) => (!best || candidate.area() > best.area() ? candidate : best), null);
  if (!piece || piece.area() <= 1e-6) return null;
  const bounds = piece.bounds() as Rect;
  const rect = (x0: number, y0: number, x1: number, y1: number) => runtime.CrossSection.ofPolygons([[[x0, y0], [x1, y0], [x1, y1], [x0, y1]]]);
  const middle = (bounds.min[1] + bounds.max[1]) / 2;
  const band = rect(bounds.min[0] - 1, middle - 0.05, bounds.max[0] + 1, middle + 0.05);
  created.push(band);
  const across = piece.intersect(band);
  created.push(across);
  const spans = across.decompose();
  created.push(...spans);
  const widest = spans.reduce<{ from: number; to: number } | null>((best, span) => {
    const box = span.bounds() as Rect;
    return !best || box.max[0] - box.min[0] > best.to - best.from ? { from: box.min[0], to: box.max[0] } : best;
  }, null);
  if (!widest) return null;
  const v = (widest.from + widest.to) / 2;
  const post = rect(v - 0.05, bounds.min[1] - 1, v + 0.05, bounds.max[1] + 1);
  created.push(post);
  const upright = piece.intersect(post);
  created.push(upright);
  const column = upright.bounds() as Rect;
  if (!(column.max[1] > column.min[1])) return null;
  // How many separate parts the cut goes through (crumbs of a mesh left out).
  const parts = pieces.filter((candidate) => candidate.area() > 0.5).length;
  return { v, halfWidth: (widest.to - widest.from) / 2, bottom: column.min[1], top: column.max[1], parts };
}

/**
 * The joints for a body in the joint frame, sized to its cross-section at each cut and checked that the socket's ring
 * lies in the body there; or why they do not fit (joints counted from 1).
 */
function planJoints(
  runtime: ManifoldToplevel,
  body: ManifoldSolid,
  positions: readonly number[],
  options: FlexiOptions,
  low: number,
  high: number,
  far: number,
  created: { delete?: () => void }[],
): FlexiJointPlan[] | FlexiError {
  const alongUp = body.transform(ALONG_UP);
  created.push(alongUp);
  const plans: FlexiJointPlan[] = [];
  for (const [index, u] of positions.entries()) {
    const site = jointSite(runtime, alongUp, u, created);
    if (!site) return { code: "tooThin", joint: index + 1, value: 0 };
    // The cut goes through two parts lying side by side (a U, a ring, a hook beside the stem): the joint would hold only
    // one of them, the other would come apart there with no joint (as planFolds).
    if (site.parts > 1) return { code: "foldTwoParts", joint: index + 1 };
    const height = site.top - site.bottom;
    const fits = flexiKnuckleForHalfWidth(site.halfWidth, options.clearance);
    let knuckle = Math.min(options.size !== undefined ? options.size / 2 : AUTO_KNUCKLE, fits);
    if (knuckle < MIN_KNUCKLE) return { code: "tooThin", joint: index + 1, value: 2 * site.halfWidth };
    let plan: FlexiJointPlan | null = null;
    let splitLink0 = false;
    // The largest joint that fits but for a link it would cut apart: taken where no smaller one keeps that link whole.
    let largest: FlexiJointPlan | null = null;
    while (knuckle >= MIN_KNUCKLE) {
      const { bulge, foot } = flexiKnuckleProfile(knuckle, height);
      if (bulge < MIN_BULGE) return { code: "tooFlat", joint: index + 1, value: height };
      const ring = flexiRingRadius(knuckle, options.clearance);
      // The ring round the socket must lie in the body all round, or the socket breaks open at the side.
      // Each is listed as it is made, so a failure in the next step leaves none behind.
      const disc = runtime.CrossSection.circle(ring, 48);
      created.push(disc);
      const column = disc.extrude(height - 2 * KNUCKLE_FOOT);
      created.push(column);
      const probe = column.translate([u, site.v, site.bottom + KNUCKLE_FOOT]);
      created.push(probe);
      const inside = body.intersect(probe);
      created.push(inside);
      const neck = flexiNeck(knuckle, foot, options.clearance, options.swing);
      if (inside.volume() >= 0.97 * probe.volume() && neck) {
        const candidate: FlexiJointPlan = { u, v: site.v, bottom: site.bottom, top: site.top, knuckle, foot, bulge, ring, neck: neck.neck, opening: neck.opening, swing: neck.swing, halfWidth: site.halfWidth };
        // Verify the actual cut keeps the link before it in one piece: if the socket's clearance circle slices past the
        // start of the body, or past the near side of a leg that stands across (an L), and disconnects the neck from the
        // side wings, try a smaller knuckle. Negative-volume shells are internal cavities inside the link, not
        // disconnected solid pieces.
        const behind = plans[plans.length - 1];
        let near = body;
        if (behind) {
          near = body.trimByPlane([1, 0, 0], behind.u);
          created.push(near);
        }
        const sideA = jointSideA(runtime, candidate, options.clearance, low, high, far, created);
        const link = near.intersect(sideA);
        created.push(link);
        const pieces = link.decompose();
        created.push(...pieces);
        const bodies = pieces.filter((piece) => piece.volume() > 0);
        if (bodies.length > 1) {
          const beforeCut = near.trimByPlane([-1, 0, 0], -(candidate.u + candidate.knuckle));
          created.push(beforeCut);
          const baseParts = beforeCut.decompose();
          created.push(...baseParts);
          const baseBodies = baseParts.filter((piece) => piece.volume() > 0).length;
          if (bodies.length > baseBodies) {
            if (behind) largest ??= { ...candidate, apart: true };
            else splitLink0 = true;
            knuckle *= 0.85;
            continue;
          }
        }
        plan = candidate;
        break;
      }
      knuckle *= 0.85;
    }
    plan ??= largest;
    if (!plan) return splitLink0 ? { code: "tooShort" } : { code: "tooThin", joint: index + 1, value: 2 * site.halfWidth };
    const previous = plans[plans.length - 1];
    if (previous && plan.u - previous.u < flexiMinimumSpacing(previous, plan, options.clearance)) {
      return { code: "tooClose", joint: index + 1, value: flexiMinimumSpacing(previous, plan, options.clearance) };
    }
    plans.push(plan);
  }
  return plans;
}

/** A polygon in the (u, v) plane stood up from `low` to `high`. */
function prism(runtime: ManifoldToplevel, polygon: [number, number][], low: number, high: number, created: { delete?: () => void }[]) {
  const section = runtime.CrossSection.ofPolygons([polygon]);
  created.push(section);
  const raised = section.extrude(high - low);
  created.push(raised);
  const solid = raised.translate([0, 0, low]);
  created.push(solid);
  return solid;
}

/** The knuckle's column, `grow` wider all round (the socket), from `low` to `high`; its cones where the body is at the joint. */
function knuckleColumn(runtime: ManifoldToplevel, plan: FlexiJointPlan, grow: number, low: number, high: number, created: { delete?: () => void }[]) {
  const base = plan.bottom + KNUCKLE_FOOT;
  const crown = plan.top - KNUCKLE_FOOT;
  const outline: [number, number][] = [
    [0, low],
    [plan.foot + grow, low],
    [plan.foot + grow, base],
    [plan.knuckle + grow, base + plan.bulge],
    [plan.knuckle + grow, crown - plan.bulge],
    [plan.foot + grow, crown],
    [plan.foot + grow, high],
    [0, high],
  ];
  const points = outline.filter((point, index) => index === 0 || Math.abs(point[0] - outline[index - 1][0]) > 1e-9 || Math.abs(point[1] - outline[index - 1][1]) > 1e-9);
  const segments = clamp(Math.ceil((2 * Math.PI * (plan.knuckle + grow)) / 0.5), 32, 128);
  const section = runtime.CrossSection.ofPolygons([points]);
  created.push(section);
  const turned = section.revolve(segments);
  created.push(turned);
  const solid = turned.translate([plan.u, plan.v, 0]);
  created.push(solid);
  return solid;
}

/** The A side of a joint (towards -u): its side of the V beyond the socket's ring, the knuckle and the neck. */
function jointSideA(runtime: ManifoldToplevel, plan: FlexiJointPlan, clearance: number, low: number, high: number, far: number, created: { delete?: () => void }[]) {
  const track = <T extends { delete?: () => void }>(value: T) => {
    created.push(value);
    return value;
  };
  const half = Math.PI / 2 - plan.swing / 2;
  // Each side's edges lie half the clearance off the V's rays, so the apex moves along the axis.
  const shift = clearance / 2 / Math.sin(half);
  const ray = (from: [number, number], angle: number, length: number): [number, number] => [from[0] + length * Math.cos(angle), from[1] + length * Math.sin(angle)];
  const sector = (apex: [number, number], middle: number, spread: number, length: number) => prism(runtime, [apex, ray(apex, middle - spread, length), ray(apex, middle, length), ray(apex, middle + spread, length)], low, high, created);

  const sideA = sector([plan.u - shift, plan.v], Math.PI, half, far);
  const clear = track(runtime.CrossSection.circle(plan.ring + clearance, 96));
  const clearRaised = track(clear.extrude(high - low));
  const clearColumn = track(clearRaised.translate([plan.u, plan.v, low]));
  const outerA = track(sideA.subtract(clearColumn));
  const knuckle = knuckleColumn(runtime, plan, 0, low, high, created);
  const reach = plan.ring + clearance + 0.5;
  const neck = prism(runtime, [[plan.u - reach, plan.v - plan.neck], [plan.u, plan.v - plan.neck], [plan.u, plan.v + plan.neck], [plan.u - reach, plan.v + plan.neck]], low, high, created);
  return track(runtime.Manifold.union([outerA, knuckle, neck]));
}

/**
 * The two sides of a joint: what the link before it (A, towards -u) and the link after it (B) may have there. A has its
 * side of the V beyond the socket's ring, the knuckle and the neck; B its side of the V, the ring round the socket open
 * towards the neck, without the socket. The two never come nearer than the clearance, also turned by the swing.
 */
function jointSides(runtime: ManifoldToplevel, plan: FlexiJointPlan, clearance: number, low: number, high: number, far: number, created: { delete?: () => void }[]) {
  // Listed as it is made (as in foldSides), so a failure in a later step leaves none behind.
  const track = <T extends { delete?: () => void }>(value: T) => {
    created.push(value);
    return value;
  };
  const half = Math.PI / 2 - plan.swing / 2;
  const shift = clearance / 2 / Math.sin(half);
  const ray = (from: [number, number], angle: number, length: number): [number, number] => [from[0] + length * Math.cos(angle), from[1] + length * Math.sin(angle)];
  const sector = (apex: [number, number], middle: number, spread: number, length: number) => prism(runtime, [apex, ray(apex, middle - spread, length), ray(apex, middle, length), ray(apex, middle + spread, length)], low, high, created);
  const pivot: [number, number] = [plan.u, plan.v];

  const a = jointSideA(runtime, plan, clearance, low, high, far, created);

  const sideB = sector([plan.u + shift, plan.v], 0, half, far);
  const disc = track(runtime.CrossSection.circle(plan.ring, 96));
  const ringRaised = track(disc.extrude(high - low));
  const ringColumn = track(ringRaised.translate([plan.u, plan.v, low]));
  const opening = sector(pivot, Math.PI, plan.opening, 2 * plan.ring + 2);
  const ring = track(ringColumn.subtract(opening));
  const socket = knuckleColumn(runtime, plan, coneGap(clearance), low, high, created);
  const joined = track(runtime.Manifold.union([sideB, ring]));
  const b = track(joined.subtract(socket));
  return { a, b };
}

/** One folding hinge as it is built. */
export type FlexiFoldPlan = {
  /** Where along the axis (u) the hinge's axis lies and at what height (w); the knuckles' radius. */
  u: number;
  w: number;
  bottom: number;
  top: number;
  radius: number;
  /** The cone on a knuckle: its radius where it leaves the knuckle and at its tip, and how far it reaches into the next. */
  pin: number;
  tip: number;
  reach: number;
  /** Where the knuckles meet along the hinge (v), from one side of the body to the other; the knuckles before the first, between every second pair and after the last belong to the link before the cut. */
  bounds: number[];
  /** How far the links fold up and down (radians). */
  swing: number;
};

/** The flat foot and top a folding knuckle keeps where it meets the plate and the body's top, as a share of the body's height. */
const FOLD_RADIUS = 0.55;
/** The wall round a cone's socket, and its tip at least, in mm. */
const FOLD_WALL = 0.5;
const MIN_FOLD_PIN = 0.6;
/** The cone's radius at most, in mm: grown with the height it made the knuckles so wide that a tall body found no room (Discussion #1144). */
const MAX_FOLD_PIN = 2.5;
/** How many knuckles a hinge has at most (always an odd number, so the link before the cut holds the other at both ends). */
const MAX_FOLD_KNUCKLES = 5;

/** The measures of a folding hinge in a body `height` high: the knuckles' radius, and the cone's radius, tip and reach. Null when it is too low. */
export function flexiFoldProfile(height: number, clearance: number) {
  const radius = FOLD_RADIUS * height;
  const pin = Math.min(0.6 * radius, height / 2 - FOLD_WALL - coneGap(clearance), MAX_FOLD_PIN);
  if (height < MIN_FOLD_HEIGHT || pin < MIN_FOLD_PIN) return null;
  const tip = Math.max(0.2, 0.3 * pin);
  return { radius, pin, tip, reach: pin - tip };
}

/** How wide a knuckle must be at least: room for a socket from either side and a wall between them. */
export function flexiFoldKnuckleWidth(reach: number, clearance: number) {
  return Math.max(3, 2 * (reach + coneGap(clearance)) + 1.6);
}

/** The cone's radius for which it reaches `reach` into the next knuckle (the inverse of flexiFoldProfile's tip and reach). */
function foldPinForReach(reach: number) {
  return reach >= 0.7 * (0.2 / 0.3) ? reach / 0.7 : reach + 0.2;
}

/**
 * The hinge for a body `width` wide where it goes: the profile as the height makes it when three knuckles of that size fit
 * across, otherwise with the cones made smaller until they do (Discussion #2283: a stem 18 mm wide and 8 mm high was
 * refused, though a smaller cone fits). Null when not even the smallest cone leaves room for three knuckles.
 */
export function flexiFoldFit(profile: NonNullable<ReturnType<typeof flexiFoldProfile>>, width: number, clearance: number) {
  const knuckle = (width - 1.2) / 3 - 1e-6;
  if (knuckle < flexiFoldKnuckleWidth(profile.reach, clearance) - 1e-9) {
    const reach = (knuckle - 1.6) / 2 - coneGap(clearance);
    const pin = Math.min(profile.pin, foldPinForReach(reach));
    if (knuckle < 3 || pin < MIN_FOLD_PIN - 1e-9) return null;
    const tip = Math.max(0.2, 0.3 * pin);
    return { ...profile, pin, tip, reach: pin - tip };
  }
  return profile;
}

/** How wide a body must be at least for a folding hinge: three knuckles with the smallest cone. */
export function flexiFoldMinimumWidth(clearance: number) {
  return 3 * flexiFoldKnuckleWidth(MIN_FOLD_PIN - Math.max(0.2, 0.3 * MIN_FOLD_PIN), clearance) + 1.2;
}

/** Where the knuckles of a hinge meet, the body `from` to `to` wide there: an odd number of them, as many as fit up to five. */
export function flexiFoldBounds(from: number, to: number, knuckleWidth: number) {
  const span = to - from - 1.2;
  let count = Math.min(MAX_FOLD_KNUCKLES, Math.floor(span / knuckleWidth));
  if (count % 2 === 0) count -= 1;
  if (count < 3) return null;
  const width = span / count;
  return Array.from({ length: count - 1 }, (_, index) => from + 0.6 + width * (index + 1));
}

/** How far apart two folding hinges must be, so that neither one's knuckles nor V reaches into the other's cut. */
function flexiFoldSpacing(previous: FlexiFoldPlan, next: FlexiFoldPlan, clearance: number) {
  const lean = Math.max(previous.top - previous.bottom, next.top - next.bottom) * Math.tan(Math.max(previous.swing, next.swing) / 2);
  return previous.radius + next.radius + 2 * clearance + 0.5 + lean;
}

/**
 * The folding hinges for a body in the joint frame: each sized to the body's height at its cut, with its knuckles across
 * the width the body has there (the narrowest of where the knuckles reach to either side); or why they do not fit.
 */
function planFolds(runtime: ManifoldToplevel, body: ManifoldSolid, positions: readonly number[], options: FlexiOptions, created: { delete?: () => void }[]): FlexiFoldPlan[] | FlexiError {
  const alongUp = body.transform(ALONG_UP);
  created.push(alongUp);
  const plans: FlexiFoldPlan[] = [];
  for (const [index, u] of positions.entries()) {
    const site = jointSite(runtime, alongUp, u, created);
    if (!site) return { code: "tooThin", joint: index + 1, value: 0 };
    // The cut goes through two parts lying side by side (a hook beside the stem): the hinge would hold only one of them,
    // the other would come loose.
    if (site.parts > 1) return { code: "foldTwoParts", joint: index + 1 };
    const height = site.top - site.bottom;
    const tall = flexiFoldProfile(height, options.clearance);
    if (!tall) return { code: "tooFlat", joint: index + 1, value: height };
    let from = site.v - site.halfWidth;
    let to = site.v + site.halfWidth;
    for (const offset of [-tall.radius - options.clearance, tall.radius + options.clearance]) {
      const beside = jointSite(runtime, alongUp, u + offset, created);
      // The knuckles reach past the body's end.
      if (!beside) return { code: "tooShort" };
      from = Math.max(from, beside.v - beside.halfWidth);
      to = Math.min(to, beside.v + beside.halfWidth);
    }
    // In front of the cut the knuckles reach into one part of the body and behind it into another lying beside it (a hook
    // beside the stem): a hinge cannot cross from the one into the other.
    if (to <= from) return { code: "foldTwoParts", joint: index + 1 };
    const profile = flexiFoldFit(tall, to - from, options.clearance);
    const bounds = profile ? flexiFoldBounds(from, to, flexiFoldKnuckleWidth(profile.reach, options.clearance)) : null;
    if (!profile || !bounds) return { code: "foldTooThin", joint: index + 1, value: to - from, need: flexiFoldMinimumWidth(options.clearance) };
    const plan: FlexiFoldPlan = { u, w: (site.bottom + site.top) / 2, bottom: site.bottom, top: site.top, ...profile, bounds, swing: (options.swing * Math.PI) / 180 };
    const previous = plans[plans.length - 1];
    if (previous && plan.u - previous.u < flexiFoldSpacing(previous, plan, options.clearance)) {
      return { code: "tooClose", joint: index + 1, value: flexiFoldSpacing(previous, plan, options.clearance) };
    }
    plans.push(plan);
  }
  return plans;
}

/** (u, w, along) to (u, v, w), the third axis pointing to -v, so a section in the side view is stood up across the body. */
const SIDE_VIEW: Mat4 = [1, 0, 0, 0, 0, 0, 1, 0, 0, -1, 0, 0, 0, 0, 0, 1];

/**
 * The two sides of a folding hinge, as jointSides makes them for one that swings: the link before the cut (A) has its side
 * of the V, its knuckles and the cones on them; the link after it (B) its side of the V and its knuckles with the cones'
 * sockets. Round the other link's knuckles each keeps the clearance, also folded by the swing either way.
 */
function foldSides(runtime: ManifoldToplevel, plan: FlexiFoldPlan, clearance: number, low: number, high: number, far: number, created: { delete?: () => void }[]) {
  const track = <T extends { delete?: () => void }>(value: T) => {
    created.push(value);
    return value;
  };
  /** A section of the side view (u, w) stood across the body from v0 to v1. */
  const across = (polygon: [number, number][], v0: number, v1: number) => {
    const section = track(runtime.CrossSection.ofPolygons([polygon]));
    return track(track(track(section.extrude(v1 - v0)).transform(SIDE_VIEW)).translate([0, v1, 0]));
  };
  /** A round rod along v about the hinge's axis, `r0` wide at v0 and `r1` at v1. */
  const rod = (v0: number, v1: number, r0: number, r1: number) => {
    const segments = clamp(Math.ceil((2 * Math.PI * Math.max(r0, r1)) / 0.4), 32, 96);
    const [lowV, highV, lowR, highR] = v0 <= v1 ? [v0, v1, r0, r1] : [v1, v0, r1, r0];
    return track(track(track(runtime.Manifold.cylinder(highV - lowV, highR, lowR, segments)).transform(SIDE_VIEW)).translate([plan.u, highV, plan.w]));
  };
  const half = Math.PI / 2 - plan.swing / 2;
  const shift = clearance / 2 / Math.sin(half);
  const ray = (from: [number, number], angle: number): [number, number] => [from[0] + far * Math.cos(angle), from[1] + far * Math.sin(angle)];
  const wedge = (apex: [number, number], middle: number) => across([apex, ray(apex, middle - half), ray(apex, middle), ray(apex, middle + half)], -far, far);
  const sideA = wedge([plan.u - shift, plan.w], Math.PI);
  const sideB = wedge([plan.u + shift, plan.w], 0);
  const clear = rod(-far, far, plan.radius + clearance, plan.radius + clearance);
  const box = (v0: number, v1: number) => across([[plan.u - far, low], [plan.u + far, low], [plan.u + far, high], [plan.u - far, high]], v0, v1);

  const edges = [-far, ...plan.bounds, far];
  const knucklesA: ManifoldSolid[] = [];
  const knucklesB: ManifoldSolid[] = [];
  const pins: ManifoldSolid[] = [];
  const sockets: ManifoldSolid[] = [];
  const gap = coneGap(clearance);
  for (let index = 0; index + 1 < edges.length; index += 1) {
    const v0 = index === 0 ? edges[index] : edges[index] + clearance / 2;
    const v1 = index + 2 === edges.length ? edges[index + 1] : edges[index + 1] - clearance / 2;
    const ownSide = index % 2 === 0 ? sideA : sideB;
    const knuckle = track(track(runtime.Manifold.union([ownSide, rod(v0, v1, plan.radius, plan.radius)])).intersect(box(v0, v1)));
    (index % 2 === 0 ? knucklesA : knucklesB).push(knuckle);
  }
  // At every meeting the A knuckle's cone crosses the gap and reaches into the B knuckle, which has its socket.
  plan.bounds.forEach((bound, index) => {
    const direction = index % 2 === 0 ? 1 : -1;
    const faceA = bound - (direction * clearance) / 2;
    const faceB = bound + (direction * clearance) / 2;
    pins.push(rod(faceA - direction * 0.05, faceB, plan.pin, plan.pin), rod(faceB, faceB + direction * plan.reach, plan.pin, plan.tip));
    // As much wider where it starts before the face, so that its cone keeps its distance from the pin's.
    sockets.push(rod(faceB - direction * 0.05, faceB + direction * (plan.reach + gap), plan.pin + gap + 0.05, plan.tip));
  });
  const outerA = track(sideA.subtract(clear));
  const outerB = track(sideB.subtract(clear));
  const a = track(runtime.Manifold.union([outerA, ...knucklesA, ...pins]));
  const joinedB = track(runtime.Manifold.union([outerB, ...knucklesB]));
  const b = track(joinedB.subtract(track(runtime.Manifold.union(sockets))));
  return { a, b };
}

export type FlexiResult = { links: ManifoldSolid[]; plans: FlexiJointPlan[]; folds: FlexiFoldPlan[] } | { error: FlexiError };

/**
 * How many joints a body `length` long and `width` wide gets when none are asked for: as many as leave links long enough
 * for the spacing two joints of the automatic size need (flexiMinimumSpacing, the body straight), and for their V cuts
 * across the whole width.
 */
export function automaticFlexiJoints(length: number, width: number, clearance = FLEXI_DEFAULTS.clearance, swing = FLEXI_DEFAULTS.swing) {
  const knuckle = Math.max(MIN_KNUCKLE, Math.min(AUTO_KNUCKLE, flexiKnuckleForHalfWidth(width / 2, clearance)));
  const ring = flexiRingRadius(knuckle, clearance);
  const radians = (swing * Math.PI) / 180;
  // Also as far apart as the two V cuts need across the whole width, or a wide body's links lose their sides.
  const joint = { v: 0, ring, swing: radians, halfWidth: width / 2 };
  const spacing = Math.max(2 * ring + 2 * clearance + 0.5 + 2 * ring * Math.tan(radians / 2), flexiMinimumSpacing(joint, joint, clearance));
  return clamp(Math.floor(length / spacing) - 1, 1, 15);
}

/** How many folding hinges a body `length` long gets when none are asked for: bands about 11 mm wide, as on a flexi keychain, and no closer than `height` allows. */
export function automaticFoldJoints(length: number, height?: number, clearance = FLEXI_DEFAULTS.clearance, swing = DEFAULT_FLEXI_FOLD) {
  const byBand = Math.round(length / 11) - 1;
  if (height === undefined || !(height > 0)) return clamp(byBand, 1, 15);
  const radians = (swing * Math.PI) / 180;
  const radius = FOLD_RADIUS * height;
  const spacing = 2 * radius + 2 * clearance + 0.5 + height * Math.tan(radians / 2);
  return clamp(Math.min(byBand, Math.floor((length - 1e-6) / spacing) - 1), 1, 15);
}

/**
 * Cuts a closed body (in the scene's coordinates) into links with a joint between each two, as `options` asks. The
 * links come back in the scene's coordinates, from the body's start along the axis to its end; the caller frees them.
 * Without a joint count, fewer joints are tried when the ones the size suggests lie too close.
 */
export function articulateSolid(runtime: ManifoldToplevel, body: ManifoldSolid, given: FlexiOptions): FlexiResult {
  const created: { delete?: () => void }[] = [];
  // The links are the caller's once they are handed back; until then a failure or a link that came out empty frees them.
  const links: ManifoldSolid[] = [];
  let handedOver = false;
  try {
    const box = body.boundingBox();
    const axis = given.axis ?? (box.max[0] - box.min[0] >= box.max[2] - box.min[2] ? "x" : "z");
    const options = { ...given, axis };
    const frame = frameFor(axis);
    const local = body.transform(toFrame(frame));
    created.push(local);
    const bounds = local.boundingBox();
    const length = bounds.max[0] - bounds.min[0];
    const width = bounds.max[1] - bounds.min[1];
    const low = bounds.min[2] - 1;
    const high = bounds.max[2] + 1;
    const far = 4 * Math.hypot(length, width, high - low) + 20;
    const fold = options.bend === "fold";
    let count = options.joints ?? (fold ? automaticFoldJoints(length) : automaticFlexiJoints(length, width, options.clearance, options.swing));
    let plans: FlexiJointPlan[] | FlexiFoldPlan[] | FlexiError;
    // As many joints as suit the body but one of which cuts a link apart: fewer may all stand where none does.
    let apart: FlexiJointPlan[] | null = null;
    for (;;) {
      const positions = flexiJointPositions(bounds.min[0], bounds.max[0], count, options.start, options.end);
      if (positions.some((u) => u <= bounds.min[0] + 1 || u >= bounds.max[0] - 1) || positions.some((u, index) => index > 0 && u <= positions[index - 1])) {
        return { error: { code: "tooShort" } };
      }
      plans = fold ? planFolds(runtime, local, positions, options, created) : planJoints(runtime, local, positions, options, low, high, far, created);
      const cutsApart = !fold && !("code" in plans) && (plans as FlexiJointPlan[]).some((plan) => plan.apart);
      if (cutsApart) apart ??= plans as FlexiJointPlan[];
      if (options.joints !== undefined || count <= 1) break;
      if (!cutsApart && (!("code" in plans) || (plans.code !== "tooClose" && !(fold && plans.code === "tooShort") && !apart))) break;
      count -= 1;
    }
    if (apart && ("code" in plans || (plans as FlexiJointPlan[]).some((plan) => plan.apart))) plans = apart;
    if ("code" in plans) return { error: plans };

    const sides = fold
      ? (plans as FlexiFoldPlan[]).map((plan) => foldSides(runtime, plan, options.clearance, low, high, far, created))
      : (plans as FlexiJointPlan[]).map((plan) => jointSides(runtime, plan, options.clearance, low, high, far, created));
    for (let index = 0; index <= plans.length; index += 1) {
      const before = index > 0 ? sides[index - 1].b : null;
      const after = index < plans.length ? sides[index].a : null;
      let region = before ?? after;
      if (before && after) {
        region = before.intersect(after);
        created.push(region);
      }
      const link = local.intersect(region as ManifoldSolid);
      created.push(link);
      if (link.status() !== "NoError" || link.volume() <= 1e-3) return { error: { code: "empty", joint: index + 1 } };
      links.push(link.transform(toWorld(frame)));
    }
    handedOver = true;
    return fold ? { links, plans: [], folds: plans as FlexiFoldPlan[] } : { links, plans: plans as FlexiJointPlan[], folds: [] };
  } catch (error) {
    noteManifoldFault(error);
    return { error: { code: "kernel", message: error instanceof Error ? error.message : String(error ?? "") } };
  } finally {
    Array.from(new Set(handedOver ? created : [...created, ...links])).forEach(disposeManifold);
  }
}

/** The message for why the joints could not be made. */
export function flexiErrorMessage(error: FlexiError, workspace: FlexiLengthWorkspace = DEFAULT_FLEXI_WORKSPACE) {
  const length = (value = 0) => formatLengthWithUnit(value, workspace);
  switch (error.code) {
    case "notClosed":
      return t("flexi.error.notClosed");
    case "tooShort":
      return t("flexi.error.tooShort");
    case "tooThin":
      return t("flexi.error.tooThin", { joint: error.joint, size: length(error.value) });
    case "foldTooThin":
      return t("flexi.error.foldTooThin", { joint: error.joint, size: length(error.value), need: length(error.need) });
    case "foldTwoParts":
      return t("flexi.error.foldTwoParts", { joint: error.joint });
    case "tooFlat":
      return t("flexi.error.tooFlat", { joint: error.joint, size: length(error.value) });
    case "tooClose":
      return t("flexi.error.tooClose", { joint: error.joint, size: length(error.value) });
    case "empty":
      return t("flexi.error.empty", { link: error.joint });
    default:
      if (error.message && isProgramLoadErrorMessage(error.message)) return localizedErrorDetail(error.message);
      return error.message ? t("flexi.error.kernel", { message: localizedErrorDetail(error.message) }) : t("flexi.error.kernelUnknown");
  }
}

function positionsOf(mesh: ReturnType<ManifoldSolid["getMesh"]>) {
  const positions: number[] = [];
  for (let index = 0; index < mesh.triVerts.length; index += 1) {
    const offset = mesh.triVerts[index] * mesh.numProp;
    positions.push(mesh.vertProperties[offset], mesh.vertProperties[offset + 1], mesh.vertProperties[offset + 2]);
  }
  return positions;
}

export type FlexiShapesResult =
  | { links: WorkplaneShape[]; joints: number; swing: number; axis: FlexiAxis; bend: FlexiBend }
  | { links: null; error: string };

/**
 * The selected bodies made into links: the solids joined, the holes among them cut away, then cut into links with joints
 * between them. The links are meshes named after the first body and keep its colour.
 */
export async function articulateShapes(targets: readonly WorkplaneShape[], given: FlexiOptions, workspace?: FlexiLengthWorkspace): Promise<FlexiShapesResult> {
  // A hidden body is left out, as the export leaves it out; holes stick out a hair, as the mould and the lid cut them
  // (Antigravity, rounds 34 and 35), so one flush with a face leaves no skin over it.
  const shown = targets.filter((shape) => !shape.hidden);
  const solids = shown.filter((shape) => !shape.hole && !isNonSolidShape(shape));
  if (!solids.length) return { links: null, error: t("flexi.error.needsBody") };
  const created: ManifoldSolid[] = [];
  try {
    const runtime = await getManifoldRuntime();
    const body = targetsToManifoldSolid(runtime, shown, created);
    if (!body) {
      return { links: null, error: flexiErrorMessage({ code: "notClosed" }, workspace) };
    }
    const result = articulateSolid(runtime, body, given);
    if ("error" in result) return { links: null, error: flexiErrorMessage(result.error, workspace) };
    created.push(...result.links);
    const source = solids[0];
    const links: WorkplaneShape[] = [];
    for (const [index, link] of result.links.entries()) {
      const mesh = link.getMesh();
      const shape = splitShapeFromWorldPositions(source, positionsOf(mesh), createLocalId(`${source.id}-flexi-${index + 1}`), t("flexi.linkName", { name: displayShapeName(source), number: index + 1 }));
      if (!shape) return { links: null, error: flexiErrorMessage({ code: "empty", joint: index + 1 }) };
      links.push(canonicalizeShape({ ...shape, hidden: false }));
    }
    const swing = Math.min(...[...result.plans, ...result.folds].map((plan) => (plan.swing * 180) / Math.PI));
    const box = body.boundingBox();
    const axis = given.axis ?? (box.max[0] - box.min[0] >= box.max[2] - box.min[2] ? "x" : "z");
    return { links, joints: result.plans.length + result.folds.length, swing: Math.round(swing), axis, bend: given.bend ?? "side" };
  } catch (error) {
    noteManifoldFault(error);
    return { links: null, error: flexiErrorMessage({ code: "kernel", message: error instanceof Error ? error.message : String(error ?? "") }) };
  } finally {
    Array.from(new Set(created)).forEach(disposeManifold);
  }
}
