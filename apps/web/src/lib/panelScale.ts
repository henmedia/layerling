import { PANEL_SCALE_CHOICES, PANEL_SCALE_DEFAULTS, PANEL_SCALE_KEYS, PANEL_SCALE_LIMITS, PANEL_SCALE_NUMBER_MODES, PANEL_SCALE_TYPES, type PanelScaleNumberKey, type PanelScaleNumbers, type PanelScaleSettings, type PanelScaleType, isPanelScaleChoice, isPanelScaleSwitch, isPanelScaleText, normalizePanelScaleLabels, PANEL_SCALE_LABELS_MAX_LENGTH } from "@/lib/panelScaleLimits";
export { PANEL_SCALE_TYPES, PANEL_SCALE_NUMBER_MODES, PANEL_SCALE_DEFAULTS, PANEL_SCALE_KEYS, PANEL_SCALE_CHOICES, isPanelScaleChoice, PANEL_SCALE_SWITCHES, isPanelScaleSwitch, isPanelScaleText, normalizePanelScaleLabels, PANEL_SCALE_LABELS_MAX_LENGTH, PANEL_SCALE_LIMITS, type PanelScaleType, type PanelScaleNumbers, type PanelScaleSettings, type PanelScaleNumberKey, type PanelScaleChoiceKey, type PanelScaleSwitchKey } from "@/lib/panelScaleLimits";

/**
 * Panel scale (Discussion #2731): graduated markings and numbers for electronics front panels -
 * either a circular dial around a rotary knob or a linear scale beside a slider/fader.
 *
 * The body consists only of the ticks, optional connecting arc (dial), and upright numbers (no base plate),
 * standing on y = 0 at the shape's height (default 0.6 mm). Set as a solid it prints raised on a front panel
 * (single- or multi-colour); set as a hole it recesses/engraves into the panel.
 *
 * Pure arithmetic only (no Three.js or OCCT): shared by the display mesh (panelScaleGeometry.ts),
 * font layout (panelScaleText.ts), exact B-Rep solid (panelScaleSolid.ts), inspector and tests.
 */

export const DEFAULT_PANEL_SCALE_HEIGHT = 0.6;
export const DEFAULT_PANEL_SCALE_SHAFT_DIAMETER = 7;
export const DEFAULT_PANEL_SCALE_SLOT_WIDTH = 2;
/** Clearance between the linear ticks' baseline and the companion slider slot edge, in mm. */
export const PANEL_SCALE_SLOT_CLEARANCE = 2;
export type PanelScaleFields = Partial<PanelScaleSettings>;

/** Number settings that must be integers. */
const INTEGER_KEYS = new Set<PanelScaleNumberKey>(["panelScaleSteps", "panelScaleMinor"]);

/** Number settings that may be negative (the scale's first and last values, and the turn of the arc). */
export const PANEL_SCALE_SIGNED_KEYS = new Set<PanelScaleNumberKey>(["panelScaleFrom", "panelScaleTo", "panelScaleRotation"]);

/** Maximum number of individual solids built as an exact OCCT B-Rep before falling back to mesh. */
export const PANEL_SCALE_EXACT_MAX_SOLIDS = 500;

/** Minimum clear gap between adjacent ticks so they never touch or form non-manifold edges. */
const MIN_TICK_GAP = 0.25;
/** Minimum effective tick width when crowded. */
const MIN_EFF_TICK_WIDTH = 0.25;
/** Ratio of minor tick length and width to major tick length and width. */
const MINOR_LENGTH_RATIO = 0.6;
const MINOR_WIDTH_RATIO = 0.75;
/** Clearance between tick tips and numbers as a share of text size, with a floor in mm. */
const LABEL_TICK_GAP_RATIO = 0.35;
const MIN_LABEL_TICK_GAP = 0.8;
/** Minimum clear gap between adjacent number bounding boxes. */
const LABEL_NEIGHBOR_GAP_RATIO = 0.15;
const MIN_LABEL_NEIGHBOR_GAP = 0.4;

export type Point2D = { x: number; z: number };

export type PanelScaleTick = {
  /** Four corners of the tick rectangle in the centered shape XZ frame, counter-clockwise in math (x, z). */
  corners: [Point2D, Point2D, Point2D, Point2D];
  major: boolean;
  /** Length and width as built (may be narrowed on very crowded scales). */
  length: number;
  width: number;
};

export type PanelScaleArc = {
  /** Center of the circular arc in the centered shape XZ frame. */
  cx: number;
  cz: number;
  innerRadius: number;
  outerRadius: number;
  /** Standard polar angle atan2(z - cz, x - cx) in radians; endAngle > startAngle. */
  startAngle: number;
  endAngle: number;
  fullCircle: boolean;
};

export type PanelScaleLabel = {
  text: string;
  value: number;
  /** Center of the upright label's bounding box in the centered shape XZ frame. */
  cx: number;
  cz: number;
  width: number;
  height: number;
};

export type PanelScaleWarning = "crowdedTicks" | "labelsThinned";

export type LabelMeasurer = (text: string, textSize: number) => { width: number; height: number };

export type PanelScaleLayout = {
  settings: PanelScaleSettings;
  ticks: PanelScaleTick[];
  arc: PanelScaleArc | null;
  labels: PanelScaleLabel[];
  /** Reference anchor in the centered XZ frame: dial circle center for dial, tick-baseline midpoint for linear. */
  anchor: Point2D;
  /** Side of the linear scale where the slider slot sits relative to the tick baseline (-1 = left, +1 = right). */
  linearSlotSide: -1 | 1;
  width: number;
  depth: number;
  height: number;
  warnings: PanelScaleWarning[];
};

const finite = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);

export function normalizePanelScaleNumber(key: PanelScaleNumberKey, value: unknown): number {
  if (!finite(value)) return PANEL_SCALE_DEFAULTS[key];
  const { min, max } = PANEL_SCALE_LIMITS[key];
  const clamped = Math.min(max, Math.max(min, value));
  return INTEGER_KEYS.has(key) ? Math.round(clamped) : clamped;
}

export function panelScaleSettings(fields: PanelScaleFields): PanelScaleSettings {
  return Object.fromEntries(
    PANEL_SCALE_KEYS.map((key) => {
      if (isPanelScaleChoice(key)) {
        const known = (PANEL_SCALE_CHOICES[key] as readonly unknown[]).includes(fields[key]);
        return [key, known ? fields[key] : PANEL_SCALE_DEFAULTS[key]];
      }
      if (isPanelScaleSwitch(key)) {
        return [key, typeof fields[key] === "boolean" ? fields[key] : PANEL_SCALE_DEFAULTS[key]];
      }
      if (isPanelScaleText(key)) return [key, normalizePanelScaleLabels(fields[key]) ?? PANEL_SCALE_DEFAULTS[key]];
      return [key, normalizePanelScaleNumber(key, fields[key])];
    }),
  ) as PanelScaleSettings;
}

/** The most words a scale takes: as many major ticks as the steps allow. */
const MAX_WORDS = PANEL_SCALE_LIMITS.panelScaleSteps.max;

/** Direction and zero-width marks a copied Arabic/Hebrew label can carry; alone they draw no glyph. */
const INVISIBLE_MARKS = /[\u061c\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g;

/**
 * The words of a scale (drucktipps3d forum: AUX, CD, Radio on an input selector), one per major tick, or none for a
 * scale of numbers. An empty place between two commas is a tick without a word; one at the end is a comma being typed.
 */
export function panelScaleWords(labels: string): string[] {
  const words = labels
    .split(/[,;\u060C\u061B\u3001\uFF0C\uFF1B]/)
    .slice(0, MAX_WORDS)
    .map((word) => {
      const cleaned = word.trim().replace(/\s+/g, " ");
      return cleaned.replace(INVISIBLE_MARKS, "").trim() ? cleaned : "";
    });
  while (words.length > 0 && !words[words.length - 1]) words.pop();
  return words;
}

/** Validates panelScale parameters passed through the AI bridge (MCP), refusing unknown choices, out-of-range numbers or contradictory mode options. */
export function validatePanelScaleMcpParams(params: Record<string, unknown>, currentType?: PanelScaleType): void {
  if (params.panelScaleType !== undefined && !(PANEL_SCALE_TYPES as readonly unknown[]).includes(params.panelScaleType)) {
    throw new Error(`panelScaleType must be one of ${PANEL_SCALE_TYPES.join(", ")}`);
  }
  if (params.panelScaleNumbers !== undefined && !(PANEL_SCALE_NUMBER_MODES as readonly unknown[]).includes(params.panelScaleNumbers)) {
    throw new Error(`panelScaleNumbers must be one of ${PANEL_SCALE_NUMBER_MODES.join(", ")}`);
  }
  if (params.panelScaleArc !== undefined && typeof params.panelScaleArc !== "boolean") {
    throw new Error("panelScaleArc must be true or false");
  }
  if (params.panelScaleLabels !== undefined && (typeof params.panelScaleLabels !== "string" || params.panelScaleLabels.length > PANEL_SCALE_LABELS_MAX_LENGTH)) {
    throw new Error(`panelScaleLabels must be a text of at most ${PANEL_SCALE_LABELS_MAX_LENGTH} characters`);
  }
  const type: PanelScaleType = (PANEL_SCALE_TYPES as readonly unknown[]).includes(params.panelScaleType)
    ? (params.panelScaleType as PanelScaleType)
    : currentType ?? PANEL_SCALE_DEFAULTS.panelScaleType;
  if (type === "linear" && params.panelScaleArc === true) {
    throw new Error("panelScaleArc is only available on dial panel scales");
  }
  if (type === "linear" && typeof params.panelScaleRotation === "number" && params.panelScaleRotation !== 0) {
    throw new Error("panelScaleRotation is only available on dial panel scales");
  }
  // "left" and "right" are taken on a dial too: a straight scale reports them, and a dial draws its numbers outside then.
  for (const key of Object.keys(PANEL_SCALE_LIMITS) as PanelScaleNumberKey[]) {
    const value = params[key];
    if (value === undefined) continue;
    const { min, max } = PANEL_SCALE_LIMITS[key];
    if (typeof value !== "number" || !Number.isFinite(value)) {
      throw new Error(`${key} must be a number between ${min} and ${max}`);
    }
    if (INTEGER_KEYS.has(key) && !Number.isInteger(value)) {
      throw new Error(`${key} must be an integer between ${min} and ${max}`);
    }
    if (value < min || value > max) {
      throw new Error(`${key} must be between ${min} and ${max}`);
    }
  }
}

/** Whether numbers are shown for a dial scale. */
export function panelScaleDialShowsNumbers(numbers: PanelScaleNumbers): boolean {
  return numbers !== "none";
}

/** Effective number placement for a linear scale: "outside" maps to "left". */
export function panelScaleLinearNumberSide(numbers: PanelScaleNumbers): "left" | "right" | "none" {
  if (numbers === "none" || numbers === "right") return numbers;
  return "left";
}

/** Formats a scale step value cleanly without floating-point noise or "-0". */
export function formatPanelScaleValue(value: number): string {
  const rounded = Math.round(value * 100) / 100;
  const clean = Math.abs(rounded) < 1e-9 ? 0 : rounded;
  if (Math.abs(clean - Math.round(clean)) < 1e-9) return String(Math.round(clean));
  return clean.toFixed(2).replace(/\.?0+$/, "");
}

/** Fallback character width estimate matching helvetiker_bold proportions when fonts are not yet loaded. */
export function estimatePanelScaleLabelBox(text: string, textSize: number): { width: number; height: number } {
  let units = 0;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (ch === "1") units += 0.56;
    else if (ch === "-") units += 0.45;
    else if (ch === ".") units += 0.34;
    else units += 0.72;
    if (i > 0) units += 0.08;
  }
  return { width: Math.max(0.4 * textSize, units * textSize), height: textSize };
}

/** Distance between tick tips and number box edges, derived from text height. */
export function panelScaleLabelGap(textSize: number): number {
  return Math.max(MIN_LABEL_TICK_GAP, textSize * LABEL_TICK_GAP_RATIO);
}

type Aabb = { minX: number; maxX: number; minZ: number; maxZ: number };

function boxesClear(a: Aabb, b: Aabb, gap: number): boolean {
  return a.maxX + gap <= b.minX || b.maxX + gap <= a.minX || a.maxZ + gap <= b.minZ || b.maxZ + gap <= a.minZ;
}

function labelAabb(label: PanelScaleLabel): Aabb {
  return {
    minX: label.cx - label.width / 2,
    maxX: label.cx + label.width / 2,
    minZ: label.cz - label.height / 2,
    maxZ: label.cz + label.height / 2,
  };
}

/**
 * Selects a non-overlapping subset of candidate labels using a regular stride so neighboring labels
 * keep at least `minGap` clearance. Keeps the first and last label on open scales whenever possible.
 */
function selectNonOverlappingLabels(
  candidates: PanelScaleLabel[],
  minGap: number,
  fullCircle: boolean,
): { kept: PanelScaleLabel[]; thinned: boolean } {
  if (candidates.length <= 1) return { kept: candidates, thinned: false };

  const allClear = (list: PanelScaleLabel[]) => {
    const boxes = list.map(labelAabb);
    for (let i = 0; i < boxes.length; i += 1) {
      for (let j = i + 1; j < boxes.length; j += 1) {
        if (!boxesClear(boxes[i], boxes[j], minGap)) return false;
      }
    }
    return true;
  };

  if (allClear(candidates)) return { kept: candidates, thinned: false };

  const n = candidates.length;
  const endsCollide = !fullCircle && !boxesClear(labelAabb(candidates[0]), labelAabb(candidates[n - 1]), minGap);
  if (endsCollide && n > 2) {
    const withoutLast = candidates.slice(0, -1);
    if (allClear(withoutLast)) return { kept: withoutLast, thinned: true };
  }
  for (let stride = 2; stride < n; stride += 1) {
    const indices: number[] = [];
    for (let i = 0; i < n; i += stride) indices.push(i);
    if (!fullCircle && !endsCollide && indices[indices.length - 1] !== n - 1) {
      const last = candidates[n - 1];
      const prev = candidates[indices[indices.length - 1]];
      if (boxesClear(labelAabb(prev), labelAabb(last), minGap)) {
        indices.push(n - 1);
      }
    }
    const subset = indices.map((i) => candidates[i]);
    if (subset.length >= 2 && allClear(subset)) {
      return { kept: subset, thinned: true };
    }
    if (endsCollide && indices[indices.length - 1] === n - 1 && indices.length >= 3) {
      const withoutLast = indices.slice(0, -1).map((i) => candidates[i]);
      if (allClear(withoutLast)) {
        return { kept: withoutLast, thinned: true };
      }
    }
  }

  // Fallback: first and last (if clear), else first alone.
  if (!fullCircle && boxesClear(labelAabb(candidates[0]), labelAabb(candidates[n - 1]), minGap)) {
    return { kept: [candidates[0], candidates[n - 1]], thinned: true };
  }
  return { kept: [candidates[0]], thinned: true };
}

/** Words have no regular spacing to keep: each one that clears those before it stays, so as few as possible go missing. */
function selectNonOverlappingWords(candidates: PanelScaleLabel[], minGap: number): { kept: PanelScaleLabel[]; thinned: boolean } {
  const kept: PanelScaleLabel[] = [];
  for (const candidate of candidates) {
    if (kept.every((label) => boxesClear(labelAabb(label), labelAabb(candidate), minGap))) kept.push(candidate);
  }
  return { kept, thinned: kept.length < candidates.length };
}

/** Builds a radial rectangle starting at r0 and ending at r1 along clockwise-from-12-o'clock angle `theta`. */
function radialTick(theta: number, r0: number, r1: number, width: number, major: boolean): PanelScaleTick {
  const ux = Math.sin(theta);
  const uz = -Math.cos(theta);
  // Perpendicular vector (rotated +90 deg clockwise in top view: (cos, sin)).
  const px = Math.cos(theta);
  const pz = Math.sin(theta);
  const hw = width / 2;
  const corners: [Point2D, Point2D, Point2D, Point2D] = [
    { x: ux * r0 - px * hw, z: uz * r0 - pz * hw },
    { x: ux * r1 - px * hw, z: uz * r1 - pz * hw },
    { x: ux * r1 + px * hw, z: uz * r1 + pz * hw },
    { x: ux * r0 + px * hw, z: uz * r0 + pz * hw },
  ];
  return { corners, major, length: r1 - r0, width };
}

/** Builds an axis-aligned horizontal tick rectangle spanning [x0, x1] centered at z with height `width`. */
function horizontalTick(x0: number, x1: number, z: number, width: number, major: boolean): PanelScaleTick {
  const hw = width / 2;
  const left = Math.min(x0, x1);
  const right = Math.max(x0, x1);
  const corners: [Point2D, Point2D, Point2D, Point2D] = [
    { x: left, z: z - hw },
    { x: right, z: z - hw },
    { x: right, z: z + hw },
    { x: left, z: z + hw },
  ];
  return { corners, major, length: right - left, width };
}

/** Extends an AABB by an arc's exact mathematical extent (endpoints + cardinal angles inside the arc). */
function extendBoundsByArc(bounds: Aabb, arc: PanelScaleArc) {
  const add = (x: number, z: number) => {
    bounds.minX = Math.min(bounds.minX, x);
    bounds.maxX = Math.max(bounds.maxX, x);
    bounds.minZ = Math.min(bounds.minZ, z);
    bounds.maxZ = Math.max(bounds.maxZ, z);
  };
  if (arc.fullCircle) {
    add(arc.cx - arc.outerRadius, arc.cz - arc.outerRadius);
    add(arc.cx + arc.outerRadius, arc.cz + arc.outerRadius);
    return;
  }
  const addAt = (angle: number, r: number) => add(arc.cx + r * Math.cos(angle), arc.cz + r * Math.sin(angle));
  for (const r of [arc.innerRadius, arc.outerRadius]) {
    addAt(arc.startAngle, r);
    addAt(arc.endAngle, r);
    const firstQ = Math.ceil(arc.startAngle / (Math.PI / 2));
    for (let q = firstQ; q * (Math.PI / 2) <= arc.endAngle; q += 1) {
      addAt(q * (Math.PI / 2), r);
    }
  }
}

/**
 * Computes the complete layout of ticks, optional connecting arc, upright labels and anchor in the shape's
 * centered local frame (x in [-width/2, width/2], z in [-depth/2, depth/2], standing on y = 0).
 */
export function panelScaleLayout(
  fields: PanelScaleFields,
  height = DEFAULT_PANEL_SCALE_HEIGHT,
  measureLabel: LabelMeasurer = estimatePanelScaleLabelBox,
): PanelScaleLayout {
  const s = panelScaleSettings(fields);
  const safeHeight = finite(height) && height > 0 ? height : DEFAULT_PANEL_SCALE_HEIGHT;
  const warnings: PanelScaleWarning[] = [];
  const labelGap = panelScaleLabelGap(s.panelScaleTextSize);
  const neighborGap = Math.max(MIN_LABEL_NEIGHBOR_GAP, s.panelScaleTextSize * LABEL_NEIGHBOR_GAP_RATIO);

  const words = panelScaleWords(s.panelScaleLabels);
  const hasWords = words.length > 0;

  const ticks: PanelScaleTick[] = [];
  let arc: PanelScaleArc | null = null;
  let labels: PanelScaleLabel[] = [];
  let anchorRaw: Point2D = { x: 0, z: 0 };
  let linearSlotSide: -1 | 1 = 1;

  if (s.panelScaleType === "dial") {
    const rInner = s.panelScaleDiameter / 2;
    const sweepRad = (s.panelScaleAngle * Math.PI) / 180;
    const fullCircle = s.panelScaleAngle >= 360 - 1e-6;
    const gapAngle = Math.max(0, Math.PI * 2 - sweepRad);
    const endGapTooNarrow =
      !fullCircle &&
      gapAngle < Math.PI &&
      2 * rInner * Math.tan(Math.min(Math.PI * 0.45, gapAngle / 2)) < MIN_EFF_TICK_WIDTH + MIN_TICK_GAP;
    const omitEndTick = fullCircle || endGapTooNarrow;
    const thetaStart = -sweepRad / 2 + (s.panelScaleRotation * Math.PI) / 180;
    // One major tick per word; without an end tick the words share out the whole sweep, so the last one keeps its tick.
    const steps = hasWords ? (omitEndTick ? words.length : Math.max(1, words.length - 1)) : s.panelScaleSteps;

    // Ensure major ticks never touch at the inner radius, reducing stride or narrowing width if crowded.
    const rawMajorStep = sweepRad / steps;
    let majorStride = 1;
    while (
      majorStride < steps &&
      2 * rInner * Math.sin(Math.min(Math.PI * 0.9, (rawMajorStep * majorStride) / 2)) < MIN_EFF_TICK_WIDTH + MIN_TICK_GAP
    ) {
      majorStride += 1;
    }
    const effectiveMajorCount = majorStride === 1 ? steps : Math.max(1, Math.floor(steps / majorStride));
    const majorAngleStep = sweepRad / effectiveMajorCount;
    const widthStep = omitEndTick ? majorAngleStep : Math.min(majorAngleStep, gapAngle);
    const maxMajorWidth = Math.max(
      MIN_EFF_TICK_WIDTH,
      2 * rInner * Math.tan(Math.min(Math.PI * 0.45, widthStep / 2)) - MIN_TICK_GAP,
    );
    const effMajorW = Math.min(s.panelScaleTickWidth, maxMajorWidth);
    const effMinorWDesired = Math.max(MIN_EFF_TICK_WIDTH, effMajorW * MINOR_WIDTH_RATIO);

    // Fit as many minor ticks per major step as leave clear separation at rInner.
    let effMinor = majorStride === 1 ? s.panelScaleMinor : 0;
    while (effMinor > 0) {
      const subAngle = majorAngleStep / (effMinor + 1);
      const subHalfChord = rInner * Math.tan(Math.min(Math.PI * 0.45, subAngle / 2));
      const neededHalf = (effMajorW + effMinorWDesired) / 4 + MIN_TICK_GAP / 2;
      if (subHalfChord >= neededHalf) break;
      effMinor -= 1;
    }
    const effMinorW = effMinor > 0
      ? Math.min(
          effMinorWDesired,
          Math.max(
            MIN_EFF_TICK_WIDTH,
            2 * rInner * Math.tan(Math.min(Math.PI * 0.45, majorAngleStep / (2 * (effMinor + 1)))) - MIN_TICK_GAP,
          ),
        )
      : effMinorWDesired;

    if ((endGapTooNarrow && !hasWords) || majorStride > 1 || effMinor < s.panelScaleMinor || effMajorW < s.panelScaleTickWidth - 1e-4) {
      warnings.push("crowdedTicks");
    }

    const majorLen = s.panelScaleTickLength;
    const minorLen = Math.max(0.6, majorLen * MINOR_LENGTH_RATIO);

    // Optional connecting arc along the inner boundary of the ticks.
    // Ticks start strictly inside the arc band (rInner + 0.35 * arcWidth) so boolean union has zero tangent contacts.
    let tickStartR = rInner;
    if (s.panelScaleArc) {
      const arcWidth = Math.max(MIN_EFF_TICK_WIDTH, Math.min(effMajorW * 0.85, minorLen * 0.55));
      tickStartR = rInner + arcWidth * 0.35;
      // Convert clockwise-from-12-o'clock theta to standard polar angle atan2(z, x) = theta - PI/2.
      const halfEnd = Math.atan2(effMajorW / 2, rInner + arcWidth * 0.5);
      const arcFull = fullCircle || sweepRad + 2 * halfEnd >= 2 * Math.PI - 0.02;
      arc = {
        cx: 0,
        cz: 0,
        innerRadius: rInner,
        outerRadius: rInner + arcWidth,
        startAngle: arcFull ? 0 : thetaStart - halfEnd - Math.PI / 2,
        endAngle: arcFull ? 2 * Math.PI : thetaStart + sweepRad + halfEnd - Math.PI / 2,
        fullCircle: arcFull,
      };
    }

    // At 360 deg (or when the bottom gap is too narrow for two ticks), omit the last major tick cleanly.
    const majorTickTotal = omitEndTick ? effectiveMajorCount : effectiveMajorCount + 1;
    const rTickMax = Math.hypot(rInner + majorLen, effMajorW / 2);
    const labelCandidates: PanelScaleLabel[] = [];

    for (let i = 0; i < majorTickTotal; i += 1) {
      const theta = thetaStart + i * majorAngleStep;
      ticks.push(radialTick(theta, tickStartR, rInner + majorLen, effMajorW, true));
      // With ticks left out for want of room, the word whose own place is nearest to this tick; the last tick keeps the last word.
      const word = words[Math.round((i * steps) / effectiveMajorCount)] ?? "";

      if (panelScaleDialShowsNumbers(s.panelScaleNumbers) && (!hasWords || word)) {
        const t = i / effectiveMajorCount;
        const val = s.panelScaleFrom + (s.panelScaleTo - s.panelScaleFrom) * t;
        const text = hasWords ? word : formatPanelScaleValue(val);
        const box = measureLabel(text, s.panelScaleTextSize);
        if (box.width > 0 && box.height > 0) {
          const hw = box.width / 2;
          const hh = box.height / 2;
          const sinT = Math.sin(theta);
          const cosT = Math.cos(theta);
          // Separating-hyperplane radius guarantees every corner of the upright box clears rTickMax by >= labelGap.
          const rCenter = rTickMax + labelGap + hw * Math.abs(sinT) + hh * Math.abs(cosT);
          labelCandidates.push({
            text,
            value: val,
            cx: rCenter * sinT,
            cz: -rCenter * cosT,
            width: box.width,
            height: box.height,
          });
        }
      }

      // Intermediate ticks for the interval [i, i + 1].
      if (effMinor > 0 && (fullCircle || i < effectiveMajorCount)) {
        for (let m = 1; m <= effMinor; m += 1) {
          const mTheta = theta + (majorAngleStep * m) / (effMinor + 1);
          ticks.push(radialTick(mTheta, tickStartR, rInner + minorLen, effMinorW, false));
        }
      }
    }

    if (labelCandidates.length > 0) {
      const { kept, thinned } = hasWords ? selectNonOverlappingWords(labelCandidates, neighborGap) : selectNonOverlappingLabels(labelCandidates, neighborGap, omitEndTick);
      labels = kept;
      if (thinned) warnings.push("labelsThinned");
    }
    anchorRaw = { x: 0, z: 0 };
  } else {
    // Linear scale along Z: from (+length/2, bottom) up to (-length/2, top).
    const length = s.panelScaleLength;
    const steps = hasWords ? Math.max(1, words.length - 1) : s.panelScaleSteps;
    const numberSide = panelScaleLinearNumberSide(s.panelScaleNumbers);
    // Numbers left (or none): ticks extend left from baseline x = 0, slot sits right (+1).
    // Numbers right: ticks extend right from baseline x = 0, slot sits left (-1).
    const tickDir = numberSide === "right" ? 1 : -1;
    linearSlotSide = numberSide === "right" ? -1 : 1;

    const rawMajorPitch = length / steps;
    let majorStride = 1;
    while (majorStride < steps && rawMajorPitch * majorStride < MIN_EFF_TICK_WIDTH + MIN_TICK_GAP) {
      majorStride += 1;
    }
    const effectiveMajorCount = majorStride === 1 ? steps : Math.max(1, Math.floor(steps / majorStride));
    const majorPitch = length / effectiveMajorCount;
    const effMajorW = Math.min(s.panelScaleTickWidth, Math.max(MIN_EFF_TICK_WIDTH, majorPitch - MIN_TICK_GAP));
    const effMinorWDesired = Math.max(MIN_EFF_TICK_WIDTH, effMajorW * MINOR_WIDTH_RATIO);

    let effMinor = majorStride === 1 ? s.panelScaleMinor : 0;
    while (effMinor > 0) {
      const subPitch = majorPitch / (effMinor + 1);
      if (subPitch >= (effMajorW + effMinorWDesired) / 2 + MIN_TICK_GAP) break;
      effMinor -= 1;
    }
    const effMinorW = effMinor > 0
      ? Math.min(effMinorWDesired, Math.max(MIN_EFF_TICK_WIDTH, majorPitch / (effMinor + 1) - MIN_TICK_GAP))
      : effMinorWDesired;

    if (majorStride > 1 || effMinor < s.panelScaleMinor || effMajorW < s.panelScaleTickWidth - 1e-4) {
      warnings.push("crowdedTicks");
    }

    const majorLen = s.panelScaleTickLength;
    const minorLen = Math.max(0.6, majorLen * MINOR_LENGTH_RATIO);
    const labelCandidates: PanelScaleLabel[] = [];

    for (let i = 0; i <= effectiveMajorCount; i += 1) {
      const z = length / 2 - i * majorPitch;
      ticks.push(horizontalTick(0, tickDir * majorLen, z, effMajorW, true));
      // With ticks left out for want of room, the word whose own place is nearest to this tick; the last tick keeps the last word.
      const word = words[Math.round((i * steps) / effectiveMajorCount)] ?? "";

      if (numberSide !== "none" && (!hasWords || word)) {
        const t = i / effectiveMajorCount;
        const val = s.panelScaleFrom + (s.panelScaleTo - s.panelScaleFrom) * t;
        const text = hasWords ? word : formatPanelScaleValue(val);
        const box = measureLabel(text, s.panelScaleTextSize);
        if (box.width > 0 && box.height > 0) {
          const cx = tickDir * (majorLen + labelGap + box.width / 2);
          labelCandidates.push({
            text,
            value: val,
            cx,
            cz: z,
            width: box.width,
            height: box.height,
          });
        }
      }

      if (effMinor > 0 && i < effectiveMajorCount) {
        for (let m = 1; m <= effMinor; m += 1) {
          const mz = z - (majorPitch * m) / (effMinor + 1);
          ticks.push(horizontalTick(0, tickDir * minorLen, mz, effMinorW, false));
        }
      }
    }

    if (labelCandidates.length > 0) {
      const { kept, thinned } = hasWords ? selectNonOverlappingWords(labelCandidates, neighborGap) : selectNonOverlappingLabels(labelCandidates, neighborGap, false);
      labels = kept;
      if (thinned) warnings.push("labelsThinned");
    }
    anchorRaw = { x: 0, z: 0 };
  }

  // Compute exact bounding box in the raw frame and center the whole scale at (0, 0) in XZ.
  const bounds: Aabb = { minX: Infinity, maxX: -Infinity, minZ: Infinity, maxZ: -Infinity };
  const addPoint = (p: Point2D) => {
    bounds.minX = Math.min(bounds.minX, p.x);
    bounds.maxX = Math.max(bounds.maxX, p.x);
    bounds.minZ = Math.min(bounds.minZ, p.z);
    bounds.maxZ = Math.max(bounds.maxZ, p.z);
  };
  for (const tick of ticks) {
    for (const c of tick.corners) addPoint(c);
  }
  if (arc) extendBoundsByArc(bounds, arc);
  for (const label of labels) {
    addPoint({ x: label.cx - label.width / 2, z: label.cz - label.height / 2 });
    addPoint({ x: label.cx + label.width / 2, z: label.cz + label.height / 2 });
  }

  const shiftX = Number.isFinite(bounds.minX) ? (bounds.minX + bounds.maxX) / 2 : 0;
  const shiftZ = Number.isFinite(bounds.minZ) ? (bounds.minZ + bounds.maxZ) / 2 : 0;
  const width = Math.max(0.1, Number.isFinite(bounds.minX) ? bounds.maxX - bounds.minX : 10);
  const depth = Math.max(0.1, Number.isFinite(bounds.minZ) ? bounds.maxZ - bounds.minZ : 10);

  const centeredTicks: PanelScaleTick[] = ticks.map((tick) => ({
    ...tick,
    corners: tick.corners.map((c) => ({ x: c.x - shiftX, z: c.z - shiftZ })) as PanelScaleTick["corners"],
  }));
  const centeredArc: PanelScaleArc | null = arc ? { ...arc, cx: arc.cx - shiftX, cz: arc.cz - shiftZ } : null;
  const centeredLabels: PanelScaleLabel[] = labels.map((label) => ({
    ...label,
    cx: label.cx - shiftX,
    cz: label.cz - shiftZ,
  }));
  const anchor: Point2D = { x: anchorRaw.x - shiftX, z: anchorRaw.z - shiftZ };

  return {
    settings: s,
    ticks: centeredTicks,
    arc: centeredArc,
    labels: centeredLabels,
    anchor,
    linearSlotSide,
    width,
    depth,
    height: safeHeight,
    warnings,
  };
}

/**
 * Center of the companion cutout hole (shaft hole for dial, slider slot for linear) in the shape's
 * centered XZ frame.
 */
export function panelScaleCompanionAnchor(layout: PanelScaleLayout, slotWidth = DEFAULT_PANEL_SCALE_SLOT_WIDTH): Point2D {
  if (layout.settings.panelScaleType === "dial") {
    return layout.anchor;
  }
  const offset = PANEL_SCALE_SLOT_CLEARANCE + Math.max(0.2, slotWidth) / 2;
  return {
    x: layout.anchor.x + layout.linearSlotSide * offset,
    z: layout.anchor.z,
  };
}
