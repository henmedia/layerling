/**
 * The grating platform (Discussion #2637): a landing or walkway for model industrial buildings, its deck a steel bar
 * grating in a frame, with railings on the edges asked for and an opening in one of them for a ladder or stairs, from its
 * measures in millimetres. It goes with the caged ladder (#2571) and the entry stairs (#2602).
 *
 * The deck lies flat as it prints: its length along x, its width along z, its top at the deck's thickness, the railings
 * standing up from it. The edges are named as seen from the front: front (+z), back (-z), left (-x) and right (+x). The
 * box follows the settings (gratingPlatformNaturalSize); a box drawn larger only stretches the platform.
 *
 * Two kinds of grating share the measures, so changing one for the other keeps the footprint, the top and the railings:
 * an open grating (the frame, the main bars and the cross bars, open between them, joined into one part) and a relief
 * (the same bars standing on a solid backing, for very small scales where open bars would not print).
 *
 * This module only does the arithmetic; the body is built by gratingPlatformGeometry.ts.
 */

/** The N-scale landing of the discussion: 12 x 8 mm, a 0.8 mm frame, railings round it and a 4 mm opening in the middle of a short edge. */
export const GRATING_PLATFORM_DEFAULTS = {
  platformLength: 12,
  platformWidth: 8,
  platformThickness: 0.8,
  platformFrame: 0.8,
  platformGrating: "relief" as GratingPlatformGrating,
  platformBarsAlong: "length" as GratingPlatformBarsAlong,
  platformBar: 0.3,
  platformGap: 0.5,
  platformCrossBar: 0.2,
  platformCrossSpacing: 1.5,
  platformReliefDepth: 0.3,
  platformMinimum: 0.4,
  platformRailFront: true,
  platformRailBack: true,
  platformRailLeft: true,
  platformRailRight: true,
  platformRailHeight: 6.9,
  platformRailThickness: 0.4,
  platformPostSpacing: 6,
  platformMidrail: true,
  platformToePlate: true,
  platformToeHeight: 0.6,
  platformOpening: "left" as GratingPlatformOpening,
  platformOpeningWidth: 4,
  platformOpeningOffset: 2,
};

export type GratingPlatformGrating = "relief" | "open";
export type GratingPlatformBarsAlong = "length" | "width";
export type GratingPlatformEdge = "front" | "back" | "left" | "right";
export type GratingPlatformOpening = "none" | GratingPlatformEdge;
export const GRATING_PLATFORM_GRATINGS: readonly GratingPlatformGrating[] = ["relief", "open"];
export const GRATING_PLATFORM_BARS_ALONG: readonly GratingPlatformBarsAlong[] = ["length", "width"];
export const GRATING_PLATFORM_EDGES: readonly GratingPlatformEdge[] = ["front", "back", "left", "right"];
export const GRATING_PLATFORM_OPENINGS: readonly GratingPlatformOpening[] = ["none", ...GRATING_PLATFORM_EDGES];

export type GratingPlatformSettings = typeof GRATING_PLATFORM_DEFAULTS & { platformV2?: true };
export type GratingPlatformFields = Partial<GratingPlatformSettings>;
type ChoiceKey = "platformGrating" | "platformBarsAlong" | "platformOpening";
export type GratingPlatformSwitchKey = "platformRailFront" | "platformRailBack" | "platformRailLeft" | "platformRailRight" | "platformMidrail" | "platformToePlate";
export type GratingPlatformNumberKey = Exclude<keyof typeof GRATING_PLATFORM_DEFAULTS, ChoiceKey | GratingPlatformSwitchKey>;

/** The setting names, in the order the panel shows them. */
export const GRATING_PLATFORM_KEYS = Object.keys(GRATING_PLATFORM_DEFAULTS) as (keyof typeof GRATING_PLATFORM_DEFAULTS)[];
export const GRATING_PLATFORM_SWITCHES: readonly GratingPlatformSwitchKey[] = ["platformRailFront", "platformRailBack", "platformRailLeft", "platformRailRight", "platformMidrail", "platformToePlate"];

/** The switch that puts a railing on each edge. */
export const GRATING_PLATFORM_RAIL_KEY: Record<GratingPlatformEdge, GratingPlatformSwitchKey> = {
  front: "platformRailFront",
  back: "platformRailBack",
  left: "platformRailLeft",
  right: "platformRailRight",
};

/** What each number may be. The bars' and spacings' least values keep a large deck from turning into many thousand pieces. */
export const GRATING_PLATFORM_LIMITS: Record<GratingPlatformNumberKey, { min: number; max: number }> = {
  platformLength: { min: 1, max: 500 },
  platformWidth: { min: 1, max: 500 },
  platformThickness: { min: 0.1, max: 50 },
  platformFrame: { min: 0.1, max: 100 },
  platformBar: { min: 0.05, max: 20 },
  platformGap: { min: 0.05, max: 50 },
  platformCrossBar: { min: 0.05, max: 20 },
  platformCrossSpacing: { min: 0.2, max: 500 },
  platformReliefDepth: { min: 0.02, max: 50 },
  platformMinimum: { min: 0, max: 5 },
  platformRailHeight: { min: 0.5, max: 200 },
  platformRailThickness: { min: 0.05, max: 20 },
  platformPostSpacing: { min: 0.5, max: 500 },
  platformToeHeight: { min: 0.05, max: 50 },
  platformOpeningWidth: { min: 0.1, max: 500 },
  platformOpeningOffset: { min: 0, max: 500 },
};

/**
 * At most this many main bars and as many cross bars: more would only be noise the printer cannot make, and every bar
 * crossing is joined by the kernel (100 by 100 takes a couple of seconds, 400 by 400 would freeze the page).
 */
export const GRATING_PLATFORM_MAX_BARS = 100;

/**
 * At most this many gaps between the posts of one railing run (round 40): a 500 mm run with 250 gaps (posts every 2 mm)
 * is joined in about 4 s, with 500 gaps (every 1 mm) the kernel took 2.5 minutes. Below that the posts stand as set.
 */
export const GRATING_PLATFORM_MAX_POST_GAPS = 250;

const finite = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);
const EPS = 1e-9;

/** One number brought within its limits; anything that is no number gives the default. */
export function normalizeGratingPlatformNumber(key: GratingPlatformNumberKey, value: unknown): number {
  const fallback = GRATING_PLATFORM_DEFAULTS[key];
  if (!finite(value)) return fallback;
  const { min, max } = GRATING_PLATFORM_LIMITS[key];
  return Math.min(max, Math.max(min, value));
}

export function normalizeGratingPlatformGrating(value: unknown): GratingPlatformGrating {
  return GRATING_PLATFORM_GRATINGS.includes(value as GratingPlatformGrating) ? (value as GratingPlatformGrating) : GRATING_PLATFORM_DEFAULTS.platformGrating;
}

export function normalizeGratingPlatformBarsAlong(value: unknown): GratingPlatformBarsAlong {
  return GRATING_PLATFORM_BARS_ALONG.includes(value as GratingPlatformBarsAlong) ? (value as GratingPlatformBarsAlong) : GRATING_PLATFORM_DEFAULTS.platformBarsAlong;
}

export function normalizeGratingPlatformOpening(value: unknown): GratingPlatformOpening {
  return GRATING_PLATFORM_OPENINGS.includes(value as GratingPlatformOpening) ? (value as GratingPlatformOpening) : GRATING_PLATFORM_DEFAULTS.platformOpening;
}

/** Every setting of the platform, each within its limits. */
export function gratingPlatformSettings(fields: GratingPlatformFields): GratingPlatformSettings {
  const out: GratingPlatformSettings = { ...GRATING_PLATFORM_DEFAULTS };
  for (const key of GRATING_PLATFORM_KEYS) {
    if (key === "platformGrating") out.platformGrating = normalizeGratingPlatformGrating(fields.platformGrating);
    else if (key === "platformBarsAlong") out.platformBarsAlong = normalizeGratingPlatformBarsAlong(fields.platformBarsAlong);
    else if (key === "platformOpening") out.platformOpening = normalizeGratingPlatformOpening(fields.platformOpening);
    else if ((GRATING_PLATFORM_SWITCHES as readonly string[]).includes(key)) {
      const value = fields[key as GratingPlatformSwitchKey];
      out[key as GratingPlatformSwitchKey] = typeof value === "boolean" ? value : GRATING_PLATFORM_DEFAULTS[key as GratingPlatformSwitchKey];
    } else out[key as GratingPlatformNumberKey] = normalizeGratingPlatformNumber(key as GratingPlatformNumberKey, fields[key as GratingPlatformNumberKey]);
  }
  if (fields.platformV2 === true) out.platformV2 = true;
  return out;
}

/**
 * What the panel warns about: open bars or gaps under the print minimum, a railing under it, a relief as deep as the
 * deck (it would have no backing), a frame that fills the deck, and an opening that does not fit its edge.
 */
export type GratingPlatformWarning = "thinBars" | "narrowGaps" | "thinRail" | "reliefTooDeep" | "frameFills" | "openingTooWide";

/** A bar of the grating, a box over the deck's plan: x0 to x1 across x, z0 to z1 across z. */
export type GratingPlatformBox = { x0: number; x1: number; z0: number; z1: number };

/** One stretch of railing along an edge between two posts at its ends (or the opening), and the posts standing on it. */
export type GratingPlatformRailRun = { edge: GratingPlatformEdge; box: GratingPlatformBox; posts: GratingPlatformBox[] };

export type GratingPlatformLayout = {
  settings: GratingPlatformSettings;
  /** The open field inside the frame, or null when the frame fills the deck. */
  inner: GratingPlatformBox | null;
  /** The main bars and the cross bars, each reaching into the frame so they are joined to it. */
  bars: GratingPlatformBox[];
  crossBars: GratingPlatformBox[];
  /** The clear gap between two main bars once they are spread evenly over the field (at least the gap asked for). */
  gap: number;
  /** The distance between two cross bars once they are spread evenly. */
  crossPitch: number;
  /** For a relief, the solid backing's height under the bars; 0 for an open grating. */
  backing: number;
  /** The railings' runs; the opening splits an edge's run in two, with a post on each side. */
  runs: GratingPlatformRailRun[];
  /** Where the opening lies along its edge, from the edge's start (the left end of front and back, the back end of left and right). */
  opening: { edge: GratingPlatformEdge; from: number; to: number } | null;
  /** The box's height: the deck and, with a railing, the railing above it. */
  height: number;
  warnings: GratingPlatformWarning[];
};

/**
 * Everything the platform is made of. The deck's middle is at x = z = 0, its underside at y = 0. The main bars run
 * along the length (x) or the width (z) and are spread evenly across the field, so the gaps are never narrower than
 * asked; the cross bars run the other way, spread evenly no further apart than their spacing.
 */
export function gratingPlatformLayout(fields: GratingPlatformFields): GratingPlatformLayout {
  const s = gratingPlatformSettings(fields);
  const warnings: GratingPlatformWarning[] = [];
  const halfL = s.platformLength / 2;
  const halfW = s.platformWidth / 2;
  const frame = s.platformFrame;
  const fieldL = s.platformLength - 2 * frame;
  const fieldW = s.platformWidth - 2 * frame;
  const inner = fieldL > EPS && fieldW > EPS ? { x0: -halfL + frame, x1: halfL - frame, z0: -halfW + frame, z1: halfW - frame } : null;
  if (!inner) warnings.push("frameFills");
  const bars: GratingPlatformBox[] = [];
  const crossBars: GratingPlatformBox[] = [];
  let gap = 0;
  let crossPitch = 0;
  if (inner) {
    const alongX = s.platformBarsAlong === "length";
    // The span the bars are spread over (across them) and the span they run (along them).
    const across = alongX ? fieldW : fieldL;
    const along = alongX ? fieldL : fieldW;
    const bar = s.platformBar;
    // As many bars as leave every gap at least as wide as asked, the frame counting as the outermost bars.
    const count = Math.min(GRATING_PLATFORM_MAX_BARS, Math.max(0, Math.floor((across - s.platformGap + EPS) / (bar + s.platformGap))));
    gap = (across - count * bar) / (count + 1);
    // Each bar reaches halfway into the frame, so it is joined to it.
    const reach = frame / 2;
    const start = alongX ? inner.z0 : inner.x0;
    for (let i = 0; i < count; i += 1) {
      const a = start + gap * (i + 1) + bar * i;
      bars.push(alongX ? { x0: inner.x0 - reach, x1: inner.x1 + reach, z0: a, z1: a + bar } : { x0: a, x1: a + bar, z0: inner.z0 - reach, z1: inner.z1 + reach });
    }
    // The cross bars stand evenly along the field, never further apart than the spacing, their middles on the even marks.
    const crossCount = Math.min(GRATING_PLATFORM_MAX_BARS, Math.max(0, Math.ceil(along / s.platformCrossSpacing - EPS) - 1));
    crossPitch = along / (crossCount + 1);
    const crossStart = alongX ? inner.x0 : inner.z0;
    const half = s.platformCrossBar / 2;
    // A cross bar wider than the room between its neighbours stays within the field and the frame, never past the deck.
    const lowest = crossStart - reach;
    const highest = crossStart + along + reach;
    for (let i = 1; i <= crossCount; i += 1) {
      const middle = crossStart + crossPitch * i;
      const a = Math.max(lowest, middle - half);
      const b = Math.min(highest, middle + half);
      crossBars.push(alongX ? { x0: a, x1: b, z0: inner.z0 - reach, z1: inner.z1 + reach } : { x0: inner.x0 - reach, x1: inner.x1 + reach, z0: a, z1: b });
    }
  }
  let backing = 0;
  if (s.platformGrating === "relief") {
    backing = s.platformThickness - s.platformReliefDepth;
    // A relief as deep as the deck would leave the bars standing on nothing: half the deck stays solid instead.
    if (backing < EPS) {
      warnings.push("reliefTooDeep");
      backing = s.platformThickness / 2;
    }
  } else if (inner) {
    const min = s.platformMinimum;
    if ((bars.length > 0 && s.platformBar < min - EPS) || (crossBars.length > 0 && s.platformCrossBar < min - EPS)) warnings.push("thinBars");
    if (gap < min - EPS || (crossBars.length > 0 && (crossBars.length > 1 ? crossPitch - s.platformCrossBar : crossPitch - s.platformCrossBar / 2) < min - EPS)) warnings.push("narrowGaps");
  }

  // The railings: posts stand on the frame flush with the deck's edge, at both ends of every run and evenly between.
  const rail = s.platformRailThickness;
  const edgeLength = (edge: GratingPlatformEdge) => (edge === "front" || edge === "back" ? s.platformLength : s.platformWidth);
  let opening: GratingPlatformLayout["opening"] = null;
  // An edge without a railing has no opening to make, so nothing can be too wide there.
  if (s.platformOpening !== "none" && s[GRATING_PLATFORM_RAIL_KEY[s.platformOpening]]) {
    const length = edgeLength(s.platformOpening);
    let width = s.platformOpeningWidth;
    let from = s.platformOpeningOffset;
    if (width > length + EPS || from + width > length + EPS) warnings.push("openingTooWide");
    width = Math.min(width, length);
    from = Math.min(from, length - width);
    opening = { edge: s.platformOpening, from, to: from + width };
  }
  // A point t along an edge, and a distance d in from it, in the deck's plan.
  const plan = (edge: GratingPlatformEdge, t: number, d: number) => {
    if (edge === "front") return { x: -halfL + t, z: halfW - d };
    if (edge === "back") return { x: -halfL + t, z: -halfW + d };
    if (edge === "left") return { x: -halfL + d, z: -halfW + t };
    return { x: halfL - d, z: -halfW + t };
  };
  // A railing thicker than the deck is deep reaches only to the far edge, never past it.
  const across = (edge: GratingPlatformEdge) => Math.min(rail, edge === "front" || edge === "back" ? s.platformWidth : s.platformLength);
  const span = (edge: GratingPlatformEdge, a: number, b: number): GratingPlatformBox => {
    const p = plan(edge, a, 0);
    const q = plan(edge, b, across(edge));
    return { x0: Math.min(p.x, q.x), x1: Math.max(p.x, q.x), z0: Math.min(p.z, q.z), z1: Math.max(p.z, q.z) };
  };
  const runs: GratingPlatformRailRun[] = [];
  for (const edge of GRATING_PLATFORM_EDGES) {
    if (!s[GRATING_PLATFORM_RAIL_KEY[edge]]) continue;
    const length = edgeLength(edge);
    const pieces = opening?.edge === edge ? [[0, opening.from], [opening.to, length]] : [[0, length]];
    for (const [a, b] of pieces) {
      // A stretch shorter than a post is left out: it would be a stub.
      if (b - a < rail - EPS) continue;
      const room = Math.max(0, b - a - rail);
      const gaps = room > EPS ? Math.min(GRATING_PLATFORM_MAX_POST_GAPS, Math.max(1, Math.ceil(room / s.platformPostSpacing - EPS))) : 0;
      const posts: GratingPlatformBox[] = [];
      for (let i = 0; i <= gaps; i += 1) {
        const t = a + (gaps ? (room * i) / gaps : 0);
        posts.push(span(edge, t, t + rail));
      }
      runs.push({ edge, box: span(edge, a, b), posts });
    }
  }
  // The posts, the rails and the toe plate are all as thick as the railing.
  if (runs.length > 0 && rail < s.platformMinimum - EPS) warnings.push("thinRail");
  return {
    settings: s,
    inner,
    bars,
    crossBars,
    gap,
    crossPitch,
    backing,
    runs,
    opening,
    height: s.platformThickness + (runs.length ? s.platformRailHeight : 0),
    warnings,
  };
}

/** The box's width (the length, x), depth (the width, z) and height for these settings. */
export function gratingPlatformNaturalSize(fields: GratingPlatformFields) {
  const layout = gratingPlatformLayout(fields);
  return { width: layout.settings.platformLength, depth: layout.settings.platformWidth, height: layout.height };
}
