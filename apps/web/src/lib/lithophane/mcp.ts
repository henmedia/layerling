import { base64Bytes, normalizeLithophanePhoto, LITHOPHANE_PHOTO_SIZE, type LithophanePhoto } from "@/lib/lithophane/photo";
import {
  LITHOPHANE_FITS,
  LITHOPHANE_FORMS,
  LITHOPHANE_KEYS,
  LITHOPHANE_LIMITS,
  LITHOPHANE_RELIEFS,
  LITHOPHANE_TONES,
  LITHOPHANE_TURNS,
  lithophaneLayout,
  normalizeLithophaneSettings,
  type LithophaneSettings,
} from "@/lib/lithophane/settings";
import { LITHOPHANE_STAND_FORMS, LITHOPHANE_STAND_KEYS, LITHOPHANE_STAND_LIGHTS, LITHOPHANE_STAND_LIMITS, lithophaneStandPlan, normalizeLithophaneStandSettings, type LithophaneStandSettings } from "@/lib/lithophane/stand";
import {
  firstShadePhotos,
  normalizeShadePhotos,
  SHADE_DEFAULTS,
  SHADE_KEYS,
  SHADE_LAYOUTS,
  SHADE_LIMITS,
  SHADE_MAX_PHOTOS,
  SHADE_PHOTO_KEYS,
  SHADE_SIDES,
  shadePhotosBlocker,
  shadePhotosFitted,
  shadePlaces,
  shadeStretch,
  type ShadePhotos,
} from "@/lib/lithophane/shade";
import { floorLayout, type VaseLayout, type VaseSettings } from "@/lib/vase/vase-geometry.mjs";
import type { WorkplaneShape } from "@/types/layerling";

/**
 * A lithophane and its stand over the AI bridge (Discussion #2976): what a request may hold, checked before anything is
 * built, so a wrong name or value is an error and not quietly something else, and what the scene reports back.
 */

/** An object, or its JSON text, as some clients send it. */
function objectOf(value: unknown, name: string): Record<string, unknown> {
  let parsed = value;
  if (typeof value === "string") {
    try {
      parsed = JSON.parse(value);
    } catch {
      parsed = null;
    }
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error(`${name} must be an object of its settings, or its JSON text`);
  return parsed as Record<string, unknown>;
}

function check(
  given: Record<string, unknown>,
  name: string,
  known: { keys: readonly string[]; choices: Record<string, readonly unknown[]>; switches: readonly string[]; limits: Record<string, readonly [number, number, number]>; whole?: readonly string[] },
) {
  for (const [key, value] of Object.entries(given)) {
    if (!known.keys.includes(key)) throw new Error(`${name}.${key} is not a setting: there are ${known.keys.join(", ")}`);
    if (key in known.choices && !known.choices[key].includes(value)) throw new Error(`${name}.${key} must be one of ${known.choices[key].join(", ")}`);
    if (known.switches.includes(key) && typeof value !== "boolean") throw new Error(`${name}.${key} must be true or false`);
    if (key in known.limits) {
      const [min, max] = known.limits[key];
      if (typeof value !== "number" || !Number.isFinite(value) || value < min || value > max) throw new Error(`${name}.${key} must be a number from ${min} to ${max}`);
      if (known.whole?.includes(key) && !Number.isInteger(value)) throw new Error(`${name}.${key} must be a whole number`);
    }
  }
}

const PHOTO_FORMS = `photo must be { file } with a JPG, PNG or WebP file as Base64, or { width, height, data } with whole numbers from 2 to ${LITHOPHANE_PHOTO_SIZE} and width × height grey values (0 to 255, a row at a time from the top) as Base64, or null for the sample picture`;
/** The largest picture file taken, as Base64 text: 24 MB of file. */
const MAX_FILE_CHARS = 32 * 1024 * 1024;

function fileBytes(text: string): Uint8Array<ArrayBuffer> | null {
  // As a data address too, with its beginning taken off, and with line breaks.
  const plain = text.replace(/^data:[^,]*,/, "").replace(/\s+/g, "");
  const padding = plain.endsWith("==") ? 2 : plain.endsWith("=") ? 1 : 0;
  const count = Math.floor(((plain.length - padding) * 3) / 4);
  return count > 0 ? (base64Bytes(plain, count) as Uint8Array<ArrayBuffer> | null) : null;
}

/**
 * The settings of a request. `current` are those of the lithophane it changes: a photo sent back as the scene reports it,
 * by its size alone, keeps the one there is. `read` turns a picture file into a photo (it needs the browser).
 */
export async function lithophaneFromRequest(value: unknown, current: LithophaneSettings | undefined, read: (file: File) => Promise<LithophanePhoto>): Promise<LithophaneSettings> {
  const given = { ...objectOf(value, "lithophane") };
  check(given, "lithophane", {
    keys: LITHOPHANE_KEYS,
    choices: { form: LITHOPHANE_FORMS, fit: LITHOPHANE_FITS, tone: LITHOPHANE_TONES, relief: LITHOPHANE_RELIEFS, turn: LITHOPHANE_TURNS },
    switches: ["mirror", "autoLevels", "invert", "glow"],
    limits: LITHOPHANE_LIMITS,
    whole: ["count"],
  });
  const now = normalizeLithophaneSettings(current);
  const thinnest = (given.thinnest ?? now.thinnest) as number;
  if ((given.thinnest !== undefined || given.thickest !== undefined) && ((given.thickest ?? now.thickest) as number) <= thinnest) throw new Error("lithophane.thickest must be more than thinnest");
  if (given.borderThickness !== undefined && (given.borderThickness as number) < thinnest) throw new Error("lithophane.borderThickness must not be less than thinnest");
  if (given.photo === undefined || given.photo === null) return given as LithophaneSettings;
  given.photo = await photoFromRequest(given.photo, current?.photo ? [current.photo] : [], read);
  return given as LithophaneSettings;
}

/** One photo of a request: a file, grey values, or the size alone of one of the photos there `had` been, which stays. */
async function photoFromRequest(value: unknown, had: readonly LithophanePhoto[], read: (file: File) => Promise<LithophanePhoto>): Promise<LithophanePhoto> {
  if (!value || typeof value !== "object") throw new Error(PHOTO_FORMS);
  const photo = value as { file?: unknown; width?: unknown; height?: unknown; data?: unknown };
  if (photo.file !== undefined) {
    const bytes = typeof photo.file === "string" && photo.file.length <= MAX_FILE_CHARS ? fileBytes(photo.file) : null;
    if (!bytes) throw new Error(PHOTO_FORMS);
    try {
      return await read(new File([bytes], "photo"));
    } catch {
      throw new Error("The photo's file could not be read: a JPG, PNG or WebP picture is needed");
    }
  }
  const own = photo.data === undefined ? had.find((entry) => entry.width === photo.width && entry.height === photo.height) : normalizeLithophanePhoto(photo);
  if (!own) throw new Error(PHOTO_FORMS);
  return own;
}

/**
 * The photos of a lampshade from a request (the vase's setting photoWall): laid over the ones the shade has, null takes
 * them off. The list of photos is taken as a whole, a photo in it named by its size alone stays the one it was; the
 * photo in the same place first, for two may be of one size.
 */
export async function shadePhotosFromRequest(value: unknown, current: unknown, read: (file: File) => Promise<LithophanePhoto>): Promise<ShadePhotos | null> {
  if (value === null) return null;
  const given = { ...objectOf(value, "vase.photoWall") }, had = normalizeShadePhotos(current);
  check(given, "vase.photoWall", {
    keys: SHADE_KEYS,
    choices: { layout: SHADE_LAYOUTS, side: SHADE_SIDES, tone: LITHOPHANE_TONES },
    switches: ["glow"],
    limits: SHADE_LIMITS,
    whole: ["count"],
  });
  const thinnest = (given.thinnest ?? had?.thinnest ?? SHADE_DEFAULTS.thinnest) as number;
  if ((given.thinnest !== undefined || given.thickest !== undefined) && ((given.thickest ?? had?.thickest ?? SHADE_DEFAULTS.thickest) as number) <= thinnest) throw new Error("vase.photoWall.thickest must be more than thinnest");
  if (given.photos !== undefined) {
    if (!Array.isArray(given.photos) || given.photos.length < 1 || given.photos.length > SHADE_MAX_PHOTOS) throw new Error(`vase.photoWall.photos must be a list of 1 to ${SHADE_MAX_PHOTOS} photos`);
    const photos: Record<string, unknown>[] = [];
    for (const [index, entry] of given.photos.entries()) {
      const name = `vase.photoWall.photos[${index}]`, one = { ...objectOf(entry, name) };
      check(one, name, { keys: SHADE_PHOTO_KEYS, choices: { turn: LITHOPHANE_TURNS }, switches: ["mirror", "autoLevels", "invert"], limits: LITHOPHANE_LIMITS });
      if (one.photo !== undefined && one.photo !== null) {
        const known = [had?.photos[index]?.photo, ...(had?.photos.map(({ photo }) => photo) ?? [])].filter((photo): photo is LithophanePhoto => Boolean(photo));
        one.photo = await photoFromRequest(one.photo, known, read);
      }
      // Left out, the photo in this place stays; only null asks for the sample picture.
      else if (one.photo === undefined && had?.photos[index]) one.photo = had.photos[index].photo;
      photos.push(one);
    }
    given.photos = photos;
  }
  return normalizeShadePhotos({ ...had, ...given });
}

/**
 * The first photos on a shade as a request gave them (`given`; `photoWall` is what became of it): a place for each unless
 * their number is given, and as large as fits well unless a size is.
 */
export function firstShadePhotosFitted(layout: VaseLayout, photoWall: ShadePhotos, given: unknown): ShadePhotos {
  const asked = objectOf(given, "vase.photoWall"), first = firstShadePhotos(layout.lamp, {});
  const started = asked.count === undefined ? normalizeShadePhotos({ ...photoWall, count: Math.max(first.count, photoWall.photos.length) })! : photoWall;
  return asked.width !== undefined || asked.height !== undefined ? started : shadePhotosFitted(layout, started);
}

/**
 * What the scene reports of a lampshade's photos beside their settings: how large the pictures are, in front where the
 * frame stretches them, or why there are none. `vase` are the settings in that frame.
 */
export function mcpShadePhotosReport(vase: VaseSettings, frame?: { width: number; depth: number; height: number }): Record<string, string | number | boolean> {
  if (!vase.photoWall) return {};
  const hidden = shadePhotosBlocker(vase);
  if (hidden) return { vasePhotosHidden: hidden };
  const layout = floorLayout(vase), places = shadePlaces(layout), stretch = frame && shadeStretch(layout, frame);
  return places ? { vasePhotoWidth: Math.round(places.width * (stretch?.across ?? 1) * 10) / 10, vasePhotoHeight: Math.round(places.height * (stretch?.up ?? 1) * 10) / 10, ...(stretch ? { vasePhotosStretched: true } : {}), ...(places.smaller ? { vasePhotosSmallerThanAsked: true } : {}) } : { vasePhotosHidden: "room" };
}

/** The settings of a request for a stand. */
export function lithophaneStandFromRequest(value: unknown): LithophaneStandSettings {
  const given = objectOf(value, "lithophaneStand");
  check(given, "lithophaneStand", {
    keys: LITHOPHANE_STAND_KEYS,
    choices: { form: LITHOPHANE_STAND_FORMS, light: LITHOPHANE_STAND_LIGHTS },
    switches: [],
    limits: LITHOPHANE_STAND_LIMITS,
  });
  return given as LithophaneStandSettings;
}

/**
 * What the scene reports of a lithophane or its stand: every setting as built, so that sent back as it is it gives the
 * same body, the photo by its size alone, and beside them the measures that follow.
 */
export function mcpLithophaneReport(shape: WorkplaneShape): Record<string, string | number | boolean> {
  if (shape.kind === "lithophaneStand") {
    const plan = lithophaneStandPlan(shape);
    return {
      lithophaneStand: JSON.stringify(normalizeLithophaneStandSettings(shape.lithophaneStand)),
      ...(plan.kind === "base" ? { lithophaneStandLampWidth: Math.round(plan.lamp * 100) / 100, ...(plan.noRoom ? { lithophaneStandLightNoRoom: true } : {}) } : {}),
    };
  }
  const layout = lithophaneLayout(shape);
  const { photo, ...rest } = layout.settings;
  return {
    lithophane: JSON.stringify({ photo: photo ? { width: photo.width, height: photo.height } : null, ...rest }),
    lithophanePictureWidth: Math.round(layout.pictureWidth * 100) / 100,
    lithophanePictureHeight: Math.round(layout.pictureHeight * 100) / 100,
    lithophanePointSpacing: Math.round(layout.pitch * 1000) / 1000,
  };
}
