import { GRIDFINITY_BIN_RADIUS, GRIDFINITY_CLEARANCE, GRIDFINITY_FOOT_HEIGHT, GRIDFINITY_GRID, GRIDFINITY_HEIGHT_UNIT, MAX_GRIDFINITY_HEIGHT_UNITS, MAX_GRIDFINITY_UNITS } from "@/lib/gridfinityGeometry";
import { sliceStartSafe } from "@/lib/exportNames";
import { splitLevel } from "@/lib/paperPhoto";
import { preparePicture, tracePicture, traceRange, type TraceNode, type TracePoint } from "@/lib/pictureTrace";
import type { RasterPixels } from "@/lib/rasterTrace";
import { orderedCadSketchPaths } from "@/lib/sketchCadProfile";
import { openingSvgTag } from "@/lib/svgScale";
import type { SketchPoint, SketchProfile, SketchSegment } from "@/types/layerling";

/*
 * A tool insert: a tray with a pocket in the shape of each tool, so every tool has its place and a missing
 * one shows. It is made from a picture of the tools seen straight from above and true to scale - a photo
 * of them on a sheet of paper, made flat by paperPhoto, or a drawing - in these steps:
 *
 * what is not paper is tool: every pixel is compared with the paper's colour, the light evened out first
 * (a lamp at one side makes the far side of the sheet darker), and counts as tool from a set distance on;
 * specks are dropped, narrow gaps closed and holes filled, since a pocket has no islands. From that the
 * distance of every pixel to the tools' edge is worked out once. The pocket's outline is then the line at
 * the distance of the clearance - growing a shape evenly all round is exactly that - may be smoothed, its dents
 * and ragged steps filled, and is traced into few points with curves between them, as a person would draw it
 * (pictureTrace). A pocket found where there is no tool - a speck, a shadow - can be taken out.
 *
 * The tray is a box with rounded corners, as large as the pockets and a rim need or of a size typed in to
 * fit a drawer, or a Gridfinity bin filled to its top with as many cells as the pockets take. The pockets' rims may
 * be bevelled, so a tool drops in more easily. Grip recesses are round holes set at the pockets' edges, as deep as
 * the pockets or of a depth of their own, to get a finger under the tool: straight down, or a round hollow. A pocket
 * can have a label, a text engraved in the tray's top beside it (Discussion #3084, toolInsertLabels.ts), so it shows
 * which tool goes where.
 */

/** The tray the pockets are cut into: a plain box, or a Gridfinity bin filled to the top. */
export type ToolInsertBase = "box" | "gridfinity";
/** A grip recess: where its middle lies, in mm from the picture's left and top edge. */
export type ToolInsertGrip = { id: string; x: number; y: number };
/** A grip recess straight down with a flat bottom, or a round hollow that runs down to the recess's depth. */
export type ToolInsertGripShape = "straight" | "round";
export const TOOL_INSERT_GRIP_SHAPES: readonly ToolInsertGripShape[] = ["straight", "round"];

/**
 * A pocket's label (Discussion #3084): the text engraved beside it. `x` and `y` are a spot in its pocket, in mm from the
 * picture's left and top edge, not the pocket itself: so a label stays with its tool when the outlines are found again
 * with more room, and waits while its pocket is taken out. `offset` is where the text's middle was moved to, in mm from
 * the middle of the pocket's box; without it the text stands in front of the pocket, or at its right when it is turned.
 */
export type ToolInsertLabel = { id: string; x: number; y: number; text: string; turned?: boolean; offset?: { x: number; y: number } };

export type ToolInsertSettings = {
  base: ToolInsertBase;
  /** How much of what differs from the paper counts as tool, 0 to 100: higher takes light parts and shadows in as well. */
  sensitivity: number;
  /** The room round each tool, in mm. */
  clearance: number;
  /**
   * How much the pockets' outlines are smoothed, in mm: dents and notches narrower than twice this are filled, as a
   * ball of this radius rolled round the outside would leave them (#2427). A ragged edge in a photo becomes a clean,
   * straight one; the pockets only grow, so a tool still fits. 0: as found.
   */
  smoothing: number;
  /** How deep the pockets are, in mm. */
  pocketDepth: number;
  /** The material left under the pockets, in mm; a Gridfinity bin has at least this above its feet. */
  floor: number;
  /** How far the pockets' rims are bevelled at 45°, in mm: the pockets this much wider all round at the top. 0: square. */
  chamfer: number;
  /** The rim round the pockets, in mm, for a box that takes its size from them and as the least for a bin. */
  rim: number;
  /** A box of the width and depth typed in, the pockets in its middle, instead of one sized by its pockets. */
  fixedSize: boolean;
  width: number;
  depth: number;
  /** A box's corners rounded with this radius, in mm. */
  cornerRadius: number;
  /** How wide a grip recess is, in mm. */
  gripDiameter: number;
  /** How deep a grip recess is, in mm (Discussion #3249); 0: as deep as the pockets, also when their depth changes. */
  gripDepth: number;
  gripShape: ToolInsertGripShape;
  grips: ToolInsertGrip[];
  /** A Gridfinity bin counted in half cells of 21 mm, each with a foot of its own, so it can be 1.5 cells wide (Discussion #3249). */
  halfGrid: boolean;
  /** A Gridfinity bin with the usual holes for 6 x 2 mm magnets under its feet (Discussion #2427); a box has none. */
  magnets: boolean;
  /** The pockets' labels, how tall their capitals stand and how deep they are engraved, in mm (Discussion #3084). */
  labels: ToolInsertLabel[];
  labelSize: number;
  labelDepth: number;
};

export const MIN_TOOL_INSERT_CLEARANCE = 0;
export const MAX_TOOL_INSERT_CLEARANCE = 5;
export const MAX_TOOL_INSERT_SMOOTHING = 5;
export const MIN_TOOL_INSERT_POCKET_DEPTH = 1;
export const MAX_TOOL_INSERT_POCKET_DEPTH = 120;
export const MIN_TOOL_INSERT_FLOOR = 0.6;
export const MAX_TOOL_INSERT_FLOOR = 20;
export const MAX_TOOL_INSERT_CHAMFER = 5;
export const MIN_TOOL_INSERT_RIM = 1;
export const MAX_TOOL_INSERT_RIM = 50;
export const MIN_TOOL_INSERT_SIZE = 10;
export const MAX_TOOL_INSERT_SIZE = 600;
export const MAX_TOOL_INSERT_CORNER_RADIUS = 20;
export const MIN_TOOL_INSERT_GRIP = 8;
export const MAX_TOOL_INSERT_GRIP = 50;
export const MAX_TOOL_INSERT_GRIPS = 24;
/** The limits of a grip recess's own depth, in mm; 0 stands for the pockets' depth. */
export const MIN_TOOL_INSERT_GRIP_DEPTH = 0.5;
export const MAX_TOOL_INSERT_GRIP_DEPTH = MAX_TOOL_INSERT_POCKET_DEPTH;
/** The most labels, the most characters in one, and the limits of their letters' height and depth, in mm. */
export const MAX_TOOL_INSERT_LABELS = 60;
export const MAX_TOOL_INSERT_LABEL_LENGTH = 40;
export const MIN_TOOL_INSERT_LABEL_SIZE = 3;
export const MAX_TOOL_INSERT_LABEL_SIZE = 30;
export const MIN_TOOL_INSERT_LABEL_DEPTH = 0.2;
export const MAX_TOOL_INSERT_LABEL_DEPTH = 5;
/** The thinnest wall left between a pocket and the side of a box of a typed size, in mm. */
export const MIN_TOOL_INSERT_WALL = 0.8;

export const TOOL_INSERT_DEFAULTS: ToolInsertSettings = {
  base: "box",
  sensitivity: 60,
  clearance: 0.5,
  smoothing: 0,
  pocketDepth: 10,
  floor: 2,
  chamfer: 0,
  rim: 4,
  fixedSize: false,
  width: 150,
  depth: 100,
  cornerRadius: 2,
  gripDiameter: 22,
  gripDepth: 0,
  gripShape: "straight",
  grips: [],
  halfGrid: false,
  magnets: false,
  labels: [],
  labelSize: 5,
  labelDepth: 0.6,
};

const within = (value: unknown, min: number, max: number, fallback: number) => (typeof value === "number" && Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback);
const hundredth = (value: number) => Math.round(value * 100) / 100;

/** A label's text on one line and no longer than a label takes, never cut within a character. */
export function toolInsertLabelText(text: string) {
  return sliceStartSafe(text.replace(/[\u0000-\u001f\u007f\u2028\u2029]+/g, " "), MAX_TOOL_INSERT_LABEL_LENGTH);
}

function normalizeLabels(input: unknown): ToolInsertLabel[] {
  if (!Array.isArray(input)) return [];
  const reach = (value: number) => hundredth(Math.min(MAX_TOOL_INSERT_SIZE, Math.max(-MAX_TOOL_INSERT_SIZE, value)));
  return (input as Partial<ToolInsertLabel>[])
    .filter((label) => label && typeof label === "object" && Number.isFinite(label.x) && Number.isFinite(label.y) && typeof label.text === "string" && label.text.trim() !== "")
    .slice(0, MAX_TOOL_INSERT_LABELS)
    .map((label, index) => ({
      id: typeof label.id === "string" && label.id ? label.id : `label-${index + 1}`,
      // The spot as it is, not rounded: a rounded one can fall just outside a narrow pocket.
      x: label.x!,
      y: label.y!,
      text: toolInsertLabelText(label.text!),
      ...(label.turned === true ? { turned: true } : {}),
      ...(label.offset && Number.isFinite(label.offset.x) && Number.isFinite(label.offset.y) ? { offset: { x: reach(label.offset.x), y: reach(label.offset.y) } } : {}),
    }));
}

/** A grip recess's own depth within its limits, or 0 (as deep as the pockets) for none, nothing above 0 or no number. */
export function normalizeToolInsertGripDepth(input: unknown) {
  const depth = hundredth(within(input, 0, MAX_TOOL_INSERT_GRIP_DEPTH, 0));
  return depth > 0 ? Math.max(MIN_TOOL_INSERT_GRIP_DEPTH, depth) : 0;
}

/** Settings as they are used: every value within its limits, what is missing or no number as the defaults have it. */
export function normalizeToolInsertSettings(input: Partial<ToolInsertSettings> | null | undefined): ToolInsertSettings {
  const base = TOOL_INSERT_DEFAULTS;
  const grips = Array.isArray(input?.grips) ? input.grips : [];
  return {
    base: input?.base === "gridfinity" ? "gridfinity" : "box",
    sensitivity: Math.round(within(input?.sensitivity, 0, 100, base.sensitivity)),
    clearance: hundredth(within(input?.clearance, MIN_TOOL_INSERT_CLEARANCE, MAX_TOOL_INSERT_CLEARANCE, base.clearance)),
    smoothing: hundredth(within(input?.smoothing, 0, MAX_TOOL_INSERT_SMOOTHING, base.smoothing)),
    pocketDepth: hundredth(within(input?.pocketDepth, MIN_TOOL_INSERT_POCKET_DEPTH, MAX_TOOL_INSERT_POCKET_DEPTH, base.pocketDepth)),
    floor: hundredth(within(input?.floor, MIN_TOOL_INSERT_FLOOR, MAX_TOOL_INSERT_FLOOR, base.floor)),
    chamfer: hundredth(within(input?.chamfer, 0, MAX_TOOL_INSERT_CHAMFER, base.chamfer)),
    rim: hundredth(within(input?.rim, MIN_TOOL_INSERT_RIM, MAX_TOOL_INSERT_RIM, base.rim)),
    fixedSize: input?.fixedSize === true,
    width: hundredth(within(input?.width, MIN_TOOL_INSERT_SIZE, MAX_TOOL_INSERT_SIZE, base.width)),
    depth: hundredth(within(input?.depth, MIN_TOOL_INSERT_SIZE, MAX_TOOL_INSERT_SIZE, base.depth)),
    cornerRadius: hundredth(within(input?.cornerRadius, 0, MAX_TOOL_INSERT_CORNER_RADIUS, base.cornerRadius)),
    gripDiameter: hundredth(within(input?.gripDiameter, MIN_TOOL_INSERT_GRIP, MAX_TOOL_INSERT_GRIP, base.gripDiameter)),
    gripDepth: normalizeToolInsertGripDepth(input?.gripDepth),
    gripShape: input?.gripShape === "round" ? "round" : "straight",
    grips: grips
      .filter((grip) => grip && Number.isFinite(grip.x) && Number.isFinite(grip.y))
      .slice(0, MAX_TOOL_INSERT_GRIPS)
      .map((grip, index) => ({ id: typeof grip.id === "string" && grip.id ? grip.id : `grip-${index + 1}`, x: hundredth(grip.x), y: hundredth(grip.y) })),
    halfGrid: input?.halfGrid === true,
    magnets: input?.magnets === true,
    labels: normalizeLabels(input?.labels),
    labelSize: hundredth(within(input?.labelSize, MIN_TOOL_INSERT_LABEL_SIZE, MAX_TOOL_INSERT_LABEL_SIZE, base.labelSize)),
    labelDepth: hundredth(within(input?.labelDepth, MIN_TOOL_INSERT_LABEL_DEPTH, MAX_TOOL_INSERT_LABEL_DEPTH, base.labelDepth)),
  };
}

/** A picture of tools seen straight from above and true to scale: a sheet read out of a photo, or a drawing. */
export type ToolPicture = {
  pixels: RasterPixels;
  pixelsPerMm: number;
  /** Pixels of a sheet the photo did not show (#2427), 1 each: paper, never tool, and left out when the paper is measured. */
  outside?: Uint8Array;
};

/** How far a colour must lie from the paper's to count as tool at a sensitivity, 0 to 1. */
const LOWEST_DIFFERENCE = 0.02;
const HIGHEST_DIFFERENCE = 0.62;
const differenceAt = (sensitivity: number) => LOWEST_DIFFERENCE + (HIGHEST_DIFFERENCE - LOWEST_DIFFERENCE) * (1 - Math.min(100, Math.max(0, sensitivity)) / 100);
/** A patch of less than this many square millimetres is a speck - dust, a crumb, a printed dot - and no tool. */
const SPECK_AREA = 12;
/** Gaps narrower than twice this, in mm, are closed: a slit between two handles would leave a wall too thin to print. */
const CLOSED_GAP = 0.75;
/** How many grey levels of the traced picture a pixel of distance is: the outline is found between pixels by them. */
const DISTANCE_SLOPE = 40;

/** How much every pixel differs from the paper, 0 to 1, the paper's light evened out; and which pixels the paper's are. */
function paperDifference({ width, height, data }: RasterPixels, outside?: Uint8Array) {
  const count = width * height;
  const colour = new Float32Array(count * 3);
  const light = new Float32Array(count);
  for (let index = 0; index < count; index += 1) {
    const at = index * 4;
    // A see-through pixel is paper: a drawing saved without a background stands on white.
    const opacity = data[at + 3] / 255;
    for (let channel = 0; channel < 3; channel += 1) colour[index * 3 + channel] = data[at + channel] * opacity + 255 * (1 - opacity);
    light[index] = 0.2126 * colour[index * 3] + 0.7152 * colour[index * 3 + 1] + 0.0722 * colour[index * 3 + 2];
  }
  // Pixels the photo did not show have no light of their own: they take no part in measuring the paper.
  const shown = (index: number) => !outside?.[index];
  // The paper is the lighter part. Its light as a plane - brighter towards the lamp - fitted to its pixels.
  let level = splitLevel(outside ? light.filter((_, index) => shown(index)) : light);
  let lightest = 0;
  for (let index = 0; index < count; index += 1) if (shown(index)) lightest = Math.max(lightest, light[index]);
  // A picture that is paper all over splits somewhere in the paper's own grain: everything light is paper then.
  if (lightest - level < 12) level = lightest - 24;
  const sums = [0, 0, 0, 0, 0, 0, 0, 0, 0];
  for (let y = 0; y < height; y += 2) {
    for (let x = 0; x < width; x += 2) {
      const value = light[y * width + x];
      if (value <= level || !shown(y * width + x)) continue;
      sums[0] += 1; sums[1] += x; sums[2] += y; sums[3] += x * x; sums[4] += x * y; sums[5] += y * y;
      sums[6] += value; sums[7] += value * x; sums[8] += value * y;
    }
  }
  const [n, sx, sy, sxx, sxy, syy, sv, svx, svy] = sums;
  // Three equations for the plane light = a + b x + c y, solved by Cramer's rule.
  const determinant = n * (sxx * syy - sxy * sxy) - sx * (sx * syy - sxy * sy) + sy * (sx * sxy - sxx * sy);
  let a = n > 0 ? sv / n : 255;
  let b = 0;
  let c = 0;
  if (n > 16 && Math.abs(determinant) > 1e-6) {
    a = (sv * (sxx * syy - sxy * sxy) - sx * (svx * syy - sxy * svy) + sy * (svx * sxy - sxx * svy)) / determinant;
    b = (n * (svx * syy - svy * sxy) - sv * (sx * syy - sxy * sy) + sy * (sx * svy - svx * sy)) / determinant;
    c = (n * (sxx * svy - sxy * svx) - sx * (sx * svy - svx * sy) + sv * (sx * sxy - sxx * sy)) / determinant;
  }
  const mean = n > 0 ? sv / n : 255;
  const gainAt = (x: number, y: number) => Math.min(1.6, Math.max(0.6, (a + b * x + c * y) / Math.max(1, mean)));
  const paper = [0, 0, 0];
  let papers = 0;
  for (let y = 0; y < height; y += 2) {
    for (let x = 0; x < width; x += 2) {
      const index = y * width + x;
      if (light[index] <= level || !shown(index)) continue;
      const gain = gainAt(x, y);
      for (let channel = 0; channel < 3; channel += 1) paper[channel] += colour[index * 3 + channel] / gain;
      papers += 1;
    }
  }
  for (let channel = 0; channel < 3; channel += 1) paper[channel] = papers > 0 ? paper[channel] / papers : 255;
  const difference = new Float32Array(count);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const index = y * width + x;
      if (!shown(index)) continue;
      const gain = gainAt(x, y);
      let most = 0;
      for (let channel = 0; channel < 3; channel += 1) most = Math.max(most, Math.abs(colour[index * 3 + channel] / gain - paper[channel]));
      difference[index] = Math.min(1, most / 255);
    }
  }
  return difference;
}

/**
 * The sensitivity a picture starts with: the tools are taken from half way between the paper and where the
 * picture's colours split into paper and tool, so the soft shadow beside a tool stays paper.
 */
export function defaultToolSensitivity(picture: ToolPicture) {
  const difference = paperDifference(picture.pixels, picture.outside);
  const levels: number[] = [];
  for (let index = 0; index < difference.length; index += 1) if (!picture.outside?.[index]) levels.push(difference[index] * 255);
  const start = Math.min(HIGHEST_DIFFERENCE, Math.max(0.08, splitLevel(levels) / 255 / 2));
  return Math.round(100 * (1 - (start - LOWEST_DIFFERENCE) / (HIGHEST_DIFFERENCE - LOWEST_DIFFERENCE)));
}

/**
 * How far every pixel of a grid lies from the nearest marked one, in pixels (0 on a marked one): the exact
 * distance, worked out along the columns and then along the rows (Felzenszwalb and Huttenlocher, "Distance
 * Transforms of Sampled Functions", 2012).
 */
export function distanceToMarked(marked: Uint8Array, width: number, height: number) {
  const FAR = 1e20;
  const squared = new Float64Array(width * height);
  const size = Math.max(width, height);
  const line = new Float64Array(size);
  const result = new Float64Array(size);
  const hull = new Int32Array(size);
  const limits = new Float64Array(size + 1);
  const along = (length: number) => {
    let last = 0;
    hull[0] = 0;
    limits[0] = -FAR;
    limits[1] = FAR;
    for (let q = 1; q < length; q += 1) {
      let s = 0;
      for (;;) {
        const p = hull[last];
        s = (line[q] + q * q - (line[p] + p * p)) / (2 * q - 2 * p);
        if (s > limits[last]) break;
        last -= 1;
      }
      last += 1;
      hull[last] = q;
      limits[last] = s;
      limits[last + 1] = FAR;
    }
    last = 0;
    for (let q = 0; q < length; q += 1) {
      while (limits[last + 1] < q) last += 1;
      const p = hull[last];
      result[q] = (q - p) * (q - p) + line[p];
    }
  };
  for (let x = 0; x < width; x += 1) {
    for (let y = 0; y < height; y += 1) line[y] = marked[y * width + x] ? 0 : FAR;
    along(height);
    for (let y = 0; y < height; y += 1) squared[y * width + x] = result[y];
  }
  const out = new Float32Array(width * height);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) line[x] = squared[y * width + x];
    along(width);
    for (let x = 0; x < width; x += 1) out[y * width + x] = Math.sqrt(result[x]);
  }
  return out;
}

/** The marked pixels without the patches of fewer than `least` joined ones. */
function withoutSpecks(marked: Uint8Array, width: number, height: number, least: number) {
  const seen = new Uint8Array(marked.length);
  const stack = new Int32Array(marked.length);
  const out = new Uint8Array(marked.length);
  for (let start = 0; start < marked.length; start += 1) {
    if (!marked[start] || seen[start]) continue;
    let top = 0;
    let size = 0;
    stack[top++] = start;
    seen[start] = 1;
    // The patch's pixels stay at the stack's start: they are walked from `size` on and kept below it.
    while (size < top) {
      const index = stack[size++];
      const x = index % width;
      const y = (index - x) / width;
      if (x > 0 && marked[index - 1] && !seen[index - 1]) { seen[index - 1] = 1; stack[top++] = index - 1; }
      if (x < width - 1 && marked[index + 1] && !seen[index + 1]) { seen[index + 1] = 1; stack[top++] = index + 1; }
      if (y > 0 && marked[index - width] && !seen[index - width]) { seen[index - width] = 1; stack[top++] = index - width; }
      if (y < height - 1 && marked[index + width] && !seen[index + width]) { seen[index + width] = 1; stack[top++] = index + width; }
    }
    if (size >= least) for (let entry = 0; entry < size; entry += 1) out[stack[entry]] = 1;
  }
  return out;
}

/** The marked pixels with their holes: what cannot be reached from the grid's border without crossing a marked pixel. */
function withHolesFilled(marked: Uint8Array, width: number, height: number) {
  const outside = new Uint8Array(marked.length);
  const stack = new Int32Array(marked.length);
  let top = 0;
  const enter = (index: number) => {
    if (marked[index] || outside[index]) return;
    outside[index] = 1;
    stack[top++] = index;
  };
  for (let x = 0; x < width; x += 1) { enter(x); enter((height - 1) * width + x); }
  for (let y = 0; y < height; y += 1) { enter(y * width); enter(y * width + width - 1); }
  while (top > 0) {
    const index = stack[--top];
    const x = index % width;
    const y = (index - x) / width;
    if (x > 0) enter(index - 1);
    if (x < width - 1) enter(index + 1);
    if (y > 0) enter(index - width);
    if (y < height - 1) enter(index + width);
  }
  const out = new Uint8Array(marked.length);
  for (let index = 0; index < marked.length; index += 1) out[index] = outside[index] ? 0 : 1;
  return out;
}

/** The tools of a picture as the distance of every pixel to their edge. */
export type ToolField = {
  /** The grid's size in pixels: the picture and a border of `pad` pixels on every side, room for the clearance. */
  width: number;
  height: number;
  pad: number;
  pixelsPerMm: number;
  /** How far each pixel's middle lies from the tools' edge, in pixels: below zero inside a tool. */
  distance: Float32Array;
  /** How much of the picture the tools cover, in square millimetres; zero when none was found. */
  area: number;
};

/**
 * The tools of a picture at a sensitivity: what differs enough from the paper, without specks, narrow gaps
 * closed, holes filled, as the distance of every pixel to the edge of it.
 */
export function toolField(picture: ToolPicture, sensitivity: number): ToolField {
  const { pixels, pixelsPerMm } = picture;
  const difference = paperDifference(pixels, picture.outside);
  const limit = differenceAt(sensitivity);
  // Room for the largest clearance and the smoothing round it, so a pocket at the picture's edge is still found whole.
  const pad = Math.ceil((MAX_TOOL_INSERT_CLEARANCE + MAX_TOOL_INSERT_SMOOTHING + CLOSED_GAP) * pixelsPerMm) + 4;
  const width = pixels.width + 2 * pad;
  const height = pixels.height + 2 * pad;
  let tools = new Uint8Array(width * height);
  for (let y = 0; y < pixels.height; y += 1) {
    for (let x = 0; x < pixels.width; x += 1) {
      if (difference[y * pixels.width + x] > limit) tools[(y + pad) * width + x + pad] = 1;
    }
  }
  tools = withoutSpecks(tools, width, height, Math.max(4, SPECK_AREA * pixelsPerMm * pixelsPerMm));
  // Gaps closed: grown by the gap's half, then set back by as much - what the growing joined stays joined.
  const reach = CLOSED_GAP * pixelsPerMm;
  if (reach >= 1) {
    const grown = distanceToMarked(tools, width, height);
    const around = new Uint8Array(tools.length);
    for (let index = 0; index < around.length; index += 1) around[index] = grown[index] > reach ? 1 : 0;
    const back = distanceToMarked(around, width, height);
    for (let index = 0; index < tools.length; index += 1) tools[index] = back[index] > reach ? 1 : 0;
  }
  tools = withHolesFilled(tools, width, height);
  const paper = new Uint8Array(tools.length);
  let covered = 0;
  for (let index = 0; index < tools.length; index += 1) {
    paper[index] = tools[index] ? 0 : 1;
    covered += tools[index];
  }
  const outside = distanceToMarked(tools, width, height);
  const inside = distanceToMarked(paper, width, height);
  const distance = new Float32Array(tools.length);
  // The edge runs between a tool's pixel and the paper's next to it: half a pixel from the middle of either.
  for (let index = 0; index < distance.length; index += 1) distance[index] = tools[index] ? 0.5 - inside[index] : outside[index] - 0.5;
  return { width, height, pad, pixelsPerMm, distance, area: covered / (pixelsPerMm * pixelsPerMm) };
}

/** A closed outline of a pocket, its points in mm from the picture's left and top edge. */
export type PocketRing = { nodes: TraceNode[] };
export type PocketBox = { minX: number; minY: number; maxX: number; maxY: number };
/** The pockets of a picture at a clearance: their outlines, and the box round them all (null without any). */
export type PocketOutline = { rings: PocketRing[]; box: PocketBox | null };

const cubicAt = (from: number, c1: number, c2: number, to: number, amount: number) => {
  const inverse = 1 - amount;
  return inverse ** 3 * from + 3 * inverse ** 2 * amount * c1 + 3 * inverse * amount ** 2 * c2 + amount ** 3 * to;
};

/** A ring walked closely: its corners, and 16 steps along every curved side. */
export function pocketRingPoints({ nodes }: PocketRing): TracePoint[] {
  const points: TracePoint[] = [];
  nodes.forEach((node, index) => {
    const next = nodes[(index + 1) % nodes.length];
    points.push({ x: node.x, y: node.y });
    if (!node.handleOut || !next.handleIn) return;
    for (let step = 1; step < 16; step += 1) {
      points.push({ x: cubicAt(node.x, node.handleOut.x, next.handleIn.x, next.x, step / 16), y: cubicAt(node.y, node.handleOut.y, next.handleIn.y, next.y, step / 16) });
    }
  });
  return points;
}

/** The box round some pockets, or null without any. */
export function boxOfRings(rings: readonly PocketRing[]): PocketBox | null {
  const box = { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity };
  rings.forEach((ring) => pocketRingPoints(ring).forEach(({ x, y }) => {
    box.minX = Math.min(box.minX, x);
    box.minY = Math.min(box.minY, y);
    box.maxX = Math.max(box.maxX, x);
    box.maxY = Math.max(box.maxY, y);
  }));
  return Number.isFinite(box.minX) && Number.isFinite(box.minY)
    && Number.isFinite(box.maxX) && Number.isFinite(box.maxY)
    && Number.isFinite(box.maxX - box.minX) && Number.isFinite(box.maxY - box.minY)
    && Number.isFinite(box.minX + box.maxX) && Number.isFinite(box.minY + box.maxY)
    ? box
    : null;
}

/**
 * How far every pixel lies outside the pockets at `line` pixels from the tools, in pixels (below zero inside), each
 * pocket closed with a ball of `reach` pixels: grown by it and set back by as much, so what the growing filled - a
 * dent, a notch, the ragged steps of an edge - stays filled. Every pocket is closed on its own, so two pockets near
 * each other are not joined; and the result is never less than the pocket, so a tool still fits.
 */
function closedPocketDistance(field: ToolField, line: number, reach: number) {
  const { width, height, distance } = field;
  const out = new Float32Array(distance.length);
  for (let index = 0; index < distance.length; index += 1) out[index] = distance[index] - line;
  if (reach < 0.5) return out;
  const seen = new Uint8Array(distance.length);
  const stack = new Int32Array(distance.length);
  const margin = Math.ceil(reach) + 2;
  for (let start = 0; start < distance.length; start += 1) {
    if (seen[start] || distance[start] - line > 0) continue;
    // One pocket: its pixels, joined side by side, and the box round them.
    let top = 0;
    let size = 0;
    stack[top++] = start;
    seen[start] = 1;
    let minX = width;
    let minY = height;
    let maxX = 0;
    let maxY = 0;
    while (size < top) {
      const index = stack[size++];
      const x = index % width;
      const y = (index - x) / width;
      minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y);
      const visit = (next: number) => {
        // Read from the distances: `out` already holds the dents the closing of an earlier pocket filled.
        if (seen[next] || distance[next] - line > 0) return;
        seen[next] = 1;
        stack[top++] = next;
      };
      if (x > 0) visit(index - 1);
      if (x < width - 1) visit(index + 1);
      if (y > 0) visit(index - width);
      if (y < height - 1) visit(index + width);
    }
    const left = Math.max(0, minX - margin);
    const upper = Math.max(0, minY - margin);
    const cropWidth = Math.min(width, maxX + margin + 1) - left;
    const cropHeight = Math.min(height, maxY + margin + 1) - upper;
    const pocket = new Uint8Array(cropWidth * cropHeight);
    for (let entry = 0; entry < size; entry += 1) {
      const index = stack[entry];
      const x = index % width;
      pocket[((index - x) / width - upper) * cropWidth + x - left] = 1;
    }
    const grown = distanceToMarked(pocket, cropWidth, cropHeight);
    const beyond = new Uint8Array(pocket.length);
    for (let index = 0; index < beyond.length; index += 1) beyond[index] = grown[index] > reach ? 1 : 0;
    const back = distanceToMarked(beyond, cropWidth, cropHeight);
    for (let y = 0; y < cropHeight; y += 1) {
      for (let x = 0; x < cropWidth; x += 1) {
        // The closed pocket's edge lies `reach` in from the grown one's, half a pixel from the middles either side.
        const index = (y + upper) * width + x + left;
        out[index] = Math.min(out[index], reach + 0.5 - back[y * cropWidth + x]);
      }
    }
  }
  return out;
}

/**
 * The pockets for the tools at a clearance: the line that far from the tools' edge, smoothed by `smoothing` mm,
 * traced into corners and curves. The field is handed to the tracer as a grey picture, dark inside the line, its
 * greys telling where between two pixels the line runs.
 */
export function pocketOutline(field: ToolField, clearance: number, smoothing = 0): PocketOutline {
  if (field.area <= 0) return { rings: [], box: null };
  const { width, height, pad, pixelsPerMm } = field;
  const line = Math.min(MAX_TOOL_INSERT_CLEARANCE, Math.max(0, clearance)) * pixelsPerMm;
  const reach = Math.min(MAX_TOOL_INSERT_SMOOTHING, Math.max(0, smoothing)) * pixelsPerMm;
  const outside = closedPocketDistance(field, line, reach);
  const data = new Uint8ClampedArray(width * height * 4);
  for (let index = 0; index < outside.length; index += 1) {
    const grey = 127.5 + outside[index] * DISTANCE_SLOPE;
    data[index * 4] = grey;
    data[index * 4 + 1] = grey;
    data[index * 4 + 2] = grey;
    data[index * 4 + 3] = 255;
  }
  const prepared = preparePicture({ width, height, data });
  const base = { part: "dark" as const, threshold: 0.5, cornerAngle: 60, speck: 4, holes: false };
  const trace = tracePicture(prepared, { ...base, points: traceRange(prepared, base).suggested });
  const mm = (point: TracePoint): TracePoint => ({ x: (point.x - pad) / pixelsPerMm, y: (point.y - pad) / pixelsPerMm });
  const rings = trace.rings.filter((ring) => !ring.hole && ring.nodes.length >= 3).map((ring) => ({
    nodes: ring.nodes.map((node) => ({
      ...mm(node),
      corner: node.corner,
      ...(node.handleIn ? { handleIn: mm(node.handleIn) } : {}),
      ...(node.handleOut ? { handleOut: mm(node.handleOut) } : {}),
    })),
  }));
  return { rings, box: boxOfRings(rings) };
}

/** Pocket outlines as an SVG path's data, in mm of the picture, for the preview over it. */
export function pocketPathData(outline: Pick<PocketOutline, "rings">) {
  const number = (value: number) => String(Math.round(value * 100) / 100);
  return outline.rings.map(({ nodes }) => {
    const parts = [`M${number(nodes[0].x)} ${number(nodes[0].y)}`];
    nodes.forEach((node, index) => {
      const next = nodes[(index + 1) % nodes.length];
      if (node.handleOut && next.handleIn) parts.push(`C${number(node.handleOut.x)} ${number(node.handleOut.y)} ${number(next.handleIn.x)} ${number(next.handleIn.y)} ${number(next.x)} ${number(next.y)}`);
      else if (index < nodes.length - 1) parts.push(`L${number(next.x)} ${number(next.y)}`);
    });
    return `${parts.join("")}Z`;
  }).join("");
}

/** Whether a spot lies inside a pocket's outline, in mm of the picture. */
export function pocketContains(ring: PocketRing, spot: TracePoint) {
  const points = pocketRingPoints(ring);
  let inside = false;
  for (let index = 0, last = points.length - 1; index < points.length; last = index, index += 1) {
    const a = points[index];
    const b = points[last];
    if ((a.y > spot.y) !== (b.y > spot.y) && spot.x < ((b.x - a.x) * (spot.y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}

/**
 * The pockets without those taken out (#2427): a pocket with one of the spots in it is left out - a speck, a shadow or a
 * mark on the paper that was taken for a tool. Spots, not the pockets themselves, are kept, so a pocket stays out when
 * the outlines are found again at another clearance.
 */
export function pocketsWithout(outline: PocketOutline, spots: readonly TracePoint[]): PocketOutline {
  if (!spots.length) return outline;
  const rings = outline.rings.filter((ring) => !spots.some((spot) => pocketContains(ring, spot)));
  return rings.length === outline.rings.length ? outline : { rings, box: boxOfRings(rings) };
}

/**
 * What a tool insert keeps of how it was made (Discussion #2427): the settings and the pockets it was cut with, in mm of
 * the picture. Its properties panel opens the window with them again, to change the insert and make it anew where it
 * stands, without the photo; the photo itself is not kept in the project.
 */
export type ToolInsertRecord = { settings: ToolInsertSettings; pockets: PocketOutline };

/** The most pockets and outline points a kept insert takes, so a damaged project file cannot make the editor build forever. */
export const MAX_KEPT_POCKETS = 400;
export const MAX_KEPT_POCKET_NODES = 20000;

const finitePoint = (value: unknown): value is TracePoint => Boolean(value) && typeof value === "object"
  && Number.isFinite((value as TracePoint).x) && Number.isFinite((value as TracePoint).y);

/** A kept insert as it is used, or null when it holds no pocket or is not one; the box round the pockets is worked out anew. */
export function normalizeToolInsertRecord(input: unknown): ToolInsertRecord | null {
  if (!input || typeof input !== "object") return null;
  const { settings, pockets } = input as { settings?: Partial<ToolInsertSettings>; pockets?: { rings?: unknown } };
  const rings = Array.isArray(pockets?.rings) ? pockets.rings : [];
  if (!rings.length || rings.length > MAX_KEPT_POCKETS) return null;
  let count = 0;
  const kept: PocketRing[] = [];
  for (const ring of rings) {
    const nodes = (ring as { nodes?: unknown })?.nodes;
    if (!Array.isArray(nodes) || nodes.length < 3) return null;
    count += nodes.length;
    if (count > MAX_KEPT_POCKET_NODES || !nodes.every(finitePoint)) return null;
    kept.push({
      nodes: (nodes as TraceNode[]).map((node) => ({
        x: node.x,
        y: node.y,
        corner: node.corner === true,
        ...(finitePoint(node.handleIn) ? { handleIn: { x: node.handleIn.x, y: node.handleIn.y } } : {}),
        ...(finitePoint(node.handleOut) ? { handleOut: { x: node.handleOut.x, y: node.handleOut.y } } : {}),
      })),
    });
  }
  const box = boxOfRings(kept);
  return box ? { settings: normalizeToolInsertSettings(settings), pockets: { rings: kept, box } } : null;
}

/** Why an insert cannot be made as it is set: no tool found, the typed size too small, or more than a bin takes. */
export type ToolInsertProblem = "empty" | "tooSmall" | "tooLarge";

export type ToolInsertPlan = {
  /** The insert's size in mm: across, front to back, and its height. */
  width: number;
  depth: number;
  height: number;
  /** A Gridfinity bin's cells across and front to back - of 42 mm, or of 21 mm on the half-size grid - and its height in units; null for a box. */
  cells: { x: number; z: number; y: number } | null;
  /** Where the insert's middle lies in the picture, in mm from its left and top edge: the middle of the pockets. */
  centre: TracePoint;
  /** The smallest width and depth the pockets take with the thinnest wall, in mm. */
  least: { width: number; depth: number };
  problem: ToolInsertProblem | null;
};

/**
 * The insert for some pockets - `box` is the box round them, and round their labels where there are any
 * (toolInsertLayout): a box as large as they and the rim need, or of the size typed in; or a bin of
 * as many cells as they need with the rim, with a thinner rim when that saves a row of cells, cells of half the size on
 * the half-size grid. As high as the
 * pockets are deep and the floor under them, a bin in whole height units above its feet.
 */
export function toolInsertPlan(input: ToolInsertSettings, box: PocketBox | null): ToolInsertPlan {
  const settings = normalizeToolInsertSettings(input);
  const spanX = box ? box.maxX - box.minX : 0;
  const spanY = box ? box.maxY - box.minY : 0;
  const centre = box ? { x: (box.minX + box.maxX) / 2, y: (box.minY + box.maxY) / 2 } : { x: 0, y: 0 };
  const least = { width: hundredth(spanX + 2 * MIN_TOOL_INSERT_WALL), depth: hundredth(spanY + 2 * MIN_TOOL_INSERT_WALL) };
  if (settings.base === "gridfinity") {
    // The largest bin is as large on either grid: 6 cells of 42 mm are 12 of 21.
    const pitch = settings.halfGrid ? GRIDFINITY_GRID / 2 : GRIDFINITY_GRID;
    const most = settings.halfGrid ? 2 * MAX_GRIDFINITY_UNITS : MAX_GRIDFINITY_UNITS;
    const outer = (cells: number) => cells * pitch - 2 * GRIDFINITY_CLEARANCE;
    const cellsFor = (span: number, rim: number) => Math.max(1, Math.ceil((span + 2 * rim + 2 * GRIDFINITY_CLEARANCE - 1e-6) / pitch));
    const x = cellsFor(spanX, settings.rim);
    const z = cellsFor(spanY, settings.rim);
    const y = Math.min(MAX_GRIDFINITY_HEIGHT_UNITS, Math.max(2, Math.ceil((settings.pocketDepth + settings.floor + GRIDFINITY_FOOT_HEIGHT - 1e-6) / GRIDFINITY_HEIGHT_UNIT)));
    const tooLarge = cellsFor(spanX, MIN_TOOL_INSERT_WALL) > most || cellsFor(spanY, MIN_TOOL_INSERT_WALL) > most
      || settings.pocketDepth + settings.floor + GRIDFINITY_FOOT_HEIGHT > y * GRIDFINITY_HEIGHT_UNIT + 1e-6;
    const cells = { x: Math.min(most, x), z: Math.min(most, z), y };
    return { width: outer(cells.x), depth: outer(cells.z), height: y * GRIDFINITY_HEIGHT_UNIT, cells, centre, least, problem: !box ? "empty" : tooLarge ? "tooLarge" : null };
  }
  const height = hundredth(settings.pocketDepth + settings.floor);
  if (settings.fixedSize) {
    const tooSmall = settings.width < least.width - 1e-6 || settings.depth < least.depth - 1e-6;
    return { width: settings.width, depth: settings.depth, height, cells: null, centre, least, problem: !box ? "empty" : tooSmall ? "tooSmall" : null };
  }
  const width = hundredth(Math.max(MIN_TOOL_INSERT_SIZE, spanX + 2 * settings.rim));
  const depth = hundredth(Math.max(MIN_TOOL_INSERT_SIZE, spanY + 2 * settings.rim));
  const tooLarge = width > MAX_TOOL_INSERT_SIZE || depth > MAX_TOOL_INSERT_SIZE;
  return { width, depth, height, cells: null, centre, least, problem: !box ? "empty" : tooLarge ? "tooLarge" : null };
}

/**
 * The bevel round the pockets' rims as it is built, in mm: as set, but no deeper than the pockets and leaving the
 * thinnest wall between the pockets and the insert's sides, so it never cuts through a side.
 */
export function toolInsertChamfer(settings: ToolInsertSettings, plan: ToolInsertPlan, pocketDepth: number) {
  const room = Math.min(plan.width - plan.least.width, plan.depth - plan.least.depth) / 2;
  // A rounded corner of the insert leaves less wall than the straight sides do beside the pockets' corner: the box
  // round the pockets stands (width - least) / 2 + the wall in from each side, the corner's round turns away from there.
  const radius = plan.cells ? GRIDFINITY_BIN_RADIUS : Math.min(settings.cornerRadius, plan.width / 2, plan.depth / 2);
  const inX = (plan.width - plan.least.width) / 2 + MIN_TOOL_INSERT_WALL;
  const inY = (plan.depth - plan.least.depth) / 2 + MIN_TOOL_INSERT_WALL;
  const dx = radius - inX;
  const dy = radius - inY;
  const corner = dx > 0 && dy > 0 ? radius - Math.hypot(dx, dy) - MIN_TOOL_INSERT_WALL : Infinity;
  return hundredth(Math.max(0, Math.min(settings.chamfer, pocketDepth, room, corner)));
}

/** How deep the pockets are cut, in mm: as set, but never through the insert. */
export function toolInsertPocketDepth(settings: ToolInsertSettings, plan: ToolInsertPlan) {
  return Math.min(settings.pocketDepth, plan.height - 0.2);
}

/**
 * How deep the grip recesses are cut, in mm (Discussion #3249): as deep as the pockets, or as set for them - shallower,
 * or deeper to reach further under a tool, as far as the thinnest floor stays below them, in a bin above its feet.
 */
export function toolInsertGripDepth(settings: ToolInsertSettings, plan: ToolInsertPlan) {
  const pocket = toolInsertPocketDepth(settings, plan);
  const own = normalizeToolInsertGripDepth(settings.gripDepth);
  if (!own) return pocket;
  const most = plan.height - (plan.cells ? GRIDFINITY_FOOT_HEIGHT : 0) - MIN_TOOL_INSERT_FLOOR;
  return hundredth(Math.min(own, Math.max(pocket, most)));
}

/** The grip recesses that reach into the insert, each as the middle of its round on the insert, in mm from the insert's middle. */
export function toolInsertGripPlaces(settings: ToolInsertSettings, plan: ToolInsertPlan) {
  const radius = settings.gripDiameter / 2;
  return settings.grips
    .map((grip) => ({ id: grip.id, x: grip.x - plan.centre.x, z: grip.y - plan.centre.y }))
    .filter((grip) => Math.abs(grip.x) < plan.width / 2 + radius && Math.abs(grip.z) < plan.depth / 2 + radius);
}

/**
 * The pockets as a sketch on the insert: x across and the picture's y running to the front (+z), as the top
 * view shows the plate, measured from the insert's middle. A corner without handles is a plain point, a
 * corner between curves keeps its handles apart, a point the outline runs on smoothly through is smooth.
 */
export function pocketSketchProfile(outline: Pick<PocketOutline, "rings">, centre: TracePoint, createId: (prefix: string) => string): SketchProfile {
  const points: SketchPoint[] = [];
  const segments: SketchSegment[] = [];
  const on = (point: TracePoint) => ({ x: Math.round((point.x - centre.x) * 1000) / 1000, z: Math.round((point.y - centre.y) * 1000) / 1000 });
  outline.rings.forEach(({ nodes }) => {
    const ids = nodes.map(() => createId("sketch-point"));
    nodes.forEach((node, index) => {
      const point: SketchPoint = { id: ids[index], ...on(node) };
      if (node.handleIn) point.handleIn = on(node.handleIn);
      if (node.handleOut) point.handleOut = on(node.handleOut);
      if (!node.corner) point.mode = "smooth";
      else if (node.handleIn || node.handleOut) point.mode = "split";
      points.push(point);
      const next = nodes[(index + 1) % nodes.length];
      segments.push({ id: createId("sketch-segment"), startId: ids[index], endId: ids[(index + 1) % nodes.length], kind: node.handleOut && next.handleIn ? "bezier" : "line" });
    });
  });
  return { points, segments };
}

/** A drawing's picture has at most this many pixels to the millimetre, and its longer side this many pixels. */
export const MAX_DRAWING_PIXELS_PER_MM = 8;
export const MAX_DRAWING_SIDE = 1000;
/** The white border round a drawing's picture, in pixels: paper to tell the tools from, even when they fill the drawing. */
const DRAWING_BORDER = 4;
/** The widest a drawing can be set, in mm. */
export const MAX_DRAWING_WIDTH = MAX_TOOL_INSERT_SIZE;
export const MIN_DRAWING_WIDTH = 5;

/** How wide and how high a sketch's closed outlines are together, in its own units; null without any. */
export function drawingExtent(profile: SketchProfile) {
  const loops = closedLoops(profile);
  if (!loops.length) return null;
  const box = { minX: Infinity, minZ: Infinity, maxX: -Infinity, maxZ: -Infinity };
  loops.flat().forEach(({ x, z }) => {
    box.minX = Math.min(box.minX, x);
    box.minZ = Math.min(box.minZ, z);
    box.maxX = Math.max(box.maxX, x);
    box.maxZ = Math.max(box.maxZ, z);
  });
  return { ...box, width: box.maxX - box.minX, height: box.maxZ - box.minZ };
}

/** A sketch's closed outlines walked closely, curves in 16 steps. */
function closedLoops(profile: SketchProfile) {
  return orderedCadSketchPaths(profile).filter((path) => path.closed).map((path) => {
    const samples: Array<{ x: number; z: number }> = [];
    path.steps.forEach(({ segment, from, to }) => {
      const forward = segment.startId === from.id;
      const first = forward ? from.handleOut : from.handleIn;
      const second = forward ? to.handleIn : to.handleOut;
      samples.push({ x: from.x, z: from.z });
      if ((segment.kind ?? "line") === "line" || !first || !second) return;
      for (let step = 1; step < 16; step += 1) samples.push({ x: cubicAt(from.x, first.x, second.x, to.x, step / 16), z: cubicAt(from.z, first.z, second.z, to.z, step / 16) });
    });
    return samples;
  }).filter((loop) => loop.length >= 3);
}

/**
 * A drawing as a picture of tools, `width` mm wide: every closed outline of the sketch filled, dark on
 * white, whatever lies inside it - an outline drawn as a hairline counts as the tool it goes round. Null
 * when the sketch has no closed outline.
 */
export function drawingPicture(profile: SketchProfile, width: number): ToolPicture | null {
  const extent = drawingExtent(profile);
  if (!extent || extent.width <= 0 || extent.height <= 0) return null;
  const wide = Math.min(MAX_DRAWING_WIDTH, Math.max(MIN_DRAWING_WIDTH, width));
  return filledPicture(closedLoops(profile), extent, wide / extent.width);
}

/**
 * Outlines in mm as a picture of tools, in their own size (Discussion #3249): shapes of the design seen from above, each
 * filled like a drawing's outline. Null without one that goes round an area.
 */
export function outlinesPicture(outlines: ReadonlyArray<ReadonlyArray<readonly [number, number]>>): ToolPicture | null {
  const loops = outlines.filter((outline) => outline.length >= 3).map((outline) => outline.map(([x, z]) => ({ x, z })));
  const box = { minX: Infinity, minZ: Infinity, maxX: -Infinity, maxZ: -Infinity };
  loops.forEach((loop) => loop.forEach(({ x, z }) => {
    box.minX = Math.min(box.minX, x);
    box.minZ = Math.min(box.minZ, z);
    box.maxX = Math.max(box.maxX, x);
    box.maxZ = Math.max(box.maxZ, z);
  }));
  const extent = { ...box, width: box.maxX - box.minX, height: box.maxZ - box.minZ };
  if (!(extent.width > 0 && extent.height > 0) || !Number.isFinite(extent.width + extent.height)) return null;
  return filledPicture(loops, extent, 1);
}

/** Closed outlines filled dark on white, `scale` mm to one of their units. */
function filledPicture(loops: ReadonlyArray<ReadonlyArray<{ x: number; z: number }>>, extent: { minX: number; minZ: number; width: number; height: number }, scale: number): ToolPicture {
  const wide = extent.width * scale;
  const high = extent.height * scale;
  const pixelsPerMm = Math.min(MAX_DRAWING_PIXELS_PER_MM, MAX_DRAWING_SIDE / Math.max(wide, high));
  const pixelWidth = Math.max(1, Math.ceil(wide * pixelsPerMm)) + 2 * DRAWING_BORDER;
  const pixelHeight = Math.max(1, Math.ceil(high * pixelsPerMm)) + 2 * DRAWING_BORDER;
  const filled = new Uint8Array(pixelWidth * pixelHeight);
  const crossings: number[] = [];
  loops.forEach((loop) => {
    const points = loop.map(({ x, z }) => ({ x: (x - extent.minX) * scale * pixelsPerMm + DRAWING_BORDER, y: (z - extent.minZ) * scale * pixelsPerMm + DRAWING_BORDER }));
    for (let row = 0; row < pixelHeight; row += 1) {
      const y = row + 0.5;
      crossings.length = 0;
      points.forEach((from, index) => {
        const to = points[(index + 1) % points.length];
        if ((from.y <= y) === (to.y <= y)) return;
        crossings.push(from.x + ((y - from.y) / (to.y - from.y)) * (to.x - from.x));
      });
      crossings.sort((a, b) => a - b);
      for (let pair = 0; pair + 1 < crossings.length; pair += 2) {
        const first = Math.max(0, Math.ceil(crossings[pair] - 0.5));
        const last = Math.min(pixelWidth - 1, Math.floor(crossings[pair + 1] - 0.5));
        for (let column = first; column <= last; column += 1) filled[row * pixelWidth + column] = 1;
      }
    }
  });
  const data = new Uint8ClampedArray(pixelWidth * pixelHeight * 4);
  for (let index = 0; index < filled.length; index += 1) {
    const grey = filled[index] ? 24 : 255;
    data[index * 4] = grey;
    data[index * 4 + 1] = grey;
    data[index * 4 + 2] = grey;
    data[index * 4 + 3] = 255;
  }
  return { pixels: { width: pixelWidth, height: pixelHeight, data }, pixelsPerMm };
}

const SVG_UNITS_IN_MM: Record<string, number> = { mm: 1, cm: 10, in: 25.4, pt: 25.4 / 72, pc: 25.4 / 6, px: 25.4 / 96, "": 25.4 / 96 };

/**
 * How many millimetres one unit of an SVG drawing is: from its width given with a unit and its viewBox, or
 * a 96th of an inch, the unit of a drawing that states no other.
 */
export function svgUnitInMm(source: string) {
  // The root outside comments, and the attribute itself after a space: \b also matched behind the hyphen of
  // stroke-width (as svgPageOfDrawing reads the page).
  const tag = openingSvgTag(source) ?? "";
  const attribute = (name: string) => new RegExp(`\\s${name}\\s*=\\s*["']([^"']*)["']`, "i").exec(tag)?.[1];
  const length = /^\s*((?:\d+(?:\.\d+)?|\.\d+)(?:e[-+]?\d+)?)\s*(mm|cm|in|pt|pc|px)?\s*$/i.exec(attribute("width") ?? "");
  const viewBox = (attribute("viewBox") ?? "").trim().split(/[\s,]+/).map(Number);
  const unit = SVG_UNITS_IN_MM[(length?.[2] ?? "").toLowerCase()];
  if (!length || !(Number(length[1]) > 0)) return SVG_UNITS_IN_MM.px;
  if (viewBox.length === 4 && viewBox.every(Number.isFinite) && viewBox[2] > 0) return (Number(length[1]) * unit) / viewBox[2];
  return unit;
}
