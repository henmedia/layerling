import { lithophanePhotoBytes, lithophanePhotoKey, lithophaneSamplePhoto } from "@/lib/lithophane/photo";
import { lithophaneEdgeThickness, lithophaneIsLamp, lithophaneLayout, type LithophaneLayout, type LithophaneSettings, type NormalizedLithophaneSettings } from "@/lib/lithophane/settings";
import { registerSessionCacheCleanup, trimByteLru } from "@/lib/sessionCacheRelease";

/**
 * From the photo to the thicknesses of a lithophane, and from the thicknesses to what is seen with the light on.
 *
 * Light falls off by the same share for every millimetre of plastic, so a plate twice as thick is far more than twice as
 * dark, while the eye tells dark tones apart much better than bright ones. Grey turned evenly into millimetres therefore
 * comes out too dark in the middle tones. The tone "light" works backwards instead: it asks how bright each spot should
 * look, between what the thickest and what the thinnest spot let through, and takes the thickness that gives just that.
 */

/** How bright the eye sees a share of light, and back: the curve pictures are stored with (sRGB). */
export const seen = (light: number) => (light <= 0.0031308 ? light * 12.92 : 1.055 * light ** (1 / 2.4) - 0.055);
export const lightFor = (look: number) => (look <= 0.04045 ? look / 12.92 : ((look + 0.055) / 1.055) ** 2.4);

/** How strongly the filament swallows light, per millimetre. */
const fading = (settings: Pick<NormalizedLithophaneSettings, "translucency">) => -Math.log(settings.translucency / 100);

/** How bright a spot of this thickness is with the light on, 0 to 1 against the thinnest spot, as a share of light. */
export function lithophaneLight(thickness: number, settings: Pick<NormalizedLithophaneSettings, "translucency" | "thinnest">): number {
  return Math.min(1, Math.exp(-fading(settings) * (thickness - settings.thinnest)));
}

/** The thickness for a tone of the picture: 0 black, 1 white. */
export function lithophaneThicknessFor(tone: number, settings: Pick<NormalizedLithophaneSettings, "translucency" | "thinnest" | "thickest" | "tone">): number {
  const { thinnest, thickest } = settings;
  const grey = Math.min(1, Math.max(0, tone));
  if (settings.tone === "even") return thickest - grey * (thickest - thinnest);
  const darkest = seen(lithophaneLight(thickest, settings));
  const light = lightFor(darkest + (1 - darkest) * grey);
  return Math.min(thickest, Math.max(thinnest, thinnest - Math.log(light) / fading(settings)));
}

/** The photo turned and mirrored as the settings ask, its grey values a row at a time from the top. */
function turnedPhoto(settings: NormalizedLithophaneSettings): { width: number; height: number; at: (x: number, y: number) => number } {
  const own = settings.photo && lithophanePhotoBytes(settings.photo);
  const { width, height, bytes } = own ? { width: settings.photo!.width, height: settings.photo!.height, bytes: own } : lithophaneSamplePhoto();
  const { turn, mirror } = settings;
  const across = turn % 180 === 0 ? width : height, down = turn % 180 === 0 ? height : width;
  return {
    width: across,
    height: down,
    at: (seenX, y) => {
      // Mirrored left to right as it is seen, after the turn.
      const x = mirror ? across - 1 - seenX : seenX;
      if (turn === 90) return bytes[(height - 1 - x) * width + y];
      if (turn === 180) return bytes[(height - 1 - y) * width + (width - 1 - x)];
      if (turn === 270) return bytes[x * width + (width - 1 - y)];
      return bytes[y * width + x];
    },
  };
}

/**
 * Which points of the photo one point of the picture is made of, and with what share: a tent as wide as the points stand
 * apart, so a fine photo on a coarse plate is averaged and does not flicker, and a small one is drawn out smoothly.
 */
function shares(centres: Float64Array, spread: number, count: number) {
  const half = Math.max(1, spread);
  const perPoint = Math.ceil(2 * half) + 1;
  const first = new Int32Array(centres.length);
  const weights = new Float32Array(centres.length * perPoint);
  for (let i = 0; i < centres.length; i += 1) {
    const centre = centres[i];
    const from = Math.ceil(centre - half);
    first[i] = from;
    let sum = 0;
    for (let k = 0; k < perPoint; k += 1) {
      const weight = Math.max(0, 1 - Math.abs(from + k - centre) / half);
      weights[i * perPoint + k] = weight;
      sum += weight;
    }
    for (let k = 0; k < perPoint; k += 1) weights[i * perPoint + k] /= sum || 1;
  }
  return { first, weights, perPoint, last: count - 1 };
}

/** Which part of the photo is shown and where: the photo's points per millimetre and the picture's rectangle in its area. */
export type LithophaneCrop = {
  /** The photo's size after its turn, in points. */
  photoWidth: number;
  photoHeight: number;
  /** The part shown, in points from the photo's top left corner. */
  left: number;
  top: number;
  width: number;
  height: number;
  /** Where the photo lies in the picture's area, in mm from the area's left and top edge: all of it when it fills it. */
  x: number;
  y: number;
  shownWidth: number;
  shownHeight: number;
};

export function lithophaneCrop(layout: LithophaneLayout, photo: { width: number; height: number }): LithophaneCrop {
  const { settings, pictureWidth, pictureHeight } = layout;
  const wide = pictureWidth / pictureHeight;
  if (settings.fit === "whole") {
    const scale = Math.min(pictureWidth / photo.width, pictureHeight / photo.height);
    const shownWidth = photo.width * scale, shownHeight = photo.height * scale;
    return {
      photoWidth: photo.width, photoHeight: photo.height, left: 0, top: 0, width: photo.width, height: photo.height,
      x: (pictureWidth - shownWidth) / 2, y: (pictureHeight - shownHeight) / 2, shownWidth, shownHeight,
    };
  }
  const width = Math.min(photo.width, photo.height * wide) / (settings.zoom / 100);
  const height = width / wide;
  return {
    photoWidth: photo.width,
    photoHeight: photo.height,
    left: ((photo.width - width) / 2) * (1 + settings.shiftX / 100),
    top: ((photo.height - height) / 2) * (1 + settings.shiftY / 100),
    width,
    height,
    x: 0,
    y: 0,
    shownWidth: pictureWidth,
    shownHeight: pictureHeight,
  };
}

/** The mean of the points around each point, `reach` to every side: twice over, which comes close to a soft lens. */
function blurred(values: Float32Array, columns: number, rows: number, reach: number): Float32Array {
  let from: Float32Array = values, to: Float32Array = new Float32Array(values.length);
  const line = (start: number, step: number, count: number) => {
    let sum = 0;
    const at = (k: number) => from[start + Math.min(count - 1, Math.max(0, k)) * step];
    for (let k = -reach; k <= reach; k += 1) sum += at(k);
    for (let k = 0; k < count; k += 1) {
      to[start + k * step] = sum / (2 * reach + 1);
      sum += at(k + reach + 1) - at(k - reach);
    }
  };
  for (let round = 0; round < 2; round += 1) {
    for (let row = 0; row < rows; row += 1) line(row * columns, 1, columns);
    [from, to] = [to, from === values ? new Float32Array(values.length) : from];
    for (let column = 0; column < columns; column += 1) line(column, columns, rows);
    [from, to] = [to, from];
  }
  return from;
}

/** The value a share of the values lies below. */
function quantile(histogram: Uint32Array, total: number, share: number) {
  let left = total * share;
  for (let i = 0; i < histogram.length; i += 1) {
    left -= histogram[i];
    if (left <= 0) return i / (histogram.length - 1);
  }
  return 1;
}

/** The least span of tones that is stretched to the whole range: a plain grey picture stays one, and noise stays small. */
const LEAST_SPAN = 0.2;
/** How far a sharpened edge reaches, mm. */
const SHARPEN_REACH = 0.9;
/** Over how much of a photo's width it runs into its neighbour where no strip parts them, and at most how many mm. */
const BLEND_SHARE = 0.12;
const BLEND_MAX = 14;

export type LithophaneThickness = {
  layout: LithophaneLayout;
  crop: LithophaneCrop;
  /** Points across and upright of one picture with its borders: `columns` + 1 and `rows` + 1. */
  across: number;
  up: number;
  /** The thickness at each point, mm, a row at a time from the bottom, left to right as it is seen. */
  values: Float32Array;
};

function buildThickness(layout: LithophaneLayout): LithophaneThickness {
  const { settings, columns, rows, panel, height, borderX, borderY, pictureHeight } = layout;
  const photo = turnedPhoto(settings);
  const crop = lithophaneCrop(layout, photo);
  const across = columns + 1, up = rows + 1;
  const lamp = lithophaneIsLamp(settings.form);
  const stepX = panel / columns, stepY = height / rows;
  // Where the photo itself lies, in mm from the plate's left and top.
  const left = borderX + crop.x, top = height - (borderY + pictureHeight) + crop.y;
  const right = left + crop.shownWidth, bottom = top + crop.shownHeight;
  const outsideX = new Float64Array(across), outsideY = new Float64Array(up), centresX = new Float64Array(across), centresY = new Float64Array(up);
  const perX = crop.width / crop.shownWidth, perY = crop.height / crop.shownHeight;
  for (let i = 0; i < across; i += 1) {
    const x = i * stepX;
    outsideX[i] = Math.max(left - x, x - right, 0);
    centresX[i] = crop.left + (Math.min(right, Math.max(left, x)) - left) * perX - 0.5;
  }
  for (let j = 0; j < up; j += 1) {
    const y = height - j * stepY;
    outsideY[j] = Math.max(top - y, y - bottom, 0);
    centresY[j] = crop.top + (Math.min(bottom, Math.max(top, y)) - top) * perY - 0.5;
  }
  // First across, for the photo's rows that are needed, then upright.
  const sx = shares(centresX, perX * stepX, photo.width), sy = shares(centresY, perY * stepY, photo.height);
  const narrow = new Float32Array(photo.height * across);
  const lowest = Math.max(0, Math.floor(crop.top) - sy.perPoint - 1), highest = Math.min(photo.height - 1, Math.ceil(crop.top + crop.height) + sy.perPoint + 1);
  const line = new Float32Array(photo.width);
  for (let y = lowest; y <= highest; y += 1) {
    for (let x = 0; x < photo.width; x += 1) line[x] = photo.at(x, y) / 255;
    for (let i = 0; i < across; i += 1) {
      let sum = 0;
      for (let k = 0; k < sx.perPoint; k += 1) {
        const weight = sx.weights[i * sx.perPoint + k];
        if (weight > 0) sum += weight * line[Math.min(sx.last, Math.max(0, sx.first[i] + k))];
      }
      narrow[y * across + i] = sum;
    }
  }
  let tones: Float32Array = new Float32Array(across * up);
  for (let j = 0; j < up; j += 1) {
    for (let k = 0; k < sy.perPoint; k += 1) {
      const weight = sy.weights[j * sy.perPoint + k];
      if (weight <= 0) continue;
      const row = Math.min(highest, Math.max(lowest, sy.first[j] + k)) * across;
      for (let i = 0; i < across; i += 1) tones[j * across + i] += weight * narrow[row + i];
    }
  }
  // Without a strip between them, the photos run into each other: near its edge each takes on more and more of what is
  // just past it, the neighbour's edge mirrored, until both are the same on the line where they meet.
  if (lamp && borderX === 0 && crop.x < stepX / 2) {
    const reach = Math.max(1, Math.round(Math.min(BLEND_MAX, panel * BLEND_SHARE) / stepX));
    const mixed = tones.slice();
    for (let i = 0; i <= Math.min(reach, Math.floor(columns / 2)); i += 1) {
      const part = 0.5 * (1 - i / reach) ** 2 * (1 + (2 * i) / reach);
      for (let j = 0; j < up; j += 1) {
        const a = tones[j * across + i], b = tones[j * across + columns - i];
        mixed[j * across + i] = a + (b - a) * part;
        mixed[j * across + columns - i] = b + (a - b) * part;
      }
    }
    tones = mixed;
  }
  const inside = (i: number, j: number) => outsideX[i] === 0 && outsideY[j] === 0;
  if (settings.autoLevels) {
    const histogram = new Uint32Array(1024);
    let total = 0;
    for (let j = 0; j < up; j += 1) {
      for (let i = 0; i < across; i += 1) {
        if (!inside(i, j)) continue;
        histogram[Math.min(1023, Math.max(0, Math.round(tones[j * across + i] * 1023)))] += 1;
        total += 1;
      }
    }
    let low = quantile(histogram, total, 0.004), high = quantile(histogram, total, 0.996);
    if (high - low < LEAST_SPAN) {
      // As much room below as above, but never past black or white.
      const missing = LEAST_SPAN - (high - low);
      low = Math.min(1 - LEAST_SPAN, Math.max(0, low - missing / 2));
      high = low + LEAST_SPAN;
    }
    for (let k = 0; k < tones.length; k += 1) tones[k] = (tones[k] - low) / (high - low);
  }
  if (settings.sharpness > 0) {
    const soft = blurred(tones, across, up, Math.max(1, Math.round(SHARPEN_REACH / Math.min(stepX, stepY) / 2)));
    const amount = settings.sharpness / 50;
    for (let k = 0; k < tones.length; k += 1) tones[k] += (tones[k] - soft[k]) * amount;
  }
  // Brightness bends the curve between black and white, which keep their places; contrast turns it about the middle grey.
  const bend = 2 ** (-settings.brightness / 50);
  const slope = settings.contrast >= 0 ? 1 + settings.contrast / 50 : 1 + settings.contrast / 125;
  const steps = 2048;
  const table = new Float32Array(steps + 1);
  for (let k = 0; k <= steps; k += 1) {
    const tone = Math.min(1, Math.max(0, ((k / steps) ** bend - 0.5) * slope + 0.5));
    table[k] = lithophaneThicknessFor(settings.invert ? 1 - tone : tone, settings);
  }
  const values = new Float32Array(across * up);
  // From the photo's edge the border rises (or falls) to its own thickness like a bevel, at 45 degrees, so it prints
  // standing without support. Where a border is too narrow for that, the rest of the bevel lies on the photo's edge:
  // the plate's own edge always has the whole thickness, and from there it goes no steeper either.
  const edge = lithophaneEdgeThickness(settings);
  const fromX = Float64Array.from({ length: across }, (_, i) => (left > 0 ? Math.min(i * stepX, panel - i * stepX) : Infinity));
  const fromY = Float64Array.from({ length: up }, (_, j) => (top > 0 ? Math.min(j * stepY, height - j * stepY) : Infinity));
  for (let j = 0; j < up; j += 1) {
    for (let i = 0; i < across; i += 1) {
      const tone = Math.min(1, Math.max(0, tones[j * across + i]));
      const own = table[Math.round(tone * steps)];
      const out = Math.max(outsideX[i], outsideY[j]), from = Math.min(fromX[i], fromY[j]);
      const beveled = out === 0 ? own : own < edge ? Math.min(edge, own + out) : Math.max(edge, own - out);
      values[j * across + i] = Math.min(edge + from, Math.max(edge - from, beveled));
    }
    // Round a lamp the last column is the next picture's first.
    if (lamp) values[j * across + columns] = values[j * across];
  }
  return { layout, crop, across, up, values };
}

const CACHE_SIZE = 6;
const CACHE_BYTES = 48 * 1024 * 1024;
const cache = new Map<string, LithophaneThickness>();
registerSessionCacheCleanup(() => cache.clear());

/** What the thicknesses depend on: the settings but for those that only bend or draw the plate, and its size. */
function thicknessKey({ settings, columns, rows, panel, height, borderX, borderY }: LithophaneLayout): string {
  const { photo, turn, mirror, fit, zoom, shiftX, shiftY, autoLevels, brightness, contrast, sharpness, invert, thinnest, thickest, tone, translucency } = settings;
  return JSON.stringify([
    lithophanePhotoKey(photo), turn, mirror, fit, zoom, shiftX, shiftY, autoLevels, brightness, contrast, sharpness, invert, thinnest, thickest, tone, translucency, lithophaneEdgeThickness(settings),
    lithophaneIsLamp(settings.form), columns, rows, panel, height, borderX, borderY,
  ]);
}

/** The thicknesses of one picture of a lithophane, its borders with it. The last few are kept: the view, the preview and the export ask for the same. */
export function lithophaneThickness(shape: { width?: number; height?: number; size?: number; lithophane?: LithophaneSettings | null }): LithophaneThickness {
  const layout = lithophaneLayout(shape);
  const key = thicknessKey(layout);
  const known = cache.get(key);
  if (known) {
    cache.delete(key);
    cache.set(key, known);
    // Bent or flat, the picture is the same; the layout is the one asked for.
    return known.layout.settings === layout.settings ? known : { ...known, layout };
  }
  const built = buildThickness(layout);
  cache.set(key, built);
  trimByteLru(cache, CACHE_SIZE, CACHE_BYTES, (entry) => entry.values.byteLength);
  return built;
}

/** The colour of a spot with a warm white light behind it, each 0 to 1 as light: thick spots let through less blue, as plastic does. */
export function lithophaneGlow(light: number): [number, number, number] {
  return [light, 0.8 * light ** 1.2, 0.5 * light ** 1.55];
}
/** The same for a shader, from the name of a float there. */
export const LITHOPHANE_GLOW_GLSL = (light: string) => `vec3( ${light}, 0.8 * pow( ${light}, 1.2 ), 0.5 * pow( ${light}, 1.55 ) )`;
