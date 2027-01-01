/**
 * Tyres and rims (Discussion #2875): two shapes that fit each other, for model cars, trucks and tractors and for
 * small wheels of one's own. A tyre and a rim with the same size settings go together: the tyre's bore is the rim's
 * seat plus the play, its beads lie between the rim's flanges.
 *
 * Both lie flat as they are printed, the axle up (y), the wheel's outer side on top. The size is given in millimetres
 * or as the tyre's real designation (205/55 R16, 31x10.5 R15, 7.50-16, 1300x530-533) at a model scale.
 *
 * This module holds the settings, their limits, the designations and the ready presets: only arithmetic, so the start
 * page can read a saved design without three.js. The cross-sections are drawn by modelWheelProfile.ts and modelWheelPlan.ts, the
 * mesh is built by modelWheelGeometry.ts and the exact body by modelWheelSolid.ts.
 */

export type WheelKind = "tyre" | "rim";

export type WheelPreset = "car" | "offRoad" | "tractor" | "truck" | "balloon" | "buggy" | "slick";
export const WHEEL_PRESETS: readonly WheelPreset[] = ["car", "offRoad", "tractor", "truck", "balloon", "buggy", "slick"];

export type TyreTread = "slick" | "rib" | "road" | "allTerrain" | "mud" | "tractor" | "chevronBlocks" | "knobs";
export const TYRE_TREADS: readonly TyreTread[] = ["road", "rib", "slick", "allTerrain", "mud", "chevronBlocks", "tractor", "knobs"];

export type RimStyle = "spokes" | "disc";
export const RIM_STYLES: readonly RimStyle[] = ["spokes", "disc"];
export type RimFlange = "both" | "front";
export const RIM_FLANGES: readonly RimFlange[] = ["both", "front"];
export type RimHoleShape = "round" | "slot";
export const RIM_HOLE_SHAPES: readonly RimHoleShape[] = ["round", "slot"];
export type RimAxle = "none" | "round" | "d" | "square" | "hex";
export const RIM_AXLES: readonly RimAxle[] = ["none", "round", "d", "square", "hex"];
export type RimBoltStyle = "holes" | "heads";
export const RIM_BOLT_STYLES: readonly RimBoltStyle[] = ["holes", "heads"];

/** The sizes a tyre and its rim share, so that they fit each other. A 205/55 R16 at 1:10 to begin with. */
export const WHEEL_SHARED_DEFAULTS = {
  wheelPreset: "car" as WheelPreset,
  wheelDesignation: "205/55 R16",
  wheelScale: 10,
  wheelDiameter: 63.19,
  wheelWidth: 20.5,
  wheelRim: 40.64,
  wheelRimWidth: 16.4,
  wheelFlange: 1.74,
  wheelPlay: 0.15,
};

export const TYRE_DEFAULTS = {
  tyreTreadWidth: 82,
  tyreCrown: 8,
  tyreShoulder: 60,
  tyreSidewall: 70,
  tyreHollow: false,
  tyreWall: 1.6,
  tyreTread: "road" as TyreTread,
  tyreTreadCount: 48,
  tyreTreadDepth: 0.8,
  tyreGroove: 0.9,
  tyreTreadRows: 4,
  tyreTreadAngle: 20,
  tyreTreadWrap: 25,
  tyreTreadFlip: false,
  tyreTreadChamfer: true,
  tyreRings: 1,
  tyreRibs: 0,
  tyreText: "205/55 R16",
  tyreTextSize: 2.2,
  tyreRelief: 0.3,
  tyreInnerSide: false,
};

export const RIM_DEFAULTS = {
  rimStyle: "spokes" as RimStyle,
  rimFlange: "both" as RimFlange,
  rimWall: 1.6,
  rimFace: 2.4,
  rimDish: 1.2,
  rimCone: 0,
  rimSpokes: 5,
  rimSpokeWidth: 6.5,
  rimSpokeTaper: 75,
  rimSpokeTwist: 0,
  rimSpokeSplit: 0,
  rimHoles: 8,
  rimHoleSize: 4,
  rimHoleShape: "round" as RimHoleShape,
  rimHub: 15,
  rimHubLength: 6,
  rimBore: 0,
  rimAxle: "round" as RimAxle,
  rimAxleSize: 3,
  rimAxleDepth: 4.5,
  rimAxlePlay: 0.15,
  rimBolts: 5,
  rimBoltCircle: 11.4,
  rimBoltSize: 1.5,
  rimBoltStyle: "heads" as RimBoltStyle,
  rimCap: 5.5,
  rimRing: false,
  rimRingBolts: 16,
};

export const WHEEL_DEFAULTS = { ...WHEEL_SHARED_DEFAULTS, ...TYRE_DEFAULTS, ...RIM_DEFAULTS };

export type WheelSettings = typeof WHEEL_DEFAULTS;
export type WheelFields = Partial<WheelSettings>;
export type WheelKey = keyof WheelSettings;
export type WheelNumberKey = { [K in WheelKey]: WheelSettings[K] extends number ? K : never }[WheelKey];
export type WheelSwitchKey = { [K in WheelKey]: WheelSettings[K] extends boolean ? K : never }[WheelKey];
export type WheelTextKey = "wheelDesignation" | "tyreText";

/** The setting names: those of both shapes, of the tyre alone and of the rim alone. */
export const WHEEL_SHARED_KEYS = Object.keys(WHEEL_SHARED_DEFAULTS) as (keyof typeof WHEEL_SHARED_DEFAULTS)[];
export const TYRE_ONLY_KEYS = Object.keys(TYRE_DEFAULTS) as (keyof typeof TYRE_DEFAULTS)[];
export const RIM_ONLY_KEYS = Object.keys(RIM_DEFAULTS) as (keyof typeof RIM_DEFAULTS)[];
export const WHEEL_KEYS = Object.keys(WHEEL_DEFAULTS) as WheelKey[];
export const TYRE_KEYS: readonly WheelKey[] = [...WHEEL_SHARED_KEYS, ...TYRE_ONLY_KEYS];
export const RIM_KEYS: readonly WheelKey[] = [...WHEEL_SHARED_KEYS, ...RIM_ONLY_KEYS];

/** The settings a shape of this kind has. */
export function wheelKeysOf(kind: WheelKind): readonly WheelKey[] {
  return kind === "tyre" ? TYRE_KEYS : RIM_KEYS;
}

export function isWheelKind(kind: unknown): kind is WheelKind {
  return kind === "tyre" || kind === "rim";
}

/** The settings that are one of a few words, and the words. */
export const WHEEL_CHOICES = {
  wheelPreset: WHEEL_PRESETS,
  tyreTread: TYRE_TREADS,
  rimStyle: RIM_STYLES,
  rimFlange: RIM_FLANGES,
  rimHoleShape: RIM_HOLE_SHAPES,
  rimAxle: RIM_AXLES,
  rimBoltStyle: RIM_BOLT_STYLES,
} as const satisfies Partial<Record<WheelKey, readonly string[]>>;
export type WheelChoiceKey = keyof typeof WHEEL_CHOICES;
export const isWheelChoice = (key: string): key is WheelChoiceKey => key in WHEEL_CHOICES;

export const WHEEL_SWITCHES: readonly WheelSwitchKey[] = ["tyreHollow", "tyreTreadFlip", "tyreTreadChamfer", "tyreInnerSide", "rimRing"];
export const isWheelSwitch = (key: string): key is WheelSwitchKey => (WHEEL_SWITCHES as readonly string[]).includes(key);

/** The settings that are a line of text, and how long it may be. */
export const WHEEL_TEXTS: Record<WheelTextKey, number> = { wheelDesignation: 24, tyreText: 40 };
export const isWheelText = (key: string): key is WheelTextKey => key in WHEEL_TEXTS;

/** What each number may be: millimetres, per cent, degrees or a count. */
export const WHEEL_LIMITS: Record<WheelNumberKey, { min: number; max: number }> = {
  wheelScale: { min: 1, max: 1000 },
  wheelDiameter: { min: 6, max: 2000 },
  wheelWidth: { min: 2, max: 1000 },
  wheelRim: { min: 3, max: 1900 },
  wheelRimWidth: { min: 1.5, max: 1000 },
  wheelFlange: { min: 0.3, max: 100 },
  wheelPlay: { min: -1, max: 2 },
  tyreTreadWidth: { min: 40, max: 100 },
  tyreCrown: { min: 0, max: 100 },
  tyreShoulder: { min: 0, max: 100 },
  tyreSidewall: { min: 0, max: 100 },
  tyreWall: { min: 0.4, max: 50 },
  tyreTreadCount: { min: 3, max: 240 },
  tyreTreadDepth: { min: 0.1, max: 50 },
  tyreGroove: { min: 0.2, max: 100 },
  tyreTreadRows: { min: 1, max: 12 },
  tyreTreadAngle: { min: -60, max: 60 },
  tyreTreadWrap: { min: 0, max: 100 },
  tyreRings: { min: 0, max: 6 },
  tyreRibs: { min: 0, max: 240 },
  tyreTextSize: { min: 0.5, max: 100 },
  tyreRelief: { min: 0.1, max: 5 },
  rimWall: { min: 0.4, max: 50 },
  rimFace: { min: 0.4, max: 100 },
  rimDish: { min: 0, max: 500 },
  rimCone: { min: -100, max: 100 },
  rimSpokes: { min: 3, max: 36 },
  rimSpokeWidth: { min: 0.4, max: 200 },
  rimSpokeTaper: { min: 10, max: 300 },
  rimSpokeTwist: { min: -60, max: 60 },
  rimSpokeSplit: { min: 0, max: 80 },
  rimHoles: { min: 0, max: 36 },
  rimHoleSize: { min: 0.5, max: 300 },
  rimHub: { min: 1, max: 500 },
  rimHubLength: { min: 0.4, max: 500 },
  rimBore: { min: 0, max: 300 },
  rimAxleSize: { min: 0.5, max: 200 },
  rimAxleDepth: { min: 0.2, max: 500 },
  rimAxlePlay: { min: 0, max: 2 },
  rimBolts: { min: 0, max: 24 },
  rimBoltCircle: { min: 1, max: 1000 },
  rimBoltSize: { min: 0.3, max: 100 },
  rimCap: { min: 0, max: 500 },
  rimRingBolts: { min: 0, max: 72 },
};

/** The numbers that count something: always whole. */
const WHEEL_COUNTS: ReadonlySet<WheelNumberKey> = new Set(["tyreTreadCount", "tyreTreadRows", "tyreRings", "tyreRibs", "rimSpokes", "rimHoles", "rimBolts", "rimRingBolts"]);
export const isWheelCount = (key: string) => WHEEL_COUNTS.has(key as WheelNumberKey);

/** The numbers that may be below 0: the play (two parts printed as one overlap), a slant, a twist and a dished centre. */
export const WHEEL_SIGNED_KEYS: ReadonlySet<string> = new Set(["wheelPlay", "tyreTreadAngle", "rimCone", "rimSpokeTwist"]);

const finite = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);

/** One number brought within its limits, a count made whole; anything that is no number gives the default. */
export function normalizeWheelNumber(key: WheelNumberKey, value: unknown): number {
  if (!finite(value)) return WHEEL_DEFAULTS[key];
  const { min, max } = WHEEL_LIMITS[key];
  const within = Math.min(max, Math.max(min, value));
  return WHEEL_COUNTS.has(key) ? Math.round(within) : within;
}

/** A line of text as it is kept: one line, without control characters, no longer than its field takes. */
export function normalizeWheelText(key: WheelTextKey, value: unknown): string {
  if (typeof value !== "string") return WHEEL_DEFAULTS[key];
  return [...value.replace(/[\u0000-\u001f\u007f]+/g, " ")].slice(0, WHEEL_TEXTS[key]).join("");
}

/** Every setting of a tyre and a rim, each within its limits. */
export function wheelSettings(fields: WheelFields): WheelSettings {
  return Object.fromEntries(WHEEL_KEYS.map((key) => {
    const value = fields[key];
    if (isWheelChoice(key)) return [key, (WHEEL_CHOICES[key] as readonly unknown[]).includes(value) ? value : WHEEL_DEFAULTS[key]];
    if (isWheelSwitch(key)) return [key, typeof value === "boolean" ? value : WHEEL_DEFAULTS[key]];
    if (isWheelText(key)) return [key, normalizeWheelText(key, value)];
    return [key, normalizeWheelNumber(key as WheelNumberKey, value)];
  })) as WheelSettings;
}

/** The settings a shape of one kind keeps, each within its limits. */
export function wheelSettingsOf(kind: WheelKind, fields: WheelFields): WheelFields {
  const all = wheelSettings(fields);
  return Object.fromEntries(wheelKeysOf(kind).map((key) => [key, all[key]])) as WheelFields;
}

/** The model scales offered, as the 87 of 1:87; any other is typed. */
export const WHEEL_SCALE_CHOICES: readonly number[] = [1, 5, 6, 8, 10, 12, 14, 16, 18, 20, 22.5, 24, 25, 32, 35, 43, 48, 50, 64, 72, 76, 87, 160];

const INCH = 25.4;

/** A real tyre's measures in millimetres. `assumed`: the designation does not say how high the tyre is, a usual height is taken. */
export type WheelRealSize = { diameter: number; width: number; rim: number; assumed: boolean };

/**
 * A tyre designation read as the tyre's real size:
 *  - 205/55 R16, P205/55R16 91V, LT265/75 R16, 120/70 ZR17, 335/80 R20: width in mm, height in per cent of it, rim in inches,
 *  - 300/680 R18: a racing tyre's width and outer diameter in mm, rim in inches,
 *  - 31x10.5 R15, 35x12.50-17: outer diameter and width in inches, rim in inches,
 *  - 1300x530-533: outer diameter, width and rim in mm,
 *  - 7.50-16, 11.00 R20, 16.9-34: width and rim in inches; the height is not in it and is taken as usual for such tyres.
 * Null for anything else.
 */
export function parseTyreDesignation(text: unknown): WheelRealSize | null {
  if (typeof text !== "string") return null;
  const clean = text.trim().toUpperCase().replace(/,/g, ".").replace(/[×*]/g, "X").replace(/\s+/g, " ");
  if (!clean) return null;
  const sane = (size: WheelRealSize) => (size.width > 0 && size.rim > 0 && size.diameter > size.rim && size.diameter < 100_000 && size.width < 100_000 ? size : null);
  let found = /^(\d{3,4}(?:\.\d+)?) ?X ?(\d{2,4}(?:\.\d+)?) ?(?:-|R| ) ?(\d{3,4}(?:\.\d+)?)(?![\d.])/.exec(clean);
  if (found) return sane({ diameter: Number(found[1]), width: Number(found[2]), rim: Number(found[3]), assumed: false });
  found = /^(\d{2}(?:\.\d+)?) ?X ?(\d{1,2}(?:\.\d+)?) ?(?:Z?R|-|B|D| ) ?(\d{1,2}(?:\.\d+)?)(?![\d.])/.exec(clean);
  if (found) return sane({ diameter: Number(found[1]) * INCH, width: Number(found[2]) * INCH, rim: Number(found[3]) * INCH, assumed: false });
  found = /^(?:P|LT|ST|T|Z)? ?(\d{2,3}(?:\.\d+)?) ?\/ ?(\d{2,3}(?:\.\d+)?) ?(?:Z?R|RF|-|B|D| ) ?(\d{1,2}(?:\.\d+)?)(?![\d.])/.exec(clean);
  if (found) {
    const [width, second, rim] = [Number(found[1]), Number(found[2]), Number(found[3]) * INCH];
    // A second number of 200 and more is no share of the width: racing tyres give their outer diameter there.
    return sane({ diameter: second >= 200 ? second : rim + (2 * width * second) / 100, width, rim, assumed: false });
  }
  found = /^(\d{1,2}(?:\.\d{1,2})?) ?(?:R|-|D) ?(\d{1,2}(?:\.\d)?)(?![\d.])/.exec(clean);
  if (found) {
    const [width, rim] = [Number(found[1]) * INCH, Number(found[2]) * INCH];
    // 7.50, 11.00, 3.00: about as high as wide. 16.9, 12.4, 18.4 (tractors): lower.
    const high = /\.[05]0?$/.test(found[1]) || !found[1].includes(".");
    return sane({ diameter: rim + 2 * width * (high ? 1.03 : 0.85), width, rim, assumed: true });
  }
  return null;
}

/** Whether a designation can be read. An empty one says nothing and is not wrong. */
export function tyreDesignationKnown(text: unknown): boolean {
  return typeof text !== "string" || !text.trim() || parseTyreDesignation(text) !== null;
}

const round2 = (value: number) => Math.round(value * 100) / 100;

/** The share of a tyre's width the rim is wide between its flanges, and the flanges are high: as on the real ones. */
const RIM_WIDTH_SHARE = 0.8;
const FLANGE_SHARE = 0.085;

/**
 * The size settings a designation gives at a scale of 1:`scale`, in millimetres, each within its limits; null when the
 * designation cannot be read.
 */
export function wheelSizesFromDesignation(designation: unknown, scale: unknown): Pick<WheelSettings, "wheelDiameter" | "wheelWidth" | "wheelRim" | "wheelRimWidth" | "wheelFlange"> | null {
  const real = parseTyreDesignation(designation);
  if (!real) return null;
  const ratio = normalizeWheelNumber("wheelScale", scale);
  const size = (key: WheelNumberKey, value: number) => normalizeWheelNumber(key, round2(value / ratio));
  return {
    wheelDiameter: size("wheelDiameter", real.diameter),
    wheelWidth: size("wheelWidth", real.width),
    wheelRim: size("wheelRim", real.rim),
    wheelRimWidth: size("wheelRimWidth", real.width * RIM_WIDTH_SHARE),
    wheelFlange: size("wheelFlange", real.width * FLANGE_SHARE),
  };
}

/** The sizes a tyre and its rim share. */
export const WHEEL_SIZE_KEYS = ["wheelDiameter", "wheelWidth", "wheelRim", "wheelRimWidth", "wheelFlange"] as const satisfies readonly WheelNumberKey[];

/**
 * A change to the settings with the sizes that follow from it. A new designation sets the sizes it gives at the scale.
 * A new scale does so too while the sizes are still those of the designation; sizes typed by hand, or a wheel with no
 * designation, are made larger or smaller by the scales' ratio instead, so nothing typed is thrown away. A size that is
 * in the change itself stays as given.
 */
export function wheelChangeWithSizes(current: WheelFields, change: WheelFields): WheelFields {
  if (!("wheelDesignation" in change) && !("wheelScale" in change)) return change;
  const now = wheelSettings(current);
  const scale = normalizeWheelNumber("wheelScale", change.wheelScale ?? now.wheelScale);
  if ("wheelDesignation" in change) {
    const sizes = wheelSizesFromDesignation(change.wheelDesignation, scale);
    if (sizes) return { ...sizes, ...change };
    if (!("wheelScale" in change)) return change;
  }
  // A scale sent again as it stands changes nothing: a size typed to a tenth is not brought back to the designation's.
  if (!("wheelDesignation" in change) && scale === now.wheelScale) return change;
  // What the sizes are worked out from: the designation, or for a wheel sized in millimetres its own preset, so that a
  // buggy's tyre taken through other scales comes back as it was and not a hundredth off with every step.
  const from = (at: number) => wheelSizesFromDesignation(now.wheelDesignation, at) ?? (now.wheelDesignation.trim() === "" ? presetSizesAt(now.wheelPreset, at) : null);
  const own = from(now.wheelScale);
  const untouched = own !== null && !("wheelDesignation" in change) && WHEEL_SIZE_KEYS.every((key) => Math.abs(now[key] - own[key]) < 0.011);
  const sizes = untouched
    ? from(scale)!
    : Object.fromEntries(WHEEL_SIZE_KEYS.map((key) => [key, normalizeWheelNumber(key, round2((now[key] * now.wheelScale) / scale))]));
  return { ...sizes, ...change };
}

/**
 * The largest scale a wheel can be brought to. Beyond it one of its sizes would fall under the smallest that is built
 * and be held there, and the wheel would no longer be at the scale it says: a car's tyre at 1:160 is under 4 mm across,
 * and came out 6 mm. Never under the scale the wheel has.
 */
export function wheelLargestScale(fields: WheelFields): number {
  const now = wheelSettings(fields);
  const real = parseTyreDesignation(now.wheelDesignation);
  const own = real ? wheelSizesFromDesignation(now.wheelDesignation, now.wheelScale) : null;
  const untouched = own !== null && WHEEL_SIZE_KEYS.every((key) => Math.abs(now[key] - own[key]) < 0.011);
  // A wheel that is its designation's is measured by the real tyre, any other by what it is now. Its diameter, its
  // width and its rim count: the rim's edges may be held at their least height on a wheel that is otherwise to scale.
  const sizes: [WheelNumberKey, number][] = untouched && real
    ? [["wheelDiameter", real.diameter], ["wheelWidth", real.width], ["wheelRim", real.rim]]
    : (["wheelDiameter", "wheelWidth", "wheelRim"] as const).map((key) => [key, now[key] * now.wheelScale]);
  const largest = Math.min(WHEEL_LIMITS.wheelScale.max, ...sizes.map(([key, size]) => size / WHEEL_LIMITS[key].min));
  return Math.max(now.wheelScale, Math.floor(largest * 100) / 100);
}

type PresetSizes = { designation: string; scale: number } | { diameter: number; width: number; rim: number; rimWidth: number; flange: number };
type PresetSource = { sizes: PresetSizes; tyre: Partial<typeof TYRE_DEFAULTS>; rim: Partial<typeof RIM_DEFAULTS> };

/**
 * The ready wheels: a tyre and the rim that goes with it. Sizes and writing are those of tyre sizes anyone may use;
 * no maker's name appears.
 */
const PRESET_SOURCES: Record<WheelPreset, PresetSource> = {
  car: { sizes: { designation: "205/55 R16", scale: 10 }, tyre: {}, rim: {} },
  offRoad: {
    sizes: { designation: "31x10.5 R15", scale: 10 },
    tyre: { tyreTreadWidth: 86, tyreCrown: 12, tyreShoulder: 45, tyreSidewall: 60, tyreTread: "allTerrain", tyreTreadCount: 26, tyreTreadDepth: 2, tyreGroove: 2, tyreTreadRows: 4, tyreTreadAngle: 12, tyreTreadWrap: 45, tyreRings: 2, tyreText: "31x10.5 R15", tyreTextSize: 3, tyreRelief: 0.4 },
    rim: { rimStyle: "disc", rimFace: 2.4, rimDish: 3, rimCone: 0, rimHoles: 8, rimHoleSize: 4.5, rimHoleShape: "round", rimHub: 17, rimHubLength: 7, rimBore: 4.2, rimAxle: "hex", rimAxleSize: 12, rimAxleDepth: 5, rimBolts: 5, rimBoltCircle: 11.4, rimBoltSize: 1.6, rimBoltStyle: "heads", rimCap: 0, rimRing: true, rimRingBolts: 16 },
  },
  tractor: {
    sizes: { designation: "16.9 R34", scale: 16 },
    tyre: { tyreTreadWidth: 92, tyreCrown: 30, tyreShoulder: 85, tyreSidewall: 55, tyreTread: "tractor", tyreTreadCount: 20, tyreTreadDepth: 3, tyreGroove: 9, tyreTreadRows: 2, tyreTreadAngle: 45, tyreTreadWrap: 60, tyreRings: 1, tyreText: "16.9 R34", tyreTextSize: 3, tyreRelief: 0.4 },
    rim: { rimStyle: "disc", rimFace: 2.4, rimDish: 6, rimCone: 3, rimHoles: 0, rimHub: 22, rimHubLength: 8, rimBore: 5, rimAxle: "none", rimBolts: 8, rimBoltCircle: 14, rimBoltSize: 1.8, rimBoltStyle: "heads", rimCap: 0, rimRing: false },
  },
  truck: {
    sizes: { designation: "335/80 R20", scale: 35 },
    tyre: { tyreTreadWidth: 88, tyreCrown: 15, tyreShoulder: 50, tyreSidewall: 60, tyreTread: "mud", tyreTreadCount: 18, tyreTreadDepth: 0.8, tyreGroove: 0.7, tyreTreadRows: 3, tyreTreadAngle: 0, tyreTreadWrap: 70, tyreRings: 0, tyreRibs: 48, tyreText: "335/80 R20", tyreTextSize: 1.2, tyreRelief: 0.25 },
    rim: { rimStyle: "disc", rimWall: 0.8, rimFace: 1.2, rimDish: 1, rimCone: 0.8, rimHoles: 0, rimHub: 11.4, rimHubLength: 3, rimBore: 2, rimAxle: "none", rimBolts: 10, rimBoltCircle: 9.57, rimBoltSize: 0.8, rimBoltStyle: "heads", rimCap: 4, rimRing: true, rimRingBolts: 0 },
  },
  balloon: {
    sizes: { designation: "1300x530-533", scale: 35 },
    tyre: { tyreTreadWidth: 60, tyreCrown: 85, tyreShoulder: 100, tyreSidewall: 100, tyreTread: "chevronBlocks", tyreTreadCount: 22, tyreTreadDepth: 1, tyreGroove: 0.6, tyreTreadRows: 6, tyreTreadAngle: 28, tyreTreadWrap: 80, tyreRings: 2, tyreText: "1300x530-533", tyreTextSize: 1.4, tyreRelief: 0.25 },
    rim: { rimStyle: "disc", rimFlange: "front", rimWall: 0.8, rimFace: 1.2, rimDish: 2.5, rimCone: 0, rimHoles: 0, rimHub: 9, rimHubLength: 4, rimBore: 2, rimAxle: "none", rimBolts: 10, rimBoltCircle: 6.6, rimBoltSize: 0.7, rimBoltStyle: "heads", rimCap: 0, rimRing: true, rimRingBolts: 12 },
  },
  buggy: {
    sizes: { diameter: 85, width: 42, rim: 56, rimWidth: 35, flange: 2.4 },
    tyre: { tyreTreadWidth: 94, tyreCrown: 10, tyreShoulder: 35, tyreSidewall: 45, tyreHollow: true, tyreWall: 1.6, tyreTread: "knobs", tyreTreadCount: 36, tyreTreadDepth: 3, tyreGroove: 3.2, tyreTreadRows: 6, tyreTreadAngle: 0, tyreTreadWrap: 15, tyreRings: 0, tyreText: "", tyreTextSize: 3, tyreRelief: 0.4 },
    rim: { rimStyle: "disc", rimFace: 2, rimDish: 4, rimCone: -6, rimHoles: 0, rimHub: 18, rimHubLength: 8, rimBore: 4.2, rimAxle: "hex", rimAxleSize: 12, rimAxleDepth: 5, rimBolts: 0, rimCap: 0, rimRing: false },
  },
  slick: {
    sizes: { designation: "300/680 R18", scale: 10 },
    tyre: { tyreTreadWidth: 92, tyreCrown: 5, tyreShoulder: 55, tyreSidewall: 35, tyreTread: "slick", tyreTreadDepth: 0.6, tyreTreadWrap: 30, tyreRings: 0, tyreText: "300/680 R18", tyreTextSize: 2.4, tyreRelief: 0.3 },
    rim: { rimStyle: "spokes", rimFace: 2.4, rimDish: 3, rimCone: 0, rimSpokes: 14, rimSpokeWidth: 2.6, rimSpokeTaper: 90, rimSpokeTwist: 0, rimSpokeSplit: 0, rimHub: 17, rimHubLength: 7, rimBore: 4.2, rimAxle: "hex", rimAxleSize: 12, rimAxleDepth: 5, rimBolts: 0, rimCap: 9, rimRing: false },
  },
};

function presetSizes(sizes: PresetSizes): WheelFields {
  if ("designation" in sizes) return { wheelDesignation: sizes.designation, wheelScale: sizes.scale, ...wheelSizesFromDesignation(sizes.designation, sizes.scale) };
  return { wheelDesignation: "", wheelDiameter: sizes.diameter, wheelWidth: sizes.width, wheelRim: sizes.rim, wheelRimWidth: sizes.rimWidth, wheelFlange: sizes.flange };
}

/**
 * What a preset sets on a shape of one kind: the sizes both share, and the kind's own settings, every one of them, so
 * that a preset chosen after another leaves nothing of the first.
 */
export function wheelPresetFields(preset: WheelPreset, kind: WheelKind): WheelFields {
  const source = PRESET_SOURCES[preset];
  const own = kind === "tyre" ? { ...TYRE_DEFAULTS, ...source.tyre } : { ...RIM_DEFAULTS, ...source.rim };
  return { wheelPreset: preset, wheelScale: WHEEL_SHARED_DEFAULTS.wheelScale, wheelPlay: WHEEL_SHARED_DEFAULTS.wheelPlay, ...presetSizes(source.sizes), ...own };
}

/** A preset that is sized in millimetres, at another scale than its own; null for one sized by a designation. */
function presetSizesAt(preset: WheelPreset, scale: number): Pick<WheelSettings, (typeof WHEEL_SIZE_KEYS)[number]> | null {
  const own = wheelSettings(wheelPresetFields(preset, "tyre"));
  if (own.wheelDesignation.trim() !== "") return null;
  return Object.fromEntries(WHEEL_SIZE_KEYS.map((key) => [key, normalizeWheelNumber(key, round2((own[key] * own.wheelScale) / scale))])) as Pick<WheelSettings, (typeof WHEEL_SIZE_KEYS)[number]>;
}

/**
 * What a tyre or rim is held against: its preset at the size its designation and scale give. A wheel sized in
 * millimetres has no size to go back to: it is held against its preset at the size it has.
 */
export function wheelPresetStart(fields: WheelFields): WheelFields {
  const settings = wheelSettings(fields);
  const sizes = wheelSizesFromDesignation(settings.wheelDesignation, settings.wheelScale) ? {} : Object.fromEntries(WHEEL_SIZE_KEYS.map((key) => [key, settings[key]]));
  return { wheelPreset: settings.wheelPreset, wheelDesignation: settings.wheelDesignation, wheelScale: settings.wheelScale, ...sizes };
}

/**
 * Whether the shape still is what its preset makes at its own size and scale: only then the panel shows the preset as
 * chosen. A car's wheel brought to 1:24 is still the car's.
 */
export function wheelMatchesPreset(kind: WheelKind, fields: WheelFields): boolean {
  const settings = wheelSettings(fields);
  const start = wheelSettings(wheelStartFields(kind, wheelPresetStart(settings)));
  return wheelKeysOf(kind).every((key) => {
    const [is, wanted] = [settings[key], start[key]];
    return typeof is === "number" && typeof wanted === "number" ? Math.abs(is - wanted) < 0.011 : is === wanted;
  });
}

/**
 * The writing of a preset's tyre is its size. Where it still is, it follows a new size: a truck's tyre made as
 * 14.00 R20 does not say 335/80 R20 on its sidewall.
 */
function sizeWriting(text: string, was: string, designation: unknown): WheelFields {
  const next = typeof designation === "string" ? normalizeWheelText("tyreText", designation.trim()) : "";
  return text !== "" && text === was.trim() && next !== "" ? { tyreText: next } : {};
}

/**
 * The measures of a tyre's and a rim's details: they grow and shrink with the wheel, so a wheel brought from 1:10 to
 * 1:35 keeps its looks. The play and the axle do not: they are the printer's and the vehicle's.
 */
const TYRE_DETAIL_KEYS: readonly WheelNumberKey[] = ["tyreWall", "tyreTreadDepth", "tyreGroove", "tyreTextSize", "tyreRelief"];
const RIM_DETAIL_KEYS: readonly WheelNumberKey[] = ["rimWall", "rimFace", "rimDish", "rimCone", "rimSpokeWidth", "rimHoleSize", "rimHub", "rimHubLength", "rimBore", "rimBoltCircle", "rimBoltSize", "rimCap"];

/** What a part's details are measured by: a tyre's by the height of its section, a rim's by its seat. */
function detailMeasure(kind: WheelKind, settings: WheelSettings) {
  return kind === "tyre" ? Math.max(0.1, (settings.wheelDiameter - settings.wheelRim) / 2) : settings.wheelRim;
}

/**
 * A preset's details for a wheel of other sizes than its own. Worked out from the preset each time, never from the
 * details as they stand, so going to 1:87 and back gives what was there before.
 */
export function wheelPresetDetails(kind: WheelKind, preset: WheelPreset, sizes: WheelFields): WheelFields {
  const own = wheelSettings(wheelPresetFields(preset, kind));
  const ratio = detailMeasure(kind, wheelSettings({ ...own, ...Object.fromEntries(WHEEL_SIZE_KEYS.filter((key) => sizes[key] !== undefined).map((key) => [key, sizes[key]])) })) / detailMeasure(kind, own);
  return Object.fromEntries((kind === "tyre" ? TYRE_DETAIL_KEYS : RIM_DETAIL_KEYS).map((key) => [key, normalizeWheelNumber(key, round2(own[key] * ratio))]));
}

/**
 * What the other part of the wheel starts with: the sizes of this one, and its own settings from the same preset with
 * the details brought to those sizes, so a truck tyre at 1:87 gets the truck's rim at 1:87.
 */
export function wheelCompanionFields(kind: WheelKind, fields: WheelFields): WheelFields {
  const settings = wheelSettings(fields);
  const other: WheelKind = kind === "tyre" ? "rim" : "tyre";
  const shared = Object.fromEntries(WHEEL_SHARED_KEYS.map((key) => [key, settings[key]]));
  const preset = wheelSettings(wheelPresetFields(settings.wheelPreset, other));
  const writing = other === "tyre" ? sizeWriting(preset.tyreText, preset.wheelDesignation, settings.wheelDesignation) : {};
  return { ...wheelPresetFields(settings.wheelPreset, other), ...wheelPresetDetails(other, settings.wheelPreset, shared), ...writing, ...shared };
}

/**
 * A change of designation or scale with the details it carries along. A detail that still is what the part's preset
 * gives at the old sizes becomes what it gives at the new ones; one set by hand grows and shrinks by how much higher a
 * tyre's section became, or how much larger a rim's seat. A detail named in the change itself stays as named, and so
 * does every detail when a size is typed in millimetres.
 */
export function wheelChangeWithDetails(kind: WheelKind, current: WheelFields, change: WheelFields): WheelFields {
  const now = wheelSettings(current);
  const writing = kind === "tyre" && "wheelDesignation" in change && !("tyreText" in change) ? sizeWriting(now.tyreText, now.wheelDesignation, change.wheelDesignation) : {};
  const sized = { ...writing, ...wheelChangeWithSizes(current, change) };
  if (!("wheelDesignation" in change) && !("wheelScale" in change)) return change;
  const [before, after] = [now, wheelSettings({ ...current, ...sized })];
  const ratio = detailMeasure(kind, after) / detailMeasure(kind, before);
  if (!Number.isFinite(ratio) || Math.abs(ratio - 1) < 1e-9) return sized;
  const [was, will] = [wheelPresetDetails(kind, before.wheelPreset, before), wheelPresetDetails(kind, before.wheelPreset, after)];
  const details = Object.fromEntries((kind === "tyre" ? TYRE_DETAIL_KEYS : RIM_DETAIL_KEYS).filter((key) => !(key in change)).map((key) => [key, Math.abs(before[key] - (was[key] as number)) < 1e-6 ? will[key] : normalizeWheelNumber(key, round2(before[key] * ratio))]));
  return { ...details, ...sized };
}

/** What a new tyre or rim starts with: its preset, the sizes given or worked out with the details to match, and whatever is given besides. */
export function wheelStartFields(kind: WheelKind, given: WheelFields): WheelFields {
  const named = Object.fromEntries(WHEEL_KEYS.filter((key) => given[key] !== undefined).map((key) => [key, given[key]])) as WheelFields;
  const preset = wheelPresetFields(wheelSettings(named).wheelPreset, kind);
  const sized = { ...preset, ...wheelChangeWithSizes(preset, named) };
  const own = wheelSettings(preset);
  const writing = kind === "tyre" && named.wheelDesignation !== undefined ? sizeWriting(own.tyreText, own.wheelDesignation, named.wheelDesignation) : {};
  // A new part's details match its size, however that was given: by a designation, a scale or in millimetres.
  return wheelSettingsOf(kind, { ...sized, ...wheelPresetDetails(kind, own.wheelPreset, sized), ...writing, ...named });
}
