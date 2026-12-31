import { lithophanePhotoKey, lithophaneSamplePhoto, type LithophanePhoto } from "@/lib/lithophane/photo";
import {
  LITHOPHANE_LIMITS,
  LITHOPHANE_MAX_SIZE,
  LITHOPHANE_MIN_RANGE,
  LITHOPHANE_TONES,
  LITHOPHANE_TURNS,
  normalizeLithophaneSettings,
  type LithophaneSettings,
  type LithophaneTone,
  type NormalizedLithophaneSettings,
} from "@/lib/lithophane/settings";
import { lithophaneLight, lithophaneThickness, type LithophaneThickness } from "@/lib/lithophane/thickness";
import type { VaseLayout, VaseSettings } from "@/lib/vase/vase-geometry.mjs";

/**
 * Photos in the wall of a lampshade (the vase used as a lamp, Discussion #2976): the wall gets thinner and thicker after
 * the picture, as a lithophane's plate does, and from the very same thicknesses (thickness.ts). Here is where they lie.
 *
 * A photo is laid on the wall by the wall's real lengths, round and up, measured from its own middle line at every
 * height. So a face keeps its proportions on a cone, a bell or a dome as well as on a drum. Pure arithmetic, without
 * three or a page: the vase's worker builds with it.
 */

/** One photo with everything that is its own; the lithophane's settings of the same names. */
export type ShadePhoto = Pick<NormalizedLithophaneSettings, "photo" | "turn" | "mirror" | "zoom" | "shiftX" | "shiftY" | "autoLevels" | "brightness" | "contrast" | "sharpness" | "invert">;
/** Pictures of one size with plain wall round them, or the whole way round shared out between the photos. */
export type ShadeLayout = "frames" | "around";
export type ShadeSide = "inside" | "outside";

export type ShadePhotos = {
  /** The photos; with more places than photos they take turns. */
  photos: readonly ShadePhoto[];
  layout: ShadeLayout;
  /** How many places for a photo there are round the shade. */
  count: number;
  /** Around: the plain strip between two photos, and the plain rims below and above them. */
  gap: number;
  rim: number;
  /** Frames: how large each picture is, measured on the wall. */
  width: number;
  height: number;
  /** Frames: -100 next to the holder of the socket, 100 next to the open edge. */
  position: number;
  /** How far the photos are turned round the shade from the front, in degrees. */
  around: number;
  /** The side the relief is on; the other one stays smooth. */
  side: ShadeSide;
  thinnest: number;
  thickest: number;
  tone: LithophaneTone;
  translucency: number;
  /** A line round each photo, as thick as the darkest spot. */
  border: number;
  detail: number;
  /** The view shows the shade lit. Only the drawing: the body is the same. */
  glow: boolean;
};

export const SHADE_LAYOUTS: readonly ShadeLayout[] = ["frames", "around"];
export const SHADE_SIDES: readonly ShadeSide[] = ["inside", "outside"];
/** Smallest and largest value of each number, and the step the panel moves it by. */
export const SHADE_LIMITS = {
  count: [1, 12, 1],
  gap: [0, 60, 0.5],
  rim: [3, 100, 1],
  width: [10, 600, 1],
  height: [10, 600, 1],
  position: [-100, 100, 1],
  around: [-180, 180, 1],
  thinnest: LITHOPHANE_LIMITS.thinnest,
  thickest: LITHOPHANE_LIMITS.thickest,
  translucency: LITHOPHANE_LIMITS.translucency,
  border: [0, 20, 0.5],
  detail: LITHOPHANE_LIMITS.detail,
} as const satisfies Record<string, readonly [number, number, number]>;
export type ShadeNumberKey = keyof typeof SHADE_LIMITS;
const NUMBER_KEYS = Object.keys(SHADE_LIMITS) as ShadeNumberKey[];
/** So many different photos at most: each is kept in the design. */
export const SHADE_MAX_PHOTOS = 8;

export const SHADE_DEFAULTS: Omit<ShadePhotos, "photos"> = {
  layout: "frames",
  count: 3,
  gap: 8,
  rim: 10,
  width: 90,
  height: 110,
  position: 0,
  around: 0,
  side: "inside",
  thinnest: 0.8,
  thickest: 3,
  tone: "light",
  translucency: 40,
  border: 2,
  detail: 0.4,
  glow: true,
};
export const SHADE_KEYS = ["photos", ...Object.keys(SHADE_DEFAULTS)] as (keyof ShadePhotos)[];
export const SHADE_PHOTO_KEYS = ["photo", "turn", "mirror", "zoom", "shiftX", "shiftY", "autoLevels", "brightness", "contrast", "sharpness", "invert"] as const satisfies readonly (keyof ShadePhoto)[];
export { LITHOPHANE_TURNS as SHADE_TURNS };

const clampNumber = (value: unknown, [min, max]: readonly [number, number, number], fallback: number) => {
  if (value === null || value === undefined || typeof value === "boolean" || Array.isArray(value) || (typeof value === "string" && value.trim() === "")) return fallback;
  const number = typeof value === "number" ? value : Number(value);
  return Number.isFinite(number) ? Math.min(max, Math.max(min, number)) : fallback;
};
const oneOf = <T extends string>(value: unknown, list: readonly T[], fallback: T): T => (list.includes(value as T) ? (value as T) : fallback);

/** One photo's own settings, brought to allowed values by the lithophane's rules. */
export function normalizeShadePhoto(input: unknown): ShadePhoto {
  const all = normalizeLithophaneSettings(input && typeof input === "object" ? (input as LithophaneSettings) : null);
  return Object.freeze(Object.fromEntries(SHADE_PHOTO_KEYS.map((key) => [key, all[key]]))) as ShadePhoto;
}

const normalized = new WeakSet<object>();

/** The photos of a shade from anywhere (the panel, a file, an assistant) brought to allowed values; null where there are none. */
export function normalizeShadePhotos(input: unknown): ShadePhotos | null {
  if (!input || typeof input !== "object" || Array.isArray(input)) return null;
  if (normalized.has(input)) return input as ShadePhotos;
  const source = input as Record<string, unknown>;
  const list = Array.isArray(source.photos) ? source.photos.slice(0, SHADE_MAX_PHOTOS) : [];
  const out = { ...SHADE_DEFAULTS } as ShadePhotos;
  for (const key of NUMBER_KEYS) out[key] = clampNumber(source[key], SHADE_LIMITS[key], SHADE_DEFAULTS[key]);
  out.count = Math.round(out.count);
  out.layout = oneOf(source.layout, SHADE_LAYOUTS, SHADE_DEFAULTS.layout);
  out.side = oneOf(source.side, SHADE_SIDES, SHADE_DEFAULTS.side);
  out.tone = oneOf(source.tone, LITHOPHANE_TONES, SHADE_DEFAULTS.tone);
  out.glow = typeof source.glow === "boolean" ? source.glow : SHADE_DEFAULTS.glow;
  out.thickest = Math.max(out.thickest, out.thinnest + LITHOPHANE_MIN_RANGE);
  // Without any photo the sample picture is shown, as on a new lithophane.
  out.photos = Object.freeze((list.length ? list : [null]).map(normalizeShadePhoto));
  Object.freeze(out);
  normalized.add(out);
  return out;
}

const keys = new WeakMap<object, string>();
/** A short text that is the same for the same photos and settings, for the keys of caches; "" for none. */
export function shadePhotosKey(input: unknown): string {
  const settings = normalizeShadePhotos(input);
  if (!settings) return "";
  const known = keys.get(settings);
  if (known) return known;
  const photos = settings.photos.map((entry) => SHADE_PHOTO_KEYS.map((key) => (key === "photo" ? lithophanePhotoKey(entry.photo) : String(entry[key]))).join(","));
  const key = `${SHADE_KEYS.map((name) => (name === "photos" ? photos.join(";") : String(settings[name]))).join("|")}`;
  keys.set(settings, key);
  return key;
}

const unlit = new WeakMap<ShadePhotos, ShadePhotos>();
/** The settings the body is built from: whether the view shows it lit makes no other body. */
export function shadePhotosForBuild(input: unknown): ShadePhotos | null {
  const settings = normalizeShadePhotos(input);
  if (!settings || settings.glow) return settings;
  let known = unlit.get(settings);
  if (!known) unlit.set(settings, (known = normalizeShadePhotos({ ...settings, glow: true })!));
  return known;
}

/** The settings with the photos named by their size alone, for a report. */
export function shadePhotosWithoutData(input: unknown) {
  const settings = normalizeShadePhotos(input);
  return settings && { ...settings, photos: settings.photos.map(({ photo, ...rest }) => ({ photo: photo ? { width: photo.width, height: photo.height } : null, ...rest })) };
}

/** Why a shade with these settings shows no photos, or null when it can. */
export type ShadeBlocker = "lamp" | "body" | "facets" | "cutout";
export function shadePhotosBlocker(vase: Pick<VaseSettings, "lamp" | "body" | "effect" | "cutout">): ShadeBlocker | null {
  if (vase.lamp === "keine") return "lamp";
  if (vase.body !== "hohl") return "body";
  if (vase.effect === "lowpoly") return "facets";
  if (vase.cutout !== "keine") return "cutout";
  return null;
}

/** The plain rim a picture keeps from the holder and from the open edge, and the least wall between two pictures, mm. */
const LEAST_RIM = 3;
const LEAST_GAP = 2;
/** The least a picture may measure on the wall. */
const LEAST_PICTURE = 8;
/** How many points the wall's grid may have, by the vase's detail: as many as a fine pattern of its own. */
const MAX_POINTS: Record<string, number> = { entwurf: 40_000, standard: 200_000, fein: 420_000 };
const HEIGHT_STEPS = 512;

/** The heights whose outline is gone round for a cross-section that changes up the shade; between them it is read. */
const OUTLINE_STEPS = 256;

/** How far the shade's outline reaches across at its widest, as the core builds it: in x, and in y towards the front. */
function outlineBox({ shape, lamp }: VaseLayout) {
  let minX = 0, maxX = 0, minY = 0, maxY = 0;
  for (let k = 0; k <= 48; k += 1) {
    const z = (shape.H * k) / 48;
    // Of a shade for the wall only the front half is there.
    for (let j = lamp === "wand" ? 180 : 0; j <= 360; j += 1) {
      const theta = (Math.PI * j) / 180, radius = shape.outerAt(theta, z), x = radius * Math.cos(theta), y = radius * Math.sin(theta);
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
      minY = Math.min(minY, y);
      maxY = Math.max(maxY, y);
    }
  }
  return { x: Math.max(1e-6, maxX - minX), y: Math.max(1e-6, maxY - minY) };
}

/**
 * How much wider the shade stands in its frame than the core builds it. A frame takes the widest measure across, and a
 * triangle, or a square that is twisted, is less than its diameter across: the editor makes it that much larger.
 */
function frameScale(layout: VaseLayout): number {
  const { p } = layout.shape;
  if (p.section === "kreis" && p.section2 === "keiner") return 1;
  const box = outlineBox(layout);
  return p.diameter / Math.max(box.x, box.y);
}

/** From here on a frame counts as stretched: a pattern that stands out moves the box by a percent or so. */
const STRETCHED = 0.03;

/**
 * By how much a frame stretches the photos in the wall, round it (in front) and up: a shade pulled to one side, or larger
 * than the core builds one, takes its photos and the thickness of its wall along. Null where they are true.
 */
export function shadeStretch(layout: VaseLayout, frame: { width: number; depth: number; height: number }): { across: number; up: number } | null {
  const { p, H } = layout.shape, box = outlineBox(layout), scale = p.diameter / Math.max(box.x, box.y);
  const across = frame.width / box.x / scale, back = frame.depth / box.y / scale, up = frame.height / (H + (p.legMode === "angeformt" ? p.legHeight : 0));
  return [across, back, up].some((share) => Math.abs(share - 1) > STRETCHED) ? { across, up } : null;
}

/** The wall of a shade measured along itself, in the millimetres it has in its frame. */
type Measured = {
  /** How much wider than the core builds it (frameScale). */
  scale: number;
  /** How far up the wall a height is, along the wall. */
  up: (z: number) => number;
  /** The height that lies so far up the wall. */
  heightAt: (length: number) => number;
  /** How long the wall is from the angle 0 to this one at a height; goes on past a full turn. */
  along: (theta: number, z: number) => number;
};

function measuredWall(layout: VaseLayout): Measured {
  const { shape } = layout, { p, H } = shape, scale = frameScale(layout);
  const R = (z: number) => shape.R(z) * scale;
  const waves = p.section === "welle" || p.section2 === "welle";
  const round = p.section === "kreis" && p.section2 === "keiner";
  // The same cross-section at every height, only larger and turned: one table does for all of them.
  const steady = p.section2 === "keiner" && p.sectionZoneFrom <= 0 && p.sectionZoneTo >= 100;
  const steps = steady ? 4096 : 1024, turn = 2 * Math.PI;
  const table = (z: number, from: number) => {
    // Lengths for a radius of 1, from the angle the cross-section is turned to.
    const radius = shape.R(z), sums = new Float64Array(steps + 1);
    let mean = 0;
    const at = (k: number) => shape.outerAt(from + (turn * k) / steps, z) / radius;
    let before = at(0);
    for (let k = 1; k <= steps; k += 1) {
      const next = at(k);
      mean += next / steps;
      sums[k] = sums[k - 1] + Math.sqrt(Math.max(0, before * before + next * next - 2 * before * next * Math.cos(turn / steps)));
      before = next;
    }
    // Round folds a picture is laid as if they were not there: followed into every fold it would look squeezed.
    if (waves) for (let k = 0; k <= steps; k += 1) sums[k] = (mean * turn * k) / steps;
    return sums;
  };
  const read = (sums: Float64Array, theta: number) => {
    const turns = Math.floor(theta / turn), place = (theta / turn - turns) * steps, k = Math.min(steps - 1, Math.floor(place));
    return turns * sums[steps] + sums[k] + (sums[k + 1] - sums[k]) * (place - k);
  };
  const middle = H / 2, once = round ? null : steady ? table(middle, shape.turnedAt(middle)) : null;
  const tables = new Map<number, Float64Array>();
  const tableAt = (step: number) => {
    let known = tables.get(step);
    if (!known) tables.set(step, (known = table((H * step) / OUTLINE_STEPS, 0)));
    return known;
  };
  const along = (theta: number, z: number) => {
    const radius = R(z);
    if (round) return radius * theta;
    if (once) return radius * read(once, theta - shape.turnedAt(z));
    const place = Math.min(OUTLINE_STEPS, Math.max(0, (z / H) * OUTLINE_STEPS)), step = Math.min(OUTLINE_STEPS - 1, Math.floor(place));
    const below = read(tableAt(step), theta), above = place > step ? read(tableAt(step + 1), theta) : below;
    return radius * (below + (above - below) * (place - step));
  };
  const lengths = new Float64Array(HEIGHT_STEPS + 1);
  const mean = (z: number) => R(z) * shape.section.mean;
  for (let k = 1; k <= HEIGHT_STEPS; k += 1) {
    const z0 = (H * (k - 1)) / HEIGHT_STEPS, z1 = (H * k) / HEIGHT_STEPS;
    lengths[k] = lengths[k - 1] + Math.hypot(z1 - z0, mean(z1) - mean(z0));
  }
  return {
    scale,
    along,
    up: (z) => {
      const place = Math.min(HEIGHT_STEPS, Math.max(0, (z / H) * HEIGHT_STEPS)), k = Math.min(HEIGHT_STEPS - 1, Math.floor(place));
      return lengths[k] + (lengths[k + 1] - lengths[k]) * (place - k);
    },
    heightAt: (length) => {
      let low = 0, high = HEIGHT_STEPS;
      while (high - low > 1) {
        const k = (low + high) >> 1;
        if (lengths[k] <= length) low = k;
        else high = k;
      }
      const span = lengths[high] - lengths[low];
      return (H * (low + (span > 0 ? Math.min(1, Math.max(0, (length - lengths[low]) / span)) : 0))) / HEIGHT_STEPS;
    },
  };
}

/** Where the photos lie on the wall, all lengths measured along it. */
export type ShadePlaces = {
  settings: ShadePhotos;
  /** The angle of the first photo's middle line and from one to the next. */
  first: number;
  sector: number;
  /** How many places that makes all the way round: on a shade for the wall as many again on the half that is cut away. */
  places: number;
  /** How much wider the shade stands in its frame than the core builds it. */
  scale: number;
  /** How large the picture is: a frame as built, or round the shade its widest place. */
  width: number;
  height: number;
  /** Frames: whether they are smaller than asked, for want of room. */
  smaller: boolean;
  /** The way round the shade at its widest beside the photos, mm. */
  widest: number;
  /** How far apart the wall's points are for the photos: as asked with `detail`, or farther where they would be too many. */
  pitch: number;
  /** From which height to which, and the picture's lower edge along the wall. */
  low: number;
  high: number;
  lowUp: number;
  /** Whether the photos stand on their heads here: a hanging shade is printed the other way up. */
  upsideDown: boolean;
};

/** Where the photos of a shade go; null where it can show none. `layout` is what the vase's core says of its bottom and wall. */
export function shadePlaces(layout: VaseLayout, wall = measuredWall(layout)): ShadePlaces | null {
  const { shape } = layout, { p, H } = shape;
  const settings = normalizeShadePhotos(p.photoWall);
  if (!settings || shadePhotosBlocker(p) || layout.reinforce || layout.teapot) return null;
  const { count, layout: kind } = settings;
  // Of a shade for the wall only the front half is there: the photos share that, and lie behind it once more.
  const half = layout.lamp === "wand", places = half ? 2 * count : count, sector = (2 * Math.PI) / places;
  // The front of the vase is towards -y. On a shade with sides the first photo takes the middle of the side nearest to it.
  let first = -Math.PI / 2;
  if (p.section === "vieleck" && p.section2 === "keiner") {
    const side = (2 * Math.PI) / p.polySides, middle = shape.turnedAt(H / 2) + side / 2;
    first = middle + Math.round((first - middle) / side) * side;
  }
  if (half) first += (sector * (1 - count)) / 2;
  first += (settings.around * Math.PI) / 180;
  // From a dark border, and from the smooth inside of a relief that lies outside, the wall takes as much room to its own
  // thickness as it is thicker (45 degrees). It is back to it before the holder's openings and the open edge begin.
  const back = settings.border > 0 || settings.side === "outside" ? Math.max(0, settings.thickest - p.wall) : 0;
  const rim = Math.max(kind === "around" ? settings.rim : LEAST_RIM, back);
  const from = wall.up(Math.max(layout.foot + layout.floor, layout.notchZone?.z1 ?? 0)) + rim, to = wall.up(H) - rim;
  const room = to - from;
  if (room < LEAST_PICTURE) return null;
  /** The shortest and the longest way from a photo's middle line to the next one's border, over a stretch of the wall. */
  const reach = (low: number, high: number) => {
    let least = Infinity, most = 0;
    for (let i = 0; i <= 16; i += 1) {
      const z = wall.heightAt(low + ((high - low) * i) / 16);
      for (let k = 0; k < count; k += 1) {
        const middle = first + k * sector, at = wall.along(middle, z);
        for (const side of [at - wall.along(middle - sector / 2, z), wall.along(middle + sector / 2, z) - at]) {
          least = Math.min(least, side);
          most = Math.max(most, side);
        }
      }
    }
    return { least, most };
  };
  let width: number, height: number, lowUp: number, smaller = false;
  if (kind === "around") {
    width = 2 * reach(from, to).most - settings.gap;
    height = room;
    lowUp = from;
    if (2 * reach(from, to).least - settings.gap < LEAST_PICTURE) return null;
  } else {
    const place = (share: number) => from + ((room - settings.height * share) * (settings.position + 100)) / 200;
    // The back plate of a shade for the wall is an edge as the open one is.
    const apart = half ? Math.max(LEAST_GAP, 2 * rim) : LEAST_GAP;
    const fits = (share: number) => 2 * reach(place(share), place(share) + settings.height * share).least - apart >= settings.width * share;
    // The largest that fits: made smaller, a frame also reaches less far to where the shade is narrower.
    let share = Math.min(1, room / settings.height);
    if (!fits(share)) {
      let low = 0;
      for (let step = 0; step < 10; step += 1) {
        const middle = (low + share) / 2;
        if (fits(middle)) low = middle;
        else share = middle;
      }
      share = low;
    }
    width = settings.width * share;
    height = settings.height * share;
    lowUp = place(share);
    smaller = share < 1 - 1e-6;
    if (Math.min(width, height) < LEAST_PICTURE) return null;
  }
  const low = wall.heightAt(lowUp), high = wall.heightAt(lowUp + height);
  let widest = 0;
  for (let k = 0; k <= 32; k += 1) {
    const z = low + ((high - low) * k) / 32;
    widest = Math.max(widest, wall.along(2 * Math.PI, z) - wall.along(0, z));
  }
  const pitch = Math.max(settings.detail, Math.sqrt((widest * height) / (MAX_POINTS[p.quality] ?? MAX_POINTS.standard)));
  return { settings, first, sector, places, scale: wall.scale, width, height, smaller, widest, pitch, low, high, lowUp, upsideDown: layout.lamp === "haengend" };
}

/** A photo as the flat plate it would be, in the size it has on the wall: the lithophane's own work does the rest. */
export function shadePlate(settings: ShadePhotos, photo: ShadePhoto, size: { width: number; height: number }, detail = settings.detail) {
  const { thinnest, thickest, tone, translucency } = settings;
  // No plate is longer than this; one that is keeps its proportions.
  const scale = Math.min(1, LITHOPHANE_MAX_SIZE / Math.max(size.width, size.height));
  return {
    width: size.width * scale,
    height: size.height * scale,
    lithophane: { ...photo, form: "flat", fit: "fill", border: 0, relief: "front", thinnest, thickest, tone, translucency, detail } satisfies LithophaneSettings,
  };
}

/** What the wall is at one spot. */
export type ShadeSpot = {
  /** How thick the wall is, straight through it, as the core has to build it (see frameScale). */
  wall: number;
  /** The same as it is in the shade's frame, which the light has to go through. */
  thickness: number;
  /** How far in the smooth inside lies when the relief is outside: as deep as the darkest spot all over a photo. */
  room: number;
  /** 1 on a photo, 0 where the wall is its own again: how far a photo takes the vase's own pattern away. */
  cover: number;
};

export type ShadeField = ShadePlaces & {
  /**
   * The grid the photos need: columns round the whole shade, and the way between two rows. By fours, so a round shade
   * has a point at its widest on every side and stays as wide as it is set.
   */
  columns: number;
  step: number;
  /** From which height to which the wall is not its own. */
  from: number;
  to: number;
  /** The wall at an angle and a height. The object is used again at the next call. */
  at: (theta: number, z: number) => ShadeSpot;
};

/** How far past a photo the vase's own pattern stays away, and over how much it comes back. */
const COVER_CLEAR = 1.5;
const COVER_FADE = 3;

/** The photos as a wall: how thick it is at every spot. Null where the shade can show none. */
export function shadeField(layout: VaseLayout): ShadeField | null {
  const measured = measuredWall(layout);
  const places = shadePlaces(layout, measured);
  if (!places) return null;
  const { settings, first, sector, width, height, lowUp, upsideDown, widest, pitch, scale } = places;
  const { shape } = layout, { p, H } = shape;
  const { count, gap, border, thickest, photos } = settings;
  const around = settings.layout === "around";
  const plates: LithophaneThickness[] = photos.slice(0, count).map((photo) => lithophaneThickness(shadePlate(settings, photo, { width, height }, Math.min(LITHOPHANE_LIMITS.detail[1], pitch))));
  /** The photo's thickness at a place on its picture: `x` and `y` in mm from its middle, y up, as it is seen lit and hung. */
  const photoAt = ({ values, across, up }: LithophaneThickness, x: number, y: number) => {
    const u = Math.min(across - 1, Math.max(0, (x / width + 0.5) * (across - 1))), v = Math.min(up - 1, Math.max(0, (y / height + 0.5) * (up - 1)));
    const i = Math.min(across - 2, Math.floor(u)), j = Math.min(up - 2, Math.floor(v)), fx = u - i, fy = v - j, row = j * across + i;
    const low = values[row] + (values[row + 1] - values[row]) * fx, high = values[row + across] + (values[row + across + 1] - values[row + across]) * fx;
    return low + (high - low) * fy;
  };
  // By how much thinner the core has to build a wall for it to be as thick as asked in its frame, at the lean it has there.
  const leanStep = H / 1000;
  const thinner = (z: number) => {
    if (Math.abs(scale - 1) < 1e-9) return 1;
    const lean = (shape.R(Math.min(H, z + leanStep)) - shape.R(Math.max(0, z - leanStep))) / (Math.min(H, z + leanStep) - Math.max(0, z - leanStep));
    return Math.sqrt((1 / (scale * scale) + lean * lean) / (1 + lean * lean));
  };
  const deepest = Math.max(thickest, p.wall * scale);
  // By then the wall has its own thickness again; only then the pattern comes back.
  const clearBy = Math.max(COVER_CLEAR, deepest - p.wall), fade = clearBy + COVER_FADE;
  const spot: ShadeSpot = { wall: 0, thickness: 0, room: 0, cover: 0 };
  const middles = new Float64Array(places.places), lefts = new Float64Array(places.places), rights = new Float64Array(places.places);
  let rowZ = NaN, rowUp = 0, thin = 1;
  const from = measured.heightAt(lowUp - fade), to = measured.heightAt(lowUp + height + fade);
  const at = (theta: number, z: number) => {
    if (z !== rowZ) {
      rowZ = z;
      thin = thinner(z);
      rowUp = measured.up(z) - lowUp - height / 2;
      if (z >= from && z <= to) for (let k = 0; k < places.places; k += 1) {
        const middle = first + k * sector;
        middles[k] = measured.along(middle, z);
        lefts[k] = around ? middles[k] - measured.along(middle - sector / 2, z) - gap / 2 : width / 2;
        rights[k] = around ? measured.along(middle + sector / 2, z) - middles[k] - gap / 2 : width / 2;
      }
    }
    if (z < from || z > to) {
      spot.wall = spot.room = p.wall;
      spot.thickness = p.wall / thin;
      spot.cover = 0;
      return spot;
    }
    // The wall's own thickness here. A border is as thick as the darkest spot; without one a photo starts from the wall itself.
    const plain = p.wall / thin, edge = border > 0 ? thickest : plain;
    const turns = Math.round((theta - first) / sector), k = ((turns % places.places) + places.places) % places.places;
    // The same angle, less the whole turns it is away from the photo's own middle line.
    const x = measured.along(theta - (turns - k) * sector, z) - middles[k];
    // How far inside the picture's edge this is; outside it is less than 0.
    const inside = Math.min(x < 0 ? lefts[k] + x : rights[k] - x, height / 2 - Math.abs(rowUp));
    const past = Math.abs(inside - border);
    let thickness: number;
    if (inside >= border) {
      const own = photoAt(plates[(k % count) % plates.length], upsideDown ? -x : x, upsideDown ? -rowUp : rowUp);
      // From the border to the photo and from the border to the wall at 45 degrees at most: nothing hangs over.
      thickness = Math.min(edge + past, Math.max(edge - past, own));
    } else if (inside >= 0) thickness = edge;
    else thickness = Math.min(edge - inside, Math.max(edge + inside, plain));
    spot.thickness = thickness;
    spot.wall = thickness * thin;
    spot.room = (inside >= 0 ? deepest : Math.max(plain, deepest + inside)) * thin;
    const clear = Math.min(1, Math.max(0, 1 + (inside + clearBy) / COVER_FADE));
    spot.cover = clear * clear * (3 - 2 * clear);
    return spot;
  };
  return { ...places, columns: 4 * Math.ceil(widest / pitch / 4), step: pitch * Math.min(1, (places.high - places.low) / height), from, to: Math.min(H, to), at };
}

/** The shade as it looks lit, as a picture laid round it: `width` steps round from the angle 0, `height` up from the bottom. */
export type ShadeLight = { width: number; height: number; values: Uint8Array<ArrayBuffer>; /** How high the body is that it is laid round, without legs under it. */ tall: number };

/** The bottom with the socket's holder, seen from outside: hardly any light comes through it. */
const HOLDER_LIGHT = 0.12;

/** `patterned` gives the wall's thickness where the shade has a pattern of its own beside the photos. */
export function shadeLight(field: ShadeField, layout: VaseLayout, draft = false, patterned: ((theta: number, z: number) => number) | null = null): ShadeLight {
  const { H } = layout.shape, { settings } = field;
  const width = draft ? 512 : Math.min(2048, Math.max(512, field.columns)), height = draft ? 256 : Math.min(1024, Math.max(256, Math.ceil(H / field.step)));
  const values = new Uint8Array(width * height), floor = layout.foot + layout.floor;
  // A light for each thickness, worked out once.
  const thickest = Math.max(settings.thickest, layout.shape.p.wall * field.scale), lights = Float32Array.from({ length: 1025 }, (_, k) => lithophaneLight((thickest * k) / 1024, settings));
  for (let j = 0; j < height; j += 1) {
    const z = ((j + 0.5) * H) / height;
    for (let i = 0; i < width; i += 1) {
      const theta = (2 * Math.PI * (i + 0.5)) / width;
      const spot = field.at(theta, z), thickness = patterned && spot.cover < 1 ? (patterned(theta, z) * spot.thickness) / spot.wall : spot.thickness;
      const light = z < floor ? HOLDER_LIGHT : thickness > thickest ? lithophaneLight(thickness, settings) : lights[Math.max(0, Math.round((thickness / thickest) * 1024))];
      values[j * width + i] = Math.round(255 * light);
    }
  }
  return { width, height, values, tall: H };
}

/** The settings a shade starts with once it gets photos: three places round it, or one on a shade for the wall. */
export function firstShadePhotos(lamp: string, input: Record<string, unknown>): ShadePhotos {
  return normalizeShadePhotos({ ...(lamp === "wand" ? { count: 1 } : {}), ...input })!;
}

/** The proportions a photo has as it is seen, wide over high. */
export function shadePhotoProportions({ photo, turn }: Pick<ShadePhoto, "photo" | "turn">): number {
  const { width, height }: Pick<LithophanePhoto, "width" | "height"> = photo ?? lithophaneSamplePhoto();
  return turn % 180 === 0 ? width / height : height / width;
}

const inLimits = (key: ShadeNumberKey, value: number) => Math.min(SHADE_LIMITS[key][1], Math.max(SHADE_LIMITS[key][0], value));
const tidy = (value: number) => Math.round(value * 10) / 10;

/** The settings with frames as large as fits well on this shade, in the first photo's proportions. */
export function shadePhotosFitted(layout: VaseLayout, settings: ShadePhotos, share = 0.8): ShadePhotos {
  const measured = measuredWall(layout);
  const room = measured.up(layout.shape.H) - measured.up(Math.max(layout.foot + layout.floor, layout.notchZone?.z1 ?? 0));
  const proportions = shadePhotoProportions(settings.photos[0]);
  const height = inLimits("height", tidy(Math.max(20, room * share))), asked = normalizeShadePhotos({ ...settings, layout: "frames", height, width: inLimits("width", height * proportions) })!;
  const places = shadePlaces({ ...layout, shape: { ...layout.shape, p: { ...layout.shape.p, photoWall: asked } } }, measured);
  // Half a step smaller than what just fits, so it is not said to be too large.
  const scale = places?.smaller ? 0.98 : 1;
  return places ? normalizeShadePhotos({ ...settings, width: inLimits("width", tidy(places.width * scale)), height: inLimits("height", tidy(places.height * scale)) })! : asked;
}
