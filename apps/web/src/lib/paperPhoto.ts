import type { RasterPixels } from "@/lib/rasterTrace";

/*
 * A photo with a sheet of paper in it, made true to scale: tools laid on a sheet of A4 and photographed
 * from above come out as a picture of the sheet alone, seen straight from above, in which one pixel is a
 * known share of a millimetre. The sheet is the ruler - its size is a standard - and its four corners say
 * how the camera was tilted, so the tilt can be taken out again.
 *
 * The steps: the sheet is the largest light patch of the picture (lightest in its weakest colour, so a
 * yellow table is not taken for paper); round that patch the smallest four-sided outline is laid, so a
 * tool that reaches over the sheet's edge or a bent corner does not pull a corner in; each side is then
 * laid again through the points where the sheet's own edge was found, to a share of a pixel; and the
 * picture inside the four corners is read out through the projection that maps them onto the sheet's
 * rectangle. Only what lies flat on the sheet is true to scale afterwards: a thick tool photographed
 * from close by looks larger than it is, so the photo is best taken from far above.
 */

export type PaperPoint = { x: number; y: number };
/** The sheet's corners in the picture's pixels, as the picture shows them: top left, top right, bottom right, bottom left. */
export type PaperCorners = [PaperPoint, PaperPoint, PaperPoint, PaperPoint];

/** The sheets a photo can be taken on: the ISO sizes, the North American ones, or a size typed in. */
export type PaperFormat = "a3" | "a4" | "a5" | "a6" | "b5" | "letter" | "legal" | "tabloid" | "halfLetter" | "executive" | "custom";
/** A sheet's two sides in mm, the short one first. */
export type PaperSides = { short: number; long: number };

export const PAPER_FORMATS: Record<Exclude<PaperFormat, "custom">, PaperSides> = {
  a3: { short: 297, long: 420 },
  a4: { short: 210, long: 297 },
  a5: { short: 148, long: 210 },
  a6: { short: 105, long: 148 },
  b5: { short: 176, long: 250 },
  letter: { short: 215.9, long: 279.4 },
  legal: { short: 215.9, long: 355.6 },
  tabloid: { short: 279.4, long: 431.8 },
  halfLetter: { short: 139.7, long: 215.9 },
  executive: { short: 184.15, long: 266.7 },
};
/** The names the sheets go by, with their sizes as their standards state them; they are the same in every language. */
export const PAPER_FORMAT_NAMES: Record<Exclude<PaperFormat, "custom">, string> = {
  a3: "A3 (297 × 420 mm)",
  a4: "A4 (210 × 297 mm)",
  a5: "A5 (148 × 210 mm)",
  a6: "A6 (105 × 148 mm)",
  b5: "B5 (176 × 250 mm)",
  letter: "Letter (8.5 × 11 in)",
  legal: "Legal (8.5 × 14 in)",
  tabloid: "Tabloid (11 × 17 in)",
  halfLetter: "Half Letter (5.5 × 8.5 in)",
  executive: "Executive (7.25 × 10.5 in)",
};
export const PAPER_FORMAT_IDS = [...Object.keys(PAPER_FORMATS), "custom"] as PaperFormat[];
export const DEFAULT_PAPER_FORMAT: PaperFormat = "a4";
/** The sides a sheet typed in by hand may have, in mm. */
export const MIN_PAPER_SIDE = 20;
export const MAX_PAPER_SIDE = 1000;

export function normalizePaperFormat(value: unknown): PaperFormat {
  return typeof value === "string" && (PAPER_FORMAT_IDS as string[]).includes(value) ? value as PaperFormat : DEFAULT_PAPER_FORMAT;
}

const paperSide = (value: unknown, fallback: number) => (typeof value === "number" && Number.isFinite(value) ? Math.min(MAX_PAPER_SIDE, Math.max(MIN_PAPER_SIDE, value)) : fallback);

/** A sheet's sides: the standard's, or the two typed in for a sheet of one's own (A4's where they are missing). */
export function paperSides(format: PaperFormat, custom?: { width?: number; height?: number }): PaperSides {
  if (format !== "custom") return PAPER_FORMATS[format];
  const width = paperSide(custom?.width, PAPER_FORMATS.a4.short);
  const height = paperSide(custom?.height, PAPER_FORMATS.a4.long);
  return { short: Math.min(width, height), long: Math.max(width, height) };
}

/** The smallest share of the picture the sheet must take up to be found. */
const MIN_PAPER_SHARE = 0.04;
/** Hull points nearer than this to the line through their neighbours are dropped, in pixels. */
const HULL_SLACK = 0.75;
/** How much of a side, from either end, is left out when its line is laid again: corners are often bent or covered. */
const SIDE_END_SHARE = 0.08;
/**
 * Light strokes thinner than this share of the picture's longer side are not paper: the grid lines of a cutting
 * mat that run up to the sheet would join it, and the sheet's outline would take in the whole mat (#2427).
 */
const STROKE_SHARE = 0.006;

const distance = (a: PaperPoint, b: PaperPoint) => Math.hypot(a.x - b.x, a.y - b.y);
const cross = (o: PaperPoint, a: PaperPoint, b: PaperPoint) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);

/** How white each pixel is, 0 to 255: its weakest colour, less where it is see-through; evened out over its eight neighbours. */
function whiteness({ width, height, data }: RasterPixels) {
  const raw = new Float32Array(width * height);
  for (let index = 0; index < raw.length; index += 1) {
    const at = index * 4;
    raw[index] = Math.min(data[at], data[at + 1], data[at + 2]) * (data[at + 3] / 255);
  }
  // The square of nine taken as a row of three and then a column of three: the same sums, as every value is a
  // float32 of 0 to 255 no finer than 1/255, so the double sums of up to nine are exact in any order.
  const across = new Float64Array(raw.length);
  for (let y = 0; y < height; y += 1) {
    const start = y * width;
    for (let x = 0; x < width; x += 1) {
      let sum = raw[start + x];
      if (x > 0) sum += raw[start + x - 1];
      if (x + 1 < width) sum += raw[start + x + 1];
      across[start + x] = sum;
    }
  }
  const field = new Float32Array(raw.length);
  for (let y = 0; y < height; y += 1) {
    const rows = 1 + (y > 0 ? 1 : 0) + (y + 1 < height ? 1 : 0);
    for (let x = 0; x < width; x += 1) {
      const at = y * width + x;
      let sum = across[at];
      if (y > 0) sum += across[at - width];
      if (y + 1 < height) sum += across[at + width];
      const columns = 1 + (x > 0 ? 1 : 0) + (x + 1 < width ? 1 : 0);
      field[at] = sum / (rows * columns);
    }
  }
  return field;
}

/** The level that splits a field of 0 to 255 into its dark and its light part best (Otsu). */
export function splitLevel(field: ArrayLike<number>) {
  const histogram = new Float64Array(256);
  for (let index = 0; index < field.length; index += 1) histogram[Math.min(255, Math.max(0, Math.round(field[index])))] += 1;
  let total = 0;
  let sum = 0;
  histogram.forEach((count, level) => {
    total += count;
    sum += count * level;
  });
  let below = 0;
  let belowSum = 0;
  let best = -1;
  let split = 127;
  for (let level = 0; level < 255; level += 1) {
    below += histogram[level];
    belowSum += histogram[level] * level;
    const above = total - below;
    if (below === 0 || above === 0) continue;
    const spread = below * above * (belowSum / below - (sum - belowSum) / above) ** 2;
    if (spread > best) {
      best = spread;
      split = level + 0.5;
    }
  }
  return split;
}

/**
 * How many pixels of a mask are set in the square of `radius` round each pixel; outside the picture every pixel
 * counts as `outside` (1 or 0).
 */
function squareCounts(mask: Uint8Array, width: number, height: number, radius: number, outside: number) {
  const stride = width + 1;
  // Whole counts of at most the picture's pixels: 32-bit integers hold them, at half the memory.
  const sums = new Int32Array(stride * (height + 1));
  for (let y = 0; y < height; y += 1) {
    let row = 0;
    for (let x = 0; x < width; x += 1) {
      row += mask[y * width + x];
      sums[(y + 1) * stride + x + 1] = sums[y * stride + x + 1] + row;
    }
  }
  const side = 2 * radius + 1;
  const counts = new Int32Array(width * height);
  for (let y = 0; y < height; y += 1) {
    const top = Math.max(0, y - radius);
    const bottom = Math.min(height, y + radius + 1);
    for (let x = 0; x < width; x += 1) {
      const left = Math.max(0, x - radius);
      const right = Math.min(width, x + radius + 1);
      const inside = sums[bottom * stride + right] - sums[top * stride + right] - sums[bottom * stride + left] + sums[top * stride + left];
      counts[y * width + x] = inside + outside * (side * side - (bottom - top) * (right - left));
    }
  }
  return counts;
}

/**
 * The pixels above the level without the light strokes thinner than a square of `radius` (an opening): what is
 * left is every square of that size that fits wholly into the light, so a stroke is gone and a sheet keeps its
 * straight sides. The picture's border counts as light, so a sheet that runs out of the photo keeps its edge there.
 */
function withoutThinStrokes(field: Float32Array, width: number, height: number, level: number, radius: number) {
  const light = new Uint8Array(width * height);
  for (let index = 0; index < light.length; index += 1) light[index] = field[index] > level ? 1 : 0;
  if (radius < 1) return light;
  const full = (2 * radius + 1) ** 2;
  const fits = squareCounts(light, width, height, radius, 1);
  const core = new Uint8Array(light.length);
  for (let index = 0; index < core.length; index += 1) core[index] = fits[index] >= full - 0.5 ? 1 : 0;
  const reached = squareCounts(core, width, height, radius, 0);
  const kept = new Uint8Array(light.length);
  for (let index = 0; index < kept.length; index += 1) kept[index] = reached[index] > 0.5 && light[index] ? 1 : 0;
  return kept;
}

/** The largest patch of joined pixels set in a mask: 1 where a pixel belongs to it, and how many do. */
function largestPatch(mask: Uint8Array, width: number, height: number) {
  const labels = new Int32Array(width * height);
  const stack = new Int32Array(width * height);
  let best = 0;
  let bestSize = 0;
  let label = 0;
  for (let start = 0; start < labels.length; start += 1) {
    if (labels[start] !== 0 || !mask[start]) continue;
    label += 1;
    let size = 0;
    let top = 0;
    stack[top++] = start;
    labels[start] = label;
    while (top > 0) {
      const index = stack[--top];
      size += 1;
      const x = index % width;
      const y = (index - x) / width;
      if (x > 0 && labels[index - 1] === 0 && mask[index - 1]) { labels[index - 1] = label; stack[top++] = index - 1; }
      if (x < width - 1 && labels[index + 1] === 0 && mask[index + 1]) { labels[index + 1] = label; stack[top++] = index + 1; }
      if (y > 0 && labels[index - width] === 0 && mask[index - width]) { labels[index - width] = label; stack[top++] = index - width; }
      if (y < height - 1 && labels[index + width] === 0 && mask[index + width]) { labels[index + width] = label; stack[top++] = index + width; }
    }
    if (size > bestSize) {
      bestSize = size;
      best = label;
    }
  }
  const patch = new Uint8Array(labels.length);
  for (let index = 0; index < labels.length; index += 1) patch[index] = labels[index] === best && best !== 0 ? 1 : 0;
  return { patch, size: bestSize };
}

/**
 * The points on a patch's outer edge, to a share of a pixel: in every row its first and last pixel, in every
 * column its top and bottom one, each moved to where the field crosses the level on the way to the pixel
 * outside. A pixel at the picture's border stays where it is.
 */
function edgePoints(patch: Uint8Array, field: Float32Array, width: number, height: number, level: number) {
  const points: PaperPoint[] = [];
  const crossing = (inside: number, outside: number) => {
    const span = field[inside] - field[outside];
    return span > 1e-6 ? Math.min(1, Math.max(0, (field[inside] - level) / span)) : 0.5;
  };
  for (let y = 0; y < height; y += 1) {
    let first = -1;
    let last = -1;
    for (let x = 0; x < width; x += 1) {
      if (!patch[y * width + x]) continue;
      if (first < 0) first = x;
      last = x;
    }
    if (first < 0) continue;
    points.push({ x: first + 0.5 - (first > 0 ? crossing(y * width + first, y * width + first - 1) : 0.5), y: y + 0.5 });
    points.push({ x: last + 0.5 + (last < width - 1 ? crossing(y * width + last, y * width + last + 1) : 0.5), y: y + 0.5 });
  }
  for (let x = 0; x < width; x += 1) {
    let first = -1;
    let last = -1;
    for (let y = 0; y < height; y += 1) {
      if (!patch[y * width + x]) continue;
      if (first < 0) first = y;
      last = y;
    }
    if (first < 0) continue;
    points.push({ x: x + 0.5, y: first + 0.5 - (first > 0 ? crossing(first * width + x, (first - 1) * width + x) : 0.5) });
    points.push({ x: x + 0.5, y: last + 0.5 + (last < height - 1 ? crossing(last * width + x, (last + 1) * width + x) : 0.5) });
  }
  return points;
}

/** The convex outline round some points, each corner once, without the points that lie on a straight run of it. */
export function convexOutline(points: readonly PaperPoint[]): PaperPoint[] {
  const sorted = [...points].sort((a, b) => a.x - b.x || a.y - b.y);
  if (sorted.length < 3) return sorted;
  const half = (list: readonly PaperPoint[]) => {
    const chain: PaperPoint[] = [];
    list.forEach((point) => {
      while (chain.length >= 2 && cross(chain[chain.length - 2], chain[chain.length - 1], point) <= 0) chain.pop();
      chain.push(point);
    });
    chain.pop();
    return chain;
  };
  const hull = [...half(sorted), ...half([...sorted].reverse())];
  // Points that barely leave the line through their neighbours are steps of the pixels, not corners. They go one
  // at a time, the flattest first: dropped all at once, two steps right by a corner would take the corner with them.
  const outline = [...hull];
  const offLine = (index: number) => {
    const before = outline[(index + outline.length - 1) % outline.length];
    const after = outline[(index + 1) % outline.length];
    const length = distance(before, after);
    return length < 1e-9 ? 0 : Math.abs(cross(before, after, outline[index])) / length;
  };
  while (outline.length > 4) {
    let flattest = -1;
    let least = HULL_SLACK;
    for (let index = 0; index < outline.length; index += 1) {
      const off = offLine(index);
      if (off <= least) {
        least = off;
        flattest = index;
      }
    }
    if (flattest < 0) break;
    outline.splice(flattest, 1);
  }
  return outline;
}

/** Where the line through a and b meets the line through c and d, or null when they run side by side. */
function meeting(a: PaperPoint, b: PaperPoint, c: PaperPoint, d: PaperPoint): PaperPoint | null {
  const denominator = (a.x - b.x) * (c.y - d.y) - (a.y - b.y) * (c.x - d.x);
  if (Math.abs(denominator) < 1e-9) return null;
  const first = a.x * b.y - a.y * b.x;
  const second = c.x * d.y - c.y * d.x;
  return { x: (first * (c.x - d.x) - (a.x - b.x) * second) / denominator, y: (first * (c.y - d.y) - (a.y - b.y) * second) / denominator };
}

/**
 * The smallest four-sided outline round a convex one: its shortest-lived side is taken out again and again -
 * the two sides next to it are run on until they meet - always the side whose removal adds the least area,
 * until four are left. Null when the outline has fewer than four corners or its sides never meet.
 */
export function fourSided(outline: readonly PaperPoint[]): PaperPoint[] | null {
  const corners = [...outline];
  if (corners.length < 4) return null;
  while (corners.length > 4) {
    const count = corners.length;
    let best = -1;
    let bestArea = Infinity;
    let bestPoint: PaperPoint | null = null;
    for (let index = 0; index < count; index += 1) {
      const before = corners[(index + count - 1) % count];
      const from = corners[index];
      const to = corners[(index + 1) % count];
      const after = corners[(index + 2) % count];
      const point = meeting(before, from, after, to);
      if (!point) continue;
      // The sides must meet beyond the side taken out, not behind it.
      const ahead = (point.x - from.x) * (from.x - before.x) + (point.y - from.y) * (from.y - before.y);
      const beyond = (point.x - to.x) * (to.x - after.x) + (point.y - to.y) * (to.y - after.y);
      if (ahead < 0 || beyond < 0) continue;
      const area = Math.abs(cross(from, point, to)) / 2;
      if (area < bestArea) {
        bestArea = area;
        best = index;
        bestPoint = point;
      }
    }
    if (best < 0 || !bestPoint) return null;
    const next = (best + 1) % count;
    corners[best] = bestPoint;
    corners.splice(next, 1);
  }
  return corners;
}

/** The line that fits some points best, as a point on it and its direction; twice, the second time without the points that stray most. */
function fittedLine(points: readonly PaperPoint[]): { on: PaperPoint; along: PaperPoint } | null {
  let kept = [...points];
  let line: { on: PaperPoint; along: PaperPoint } | null = null;
  for (let round = 0; round < 2; round += 1) {
    if (kept.length < 8) return line;
    const on = { x: 0, y: 0 };
    kept.forEach((point) => { on.x += point.x / kept.length; on.y += point.y / kept.length; });
    let xx = 0;
    let xy = 0;
    let yy = 0;
    kept.forEach((point) => {
      xx += (point.x - on.x) ** 2;
      xy += (point.x - on.x) * (point.y - on.y);
      yy += (point.y - on.y) ** 2;
    });
    const angle = Math.atan2(2 * xy, xx - yy) / 2;
    const along = { x: Math.cos(angle), y: Math.sin(angle) };
    line = { on, along };
    const off = kept.map((point) => Math.abs((point.x - on.x) * along.y - (point.y - on.y) * along.x));
    const limit = Math.max(0.5, 2 * Math.sqrt(off.reduce((sum, value) => sum + value * value, 0) / off.length));
    kept = kept.filter((_, index) => off[index] <= limit);
  }
  return line;
}

/** Corners put in the order the picture shows them: top left first, then round by the right. */
export function orderedCorners(corners: readonly PaperPoint[]): PaperCorners {
  const middle = { x: (corners[0].x + corners[1].x + corners[2].x + corners[3].x) / 4, y: (corners[0].y + corners[1].y + corners[2].y + corners[3].y) / 4 };
  // With y pointing down, a growing angle goes round by the right as the picture shows it.
  const round = [...corners].sort((a, b) => Math.atan2(a.y - middle.y, a.x - middle.x) - Math.atan2(b.y - middle.y, b.x - middle.x));
  let first = 0;
  round.forEach((corner, index) => {
    if (corner.x + corner.y < round[first].x + round[first].y) first = index;
  });
  return [round[first], round[(first + 1) % 4], round[(first + 2) % 4], round[(first + 3) % 4]];
}

/**
 * The sheet of paper in a picture: its four corners, or null when no light patch large enough stands out.
 * It is found on any darker ground; on a ground as light as the paper the whole ground is taken, and the
 * corners must be set by hand.
 */
export function findPaperCorners(pixels: RasterPixels): PaperCorners | null {
  const { width, height } = pixels;
  if (width < 8 || height < 8) return null;
  const field = whiteness(pixels);
  const level = splitLevel(field);
  const stroke = Math.max(1, Math.round(STROKE_SHARE * Math.max(width, height)));
  const { patch, size } = largestPatch(withoutThinStrokes(field, width, height, level, stroke), width, height);
  if (size < MIN_PAPER_SHARE * width * height) return null;
  const edge = edgePoints(patch, field, width, height, level);
  const rough = fourSided(convexOutline(edge));
  if (!rough) return null;
  // Each side again, through the edge points that lie along it: the outline's corners follow single pixels.
  // Twice, the second time along the sides found the first time: a bump on the outline (where a mat's grid line
  // meets the sheet) pushes a side of the outline out by up to the line's width, so the first time the points are
  // taken from a wider band, and the second time from a narrow one round the side found then.
  const refit = (around: readonly PaperPoint[], wide: boolean) => {
    const lines = around.map((from, index) => {
      const to = around[(index + 1) % 4];
      const length = distance(from, to);
      if (length < 8) return null;
      const along = { x: (to.x - from.x) / length, y: (to.y - from.y) / length };
      const reach = Math.max(2, 0.01 * length, wide ? Math.min(0.1 * length, 2 * stroke) : 0);
      const near = edge.filter((point) => {
        const run = (point.x - from.x) * along.x + (point.y - from.y) * along.y;
        const off = Math.abs((point.x - from.x) * along.y - (point.y - from.y) * along.x);
        // A side that lies on the picture's border is not the sheet's edge: it stays as the outline has it.
        return off <= reach && run >= SIDE_END_SHARE * length && run <= (1 - SIDE_END_SHARE) * length;
      });
      return fittedLine(near);
    });
    return rough.map((corner, index) => {
      const arriving = lines[(index + 3) % 4];
      const leaving = lines[index];
      if (!arriving || !leaving) return around[index];
      const point = meeting(arriving.on, { x: arriving.on.x + arriving.along.x, y: arriving.on.y + arriving.along.y }, leaving.on, { x: leaving.on.x + leaving.along.x, y: leaving.on.y + leaving.along.y });
      // A corner the lines throw far off (two sides nearly in line) stays where the outline has it.
      return point && distance(point, corner) <= Math.max(4, 0.05 * Math.max(width, height)) ? point : around[index];
    });
  };
  const corners = refit(refit(rough, true), false);
  const ordered = orderedCorners(corners);
  return paperCornersUsable(ordered) ? ordered : null;
}

/**
 * How far past the photo's edge a corner of the sheet may be dragged, as a share of the photo's longer side: a
 * sheet photographed with a corner cut off still gets that corner where it lies (#2427).
 */
export const PAPER_CORNER_REACH = 0.15;

/** The room round a photo in which its sheet's corners may lie, in the photo's pixels. */
export function paperCornerReach({ width, height }: Pick<RasterPixels, "width" | "height">) {
  return Math.round(PAPER_CORNER_REACH * Math.max(width, height));
}

/** Corners for a picture in which no sheet was found: a frame a little inside the picture, to be moved by hand. */
export function fallbackPaperCorners({ width, height }: Pick<RasterPixels, "width" | "height">): PaperCorners {
  const inset = 0.1 * Math.min(width, height);
  return [{ x: inset, y: inset }, { x: width - inset, y: inset }, { x: width - inset, y: height - inset }, { x: inset, y: height - inset }];
}

/**
 * Whether four corners make a sheet that can be read: none of them in line with its neighbours, none turned inwards,
 * and in the order the picture shows them (top left, top right, bottom right, bottom left, as `orderedCorners` puts
 * them): corners dragged across each other would make a mirrored sheet and a mirrored tool.
 */
export function paperCornersUsable(corners: PaperCorners) {
  if (corners.length !== 4 || corners.some((corner) => !Number.isFinite(corner.x) || !Number.isFinite(corner.y))) return false;
  for (let index = 0; index < 4; index += 1) {
    const turn = cross(corners[index], corners[(index + 1) % 4], corners[(index + 2) % 4]);
    if (!(turn >= 1)) return false;
  }
  return true;
}

/**
 * Corners dragged onto a sheet in the wrong turning order (all four in place, none crossed) put in the order the
 * picture shows them; corners that already make a sheet start again at the top left (handles turned round by one
 * or more places read the same sheet, but which sides are the long ones is told from the first corner), and
 * anything crossed or folded gives null.
 */
export function uprightPaperCorners(corners: PaperCorners): PaperCorners | null {
  if (paperCornersUsable(corners)) return orderedCorners(corners);
  const reversed: PaperCorners = [corners[0], corners[3], corners[2], corners[1]];
  return paperCornersUsable(reversed) ? orderedCorners(reversed) : null;
}

/** Whether the sheet lies crosswise in the picture: its top and bottom sides are the long ones. */
export function paperLiesCrosswise(corners: PaperCorners) {
  return distance(corners[0], corners[1]) + distance(corners[3], corners[2]) > distance(corners[1], corners[2]) + distance(corners[0], corners[3]);
}

/** The sheet's size in mm as it lies in the picture: across and down. */
export function paperSizeInPicture(corners: PaperCorners, sides: PaperSides) {
  return paperLiesCrosswise(corners) ? { width: sides.long, height: sides.short } : { width: sides.short, height: sides.long };
}

/** A projection of the plane, as the nine numbers of its matrix, row by row. */
export type Projection = [number, number, number, number, number, number, number, number, number];

function anyThreeInLine(points: readonly PaperPoint[]) {
  if (points.length !== 4) return true;
  for (const point of points) if (!Number.isFinite(point.x) || !Number.isFinite(point.y)) return true;
  for (const [i, j, k] of [[0, 1, 2], [0, 1, 3], [0, 2, 3], [1, 2, 3]] as const) {
    const a = points[i], b = points[j], c = points[k];
    const longest = Math.max(
      (b.x - a.x) ** 2 + (b.y - a.y) ** 2,
      (c.x - b.x) ** 2 + (c.y - b.y) ** 2,
      (a.x - c.x) ** 2 + (a.y - c.y) ** 2,
    );
    if (!(longest > 0) || !(Math.abs(cross(a, b, c)) > 1e-9 * longest)) return true;
  }
  return false;
}

/** The projection that maps four points onto four others, or null when three of either lie in a line. */
export function projectionBetween(from: readonly PaperPoint[], to: readonly PaperPoint[]): Projection | null {
  if (anyThreeInLine(from) || anyThreeInLine(to)) return null;
  // Eight equations for the eight unknowns of the matrix, its last number being one.
  const rows: number[][] = [];
  for (let index = 0; index < 4; index += 1) {
    const { x, y } = from[index];
    const { x: u, y: v } = to[index];
    rows.push([x, y, 1, 0, 0, 0, -u * x, -u * y, u]);
    rows.push([0, 0, 0, x, y, 1, -v * x, -v * y, v]);
  }
  for (let column = 0; column < 8; column += 1) {
    let pivot = column;
    for (let row = column + 1; row < 8; row += 1) if (Math.abs(rows[row][column]) > Math.abs(rows[pivot][column])) pivot = row;
    if (!(Math.abs(rows[pivot][column]) >= 1e-10)) return null;
    [rows[column], rows[pivot]] = [rows[pivot], rows[column]];
    for (let row = 0; row < 8; row += 1) {
      if (row === column) continue;
      const factor = rows[row][column] / rows[column][column];
      if (factor === 0) continue;
      for (let entry = column; entry < 9; entry += 1) rows[row][entry] -= factor * rows[column][entry];
    }
  }
  const solved = rows.map((row, index) => row[8] / row[index]);
  if (solved.some((value) => !Number.isFinite(value))) return null;
  return [solved[0], solved[1], solved[2], solved[3], solved[4], solved[5], solved[6], solved[7], 1];
}

/** A point taken through a projection. */
export function projected(matrix: Projection, point: PaperPoint): PaperPoint {
  const scale = matrix[6] * point.x + matrix[7] * point.y + matrix[8];
  return { x: (matrix[0] * point.x + matrix[1] * point.y + matrix[2]) / scale, y: (matrix[3] * point.x + matrix[4] * point.y + matrix[5]) / scale };
}

/** A sheet read out of a photo: its picture seen straight from above, and what a pixel of it measures. */
export type FlatPaper = {
  pixels: RasterPixels;
  /** How many pixels of the picture make a millimetre. */
  pixelsPerMm: number;
  /** The part of the sheet the picture shows, in mm: the sheet without the strip left out along its edges. */
  width: number;
  height: number;
  /**
   * The pixels of the sheet the photo does not show (a corner it cut off, #2427), 1 each, or none when it shows it
   * all. They carry the colour of the paper beside them, for the eye; the tools are looked for only outside them.
   */
  outside?: Uint8Array;
};

/** The longer side of a sheet's picture, in pixels at most: what the tracer takes. */
export const MAX_FLAT_PAPER_SIDE = 1000;
/** A sheet's picture has at most this many pixels to the millimetre: more only repeats the photo's own. */
export const MAX_FLAT_PAPER_PIXELS_PER_MM = 6;
/** The strip left out along the sheet's edges, in mm: the edge itself, its shadow and a corner set a little off are not tools. */
export const FLAT_PAPER_INSET = 3;

/**
 * The sheet read out of the photo, seen straight from above: every pixel of the new picture is looked up in
 * the photo through the projection from the sheet's rectangle onto its four corners, between the photo's
 * pixels. A strip along the edges is left out. Null when the corners make no sheet.
 */
export function flatPaper(pixels: RasterPixels, corners: PaperCorners, size: { width: number; height: number }, inset = FLAT_PAPER_INSET): FlatPaper | null {
  if (!paperCornersUsable(corners)) return null;
  if (!(pixels.width > 0 && pixels.height > 0) || !Number.isFinite(size.width) || !Number.isFinite(size.height) || !(size.width > 0 && size.height > 0) || !Number.isFinite(inset)) return null;
  const margin = Math.max(0, Math.min(inset, Math.min(size.width, size.height) / 4));
  const shown = { width: size.width - 2 * margin, height: size.height - 2 * margin };
  if (!(shown.width > 0 && shown.height > 0)) return null;
  const matrix = projectionBetween(
    [{ x: 0, y: 0 }, { x: size.width, y: 0 }, { x: size.width, y: size.height }, { x: 0, y: size.height }],
    corners,
  );
  if (!matrix) return null;
  const pixelsPerMm = Math.min(MAX_FLAT_PAPER_PIXELS_PER_MM, MAX_FLAT_PAPER_SIDE / Math.max(shown.width, shown.height));
  const width = Math.max(1, Math.round(shown.width * pixelsPerMm));
  const height = Math.max(1, Math.round(shown.height * pixelsPerMm));
  const data = new Uint8ClampedArray(width * height * 4);
  const outside = new Uint8Array(width * height);
  let anyOutside = false;
  const source = pixels.data;
  const [m0, m1, m2, m3, m4, m5, m6, m7, m8] = matrix;
  for (let row = 0; row < height; row += 1) {
    const sheetY = margin + (row + 0.5) / pixelsPerMm;
    for (let column = 0; column < width; column += 1) {
      // `projected`, worked out in place: no point object for each of up to a million pixels.
      const sheetX = margin + (column + 0.5) / pixelsPerMm;
      const scale = m6 * sheetX + m7 * sheetY + m8;
      const spotX = (m0 * sheetX + m1 * sheetY + m2) / scale;
      const spotY = (m3 * sheetX + m4 * sheetY + m5) / scale;
      const at = (row * width + column) * 4;
      // A part of the sheet the photo does not show (a corner dragged past its edge, #2427) is marked, not read:
      // the photo's edge drawn out over it would put the table in as a tool.
      if (!(spotX >= 0 && spotY >= 0 && spotX <= pixels.width && spotY <= pixels.height)) {
        outside[row * width + column] = 1;
        anyOutside = true;
        continue;
      }
      // Pixel centres lie at the half: the photo's pixel (0, 0) covers 0 to 1.
      const x = Math.min(pixels.width - 1, Math.max(0, spotX - 0.5));
      const y = Math.min(pixels.height - 1, Math.max(0, spotY - 0.5));
      const left = Math.floor(x);
      const top = Math.floor(y);
      const right = Math.min(pixels.width - 1, left + 1);
      const bottom = Math.min(pixels.height - 1, top + 1);
      const shareX = x - left;
      const shareY = y - top;
      for (let channel = 0; channel < 4; channel += 1) {
        const upper = source[(top * pixels.width + left) * 4 + channel] * (1 - shareX) + source[(top * pixels.width + right) * 4 + channel] * shareX;
        const lower = source[(bottom * pixels.width + left) * 4 + channel] * (1 - shareX) + source[(bottom * pixels.width + right) * 4 + channel] * shareX;
        data[at + channel] = upper * (1 - shareY) + lower * shareY;
      }
    }
  }
  if (anyOutside) fillWithPaper(data, outside);
  return { pixels: { width, height, data }, pixelsPerMm, width: shown.width, height: shown.height, ...(anyOutside ? { outside } : {}) };
}

/**
 * The pixels marked outside painted in the colour of the paper the picture shows: the lighter part of the rest,
 * so the part of the sheet beyond the photo looks like the sheet and not like a hole in it.
 */
function fillWithPaper(data: Uint8ClampedArray, outside: Uint8Array) {
  const light = (index: number) => 0.2126 * data[index * 4] + 0.7152 * data[index * 4 + 1] + 0.0722 * data[index * 4 + 2];
  const shown: number[] = [];
  for (let index = 0; index < outside.length; index += 1) if (!outside[index]) shown.push(light(index));
  const level = shown.length ? splitLevel(shown) : 0;
  const sum = [0, 0, 0];
  let count = 0;
  for (let index = 0; index < outside.length; index += 1) {
    if (outside[index] || light(index) <= level) continue;
    for (let channel = 0; channel < 3; channel += 1) sum[channel] += data[index * 4 + channel];
    count += 1;
  }
  const paper = count ? sum.map((value) => Math.round(value / count)) : [255, 255, 255];
  for (let index = 0; index < outside.length; index += 1) {
    if (!outside[index]) continue;
    const at = index * 4;
    data[at] = paper[0];
    data[at + 1] = paper[1];
    data[at + 2] = paper[2];
    data[at + 3] = 255;
  }
}
