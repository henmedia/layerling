/**
 * The photo of a lithophane as the settings keep it: its size and its grey values (0 to 255, a row at a time from the
 * top) as Base64, in the form one's own image of a surface texture has. Grey, because light through one filament has no
 * colours, and whole, before cropping and turning, so all of that can be changed later. Pure, without a canvas: the
 * panel hands the pixels in (photoFromPixels).
 */

import { registerSessionCacheCleanup } from "@/lib/sessionCacheRelease";

export type LithophanePhoto = { width: number; height: number; data: string };

/** A photo has at most this many points on its longer side: 200 mm at 0.2 mm a point, finer than a nozzle prints. */
export const LITHOPHANE_PHOTO_SIZE = 1024;

const B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
const B64_VALUE = new Int16Array(128).fill(-1);
for (let i = 0; i < 64; i += 1) B64_VALUE[B64.charCodeAt(i)] = i;

export function bytesToBase64(bytes: Uint8Array): string {
  const parts: string[] = [];
  let part = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i], b = i + 1 < bytes.length ? bytes[i + 1] : 0, c = i + 2 < bytes.length ? bytes[i + 2] : 0;
    part += B64[a >> 2] + B64[((a & 3) << 4) | (b >> 4)];
    part += i + 1 < bytes.length ? B64[((b & 15) << 2) | (c >> 6)] : "=";
    part += i + 2 < bytes.length ? B64[c & 63] : "=";
    if (part.length > 8192) {
      parts.push(part);
      part = "";
    }
  }
  parts.push(part);
  return parts.join("");
}

/** Base64 as bytes, or null where it is not Base64 of exactly `count` bytes. */
export function base64Bytes(text: string, count: number): Uint8Array | null {
  const length = text.endsWith("==") ? text.length - 2 : text.endsWith("=") ? text.length - 1 : text.length;
  if (text.length % 4 !== 0 || Math.floor((length * 3) / 4) !== count) return null;
  const out = new Uint8Array(count);
  let to = 0;
  for (let i = 0; i < length; i += 4) {
    const a = B64_VALUE[text.charCodeAt(i)], b = B64_VALUE[text.charCodeAt(i + 1)];
    const c = i + 2 < length ? B64_VALUE[text.charCodeAt(i + 2)] : 0, d = i + 3 < length ? B64_VALUE[text.charCodeAt(i + 3)] : 0;
    // A character past the table is undefined, one outside the alphabet -1.
    if (!(a >= 0) || !(b >= 0) || !(c >= 0) || !(d >= 0)) return null;
    const bits = (a << 18) | (b << 12) | (c << 6) | d;
    if (to < count) out[to++] = (bits >> 16) & 255;
    if (to < count) out[to++] = (bits >> 8) & 255;
    if (to < count) out[to++] = bits & 255;
  }
  return out;
}

// A photo that has been looked through once is known by itself: the settings are completed over and over while the shape
// is worked on, and the grey values, up to a megabyte of text, are read only the first time.
const bytesOf = new WeakMap<object, Uint8Array>();
const keyOf = new WeakMap<object, string>();
/** What came out for an object that came in: a design opened again holds its photos as they were read, and is asked over and over. */
const seenBefore = new WeakMap<object, LithophanePhoto | null>();
/** The last few photos by their grey values: one that comes in anew (out of a saved design) is the one already known. */
const recent = new Map<string, LithophanePhoto>();
const RECENT_PHOTOS = 6;
registerSessionCacheCleanup(() => recent.clear());

/**
 * A photo as the settings may keep it: whole numbers from 2 to LITHOPHANE_PHOTO_SIZE and width x height grey values as
 * Base64. Anything else is null. A photo that passed is frozen and comes back as it is.
 */
export function normalizeLithophanePhoto(input: unknown): LithophanePhoto | null {
  if (!input || typeof input !== "object") return null;
  if (bytesOf.has(input)) return input as LithophanePhoto;
  const before = seenBefore.get(input);
  if (before !== undefined) return before;
  const photo = readPhoto(input);
  seenBefore.set(input, photo);
  return photo;
}

function readPhoto(input: object): LithophanePhoto | null {
  const { width, height, data } = input as { width?: unknown; height?: unknown; data?: unknown };
  if (typeof width !== "number" || typeof height !== "number" || typeof data !== "string") return null;
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 2 || height < 2 || width > LITHOPHANE_PHOTO_SIZE || height > LITHOPHANE_PHOTO_SIZE) return null;
  const known = recent.get(data);
  if (known && known.width === width && known.height === height) return known;
  const bytes = base64Bytes(data, width * height);
  if (!bytes) return null;
  return remember({ width, height, data }, bytes);
}

function remember(source: LithophanePhoto, bytes: Uint8Array): LithophanePhoto {
  const photo = Object.freeze({ ...source });
  bytesOf.set(photo, bytes);
  recent.set(photo.data, photo);
  if (recent.size > RECENT_PHOTOS) recent.delete(recent.keys().next().value as string);
  return photo;
}

/** The photo's grey values, or null for anything that is none. */
export function lithophanePhotoBytes(input: unknown): Uint8Array | null {
  const photo = normalizeLithophanePhoto(input);
  return photo ? bytesOf.get(photo) ?? null : null;
}

/** A short name for a photo that changes with any of its points (FNV-1a over its text), for the keys of caches; "" for none. */
export function lithophanePhotoKey(input: unknown): string {
  const photo = normalizeLithophanePhoto(input);
  if (!photo) return "";
  const known = keyOf.get(photo);
  if (known) return known;
  // Two of them, started apart: a single one gives the same name to two different photos too easily.
  let h = 2166136261, k = 5381;
  for (let i = 0; i < photo.data.length; i += 1) {
    const code = photo.data.charCodeAt(i);
    h = Math.imul(h ^ code, 16777619);
    k = (Math.imul(k, 33) + code) | 0;
  }
  const key = `${photo.width}x${photo.height}:${(h >>> 0).toString(36)}${(k >>> 0).toString(36)}`;
  keyOf.set(photo, key);
  return key;
}

/**
 * Pixels of a picture (RGBA, as a canvas gives them, already small enough) as a photo: grey by how bright the eye sees
 * each colour. See-through parts count as white, as they look on a page.
 */
export function photoFromPixels(rgba: ArrayLike<number>, width: number, height: number): LithophanePhoto | null {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 2 || height < 2 || width > LITHOPHANE_PHOTO_SIZE || height > LITHOPHANE_PHOTO_SIZE) return null;
  if (rgba.length < width * height * 4) return null;
  const bytes = new Uint8Array(width * height);
  for (let i = 0, from = 0; i < bytes.length; i += 1, from += 4) {
    const alpha = rgba[from + 3] / 255;
    bytes[i] = Math.round((0.299 * rgba[from] + 0.587 * rgba[from + 1] + 0.114 * rgba[from + 2]) * alpha + 255 * (1 - alpha));
  }
  return remember({ width, height, data: bytesToBase64(bytes) }, bytes);
}

/** The size a picture is made smaller to before it is kept: its proportions, the longer side LITHOPHANE_PHOTO_SIZE at most. */
export function lithophanePhotoFit(width: number, height: number): { width: number; height: number } {
  const scale = Math.min(1, LITHOPHANE_PHOTO_SIZE / Math.max(width, height));
  return { width: Math.max(2, Math.round(width * scale)), height: Math.max(2, Math.round(height * scale)) };
}

let sample: { width: number; height: number; bytes: Uint8Array } | null = null;

/** A smooth hash of a whole number, 0 to 1, always the same. */
const chance = (n: number) => {
  const x = Math.sin(n * 127.1 + 11.7) * 43758.5453;
  return x - Math.floor(x);
};
const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
/** The random heights of `hills`, drawn once. */
const HEIGHTS = Float32Array.from({ length: 1024 }, (_, n) => chance(n));
/** Soft random hills on a plane, 0 to 1: random heights on a grid with smooth ways between them. */
const hills = (x: number, y: number, seed: number) => {
  const x0 = Math.floor(x), y0 = Math.floor(y);
  let fx = x - x0, fy = y - y0;
  fx *= fx * (3 - 2 * fx);
  fy *= fy * (3 - 2 * fy);
  const n = Math.imul(x0, 57) + Math.imul(y0, 131) + seed * 17;
  const a = HEIGHTS[n & 1023], b = HEIGHTS[(n + 57) & 1023], c = HEIGHTS[(n + 131) & 1023], d = HEIGHTS[(n + 188) & 1023];
  return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy;
};
/** The same in several sizes laid over each other, 0 to 1: clouds, rock, a line of hills (y fixed). */
const rough = (x: number, y: number, seed: number, steps = 5) => {
  let sum = 0, size = 1, total = 0;
  for (let k = 0; k < steps; k += 1) {
    sum += size * hills(x * 2 ** k, y * 2 ** k, seed + k);
    total += size;
    size *= 0.52;
  }
  return sum / total;
};

/**
 * What a new lithophane shows until a photo is loaded: a mountain lake in the evening, drawn here in code (nobody's
 * picture). It has what a photo has, soft gradients, fine edges and the whole range from black to white, so it is a fair
 * example of what comes out.
 */
export function lithophaneSamplePhoto(): { width: number; height: number; bytes: Uint8Array } {
  if (sample) return sample;
  const width = 400, height = 300, bytes = new Uint8Array(width * height);
  const shore = 0.7, sunX = 0.64, sunY = 0.33, peakX = 0.3;
  const across = (values: (u: number) => number) => Float64Array.from({ length: width + 1 }, (_, x) => values(x / width));
  // The outlines of the ranges, worked out once for each column.
  const farLine = across((u) => 0.5 - 0.15 * (rough(u * 4, 0.5, 21) - 0.35));
  const peakLine = across((u) => 0.2 + 0.62 * Math.abs(u - peakX) ** 0.86 - 0.1 * (rough(u * 7, 2.5, 33) - 0.5));
  const nearLine = across((u) => 0.63 - 0.09 * (rough(u * 6, 4.5, 61) - 0.35));
  const firs = Array.from({ length: 26 }, (_, k) => {
    const left = k % 2 === 0, tall = (0.13 + 0.2 * chance(k + 110)) * (left ? 1 : 0.8);
    return { u: left ? chance(k + 70) * 0.23 - 0.02 : 1.02 - chance(k + 70) * 0.17, tall, tiers: 7 + 5 * chance(k + 150), tone: 0.04 + 0.05 * chance(k + 190) };
  });
  /** The scene above the water at (u, v), v down from the top. */
  const land = (u: number, v: number) => {
    const column = Math.min(width, Math.max(0, Math.round(u * width)));
    const base = shore + 0.012;
    for (const fir of firs) {
      const at = (v - base + fir.tall) / fir.tall;
      if (at <= 0 || v >= base) continue;
      // Branches in tiers: each tier runs out and draws in again.
      const tier = (at * fir.tiers) % 1;
      if (Math.abs(u - fir.u) < fir.tall * 0.17 * at * (0.55 + 0.6 * tier) + 0.0012) return fir.tone + 0.05 * tier;
    }
    if (v > nearLine[column]) return 0.2 + 0.14 * smooth(nearLine[column], nearLine[column] + 0.1, v) + 0.06 * (rough(u * 40, v * 60, 71, 3) - 0.5);
    if (v > peakLine[column]) {
      // The high mountain: the side towards the sun lit, the ridge between the sides winding down from the peak.
      const ridge = peakX + 0.16 * (rough(3.5, v * 9, 41) - 0.5) + 0.25 * (v - 0.2);
      const rock = rough(u * 26 + v * 14, v * 20 - u * 9, 53);
      const lit = smooth(-0.03, 0.05, u - ridge + 0.09 * (rock - 0.5));
      const snow = smooth(0.06, -0.04, v - 0.47 + 0.42 * (rough(u * 15 - v * 9, v * 11, 47) - 0.5) + (u < ridge ? 0.05 : 0));
      return 0.16 + 0.2 * lit + 0.22 * (rock - 0.5) + snow * (0.2 + 0.4 * lit);
    }
    const sun = Math.hypot((u - sunX) * 1.333, v - sunY);
    if (v > farLine[column]) return 0.6 - 0.14 * smooth(farLine[column], farLine[column] + 0.2, v) + 0.14 * Math.exp(-Math.abs(u - sunX) * 6);
    if (sun < 0.05) return 1;
    // Clouds in long streaks, brighter towards the sun.
    const cloud = smooth(0.48, 0.74, rough(u * 3.2 + 1.7, v * 12, 3));
    return 0.34 + 0.4 * smooth(0, 0.6, v) + 0.42 * Math.exp(-sun * 5) + 0.3 * smooth(0.12, 0.05, sun)
      + cloud * 0.26 * (0.4 + Math.exp(-sun * 2.2)) * smooth(0.56, 0.24, v);
  };
  const water = (u: number, v: number) => {
    // The lake: the land upside down, broken by ripples that grow towards the viewer.
    const down = v - shore;
    const wave = rough(u * 5, v * 90, 81, 3) - 0.5;
    const ripple = wave * (0.012 + down * 0.11);
    const glitter = Math.exp(-(((u - sunX + ripple) / (0.03 + down * 0.2)) ** 2));
    const tone = land(u + ripple, shore - down * 1.05 + ripple * 0.6) * (0.84 - 0.75 * down) + glitter * (0.12 + 0.75 * smooth(0.02, 0.2, wave));
    return down < 0.006 ? tone * 0.5 : tone;
  };
  // Four looks for each point, so edges are soft as in a photo.
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      let sum = 0;
      for (let k = 0; k < 4; k += 1) {
        const u = (x + (k % 2 ? 0.75 : 0.25)) / width, v = (y + (k < 2 ? 0.25 : 0.75)) / height;
        sum += Math.min(1, Math.max(0, v < shore ? land(u, v) : water(u, v)));
      }
      bytes[y * width + x] = Math.round((255 * sum) / 4);
    }
  }
  sample = { width, height, bytes };
  return sample;
}
