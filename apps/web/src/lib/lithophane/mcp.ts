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
  const thinnest = (given.thinnest ?? normalizeLithophaneSettings(current).thinnest) as number;
  if (given.thickest !== undefined && (given.thickest as number) <= thinnest) throw new Error("lithophane.thickest must be more than thinnest");
  if (given.photo === undefined || given.photo === null) return given as LithophaneSettings;
  const photo = given.photo as { file?: unknown; width?: unknown; height?: unknown; data?: unknown };
  if (typeof photo !== "object") throw new Error(PHOTO_FORMS);
  if (photo.file !== undefined) {
    const bytes = typeof photo.file === "string" && photo.file.length <= MAX_FILE_CHARS ? fileBytes(photo.file) : null;
    if (!bytes) throw new Error(PHOTO_FORMS);
    try {
      given.photo = await read(new File([bytes], "photo"));
    } catch {
      throw new Error("The photo's file could not be read: a JPG, PNG or WebP picture is needed");
    }
    return given as LithophaneSettings;
  }
  if (photo.data === undefined) {
    const own = current?.photo;
    if (!own || own.width !== photo.width || own.height !== photo.height) throw new Error(PHOTO_FORMS);
    delete given.photo;
    return given as LithophaneSettings;
  }
  const own = normalizeLithophanePhoto(photo);
  if (!own) throw new Error(PHOTO_FORMS);
  given.photo = own;
  return given as LithophaneSettings;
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
