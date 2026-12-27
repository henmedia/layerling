/**
 * Paint a picture onto bodies (Discussion #3096): a reference image, a logo laid over a wall of bricks say, becomes
 * paint on the bodies under it, each body keeping its own share. The bodies stay as many bodies as they were, so
 * they are exported one by one, each with its part of the picture.
 *
 * Nothing new is stored: the picture is brought down to a few flat colours, the area of each colour is traced, and
 * every body gets one lasso stroke for each colour that reaches it (paint.ts), seen straight onto the picture. From
 * then on it is paint as any other: it moves with the body, goes into the 3MF and can be erased or painted over.
 *
 * - The colours: the most common ones of the picture, found in its even areas, so the soft edge between two of them
 *   does not count as a third one. The pixels of such an edge go to the side whose colour is nearer.
 * - The background: where the picture's border is of one colour, all of that colour joined to the border is left out,
 *   unless asked for. Transparent pixels are never painted.
 * - The colours are laid the largest first, and each reaches a little under those laid after it, so no thin line of
 *   the body's own colour is left where two traced outlines do not meet exactly.
 * - Only a body the picture reaches first is painted: not one that stands wholly behind another.
 */
import type { CrossSection, ManifoldToplevel } from "manifold-3d";
import * as THREE from "three";
import { MeshBVH } from "three-mesh-bvh";
import { closedMeshSolid } from "@/lib/editorBooleans";
import { meshForShape, type MeshData } from "@/lib/editorMeshCore";
import { isKeepShapeZone } from "@/lib/keepShapeZone";
import { loadedManifoldRuntime, manifoldBrokeOn, manifoldRevision, noteManifoldFault } from "@/lib/manifoldHandle";
import { canPaintShape, DEFAULT_PAINT_TOOL, PAINT_MAX_OUTLINE_POINTS, PAINT_MAX_STROKES, type PaintStroke } from "@/lib/paint";
import { appendPaintStrokeOnMesh, paintBodyMatrix, paintedBodyMesh, paintLassoStroke, rememberPaintedBodyMesh, type PaintLassoView, type PaintedMesh } from "@/lib/paintMesh";
import { fieldRings, shrinkRaster, softened, type RasterPixels } from "@/lib/rasterTrace";
import { isNonSolidShape, shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

export const PICTURE_PAINT_MIN_COLORS = 1;
export const PICTURE_PAINT_MAX_COLORS = 16;
/** As many colours as one filament changer holds. */
export const PICTURE_PAINT_DEFAULT_COLORS = 4;
/** The picture's longer side, in pixels, it is worked out at, at most. */
export const PICTURE_PAINT_RASTER_SIDE = 800;
/** Two colours closer than this (the distance of their red, green and blue, 0 to about 441) count as one. */
const SAME_COLOR = 48;
/** A pixel this close to a colour belongs to it, also where the picture is not even round it: a thin line. */
const NEAR_COLOR = 28;
/** Neighbouring pixels that differ by no more than this lie in an even area. */
const EVEN_STEP = 14;
/** A colour that covers less than this share of what is painted is no colour of its own. */
const LEAST_SHARE = 0.004;
/** Specks smaller than this many mm² take the colour round them: no nozzle prints them. */
const SPECK_AREA = 0.5;
/** Shares of an outline smaller than this many mm² on one body are left out. */
const LEAST_PIECE = 0.02;
/** How far, in pixels, a colour reaches under those laid after it. */
const UNDERLAP = 2;
/** A smaller picture is traced at whole multiples of its pixels up to this side. */
const SMALL_SIDE = 400;
/** How far, in pixels, an outline may stray from the traced line to need fewer points. */
const OUTLINE_TOLERANCE = 0.35;
/** How many pixels the picture goes on past its edge while it is traced. */
const PAST_EDGE = 5;
/** At most this many places of the picture are looked at to see whether a body lies in front. */
const SIGHT_SAMPLES = 400;

export type PicturePaintSettings = {
  /** How many colours the picture is brought down to at most, 1 to 16. */
  colors: number;
  /** Paint the picture's background too, the one colour round its border. */
  background: boolean;
};

type ReferenceImageShape = WorkplaneShape & { imagePlate: NonNullable<WorkplaneShape["imagePlate"]> };

/** The picture in flat colours: for each pixel the place of its colour in `palette`, or -1 where nothing is painted. */
export type PictureAreas = { width: number; height: number; labels: Int16Array; palette: string[] };

/** Keeps the settings inside what the tool offers. */
export function normalizePicturePaint(settings: Partial<PicturePaintSettings>): PicturePaintSettings {
  const colors = typeof settings.colors === "number" && Number.isFinite(settings.colors) ? Math.round(settings.colors) : PICTURE_PAINT_DEFAULT_COLORS;
  return { colors: Math.min(PICTURE_PAINT_MAX_COLORS, Math.max(PICTURE_PAINT_MIN_COLORS, colors)), background: settings.background === true };
}

type Rgb = [number, number, number];
const UNPAINTED = -1;
const UNKNOWN = -2;

function hexOf(color: Rgb) {
  return `#${color.map((channel) => Math.min(255, Math.max(0, Math.round(channel))).toString(16).padStart(2, "0")).join("")}`;
}

function distanceTo(data: RasterPixels["data"], pixel: number, color: Rgb) {
  const at = pixel * 4;
  return Math.hypot(data[at] - color[0], data[at + 1] - color[1], data[at + 2] - color[2]);
}

const SAME_COLOR_SQ = SAME_COLOR * SAME_COLOR;
const NEAR_COLOR_SQ = NEAR_COLOR * NEAR_COLOR;
const EVEN_STEP_SQ = EVEN_STEP * EVEN_STEP;

/**
 * The most common colours of these pixels, at most `limit`: the fullest cell of a coarse table of colours, the mean
 * of all pixels near it, then the same again without those pixels.
 */
function commonColors(data: RasterPixels["data"], pixels: readonly number[], limit: number): Rgb[] {
  const least = Math.max(1, pixels.length * LEAST_SHARE);
  const colors: Rgb[] = [];
  const cells = new Uint32Array(4096);
  let left = pixels;
  while (colors.length < limit && left.length >= least) {
    cells.fill(0);
    let fullest = 0;
    let fullestCount = 0;
    for (let i = 0; i < left.length; i += 1) {
      const at = left[i] * 4;
      const cell = ((data[at] >> 4) << 8) | ((data[at + 1] >> 4) << 4) | (data[at + 2] >> 4);
      const nextCount = cells[cell] + 1;
      cells[cell] = nextCount;
      if (nextCount > fullestCount) {
        fullestCount = nextCount;
        fullest = cell;
      }
    }
    const mr = ((fullest >> 8) & 15) * 16 + 8;
    const mg = ((fullest >> 4) & 15) * 16 + 8;
    const mb = (fullest & 15) * 16 + 8;
    let sum0 = 0, sum1 = 0, sum2 = 0;
    let count = 0;
    const rest: number[] = [];
    for (let i = 0; i < left.length; i += 1) {
      const pixel = left[i];
      const at = pixel * 4;
      const r = data[at], g = data[at + 1], b = data[at + 2];
      const dr = r - mr, dg = g - mg, db = b - mb;
      if (dr * dr + dg * dg + db * db > SAME_COLOR_SQ) {
        rest.push(pixel);
        continue;
      }
      count += 1;
      sum0 += r;
      sum1 += g;
      sum2 += b;
    }
    left = rest;
    const mean: Rgb = [sum0 / count, sum1 / count, sum2 / count];
    // The rim of a colour found before, just outside its reach, is a shade of it and no new colour.
    const shade = colors.some((color) => Math.hypot(color[0] - mean[0], color[1] - mean[1], color[2] - mean[2]) < SAME_COLOR);
    if (count >= least && !shade) colors.push(mean);
  }
  return colors;
}

/** The one colour round the picture's border, or null where the border is transparent or of many colours. */
function borderColor(pixels: RasterPixels, border: readonly number[]): Rgb | null {
  const opaque = border.filter((pixel) => pixels.data[pixel * 4 + 3] >= 128);
  if (opaque.length < border.length * 0.9) return null;
  const color = commonColors(pixels.data, opaque, 1)[0];
  if (!color) return null;
  return opaque.filter((pixel) => distanceTo(pixels.data, pixel, color) <= SAME_COLOR).length >= opaque.length * 0.6 ? color : null;
}

/** A small picture's areas with every pixel made a square of several, so the smoothing of the outlines spares its thin lines. */
function enlargedAreas(areas: PictureAreas): PictureAreas {
  const times = Math.floor(SMALL_SIDE / Math.max(areas.width, areas.height));
  if (times < 2) return areas;
  const [width, height] = [areas.width * times, areas.height * times];
  const labels = new Int16Array(width * height);
  for (let y = 0; y < height; y += 1) {
    const row = Math.floor(y / times) * areas.width;
    for (let x = 0; x < width; x += 1) labels[y * width + x] = areas.labels[row + Math.floor(x / times)];
  }
  return { ...areas, width, height, labels };
}

/** A closed line with the points left out that lie within `tolerance` of the line without them (Douglas-Peucker). */
function plainRing(ring: ReadonlyArray<{ x: number; y: number }>, tolerance: number) {
  const count = ring.length;
  // Opened at its first point and the one farthest from it: both stay.
  let far = 0;
  let farthest = -1;
  ring.forEach((point, index) => {
    const distance = Math.hypot(point.x - ring[0].x, point.y - ring[0].y);
    if (distance > farthest) [far, farthest] = [index, distance];
  });
  const kept = new Set([0, far]);
  const open: Array<[number, number]> = [[0, far], [far, count]];
  while (open.length) {
    const [from, to] = open.pop()!;
    const start = ring[from];
    const end = ring[to % count];
    const [dx, dy] = [end.x - start.x, end.y - start.y];
    const length = Math.hypot(dx, dy);
    let worst = -1;
    let strays = tolerance;
    for (let index = from + 1; index < to; index += 1) {
      const [x, y] = [ring[index].x - start.x, ring[index].y - start.y];
      const distance = length > 1e-9 ? Math.abs(x * dy - y * dx) / length : Math.hypot(x, y);
      if (distance > strays) [worst, strays] = [index, distance];
    }
    if (worst < 0) continue;
    kept.add(worst);
    open.push([from, worst], [worst, to]);
  }
  return [...kept].sort((a, b) => a - b).map((index) => ring[index]);
}

/** The picture brought down to flat colours; `pixelArea` is how many mm² one pixel of `source` covers. */
export function pictureAreas(source: RasterPixels, settings: PicturePaintSettings, pixelArea = 0): PictureAreas {
  const pixels = shrinkRaster(source, PICTURE_PAINT_RASTER_SIDE);
  const { width, height, data } = pixels;
  const area = pixelArea * ((source.width * source.height) / (width * height));
  const count = width * height;
  const labels = new Int16Array(count).fill(UNKNOWN);
  for (let pixel = 0; pixel < count; pixel += 1) if (data[pixel * 4 + 3] < 128) labels[pixel] = UNPAINTED;

  const border: number[] = [];
  for (let x = 0; x < width; x += 1) border.push(x, count - width + x);
  for (let y = 1; y < height - 1; y += 1) border.push(y * width, y * width + width - 1);
  const ground = settings.background ? null : borderColor(pixels, border);
  if (ground) {
    // Only what is joined to the border: a white letter inside a badge on white is part of the picture.
    const [gr, gg, gb] = ground;
    const queue: number[] = [];
    for (let i = 0; i < border.length; i += 1) {
      const pixel = border[i];
      if (labels[pixel] !== UNKNOWN) continue;
      const at = pixel * 4;
      const dr = data[at] - gr, dg = data[at + 1] - gg, db = data[at + 2] - gb;
      if (dr * dr + dg * dg + db * db <= SAME_COLOR_SQ) {
        labels[pixel] = UNPAINTED;
        queue.push(pixel);
      }
    }
    const tryGround = (other: number) => {
      if (labels[other] !== UNKNOWN) return;
      const at = other * 4;
      const dr = data[at] - gr, dg = data[at + 1] - gg, db = data[at + 2] - gb;
      if (dr * dr + dg * dg + db * db > SAME_COLOR_SQ) return;
      labels[other] = UNPAINTED;
      queue.push(other);
    };
    const lastRow = count - width;
    for (let at = 0; at < queue.length; at += 1) {
      const p = queue[at];
      const x = p % width;
      if (x > 0) tryGround(p - 1);
      if (x < width - 1) tryGround(p + 1);
      if (p >= width) tryGround(p - width);
      if (p < lastRow) tryGround(p + width);
    }
  }

  const open: number[] = [];
  const even: number[] = [];
  const isEven = new Uint8Array(count);
  const lastRow = count - width;
  for (let pixel = 0; pixel < count; pixel += 1) {
    if (labels[pixel] !== UNKNOWN) continue;
    open.push(pixel);
    const at = pixel * 4;
    const r = data[at], g = data[at + 1], b = data[at + 2];
    const x = pixel % width;
    let calm = true;
    if (x > 0) {
      const to = at - 4;
      const dr = r - data[to], dg = g - data[to + 1], db = b - data[to + 2];
      if (data[to + 3] < 128 || dr * dr + dg * dg + db * db > EVEN_STEP_SQ) calm = false;
    }
    if (calm && x < width - 1) {
      const to = at + 4;
      const dr = r - data[to], dg = g - data[to + 1], db = b - data[to + 2];
      if (data[to + 3] < 128 || dr * dr + dg * dg + db * db > EVEN_STEP_SQ) calm = false;
    }
    if (calm && pixel >= width) {
      const to = at - width * 4;
      const dr = r - data[to], dg = g - data[to + 1], db = b - data[to + 2];
      if (data[to + 3] < 128 || dr * dr + dg * dg + db * db > EVEN_STEP_SQ) calm = false;
    }
    if (calm && pixel < lastRow) {
      const to = at + width * 4;
      const dr = r - data[to], dg = g - data[to + 1], db = b - data[to + 2];
      if (data[to + 3] < 128 || dr * dr + dg * dg + db * db > EVEN_STEP_SQ) calm = false;
    }
    if (calm) {
      even.push(pixel);
      isEven[pixel] = 1;
    }
  }
  // A tiny or very busy picture has hardly an even area: all of it counts then.
  const colors = commonColors(data, even.length >= open.length * 0.1 ? even : open, settings.colors);
  if (!colors.length) return { width, height, labels: labels.fill(UNPAINTED), palette: [] };

  const colorCount = colors.length;
  const cR = new Float64Array(colorCount);
  const cG = new Float64Array(colorCount);
  const cB = new Float64Array(colorCount);
  for (let i = 0; i < colorCount; i += 1) {
    cR[i] = colors[i][0];
    cG[i] = colors[i][1];
    cB[i] = colors[i][2];
  }
  const nearestColor = (pixel: number) => {
    const at = pixel * 4;
    const r = data[at], g = data[at + 1], b = data[at + 2];
    let best = 0;
    let bestD2 = Infinity;
    for (let i = 0; i < colorCount; i += 1) {
      const dr = r - cR[i], dg = g - cG[i], db = b - cB[i];
      const d2 = dr * dr + dg * dg + db * db;
      if (d2 < bestD2) {
        best = i;
        bestD2 = d2;
      }
    }
    return { best, bestD2 };
  };
  let front: number[] = [];
  for (let i = 0; i < open.length; i += 1) {
    const pixel = open[i];
    const { best, bestD2 } = nearestColor(pixel);
    if (isEven[pixel] || bestD2 <= NEAR_COLOR_SQ) labels[pixel] = best;
    else front.push(pixel);
  }
  // The soft edges between two areas, from both sides inwards: each pixel to the neighbour whose colour is nearer.
  const gR = ground ? ground[0] : 0;
  const gG = ground ? ground[1] : 0;
  const gB = ground ? ground[2] : 0;
  const hasGround = ground !== null;
  while (front.length) {
    const settledPx: number[] = [];
    const settledLb: number[] = [];
    const waiting: number[] = [];
    for (let i = 0; i < front.length; i += 1) {
      const pixel = front[i];
      const at = pixel * 4;
      const r = data[at], g = data[at + 1], b = data[at + 2];
      const x = pixel % width;
      let label = UNKNOWN;
      let bestD2 = Infinity;
      const checkNeighbor = (other: number) => {
        const next = labels[other];
        let nr: number, ng: number, nb: number;
        if (next >= 0) {
          nr = cR[next]; ng = cG[next]; nb = cB[next];
        } else if (next === UNPAINTED && hasGround) {
          nr = gR; ng = gG; nb = gB;
        } else {
          return;
        }
        const dr = r - nr, dg = g - ng, db = b - nb;
        const d2 = dr * dr + dg * dg + db * db;
        if (d2 < bestD2) {
          bestD2 = d2;
          label = next;
        }
      };
      if (x > 0) checkNeighbor(pixel - 1);
      if (x < width - 1) checkNeighbor(pixel + 1);
      if (pixel >= width) checkNeighbor(pixel - width);
      if (pixel < lastRow) checkNeighbor(pixel + width);
      if (label === UNKNOWN) waiting.push(pixel);
      else {
        settledPx.push(pixel);
        settledLb.push(label);
      }
    }
    if (!settledPx.length) {
      for (let i = 0; i < waiting.length; i += 1) labels[waiting[i]] = nearestColor(waiting[i]).best;
      break;
    }
    for (let i = 0; i < settledPx.length; i += 1) labels[settledPx[i]] = settledLb[i];
    front = waiting;
  }
  if (area > 0) joinSpecks(labels, width, SPECK_AREA / area);

  // The largest colour first: it is laid first, and the others over it.
  const sizes = colors.map(() => 0);
  for (const label of labels) if (label >= 0) sizes[label] += 1;
  const order = colors.map((_, index) => index).filter((index) => sizes[index] > 0).sort((a, b) => sizes[b] - sizes[a]);
  const placeOf = colors.map((_, index) => order.indexOf(index));
  for (let pixel = 0; pixel < count; pixel += 1) if (labels[pixel] >= 0) labels[pixel] = placeOf[labels[pixel]];
  return { width, height, labels, palette: order.map((index) => hexOf(colors[index])) };
}

/** Every patch of fewer than `least` pixels takes what lies round most of its rim. */
function joinSpecks(labels: Int16Array, width: number, least: number) {
  const count = labels.length;
  const lastRow = count - width;
  const seen = new Uint8Array(count);
  const patch = new Int32Array(count);
  const rimKeys: number[] = [];
  const rimCounts: number[] = [];
  const addRim = (lbl: number) => {
    for (let i = 0; i < rimKeys.length; i += 1) {
      if (rimKeys[i] === lbl) {
        rimCounts[i] += 1;
        return;
      }
    }
    rimKeys.push(lbl);
    rimCounts.push(1);
  };
  for (let start = 0; start < count; start += 1) {
    if (seen[start]) continue;
    seen[start] = 1;
    const label = labels[start];
    patch[0] = start;
    let patchLen = 1;
    rimKeys.length = 0;
    rimCounts.length = 0;
    for (let at = 0; at < patchLen; at += 1) {
      const p = patch[at];
      const x = p % width;
      if (x > 0) {
        const other = p - 1;
        const ol = labels[other];
        if (ol !== label) addRim(ol);
        else if (!seen[other]) { seen[other] = 1; patch[patchLen++] = other; }
      }
      if (x < width - 1) {
        const other = p + 1;
        const ol = labels[other];
        if (ol !== label) addRim(ol);
        else if (!seen[other]) { seen[other] = 1; patch[patchLen++] = other; }
      }
      if (p >= width) {
        const other = p - width;
        const ol = labels[other];
        if (ol !== label) addRim(ol);
        else if (!seen[other]) { seen[other] = 1; patch[patchLen++] = other; }
      }
      if (p < lastRow) {
        const other = p + width;
        const ol = labels[other];
        if (ol !== label) addRim(ol);
        else if (!seen[other]) { seen[other] = 1; patch[patchLen++] = other; }
      }
    }
    if (patchLen >= least || !rimKeys.length) continue;
    let bestIdx = 0;
    for (let i = 1; i < rimKeys.length; i += 1) {
      if (rimCounts[i] > rimCounts[bestIdx]) bestIdx = i;
    }
    const taken = rimKeys[bestIdx];
    for (let i = 0; i < patchLen; i += 1) labels[patch[i]] = taken;
  }
}

/** How the picture is looked at: from in front of it, square to it, far away; `flip` is -1 for a mirrored picture. */
function pictureView(image: ReferenceImageShape) {
  const matrix = paintBodyMatrix(image);
  const [x, y, z] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  matrix.extractBasis(x, y, z);
  const up = z.normalize().negate();
  const facing = y.normalize();
  const right = new THREE.Vector3().crossVectors(up, facing);
  const origin = new THREE.Vector3(0, image.height, 0).applyMatrix4(matrix);
  const view: PaintLassoView & { origin: THREE.Vector3; right: THREE.Vector3; up: THREE.Vector3; forward: THREE.Vector3 } = {
    origin, right, up, forward: facing.negate(), perspective: false,
  };
  return { view, flip: x.dot(right) < 0 ? -1 : 1 };
}

/** The picture ready to be laid onto bodies: the shape of each colour across the view, in mm from the picture's middle. */
export type PreparedPicturePaint = {
  areas: PictureAreas;
  view: ReturnType<typeof pictureView>["view"];
  flip: number;
  /** mm per pixel across and down. */
  pixel: [number, number];
  colors: Array<{ color: string; section: CrossSection }>;
  release: () => void;
};

/** Traces the picture's colours for painting; `release` it when all bodies are done. */
export function preparePicturePaint(runtime: ManifoldToplevel, image: ReferenceImageShape, found: PictureAreas): PreparedPicturePaint {
  const areas = enlargedAreas(found);
  const { view, flip } = pictureView(image);
  const { width, height, labels, palette } = areas;
  const pixel: [number, number] = [shapeWidth(image) / width, shapeDepth(image) / height];
  const colors: PreparedPicturePaint["colors"] = [];
  let prepared!: PreparedPicturePaint;
  const release = () => {
    colors.splice(0).forEach(({ section }) => section.delete());
    const owned = prepared ? pictureOwned.get(prepared) : undefined;
    if (owned) {
      owned.forEach((item) => item.delete());
      owned.clear();
    }
  };
  const [halfWidth, halfDepth] = [shapeWidth(image) / 2, shapeDepth(image) / 2];
  const sheet = new runtime.CrossSection([[[-halfWidth, -halfDepth], [halfWidth, -halfDepth], [halfWidth, halfDepth], [-halfWidth, halfDepth]]]);
  // Collect per-colour pixel bounds and indices in a single pass so each colour's blur and marching-squares trace
  // operates only on its tight padded sub-grid rather than the full image.
  const paletteCount = palette.length;
  const cMinX = new Int32Array(paletteCount).fill(width);
  const cMaxX = new Int32Array(paletteCount).fill(-1);
  const cMinY = new Int32Array(paletteCount).fill(height);
  const cMaxY = new Int32Array(paletteCount).fill(-1);
  const colorPixels: number[][] = Array.from({ length: paletteCount }, () => []);
  for (let y = 0; y < height; y += 1) {
    const row = y * width;
    for (let x = 0; x < width; x += 1) {
      const lbl = labels[row + x];
      if (lbl < 0 || lbl >= paletteCount) continue;
      colorPixels[lbl].push(row + x);
      if (x < cMinX[lbl]) cMinX[lbl] = x;
      if (x > cMaxX[lbl]) cMaxX[lbl] = x;
      if (y < cMinY[lbl]) cMinY[lbl] = y;
      if (y > cMaxY[lbl]) cMaxY[lbl] = y;
    }
  }
  const [fullGridWidth, fullGridHeight] = [width + 2 * PAST_EDGE + 2, height + 2 * PAST_EDGE + 2];
  const inside = new Uint8Array(labels.length);
  const lastRow = labels.length - width;
  try {
    for (let index = 0; index < paletteCount; index += 1) {
      const color = palette[index];
      const seed = colorPixels[index];
      if (!seed.length) continue;
      let rim = seed;
      for (let i = 0; i < seed.length; i += 1) inside[seed[i]] = 1;
      const marked: number[] = seed.slice();
      for (let step = 0; step < UNDERLAP; step += 1) {
        const next: number[] = [];
        for (let i = 0; i < rim.length; i += 1) {
          const at = rim[i];
          const x = at % width;
          if (x > 0) {
            const o = at - 1;
            if (!inside[o] && labels[o] > index) { inside[o] = 1; next.push(o); marked.push(o); }
          }
          if (x < width - 1) {
            const o = at + 1;
            if (!inside[o] && labels[o] > index) { inside[o] = 1; next.push(o); marked.push(o); }
          }
          if (at >= width) {
            const o = at - width;
            if (!inside[o] && labels[o] > index) { inside[o] = 1; next.push(o); marked.push(o); }
          }
          if (at < lastRow) {
            const o = at + width;
            if (!inside[o] && labels[o] > index) { inside[o] = 1; next.push(o); marked.push(o); }
          }
        }
        rim = next;
      }
      // Sub-grid bounds in fullGrid coordinates: include PAST_EDGE extension whenever the dilated region touches an image border,
      // plus 3-pixel margin for two 3x3 softened passes + 1-pixel zero border so the softened values are those of the full grid.
      const ix0 = Math.max(0, cMinX[index] - UNDERLAP);
      const ix1 = Math.min(width - 1, cMaxX[index] + UNDERLAP);
      const iy0 = Math.max(0, cMinY[index] - UNDERLAP);
      const iy1 = Math.min(height - 1, cMaxY[index] + UNDERLAP);
      const gx0 = ix0 === 0 ? 0 : Math.max(0, ix0 + 1 + PAST_EDGE - 3);
      const gx1 = ix1 === width - 1 ? fullGridWidth - 1 : Math.min(fullGridWidth - 1, ix1 + 1 + PAST_EDGE + 3);
      const gy0 = iy0 === 0 ? 0 : Math.max(0, iy0 + 1 + PAST_EDGE - 3);
      const gy1 = iy1 === height - 1 ? fullGridHeight - 1 : Math.min(fullGridHeight - 1, iy1 + 1 + PAST_EDGE + 3);
      const subW = gx1 - gx0 + 1;
      const subH = gy1 - gy0 + 1;
      const field = new Float32Array(subW * subH);
      const yFrom = Math.max(1, gy0);
      const yTo = Math.min(fullGridHeight - 2, gy1);
      const xFrom = Math.max(1, gx0);
      const xTo = Math.min(fullGridWidth - 2, gx1);
      for (let gy = yFrom; gy <= yTo; gy += 1) {
        const srcRow = Math.min(height - 1, Math.max(0, gy - 1 - PAST_EDGE)) * width;
        const dstRow = (gy - gy0) * subW;
        for (let gx = xFrom; gx <= xTo; gx += 1) {
          field[dstRow + (gx - gx0)] = inside[srcRow + Math.min(width - 1, Math.max(0, gx - 1 - PAST_EDGE))];
        }
      }
      for (let i = 0; i < marked.length; i += 1) inside[marked[i]] = 0;
      // Softened twice, the steps of the pixels become a smooth line.
      const rings = fieldRings(softened(softened(field, subW, subH), subW, subH), subW, subH, 0.5)
        .map((ring) => plainRing(ring, OUTLINE_TOLERANCE))
        .filter((ring) => ring.length >= 3);
      if (!rings.length) continue;
      const traced = new runtime.CrossSection(
        rings.map((ring) => ring.map(({ x, y }): [number, number] => [(x + gx0 - PAST_EDGE - width / 2) * pixel[0] * flip, (height / 2 - (y + gy0) + PAST_EDGE) * pixel[1]])),
        "EvenOdd",
      );
      try {
        const clipped = traced.intersect(sheet);
        const { min, max } = clipped.bounds();
        sectionBounds.set(clipped, { minX: min[0], maxX: max[0], minY: min[1], maxY: max[1] });
        colors.push({ color, section: clipped });
      } finally {
        traced.delete();
      }
    }
  } catch (error) {
    release();
    throw error;
  } finally {
    sheet.delete();
  }
  prepared = { areas, view, flip, pixel, colors, release };
  return prepared;
}

type Box = { minX: number; maxX: number; minY: number; maxY: number };

/** A body's mesh as it stands in the world, and its box across the view and depth along the view. */
type SeenBody = { shape: WorkplaneShape; mesh: MeshData; box: Box; minDepth: number; maxDepth: number; bvh: MeshBVH; geometry: THREE.BufferGeometry };

/** What hides part of a target body from the picture: a whole body in front of it, or traced rings where two interlock. */
type PictureBlocker =
  | { kind: "mesh"; mesh: MeshData }
  | { kind: "rings"; rings: Array<Array<[number, number]>> };

/** Per-picture blockers found by picturePaintTargets for each target body id, so covered parts stay unpainted. */
const pictureBlockers = new WeakMap<PreparedPicturePaint, Map<string, PictureBlocker[]>>();
/** Cached 2D bounds of each colour's CrossSection so picturePaintSteps skips non-overlapping colours without WASM calls. */
const sectionBounds = new WeakMap<CrossSection, Box>();
/** Extra WASM resources allocated during a picture paint run, released if a caller abandons a generator early. */
const pictureOwned = new WeakMap<PreparedPicturePaint, Set<{ delete(): void }>>();

function trackOwned(picture: PreparedPicturePaint, item: { delete(): void }) {
  let set = pictureOwned.get(picture);
  if (!set) {
    set = new Set();
    pictureOwned.set(picture, set);
  }
  set.add(item);
}

function releaseOwned(picture: PreparedPicturePaint, item: { delete(): void }) {
  const set = pictureOwned.get(picture);
  if (set && !set.delete(item)) return;
  item.delete();
}

/** Where a mesh lies across the view and along its line of sight. */
function extentInView(mesh: MeshData, view: PreparedPicturePaint["view"]): { box: Box; minDepth: number; maxDepth: number } {
  const box: Box = { minX: Infinity, maxX: -Infinity, minY: Infinity, maxY: -Infinity };
  let minDepth = Infinity;
  let maxDepth = -Infinity;
  const point = new THREE.Vector3();
  mesh.vertices.forEach((vertex) => {
    point.set(...vertex).sub(view.origin);
    const [x, y, z] = [point.dot(view.right), point.dot(view.up), point.dot(view.forward)];
    if (x < box.minX) box.minX = x;
    if (x > box.maxX) box.maxX = x;
    if (y < box.minY) box.minY = y;
    if (y > box.maxY) box.maxY = y;
    if (z < minDepth) minDepth = z;
    if (z > maxDepth) maxDepth = z;
  });
  return { box, minDepth, maxDepth };
}

function seenBody(shape: WorkplaneShape, opaque: WorkplaneShape, view: PreparedPicturePaint["view"]): SeenBody | null {
  const mesh = meshForShape(opaque);
  if (!mesh.faces.length) return null;
  const { box, minDepth, maxDepth } = extentInView(mesh, view);
  const positions = new Float32Array(mesh.vertices.length * 3);
  mesh.vertices.forEach((vertex, index) => positions.set(vertex, index * 3));
  const indices = new Uint32Array(mesh.faces.length * 3);
  for (let face = 0; face < mesh.faces.length; face += 1) {
    const [a, b, c] = mesh.faces[face];
    indices[face * 3] = a;
    indices[face * 3 + 1] = b;
    indices[face * 3 + 2] = c;
  }
  const geometry = new THREE.BufferGeometry();
  try {
    geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geometry.setIndex(new THREE.BufferAttribute(indices, 1));
    return { shape, mesh, box, minDepth, maxDepth, bvh: new MeshBVH(geometry), geometry };
  } catch (error) {
    geometry.dispose();
    throw error;
  }
}

/** The middles of painted pixels over this box, across the view, evenly taken, at most SIGHT_SAMPLES. */
function paintedPlaces({ areas, pixel, flip }: PreparedPicturePaint, box: Box): Array<[number, number]> {
  const { width, height, labels } = areas;
  const across = [(box.minX * flip) / pixel[0] + width / 2, (box.maxX * flip) / pixel[0] + width / 2].sort((a, b) => a - b);
  const fromX = Math.max(0, Math.ceil(across[0] - 0.5));
  const toX = Math.min(width - 1, Math.floor(across[1] - 0.5));
  const fromY = Math.max(0, Math.ceil(height / 2 - box.maxY / pixel[1] - 0.5));
  const toY = Math.min(height - 1, Math.floor(height / 2 - box.minY / pixel[1] - 0.5));
  const places: Array<[number, number]> = [];
  for (let y = fromY; y <= toY; y += 1) {
    for (let x = fromX; x <= toX; x += 1) {
      if (labels[y * width + x] >= 0) places.push([(x + 0.5 - width / 2) * pixel[0] * flip, (height / 2 - y - 0.5) * pixel[1]]);
    }
  }
  if (places.length <= SIGHT_SAMPLES) return places;
  // One from each of SIGHT_SAMPLES equal stretches, each at another spot in it: every so many-th one stood in a single
  // column wherever the rows were a multiple of the samples (400 or 800 rows), and whatever lay beside it went unseen.
  return Array.from({ length: SIGHT_SAMPLES }, (_, index) => {
    const spot = (index * 0.6180339887498949) % 1;
    return places[Math.floor(((index + spot) * places.length) / SIGHT_SAMPLES)];
  });
}

/**
 * The opaque part of a body that stops the picture (matching paintOccluders): a bundle with its see-through and hole
 * parts hidden so its solid parts stay in place, or null where nothing stops the picture.
 */
function opaquePictureShape(shape: WorkplaneShape): WorkplaneShape | null {
  if (shape.hidden || shape.hole || shape.transparent || shape.previewOnly || isNonSolidShape(shape) || isKeepShapeZone(shape)) return null;
  if (shape.groupOperation !== "bundle" || !shape.groupedShapes?.length) return shape;
  const parts = shape.groupedShapes.map(opaquePictureShape);
  if (parts.every((part) => part === null)) return null;
  if (parts.every((part, index) => part === shape.groupedShapes![index])) return shape;
  return { ...shape, groupedShapes: parts.map((part, index) => part ?? { ...shape.groupedShapes![index], hidden: true }) };
}

/** What the picture passes through: hidden, see-through, preview, holes, keep-size zones, non-solids and empty bundles. */
export function picturePassesThrough(shape: WorkplaneShape) {
  return opaquePictureShape(shape) === null;
}

/** Traced 2D rings of the pixels inside `overlap` where `other` stands closer to the picture than `body`. */
function interlockedCoverRings(picture: PreparedPicturePaint, overlap: Box, body: SeenBody, other: SeenBody, depthOf: (entry: SeenBody, x: number, y: number) => number): Array<Array<[number, number]>> {
  const { areas, pixel, flip } = picture;
  const { width, height, labels } = areas;
  const across = [(overlap.minX * flip) / pixel[0] + width / 2, (overlap.maxX * flip) / pixel[0] + width / 2].sort((a, b) => a - b);
  const fromX = Math.max(0, Math.floor(across[0]));
  const toX = Math.min(width - 1, Math.ceil(across[1]));
  const fromY = Math.max(0, Math.floor(height / 2 - overlap.maxY / pixel[1]));
  const toY = Math.min(height - 1, Math.ceil(height / 2 - overlap.minY / pixel[1]));
  const spanX = toX - fromX + 1;
  const spanY = toY - fromY + 1;
  if (spanX <= 0 || spanY <= 0) return [];
  const gridWidth = spanX + 2;
  const gridHeight = spanY + 2;
  const field = new Float32Array(gridWidth * gridHeight);
  let any = false;
  for (let py = fromY; py <= toY; py += 1) {
    for (let px = fromX; px <= toX; px += 1) {
      if (labels[py * width + px] < 0) continue;
      const vx = (px + 0.5 - width / 2) * pixel[0] * flip;
      const vy = (height / 2 - py - 0.5) * pixel[1];
      const depth = depthOf(body, vx, vy);
      if (depth < Infinity && depthOf(other, vx, vy) < depth - 1e-4) {
        field[(py - fromY + 1) * gridWidth + (px - fromX + 1)] = 1;
        any = true;
      }
    }
  }
  if (!any) return [];
  return fieldRings(field, gridWidth, gridHeight, 0.5)
    .map((ring) => plainRing(ring, OUTLINE_TOLERANCE))
    .filter((ring) => ring.length >= 3)
    .map((ring) => ring.map(({ x, y }): [number, number] => [(fromX + x - width / 2) * pixel[0] * flip, (height / 2 - (fromY + y)) * pixel[1]]));
}

/**
 * The bodies the picture reaches first, of those that can be painted, and how many it reaches that cannot be: locked
 * ones, bundles and groups showing their parts' colours. Hidden, see-through and preview bodies, holes and keep-size
 * zones are passed through.
 */
export function picturePaintTargets(picture: PreparedPicturePaint, shapes: readonly WorkplaneShape[]): { targets: WorkplaneShape[]; leftOut: WorkplaneShape[] } {
  const { view } = picture;
  const bodies: SeenBody[] = [];
  const targets: WorkplaneShape[] = [];
  const leftOut: WorkplaneShape[] = [];
  const blockersByTarget = new Map<string, PictureBlocker[]>();
  try {
    for (const shape of shapes) {
      const opaque = opaquePictureShape(shape);
      if (!opaque) continue;
      const body = seenBody(shape, opaque, view);
      if (body) bodies.push(body);
    }
    const ray = new THREE.Ray();
    ray.direction.copy(view.forward);
    // Far enough in front of everything, whichever side of the picture it stands on.
    let nearest = 0;
    for (const { minDepth } of bodies) nearest = Math.min(nearest, minDepth);
    const depthOf = (body: SeenBody, x: number, y: number) => {
      if (x < body.box.minX || x > body.box.maxX || y < body.box.minY || y > body.box.maxY) return Infinity;
      ray.origin.copy(view.origin).addScaledVector(view.right, x).addScaledVector(view.up, y).addScaledVector(view.forward, nearest - 1);
      return body.bvh.raycastFirst(ray, THREE.DoubleSide)?.distance ?? Infinity;
    };
    for (const body of bodies) {
      const others = bodies.filter((other) => other !== body
        && other.minDepth < body.maxDepth - 1e-4
        && other.box.minX < body.box.maxX && other.box.maxX > body.box.minX
        && other.box.minY < body.box.maxY && other.box.maxY > body.box.minY);
      const reached = paintedPlaces(picture, body.box).some(([x, y]) => {
        const depth = depthOf(body, x, y);
        return depth < Infinity && others.every((other) => depthOf(other, x, y) >= depth - 1e-4);
      });
      if (!reached) continue;
      if (!canPaintShape(body.shape) || body.shape.locked) {
        leftOut.push(body.shape);
        continue;
      }
      targets.push(body.shape);
      if (!others.length) continue;
      const blockers: PictureBlocker[] = [];
      for (const other of others) {
        if (other.maxDepth <= body.minDepth + 1e-4) {
          blockers.push({ kind: "mesh", mesh: other.mesh });
          continue;
        }
        const overlap: Box = {
          minX: Math.max(body.box.minX, other.box.minX),
          maxX: Math.min(body.box.maxX, other.box.maxX),
          minY: Math.max(body.box.minY, other.box.minY),
          maxY: Math.min(body.box.maxY, other.box.maxY),
        };
        let blocksAny = false;
        let behindAny = false;
        for (const [x, y] of paintedPlaces(picture, overlap)) {
          const depth = depthOf(body, x, y);
          const otherDepth = depthOf(other, x, y);
          if (depth < Infinity && otherDepth < depth - 1e-4) blocksAny = true;
          else if (otherDepth < Infinity && depth < otherDepth - 1e-4) behindAny = true;
          if (blocksAny && behindAny) break;
        }
        if (!blocksAny) continue;
        if (!behindAny) {
          blockers.push({ kind: "mesh", mesh: other.mesh });
        } else {
          const rings = interlockedCoverRings(picture, overlap, body, other, depthOf);
          if (rings.length) blockers.push({ kind: "rings", rings });
        }
      }
      if (blockers.length) blockersByTarget.set(body.shape.id, blockers);
    }
  } finally {
    bodies.forEach(({ geometry }) => geometry.dispose());
  }
  pictureBlockers.set(picture, blockersByTarget);
  return { targets, leftOut };
}

/** A 3D mesh's 2D shadow in the picture's view coordinates (right, up). Caller deletes the returned CrossSection. */
function projectedMeshCover(runtime: ManifoldToplevel, mesh: MeshData, view: PreparedPicturePaint["view"]): CrossSection | null {
  const point = new THREE.Vector3();
  const vertices: Array<[number, number, number]> = mesh.vertices.map((vertex) => {
    point.set(...vertex).sub(view.origin);
    // (right, up, -forward) is right-handed, so outward winding is kept for Manifold.project().
    return [point.dot(view.right), point.dot(view.up), -point.dot(view.forward)];
  });
  let solid: ReturnType<typeof closedMeshSolid> | null = null;
  try {
    solid = closedMeshSolid(runtime, { name: mesh.name, vertices, faces: mesh.faces });
    if (solid.status() === "NoError" && solid.numTri() > 0) return solid.project();
  } catch (error) {
    noteManifoldFault(error);
  } finally {
    try {
      solid?.delete();
    } catch {
      // Already freed.
    }
  }
  // Fallback for open meshes: union of projected non-degenerate triangles.
  const parts: CrossSection[] = [];
  try {
    for (const [a, b, c] of mesh.faces) {
      const [ax, ay] = vertices[a];
      const [bx, by] = vertices[b];
      const [cx, cy] = vertices[c];
      const area2 = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay);
      if (Math.abs(area2) <= 1e-8) continue;
      const tri: Array<[number, number]> = area2 > 0 ? [[ax, ay], [bx, by], [cx, cy]] : [[ax, ay], [cx, cy], [bx, by]];
      parts.push(new runtime.CrossSection([tri], "NonZero"));
    }
    if (!parts.length) return null;
    return parts.length === 1 ? parts.pop()! : runtime.CrossSection.union(parts);
  } finally {
    parts.forEach((part) => part.delete());
  }
}

/** A hair wider than an occluder's shadow (mm) so flush edges do not sit coplanar with the target's sides in Manifold.split. */
const COVER_LEEWAY = 2e-3;

/** Combined 2D cover standing in front of `shape` from `picture.view`, or null when nothing covers it. */
function coverInFrontOf(runtime: ManifoldToplevel, picture: PreparedPicturePaint, shape: WorkplaneShape): CrossSection | null {
  const blockers = pictureBlockers.get(picture)?.get(shape.id);
  if (!blockers?.length) return null;
  const pieces: CrossSection[] = [];
  let combined: CrossSection | null = null;
  try {
    for (const blocker of blockers) {
      const piece = blocker.kind === "mesh"
        ? projectedMeshCover(runtime, blocker.mesh, picture.view)
        : new runtime.CrossSection(blocker.rings, "EvenOdd");
      if (piece && !piece.isEmpty()) pieces.push(piece);
      else piece?.delete();
    }
    if (!pieces.length) return null;
    combined = pieces.length === 1 ? pieces.pop()! : runtime.CrossSection.union(pieces);
    return combined.offset(COVER_LEEWAY, "Miter");
  } finally {
    combined?.delete();
    pieces.forEach((piece) => piece.delete());
  }
}

function signedRingArea(ring: ReadonlyArray<readonly [number, number]>) {
  let twice = 0;
  for (let index = 0; index < ring.length; index += 1) {
    const [x, y] = ring[index];
    const [nextX, nextY] = ring[(index + 1) % ring.length];
    twice += x * nextY - nextX * y;
  }
  return twice / 2;
}

function ringArea(ring: ReadonlyArray<readonly [number, number]>) {
  return Math.abs(signedRingArea(ring));
}

function pointInRing(point: readonly [number, number], ring: ReadonlyArray<readonly [number, number]>) {
  const [px, py] = point;
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if ((yi > py) !== (yj > py) && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

function joinedLength(rings: ReadonlyArray<ReadonlyArray<[number, number]>>) {
  if (!rings.length) return 0;
  let sum = 2 * (rings.length - 1);
  for (const ring of rings) sum += ring.length;
  return sum;
}

/**
 * Several rings as one closed line, as a lasso stroke holds one: from ring to ring over a bridge walked there and
 * back, which encloses nothing. The holes run the other way round than the outlines, so they stay open.
 * Uses Prim's minimum spanning tree with per-ring bounding-box pruning so noisy pictures stay fast.
 */
export function joinedRings(rings: ReadonlyArray<ReadonlyArray<[number, number]>>): Array<[number, number]> {
  const count = rings.length;
  if (count === 0) return [];
  if (count === 1) return rings[0].map(([x, y]): [number, number] => [x, y]);
  const boxes = new Float64Array(count * 4);
  for (let r = 0; r < count; r += 1) {
    const ring = rings[r];
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (let i = 0; i < ring.length; i += 1) {
      const x = ring[i][0];
      const y = ring[i][1];
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
    boxes[r * 4] = minX;
    boxes[r * 4 + 1] = minY;
    boxes[r * 4 + 2] = maxX;
    boxes[r * 4 + 3] = maxY;
  }
  const boxDistSq = (a: number, b: number) => {
    const dx = boxes[a * 4 + 2] < boxes[b * 4] ? boxes[b * 4] - boxes[a * 4 + 2] : boxes[b * 4 + 2] < boxes[a * 4] ? boxes[a * 4] - boxes[b * 4 + 2] : 0;
    const dy = boxes[a * 4 + 3] < boxes[b * 4 + 1] ? boxes[b * 4 + 1] - boxes[a * 4 + 3] : boxes[b * 4 + 3] < boxes[a * 4 + 1] ? boxes[a * 4 + 1] - boxes[b * 4 + 3] : 0;
    return dx * dx + dy * dy;
  };
  const inTree = new Uint8Array(count);
  inTree[0] = 1;
  const bestDist = new Float64Array(count).fill(Infinity);
  const bestParent = new Int32Array(count);
  const bestFrom = new Int32Array(count);
  const bestTo = new Int32Array(count);
  const children: Array<Map<number, Array<{ ring: number; to: number }>> | null> = new Array(count).fill(null);

  const updateFrom = (added: number) => {
    const src = rings[added];
    for (let r = 1; r < count; r += 1) {
      if (inTree[r] || boxDistSq(added, r) >= bestDist[r]) continue;
      const dst = rings[r];
      let limit = bestDist[r];
      let foundFrom = -1;
      let foundTo = -1;
      for (let to = 0; to < dst.length; to += 1) {
        const x = dst[to][0];
        const y = dst[to][1];
        for (let from = 0; from < src.length; from += 1) {
          const dx = x - src[from][0];
          const dy = y - src[from][1];
          const d = dx * dx + dy * dy;
          if (d < limit) {
            limit = d;
            foundFrom = from;
            foundTo = to;
          }
        }
      }
      if (foundFrom >= 0) {
        bestDist[r] = limit;
        bestParent[r] = added;
        bestFrom[r] = foundFrom;
        bestTo[r] = foundTo;
      }
    }
  };

  updateFrom(0);
  for (let step = 1; step < count; step += 1) {
    let next = -1;
    let smallest = Infinity;
    for (let r = 1; r < count; r += 1) {
      if (!inTree[r] && bestDist[r] < smallest) {
        smallest = bestDist[r];
        next = r;
      }
    }
    if (next < 0) break;
    inTree[next] = 1;
    const parent = bestParent[next];
    let map = children[parent];
    if (!map) {
      map = new Map();
      children[parent] = map;
    }
    const at = bestFrom[next];
    const list = map.get(at);
    if (list) list.push({ ring: next, to: bestTo[next] });
    else map.set(at, [{ ring: next, to: bestTo[next] }]);
    updateFrom(next);
  }

  // Iterative DFS emitting each ring once around from its entry vertex, walking out and back over every child bridge.
  const line: Array<[number, number]> = [];
  type Frame = { ring: number; start: number; offset: number; len: number; childIdx: number; pending: Array<{ ring: number; to: number }> | null; returnTo: [number, number] | null };
  const stack: Frame[] = [{ ring: 0, start: 0, offset: 0, len: rings[0].length, childIdx: 0, pending: null, returnTo: null }];
  while (stack.length) {
    const frame = stack[stack.length - 1];
    if (frame.pending && frame.childIdx < frame.pending.length) {
      const child = frame.pending[frame.childIdx++];
      const parentRing = rings[frame.ring];
      const vertexIndex = (frame.start + frame.offset - 1) % parentRing.length;
      stack.push({
        ring: child.ring,
        start: child.to,
        offset: 0,
        len: rings[child.ring].length + 1,
        childIdx: 0,
        pending: null,
        returnTo: parentRing[vertexIndex],
      });
      continue;
    }
    frame.pending = null;
    if (frame.offset < frame.len) {
      const ring = rings[frame.ring];
      const vertexIndex = (frame.start + frame.offset) % ring.length;
      const isFinalReturn = frame.len > ring.length && frame.offset === frame.len - 1;
      line.push(ring[vertexIndex]);
      frame.offset += 1;
      if (!isFinalReturn) {
        const attached = children[frame.ring]?.get(vertexIndex);
        if (attached?.length) {
          frame.pending = attached;
          frame.childIdx = 0;
        }
      }
      continue;
    }
    stack.pop();
    if (frame.returnTo) line.push(frame.returnTo);
  }
  return line;
}

/** Simplifies a set of rings just enough that their joined outline fits within PAINT_MAX_OUTLINE_POINTS. */
function fitRingsToOutlineLimit(rings: ReadonlyArray<ReadonlyArray<[number, number]>>): Array<[number, number]> {
  if (joinedLength(rings) <= PAINT_MAX_OUTLINE_POINTS) return joinedRings(rings);
  let tol = 0.01;
  let current = rings.map((ring) => ring.map(([x, y]) => ({ x, y })));
  for (let round = 0; round < 16; round += 1) {
    const next = current.map((ring) => (ring.length > 4 ? plainRing(ring, tol) : ring)).filter((ring) => ring.length >= 3);
    const tuples = next.map((ring) => ring.map(({ x, y }): [number, number] => [x, y]));
    if (tuples.length && joinedLength(tuples) <= PAINT_MAX_OUTLINE_POINTS) return joinedRings(tuples);
    tol *= 2;
  }
  const fallback = current.map((ring) => (ring.length > 4 ? plainRing(ring, tol) : ring))
    .filter((ring) => ring.length >= 3)
    .map((ring) => ring.map(({ x, y }): [number, number] => [x, y]));
  return fallback.length ? joinedRings(fallback) : [];
}

/** Splits rings that still exceed PAINT_MAX_OUTLINE_POINTS at max depth into independent outer+holes outlines. */
function splitRingsToOutlineLimit(rings: ReadonlyArray<ReadonlyArray<[number, number]>>): Array<Array<[number, number]>> {
  const outers: Array<{ ring: ReadonlyArray<[number, number]>; area: number; holes: Array<ReadonlyArray<[number, number]>> }> = [];
  const holes: Array<ReadonlyArray<[number, number]>> = [];
  for (const ring of rings) {
    const signed = signedRingArea(ring);
    if (signed < 0) holes.push(ring);
    else outers.push({ ring, area: signed, holes: [] });
  }
  if (!outers.length) return [fitRingsToOutlineLimit(rings)].filter((line) => line.length >= 3);
  for (const hole of holes) {
    let owner = -1;
    let smallest = Infinity;
    for (let i = 0; i < outers.length; i += 1) {
      if (outers[i].area < smallest && pointInRing(hole[0], outers[i].ring)) {
        smallest = outers[i].area;
        owner = i;
      }
    }
    if (owner >= 0) outers[owner].holes.push(hole);
  }
  const out: Array<Array<[number, number]>> = [];
  let batch: Array<ReadonlyArray<[number, number]>> = [];
  let batchLen = 0;
  for (const component of outers) {
    const group = [component.ring, ...component.holes];
    const groupLen = joinedLength(group);
    if (groupLen > PAINT_MAX_OUTLINE_POINTS) {
      if (batch.length) {
        out.push(joinedRings(batch));
        batch = [];
        batchLen = 0;
      }
      const fitted = fitRingsToOutlineLimit(group);
      if (fitted.length >= 3) out.push(fitted);
      continue;
    }
    const added = batch.length ? groupLen + 2 : groupLen;
    if (batch.length && batchLen + added > PAINT_MAX_OUTLINE_POINTS) {
      out.push(joinedRings(batch));
      batch = [...group];
      batchLen = groupLen;
    } else {
      batch.push(...group);
      batchLen += added;
    }
  }
  if (batch.length) out.push(joinedRings(batch));
  return out;
}

/** A colour's shape inside the box as lines of a lasso each; a shape with too many points for one is halved. */
function outlinesIn(runtime: ManifoldToplevel, section: CrossSection, box: Box, depth = 0): Array<Array<[number, number]>> {
  const frame = new runtime.CrossSection([[[box.minX, box.minY], [box.maxX, box.minY], [box.maxX, box.maxY], [box.minX, box.maxY]]]);
  let share: CrossSection | null = null;
  try {
    share = section.intersect(frame);
    const rings = (share.toPolygons() as Array<Array<[number, number]>>)
      .map((ring) => ring.map(([x, y]): [number, number] => [x, y]))
      .filter((ring) => ring.length >= 3 && ringArea(ring) >= LEAST_PIECE);
    if (!rings.length) return [];
    // Every ring after the first adds its first point again and the point the bridge left from.
    if (joinedLength(rings) <= PAINT_MAX_OUTLINE_POINTS) return [joinedRings(rings)];
    if (depth >= 12) return splitRingsToOutlineLimit(rings);
    // Tighten to the geometry's own bounds so a small logo off-centre on a large body splits right away instead of burning all 12 halvings on empty space.
    const { min, max } = share.bounds();
    const tight: Box = {
      minX: Math.max(box.minX, min[0]),
      maxX: Math.min(box.maxX, max[0]),
      minY: Math.max(box.minY, min[1]),
      maxY: Math.min(box.maxY, max[1]),
    };
    const spanX = tight.maxX - tight.minX;
    const spanY = tight.maxY - tight.minY;
    if (Math.max(spanX, spanY) <= 1e-4) return splitRingsToOutlineLimit(rings);
    const wide = spanX >= spanY;
    const middle = wide ? (tight.minX + tight.maxX) / 2 : (tight.minY + tight.maxY) / 2;
    return [
      ...outlinesIn(runtime, share, wide ? { ...tight, maxX: middle } : { ...tight, maxY: middle }, depth + 1),
      ...outlinesIn(runtime, share, wide ? { ...tight, minX: middle } : { ...tight, minY: middle }, depth + 1),
    ];
  } finally {
    frame.delete();
    share?.delete();
  }
}

/**
 * The body with its share of the picture on it, over the paint it has already, or null when nothing of the picture
 * lands on it. A stroke that finds nothing on the body is left out, as in the paint tool: it would only sit in the file.
 * It stops before every colour and every stroke, as one takes seconds on a large mesh: the page can breathe there, or
 * the run be given up. Stops early once a body passes PAINT_MAX_STROKES so a noisy picture never cuts thousands of strokes.
 */
export function* picturePaintSteps(runtime: ManifoldToplevel, picture: PreparedPicturePaint, shape: WorkplaneShape): Generator<void, WorkplaneShape | null, void> {
  const mesh = meshForShape(shape);
  if (!mesh.faces.length) return null;
  const { box: across } = extentInView(mesh, picture.view);
  // A little past the body, so its own edge is not cut a second time by the frame.
  const box: Box = { minX: across.minX - 0.5, maxX: across.maxX + 0.5, minY: across.minY - 0.5, maxY: across.maxY + 0.5 };
  const revision = manifoldRevision();
  const trackedRuntime = loadedManifoldRuntime() === runtime;
  let painted = shape;
  let current: PaintedMesh | null = shape.paint?.length ? paintedBodyMesh(shape) : null;
  let skipped = current?.skipped ?? 0;
  let kernelBroke = false;
  const cover = coverInFrontOf(runtime, picture, shape);
  if (cover) trackOwned(picture, cover);
  try {
    for (const { color, section } of picture.colors) {
      const sb = sectionBounds.get(section);
      if (sb && (sb.maxX < box.minX || sb.minX > box.maxX || sb.maxY < box.minY || sb.minY > box.maxY)) continue;
      const visible = cover ? section.subtract(cover) : section;
      let outlines: Array<Array<[number, number]>>;
      try {
        outlines = outlinesIn(runtime, visible, box);
      } finally {
        if (visible !== section) visible.delete();
      }
      for (const outline of outlines) {
        const stroke = paintLassoStroke(shape, picture.view, outline, { ...DEFAULT_PAINT_TOOL, mode: "lasso", color });
        if (!stroke) continue;
        yield;
        const nextPaint = [...(painted.paint ?? []), stroke];
        const next = { ...painted, paint: nextPaint };
        const liveRuntime = !trackedRuntime || loadedManifoldRuntime() === runtime ? runtime : null;
        const added = appendPaintStrokeOnMesh(liveRuntime, painted, current, stroke, nextPaint);
        if (trackedRuntime && liveRuntime && loadedManifoldRuntime() !== runtime) kernelBroke = true;
        if (added.skipped > skipped) continue;
        painted = next;
        current = added;
        skipped = added.skipped;
        if (painted.paint!.length > PAINT_MAX_STROKES) return painted;
      }
    }
  } finally {
    if (cover) releaseOwned(picture, cover);
  }
  if (painted !== shape && current) {
    if (kernelBroke && painted.paint) manifoldBrokeOn(painted.paint);
    rememberPaintedBodyMesh(painted, current, revision);
  }
  return painted === shape ? null : painted;
}

/** picturePaintSteps in one go. */
export function withPicturePaint(runtime: ManifoldToplevel, picture: PreparedPicturePaint, shape: WorkplaneShape): WorkplaneShape | null {
  const steps = picturePaintSteps(runtime, picture, shape);
  for (;;) {
    const step = steps.next();
    if (step.done) return step.value;
  }
}
