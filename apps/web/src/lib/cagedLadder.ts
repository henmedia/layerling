/**
 * The caged ladder (Discussion #2571): a fixed ladder with a safety cage for model silos, tanks and industrial
 * buildings, from its measures in millimetres - two rails, the rungs between them, brackets that hold it off the wall
 * and a cage of hoops joined by vertical bars.
 *
 * The ladder stands as it is used: its height up (y), its width across (x), the wall behind it (towards -z) and the
 * cage in front (towards +z). The box's height is the ladder's height, so a taller box adds rungs and hoops; its width
 * and depth follow the settings (cagedLadderNaturalSize), and a box drawn wider or deeper only stretches the ladder.
 *
 * This module only does the arithmetic; the body is built by cagedLadderGeometry.ts.
 */

export const DEFAULT_CAGED_LADDER_HEIGHT = 45;

/** The N-scale silo ladder of the discussion. */
export const CAGED_LADDER_DEFAULTS = {
  ladderWidth: 4.8,
  ladderRail: 0.65,
  ladderRung: 0.65,
  ladderRungSpacing: 3,
  ladderFirstRung: 3,
  ladderBrackets: 3,
  ladderBracketSetback: 1.5,
  ladderBracketThickness: 0.6,
  ladderBracketBottom: 3,
  ladderBracketTop: 3,
  ladderCage: true,
  ladderCageStart: 15,
  ladderCageEnd: 42,
  ladderCageWidth: 7,
  ladderCageDepth: 7,
  ladderHoopSpacing: 9,
  ladderHoopThickness: 0.5,
  ladderCageBars: 5,
  ladderBarThickness: 0.4,
} as const;

export type CagedLadderFields = {
  -readonly [K in keyof typeof CAGED_LADDER_DEFAULTS]?: (typeof CAGED_LADDER_DEFAULTS)[K] extends boolean ? boolean : number;
};

export type CagedLadderNumberKey = Exclude<keyof typeof CAGED_LADDER_DEFAULTS, "ladderCage">;

/** The setting names, in the order the panel shows them. */
export const CAGED_LADDER_KEYS = Object.keys(CAGED_LADDER_DEFAULTS) as (keyof typeof CAGED_LADDER_DEFAULTS)[];

/** What each number may be: counts are whole numbers. */
export const CAGED_LADDER_LIMITS: Record<CagedLadderNumberKey, { min: number; max: number; whole?: boolean }> = {
  ladderWidth: { min: 0.5, max: 200 },
  ladderRail: { min: 0.1, max: 20 },
  ladderRung: { min: 0.1, max: 20 },
  ladderRungSpacing: { min: 0.3, max: 200 },
  ladderFirstRung: { min: 0, max: 1000 },
  ladderBrackets: { min: 0, max: 30, whole: true },
  ladderBracketSetback: { min: 0, max: 100 },
  ladderBracketThickness: { min: 0.1, max: 20 },
  ladderBracketBottom: { min: 0, max: 1000 },
  ladderBracketTop: { min: 0, max: 1000 },
  ladderCageStart: { min: 0, max: 1000 },
  ladderCageEnd: { min: 0, max: 1000 },
  ladderCageWidth: { min: 0.5, max: 400 },
  ladderCageDepth: { min: 0.5, max: 400 },
  ladderHoopSpacing: { min: 0.3, max: 400 },
  ladderHoopThickness: { min: 0.1, max: 20 },
  ladderCageBars: { min: 0, max: 30, whole: true },
  ladderBarThickness: { min: 0.1, max: 20 },
};

export const CAGED_LADDER_MIN_HEIGHT = 0.5;
export const CAGED_LADDER_MAX_HEIGHT = 1000;
/** A part thinner than one line of a 0.4 mm nozzle does not print well: the panel warns. */
export const CAGED_LADDER_THIN = 0.4;
/** Rails closer than this leave no room for rungs. */
export const CAGED_LADDER_MIN_CLEAR = 0.2;
/** No more rungs or hoops than this are built, so a mistyped height cannot stall the editor. */
const MAX_RUNGS = 2000;

const finite = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);
const EPS = 1e-9;

/** One number brought within its limits; anything that is no number gives the default. */
export function normalizeCagedLadderNumber(key: CagedLadderNumberKey, value: unknown): number {
  const fallback = CAGED_LADDER_DEFAULTS[key];
  if (!finite(value)) return fallback;
  const { min, max, whole } = CAGED_LADDER_LIMITS[key];
  const clamped = Math.min(max, Math.max(min, value));
  return whole ? Math.round(clamped) : clamped;
}

export type CagedLadderSettings = { -readonly [K in keyof typeof CAGED_LADDER_DEFAULTS]: (typeof CAGED_LADDER_DEFAULTS)[K] extends boolean ? boolean : number };

/** Every setting of a ladder, each within its limits. */
export function cagedLadderSettings(fields: CagedLadderFields): CagedLadderSettings {
  const out = { ...CAGED_LADDER_DEFAULTS } as CagedLadderSettings;
  for (const key of CAGED_LADDER_KEYS) {
    if (key === "ladderCage") out.ladderCage = typeof fields.ladderCage === "boolean" ? fields.ladderCage : CAGED_LADDER_DEFAULTS.ladderCage;
    else out[key] = normalizeCagedLadderNumber(key, fields[key]);
  }
  return out;
}

/** The ladder's height: the box's height, within 0.5 mm and 1 m. */
export function normalizeCagedLadderHeight(value: unknown) {
  return finite(value) ? Math.min(CAGED_LADDER_MAX_HEIGHT, Math.max(CAGED_LADDER_MIN_HEIGHT, value)) : DEFAULT_CAGED_LADDER_HEIGHT;
}

export type CagedLadderWarning = "noClearWidth" | "noRungs" | "rungsTouch" | "cageOutside" | "cageClipped" | "cageNarrow" | "bracketsNoRoom" | "thin";

/** The cage's plan: where its hoops run, in the ladder's own frame (x across, z away from the wall). */
export type CagedLadderCage = {
  /** The centre line of each hoop's legs, half its width (x = ±halfWidth). */
  halfWidth: number;
  /** Where the legs start (the rails' middle) and where the round front begins. */
  legStart: number;
  arcStart: number;
  /** The round front: half an ellipse round (0, arcStart) with these radii, to the centre line. */
  arcRadiusX: number;
  arcRadiusZ: number;
  /** The centre line's front, and its distance from the rails' front face is the inside depth plus half a hoop. */
  front: number;
  /** Heights of the hoops' middles, from the foot. */
  hoops: number[];
  /** Where each vertical bar stands on the centre line, and the direction it faces (radians about y). */
  bars: { x: number; z: number; angle: number }[];
};

export type CagedLadderLayout = {
  settings: CagedLadderSettings;
  height: number;
  /** The box's width and depth for these settings, and how far the wall (the brackets' backs) lies behind the middle. */
  width: number;
  depth: number;
  /** The rails' inside distance. */
  clearWidth: number;
  /** Heights of the rungs' middles, from the foot. */
  rungs: number[];
  /** Heights of the brackets' middles. */
  brackets: number[];
  /** The rails' back and front faces (z, the wall at z = 0). */
  railBack: number;
  railFront: number;
  cage: CagedLadderCage | null;
  warnings: CagedLadderWarning[];
};

/** Evenly from `from` to `to`, both ends included, no step longer than `step`. */
function evenly(from: number, to: number, step: number) {
  if (to < from - EPS) return [];
  if (to - from < EPS) return [from];
  const intervals = Math.min(MAX_RUNGS, Math.max(1, Math.ceil((to - from) / step - 1e-6)));
  return Array.from({ length: intervals + 1 }, (_, i) => from + ((to - from) * i) / intervals);
}

/** The width and depth of the cage's hoop centre line, and how far each of its parts reaches past it. */
function cageReach(s: CagedLadderSettings) {
  const hoop = s.ladderHoopThickness;
  const innerWidth = Math.max(s.ladderCageWidth, s.ladderWidth);
  const halfWidth = innerWidth / 2 + hoop / 2;
  const railFront = s.ladderBracketSetback + s.ladderRail;
  const front = railFront + s.ladderCageDepth + hoop / 2;
  const past = Math.max(hoop, s.ladderCageBars > 0 ? s.ladderBarThickness : 0) / 2;
  return { halfWidth, front, past };
}

/**
 * The box's width and depth for these settings, which do not depend on the height: the wider of the ladder and the
 * cage, and from the wall to the cage's front.
 */
export function cagedLadderNaturalSize(fields: CagedLadderFields) {
  const s = cagedLadderSettings(fields);
  const railFront = s.ladderBracketSetback + s.ladderRail;
  if (!s.ladderCage) return { width: s.ladderWidth, depth: railFront };
  const { halfWidth, front, past } = cageReach(s);
  return { width: Math.max(s.ladderWidth, 2 * (halfWidth + past)), depth: front + past };
}

/** Points along the cage's centre line from one leg's start over the front to the other's, and their running length. */
function cagePath(cage: Omit<CagedLadderCage, "hoops" | "bars">, from: number) {
  const points: { x: number; z: number }[] = [{ x: -cage.halfWidth, z: from }];
  if (cage.arcStart > from) points.push({ x: -cage.halfWidth, z: cage.arcStart });
  const steps = 96;
  for (let i = 1; i < steps; i += 1) {
    const angle = Math.PI - (Math.PI * i) / steps;
    points.push({ x: cage.arcRadiusX * Math.cos(angle), z: cage.arcStart + cage.arcRadiusZ * Math.sin(angle) });
  }
  points.push({ x: cage.halfWidth, z: cage.arcStart });
  if (cage.arcStart > from) points.push({ x: cage.halfWidth, z: from });
  const lengths = [0];
  for (let i = 1; i < points.length; i += 1) lengths.push(lengths[i - 1] + Math.hypot(points[i].x - points[i - 1].x, points[i].z - points[i - 1].z));
  return { points, lengths };
}

/** Everything the ladder is made of, for a ladder of this height. */
export function cagedLadderLayout(height: number, fields: CagedLadderFields): CagedLadderLayout {
  const s = cagedLadderSettings(fields);
  const h = normalizeCagedLadderHeight(height);
  const warnings: CagedLadderWarning[] = [];
  const natural = cagedLadderNaturalSize(s);
  const clearWidth = s.ladderWidth - 2 * s.ladderRail;

  // Rungs: from the first one up, as long as a rung still ends below the top.
  const rungs: number[] = [];
  if (clearWidth < CAGED_LADDER_MIN_CLEAR - EPS) warnings.push("noClearWidth");
  else {
    const first = Math.max(s.ladderFirstRung, s.ladderRung / 2);
    for (let y = first; y + s.ladderRung / 2 <= h + EPS && rungs.length < MAX_RUNGS; y = first + rungs.length * s.ladderRungSpacing) rungs.push(y);
    if (!rungs.length) warnings.push("noRungs");
  }
  if (s.ladderRung >= s.ladderRungSpacing - EPS && rungs.length > 1) warnings.push("rungsTouch");

  // Brackets: evenly from the lowest to the highest, both measured from the ladder's ends.
  let brackets: number[] = [];
  if (s.ladderBrackets > 0 && s.ladderBracketSetback > EPS) {
    const half = s.ladderBracketThickness / 2;
    if (h < s.ladderBracketThickness - EPS) {
      brackets = [h / 2];
      if (s.ladderBrackets > 1) warnings.push("bracketsNoRoom");
    } else {
      const low = Math.min(h - half, Math.max(half, s.ladderBracketBottom));
      const high = Math.min(h - half, Math.max(half, h - s.ladderBracketTop));
      if (s.ladderBrackets === 1) brackets = [low];
      else if (high - low < s.ladderBracketThickness - EPS) {
        brackets = [low];
        warnings.push("bracketsNoRoom");
      } else brackets = Array.from({ length: s.ladderBrackets }, (_, i) => low + ((high - low) * i) / (s.ladderBrackets - 1));
    }
  }

  const railBack = s.ladderBracketSetback;
  const railFront = railBack + s.ladderRail;
  let cage: CagedLadderCage | null = null;
  if (s.ladderCage) {
    const hoop = s.ladderHoopThickness;
    if (s.ladderCageWidth < s.ladderWidth - EPS) warnings.push("cageNarrow");
    const start = Math.max(hoop / 2, s.ladderCageStart);
    const top = h - hoop / 2;
    const end = Math.min(top, s.ladderCageEnd);
    if (s.ladderCageEnd > top + EPS && start <= top + EPS) warnings.push("cageClipped");
    const hoops = evenly(start, end, s.ladderHoopSpacing);
    if (!hoops.length) warnings.push("cageOutside");
    else {
      const { halfWidth, front } = cageReach(s);
      const legStart = railBack + s.ladderRail / 2;
      // Straight legs and a half circle in front; a shallow cage keeps no legs and its front is half an ellipse.
      const arcStart = Math.max(legStart, front - halfWidth);
      const plan = { halfWidth, legStart, arcStart, arcRadiusX: halfWidth, arcRadiusZ: front - arcStart, front };
      // The bars share the centre line in front of the rails evenly, none on the rails themselves.
      const { points, lengths } = cagePath(plan, Math.min(arcStart, railFront + s.ladderBarThickness / 2));
      const total = lengths[lengths.length - 1];
      const bars: CagedLadderCage["bars"] = [];
      for (let i = 0; i < s.ladderCageBars; i += 1) {
        const at = (total * (i + 0.5)) / s.ladderCageBars;
        let k = 1;
        while (k < lengths.length - 1 && lengths[k] < at) k += 1;
        const a = points[k - 1];
        const b = points[k];
        const t = (at - lengths[k - 1]) / Math.max(EPS, lengths[k] - lengths[k - 1]);
        bars.push({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, angle: Math.atan2(b.x - a.x, b.z - a.z) });
      }
      cage = { ...plan, hoops, bars };
    }
  }

  const parts = [s.ladderRail, ...(rungs.length ? [s.ladderRung] : []), ...(brackets.length ? [s.ladderBracketThickness] : []), ...(cage ? [s.ladderHoopThickness, ...(cage.bars.length ? [s.ladderBarThickness] : [])] : [])];
  if (parts.some((value) => value < CAGED_LADDER_THIN - EPS)) warnings.push("thin");
  return { settings: s, height: h, width: natural.width, depth: natural.depth, clearWidth, rungs, brackets, railBack, railFront, cage, warnings };
}

