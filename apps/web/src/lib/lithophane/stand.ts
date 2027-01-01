/**
 * What a lithophane stands on (Discussion #2976): a bar with a slot for a flat one, or a round or square base with a
 * groove a lamp's wall sits in and room for its light in the middle. Settings, limits and the measures that follow, as
 * plain arithmetic; the mesh the view draws comes from standMesh.ts, the exact body from standSolid.ts.
 *
 * Frame: centred on x and z, standing on y = 0. A bar runs along x, its slot leaning back (towards -z) as it goes up.
 *
 * Lengths are in millimetres.
 */

export type LithophaneStandForm = "bar" | "round" | "square";
/** What is in the middle of a lamp's base: a pocket for an LED tea light, a screw socket, a pocket of one's own size, or nothing. */
export type LithophaneStandLight = "tealight" | "e27" | "e14" | "own" | "none";

export type LithophaneStandSettings = {
  form?: LithophaneStandForm;
  /** How thick the plate is, or the lamp's wall at its bottom, and how much room it gets in all (bar) or on each side (base). */
  wall?: number;
  play?: number;
  /** How deep the plate or the lamp's wall sits in. */
  grip?: number;
  /** Bar: how far the plate leans back, in degrees. */
  lean?: number;
  /** Square base: the radius of the lamp's corners. */
  corner?: number;
  light?: LithophaneStandLight;
  /** The pocket's own diameter, for the light "own". */
  opening?: number;
};

export type NormalizedLithophaneStandSettings = Required<LithophaneStandSettings>;

export const LITHOPHANE_STAND_FORMS: readonly LithophaneStandForm[] = ["bar", "round", "square"];
export const LITHOPHANE_STAND_LIGHTS: readonly LithophaneStandLight[] = ["tealight", "e27", "e14", "own", "none"];

/** Smallest and largest value of each number, and the step the panel moves it by. */
export const LITHOPHANE_STAND_LIMITS = {
  wall: [0.8, 40, 0.1],
  play: [0, 2, 0.05],
  grip: [2, 30, 0.5],
  lean: [0, 25, 1],
  corner: [6, 100, 1],
  opening: [10, 200, 0.5],
} as const satisfies Record<string, readonly [number, number, number]>;

export type LithophaneStandNumberKey = keyof typeof LITHOPHANE_STAND_LIMITS;

export const LITHOPHANE_STAND_DEFAULTS: NormalizedLithophaneStandSettings = {
  form: "bar",
  wall: 3,
  play: 0.3,
  grip: 6,
  lean: 8,
  corner: 14,
  light: "tealight",
  opening: 40,
};
export const LITHOPHANE_STAND_KEYS = Object.keys(LITHOPHANE_STAND_DEFAULTS) as (keyof NormalizedLithophaneStandSettings)[];

/** The openings of the lights: LED tea lights are 38 to 39 mm across, the sockets' as at the lampshades of the vase. */
export const LITHOPHANE_STAND_OPENINGS: Record<Exclude<LithophaneStandLight, "own" | "none">, number> = { tealight: 40, e27: 41, e14: 29 };

/** Fixed measures of the way the stands are built. */
export const LITHOPHANE_STAND_BUILD = {
  /** The rim of a base outside the groove, and the thinnest the ring inside it may be. */
  rim: 2.4,
  inner: 1.6,
  /** Half of what stands inside the groove of the narrowest base. */
  core: 3,
  /** The floor under a pocket and under a bar's slot. */
  floor: 2,
  /** A socket's base: the plate the socket hangs in under the groove, the hollow foot's wall, and the cable's way out at the back. */
  plate: 3,
  footWall: 2.4,
  cableWidth: 8,
  cableHeight: 7,
  /** A bar's top is at least this wide on each side of the slot. */
  land: 3,
} as const;

const clampNumber = (value: unknown, [min, max]: readonly [number, number, number], fallback: number) => {
  if (value === null || value === undefined || typeof value === "boolean" || Array.isArray(value) || (typeof value === "string" && value.trim() === "")) return fallback;
  const number = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.min(max, Math.max(min, number));
};
const oneOf = <T extends string>(value: unknown, list: readonly T[], fallback: T): T => (list.includes(value as T) ? (value as T) : fallback);

/** Settings from anywhere brought to allowed values; anything missing or unknown takes the default. */
export function normalizeLithophaneStandSettings(input?: LithophaneStandSettings | null): NormalizedLithophaneStandSettings {
  const source = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  const out = { ...LITHOPHANE_STAND_DEFAULTS };
  for (const key of Object.keys(LITHOPHANE_STAND_LIMITS) as LithophaneStandNumberKey[]) out[key] = clampNumber(source[key], LITHOPHANE_STAND_LIMITS[key], LITHOPHANE_STAND_DEFAULTS[key]);
  out.form = oneOf(source.form, LITHOPHANE_STAND_FORMS, LITHOPHANE_STAND_DEFAULTS.form);
  out.light = oneOf(source.light, LITHOPHANE_STAND_LIGHTS, LITHOPHANE_STAND_DEFAULTS.light);
  return out;
}

export function lithophaneStandSettingsKey(input?: LithophaneStandSettings | null): string {
  const settings = normalizeLithophaneStandSettings(input);
  return LITHOPHANE_STAND_KEYS.map((key) => `${key}:${settings[key]}`).join("|");
}

export function lithophaneStandSettingsEqual(a?: LithophaneStandSettings | null, b?: LithophaneStandSettings | null) {
  if (a === b) return true;
  if (!a || !b) return false;
  return lithophaneStandSettingsKey(a) === lithophaneStandSettingsKey(b);
}

type StandFrame = { width?: number; depth?: number; height?: number; size?: number; lithophaneStand?: LithophaneStandSettings | null };

export type LithophaneBarPlan = {
  kind: "bar";
  width: number;
  depth: number;
  height: number;
  /** The section seen from the right end, as (z, y), anticlockwise seen from +x with z to the left: closed, without repeating a point. */
  section: [number, number][];
  slot: number;
  grip: number;
};

export type LithophaneBasePlan = {
  kind: "base";
  square: boolean;
  width: number;
  depth: number;
  height: number;
  /** The lamp that fits: its diameter (or width) outside. */
  lamp: number;
  /** Half the width of each upright wall, and for a square base its corner's radius: the outside, the groove's two walls, the hollow foot. */
  outer: number;
  corner: number;
  grooveOuter: number;
  grooveInner: number;
  /** The groove's bottom. */
  grooveFloor: number;
  /** The light's opening (0 for none): from the top down to `openingFloor`, or right through for a socket. */
  opening: number;
  openingFloor: number;
  /** A socket's base is hollow underneath: up to where, how wide, and the cable's way out at the back (0 without). */
  hollow: number;
  hollowHalf: number;
  cableWidth: number;
  cableHeight: number;
  /** Whether the light asked for finds no room in this lamp: the base is then without an opening. */
  noRoom: boolean;
};

export type LithophaneStandPlan = LithophaneBarPlan | LithophaneBasePlan;

const finite = (value: number | undefined, fallback: number) => (typeof value === "number" && Number.isFinite(value) && value > 0 ? value : fallback);
/** Hundredths: measures that come from an angle stay readable. */
const round = (value: number) => Math.round(value * 1000) / 1000;

function barPlan(shape: StandFrame, settings: NormalizedLithophaneStandSettings): LithophaneBarPlan {
  const build = LITHOPHANE_STAND_BUILD;
  const slot = settings.wall + settings.play;
  const lean = (settings.lean * Math.PI) / 180;
  const cos = Math.cos(lean), sin = Math.sin(lean);
  // A wide slot that leans would lift its floor's front corner out of the top in a shallow groove: it goes deeper then.
  const grip = Math.max(settings.grip, ((slot / 2) * sin + 0.5) / cos);
  // The slot's mouth is wider than the slot when it leans; its lower back corner lies deeper than its middle.
  const mouth = slot / cos, height = Math.max(finite(shape.height, 14), grip * cos + (slot / 2) * sin + build.floor);
  const least = mouth + 2 * build.land + grip * sin;
  const depth = Math.max(finite(shape.depth ?? shape.size, 40), least + 2);
  const width = Math.max(10, finite(shape.width ?? shape.size, 100));
  // Leaning back the plate's weight goes back too: the slot moves forward by a tenth of the foot for it.
  const ahead = Math.min((depth - least) / 2, depth * 0.1 * Math.min(1, settings.lean / 8));
  // The slot's middle at the top: half way down it is `ahead` of the foot's.
  const middle = ahead - (grip * sin) / 2;
  const at = (across: number, down: number): [number, number] => [middle + across * cos + down * sin, height + across * sin - down * cos];
  // Where the slot's walls reach the top.
  const top = (across: number): [number, number] => [middle + across / cos, height];
  const land = mouth / 2 + build.land;
  const shoulder = Math.min(height * 0.4, 6);
  const topFront = Math.min(depth / 2, middle + land), topBack = Math.max(-depth / 2, middle - land);
  const section: [number, number][] = [
    [depth / 2, 0],
    [depth / 2, shoulder],
    [topFront, height],
    top(slot / 2),
    at(slot / 2, grip),
    at(-slot / 2, grip),
    top(-slot / 2),
    [topBack, height],
    [-depth / 2, shoulder],
    [-depth / 2, 0],
  ];
  // Where the top reaches the foot's front or back there is no slope left: its two points are one.
  const clean = section.filter(([z, y], i) => {
    const [pz, py] = section[(i + section.length - 1) % section.length];
    return Math.hypot(z - pz, y - py) > 1e-6;
  });
  return { kind: "bar", width, depth, height, section: clean.map(([z, y]) => [round(z), round(y)]), slot, grip };
}

function basePlan(shape: StandFrame, settings: NormalizedLithophaneStandSettings): LithophaneBasePlan {
  const build = LITHOPHANE_STAND_BUILD;
  const square = settings.form === "square";
  const socket = settings.light === "e27" || settings.light === "e14";
  const pocket = settings.light === "tealight" || settings.light === "own";
  const { wall, play, grip } = settings;
  // Inside the groove at least `core` stays, less than the narrowest lamp leaves free (settings.ts): any lamp finds its base.
  const least = 2 * (build.rim + 2 * play + wall + build.core);
  const width = Math.max(finite(shape.width ?? shape.size, 86), least);
  const outer = width / 2, lamp = width - 2 * (build.rim + play);
  const grooveOuter = outer - build.rim, grooveInner = grooveOuter - 2 * play - wall;
  const asked = pocket || socket ? (settings.light === "own" ? settings.opening : LITHOPHANE_STAND_OPENINGS[settings.light as "tealight" | "e27" | "e14"]) : 0;
  const noRoom = asked > 0 && asked / 2 > grooveInner - build.inner;
  const opening = noRoom ? 0 : asked;
  const hollowed = socket && !noRoom;
  // The lamp's own corner, as far out as each wall lies. The cable's way out stays on the flat of the back.
  const roundest = outer - (hollowed ? build.cableWidth / 2 + 1 : 0.5);
  const corner = square ? Math.min(roundest, Math.max(settings.corner + play + build.rim, build.rim + 2 * play + wall + 0.5)) : 0;
  const leastHeight = hollowed ? grip + build.plate + build.cableHeight + 3 : grip + build.floor;
  const height = Math.max(finite(shape.height, 14), leastHeight);
  return {
    kind: "base",
    square,
    width,
    depth: width,
    height,
    lamp,
    outer,
    corner,
    grooveOuter,
    grooveInner,
    grooveFloor: height - grip,
    opening,
    openingFloor: hollowed ? 0 : build.floor,
    hollow: hollowed ? height - grip - build.plate : 0,
    hollowHalf: outer - build.footWall,
    cableWidth: hollowed ? build.cableWidth : 0,
    cableHeight: hollowed ? build.cableHeight : 0,
    noRoom,
  };
}

/** Every measure of a stand in its box. */
export function lithophaneStandPlan(shape: StandFrame): LithophaneStandPlan {
  const settings = normalizeLithophaneStandSettings(shape.lithophaneStand);
  return settings.form === "bar" ? barPlan(shape, settings) : basePlan(shape, settings);
}

/** The box a stand has with this size: never too small for its slot, and a lamp's base as deep as it is wide. */
export function lithophaneStandBox(shape: StandFrame): { width: number; depth: number; height: number } {
  const { width, depth, height } = lithophaneStandPlan(shape);
  return { width, depth, height };
}

/** The size a new stand of this form starts with; a base with a socket is higher, for the socket and its cable. */
export function lithophaneStandStart(settings: LithophaneStandSettings): { width: number; depth: number; height: number } {
  const { form, light } = normalizeLithophaneStandSettings(settings);
  if (form === "bar") return { width: 90, depth: 36, height: 14 };
  return { width: 85.4, depth: 85.4, height: light === "e27" || light === "e14" ? 36 : 18 };
}

/** How wide a base is for a lamp of this diameter (or width). */
export function lithophaneBaseWidth(lamp: number, settings: LithophaneStandSettings): number {
  return lamp + 2 * (LITHOPHANE_STAND_BUILD.rim + normalizeLithophaneStandSettings(settings).play);
}

/** The corner's radius of a wall this far inside the base's outside: round corners stay round about the same middle. */
export const lithophaneBaseCorner = (plan: LithophaneBasePlan, half: number) => Math.max(0.2, plan.corner - (plan.outer - half));
