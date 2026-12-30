import { sliceStartSafe } from "@/lib/exportNames";
import type { ManifoldToplevel } from "manifold-3d";
import { big5Characters, gb2312Characters } from "@/lib/chineseText";
import { commonJapaneseCharacters, level2JapaneseCharacters } from "@/lib/japaneseText";
import type { Font as OpentypeFont, Glyph as OpentypeGlyph, GsubSubtable, GsubTable } from "opentype.js";
import type { FontData } from "three/examples/jsm/loaders/FontLoader.js";
import { arabicLetterForms, lamAlefLigatures, shapeText } from "@/lib/arabicShaping";
import { loadRepairing } from "@/lib/programFileRepair";
import { sha256Hex } from "@/lib/projectAssets";
import { CUSTOM_FONT_PREFIX, isCustomFontId } from "@/lib/textFontNames";

/*
 * Fonts of one's own for the text shape: a TrueType or OpenType file chosen from disk, or a font
 * installed on the computer (Chrome and Edge only, see systemFonts.ts). The file is read once,
 * here, into the same typeface format the built-in fonts use, so curved text, the exact body and
 * STEP work on it unchanged.
 *
 * Two things happen on the way that the built-in fonts never needed:
 * - Outlines are turned so their outer contours run clockwise, as the three.js typeface format
 *   expects. TrueType draws them that way already; OpenType fonts with PostScript outlines (CFF)
 *   draw them the other way round, and their letters would come out as holes.
 * - Contours that overlap each other - common in variable fonts and in script faces, where a
 *   stroke is drawn over the next - are merged into one outline. Extruded as they come, they
 *   would make bodies that run through each other. A merged letter has straight pieces where
 *   it had curves, fine enough not to show.
 *
 * A design keeps only A to Z, a to z and the other letters its texts use (typefaceSubset), never the whole file.
 */

export { CUSTOM_FONT_PREFIX, isCustomFontId };
/** Font files larger than this are refused: a full CJK font is well past it. */
export const MAX_CUSTOM_FONT_BYTES = 40 * 1024 * 1024;
/** Characters kept from one font; a font with more keeps the common ones of its language first (customFontRanks), then the rest by code point. */
export const MAX_CUSTOM_FONT_CHARACTERS = 8000;
/** A glyph outline longer than this is refused when a design brings it along. */
const MAX_GLYPH_OUTLINE_LENGTH = 400_000;
/** Maximum absolute glyph coordinate kept verbatim; hand-edited outlines past this are clamped on read so Float32 stays finite. */
const MAX_GLYPH_COORD = 1e15;
const CURVE_SAMPLES = 12;

export type CustomTypeface = { id: string; name: string; data: FontData };

type Point = { x: number; y: number };
type Segment =
  | { type: "L"; x: number; y: number }
  | { type: "Q"; x1: number; y1: number; x: number; y: number }
  | { type: "C"; x1: number; y1: number; x2: number; y2: number; x: number; y: number };
type Contour = { start: Point; segments: Segment[] };
type TypefaceGlyph = { ha: number; x_min: number; x_max: number; o: string };

/**
 * The id a font file gets: the same file has the same id on every computer. The browser's own
 * hashing exists only on https pages; the app's SHA-256 falls back to its own over http (a home
 * server, a Docker install in the house), with the same result.
 */
export async function customFontId(bytes: ArrayBuffer) {
  return CUSTOM_FONT_PREFIX + (await sha256Hex(new Uint8Array(bytes))).slice(0, 16);
}

/** A clean display name: what the font calls itself, or the file's name. */
export function customFontName(name: string | undefined, fallback: string) {
  const cleaned = sliceStartSafe((name ?? "").replace(/[\u0000-\u001f]/g, "").replace(/\s+/g, " ").trim(), 80);
  return cleaned || sliceStartSafe(fallback.replace(/\.(ttf|otf|woff2?|ttc)$/i, "").trim(), 80) || "Font";
}

function signedArea(points: Point[]) {
  let area = 0;
  points.forEach((point, index) => {
    const next = points[(index + 1) % points.length];
    area += point.x * next.y - next.x * point.y;
  });
  return area / 2;
}

/** The box round some points, by a loop (a spread of a long contour can overflow the call stack). */
function pointsBox(points: readonly Point[]) {
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const point of points) {
    if (point.x < minX) minX = point.x;
    if (point.x > maxX) maxX = point.x;
    if (point.y < minY) minY = point.y;
    if (point.y > maxY) maxY = point.y;
  }
  return { minX, maxX, minY, maxY };
}

function boxArea(points: Point[]) {
  const box = pointsBox(points);
  return (box.maxX - box.minX) * (box.maxY - box.minY);
}

function sampleContour(contour: Contour, steps = CURVE_SAMPLES): Point[] {
  const points: Point[] = [contour.start];
  let from = contour.start;
  for (const segment of contour.segments) {
    if (segment.type === "L") {
      points.push({ x: segment.x, y: segment.y });
    } else if (segment.type === "Q") {
      for (let step = 1; step <= steps; step += 1) {
        const t = step / steps;
        const u = 1 - t;
        points.push({ x: u * u * from.x + 2 * u * t * segment.x1 + t * t * segment.x, y: u * u * from.y + 2 * u * t * segment.y1 + t * t * segment.y });
      }
    } else {
      for (let step = 1; step <= steps; step += 1) {
        const t = step / steps;
        const u = 1 - t;
        points.push({
          x: u ** 3 * from.x + 3 * u * u * t * segment.x1 + 3 * u * t * t * segment.x2 + t ** 3 * segment.x,
          y: u ** 3 * from.y + 3 * u * u * t * segment.y1 + 3 * u * t * t * segment.y2 + t ** 3 * segment.y,
        });
      }
    }
    from = { x: segment.x, y: segment.y };
  }
  // The last point sits on the start when the outline closes itself.
  const last = points[points.length - 1];
  if (points.length > 1 && Math.hypot(last.x - contour.start.x, last.y - contour.start.y) < 1e-9) points.pop();
  return points;
}

/** The same contour run the other way round, curves and all. */
function reverseContour(contour: Contour): Contour {
  const segments = [...contour.segments];
  const last = segments[segments.length - 1];
  if (!last || Math.hypot(last.x - contour.start.x, last.y - contour.start.y) > 1e-9) segments.push({ type: "L", x: contour.start.x, y: contour.start.y });
  const ends = [contour.start, ...segments.map((segment) => ({ x: segment.x, y: segment.y }))];
  const reversed: Segment[] = [];
  for (let index = segments.length - 1; index >= 0; index -= 1) {
    const segment = segments[index];
    const to = ends[index];
    if (segment.type === "L") reversed.push({ type: "L", x: to.x, y: to.y });
    else if (segment.type === "Q") reversed.push({ type: "Q", x1: segment.x1, y1: segment.y1, x: to.x, y: to.y });
    else reversed.push({ type: "C", x1: segment.x2, y1: segment.y2, x2: segment.x1, y2: segment.y1, x: to.x, y: to.y });
  }
  return { start: contour.start, segments: reversed };
}

function pointInPolygon(point: Point, polygon: Point[]) {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i, i += 1) {
    const a = polygon[i];
    const b = polygon[j];
    if ((a.y > point.y) !== (b.y > point.y) && point.x < ((b.x - a.x) * (point.y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}

/**
 * The contours of a glyph from opentype.js's path commands, in font units with y up. A line to the
 * point the pen is already on is left out: opentype.js draws one after the move and after many
 * curves of a TrueType outline, a quarter of all segments in Zen Maru Gothic, and it draws nothing.
 */
export function contoursFromCommands(commands: ReadonlyArray<{ type: string; x?: number; y?: number; x1?: number; y1?: number; x2?: number; y2?: number }>): Contour[] {
  const contours: Contour[] = [];
  let current: Contour | null = null;
  const finite = (...values: Array<number | undefined>) => values.every((value) => typeof value === "number" && Number.isFinite(value));
  for (const command of commands) {
    if (command.type === "M" && finite(command.x, command.y)) {
      if (current?.segments.length) contours.push(current);
      current = { start: { x: command.x as number, y: command.y as number }, segments: [] };
    } else if (!current) {
      continue;
    } else if (command.type === "L" && finite(command.x, command.y)) {
      const pen = current.segments[current.segments.length - 1] ?? current.start;
      if (pen.x === command.x && pen.y === command.y) continue;
      current.segments.push({ type: "L", x: command.x as number, y: command.y as number });
    } else if (command.type === "Q" && finite(command.x, command.y, command.x1, command.y1)) {
      current.segments.push({ type: "Q", x1: command.x1 as number, y1: command.y1 as number, x: command.x as number, y: command.y as number });
    } else if (command.type === "C" && finite(command.x, command.y, command.x1, command.y1, command.x2, command.y2)) {
      current.segments.push({ type: "C", x1: command.x1 as number, y1: command.y1 as number, x2: command.x2 as number, y2: command.y2 as number, x: command.x as number, y: command.y as number });
    } else if (command.type === "Z") {
      if (current.segments.length) contours.push(current);
      current = null;
    }
  }
  if (current?.segments.length) contours.push(current);
  return contours;
}

/**
 * A glyph's contours as the typeface format wants them: degenerate ones dropped, outers clockwise
 * and holes counter-clockwise (y up), and overlapping contours merged into one outline when a
 * manifold runtime is at hand. Returns the contours to write.
 */
export function normalizeGlyphContours(contours: Contour[], runtime?: ManifoldToplevel): Contour[] {
  const sampled = contours
    .map((contour) => ({ contour, points: sampleContour(contour) }))
    .map((entry) => ({ ...entry, area: signedArea(entry.points) }))
    // A contour that crosses itself can add up to no area at all; only one with no extent is empty.
    .filter((entry) => entry.points.length >= 3 && (Math.abs(entry.area) > 1e-6 || boxArea(entry.points) > 1e-6));
  if (!sampled.length) return [];
  if (runtime) {
    // Without overlaps the non-zero fill covers exactly what the contours add up to. A single
    // contour can overlap too, crossing itself - an ampersand in a variable font does.
    // A contour that stands apart from all others (the dot of an ! or ?) is filled whichever way it turns, so it
    // adds its area as it is; summed with signs, one turned against the rest looked like an overlap, and the
    // letter lost its curves to the merged outline.
    const boxes = sampled.map((entry) => pointsBox(entry.points));
    const apart = boxes.map((box, index) => boxes.every((other, otherIndex) => otherIndex === index
      || other.maxX < box.minX || other.minX > box.maxX || other.maxY < box.minY || other.minY > box.maxY));
    const total = Math.abs(sampled.reduce((sum, entry, index) => (apart[index] ? sum : sum + entry.area), 0))
      + sampled.reduce((sum, entry, index) => (apart[index] ? sum + Math.abs(entry.area) : sum), 0);
    const polygons = sampled.map((entry) => entry.points.map((point) => [point.x, point.y] as [number, number]));
    let section: InstanceType<ManifoldToplevel["CrossSection"]> | null = null;
    try {
      section = new runtime.CrossSection(polygons, "NonZero");
      const filled = section.area();
      if (Math.abs(filled - total) > Math.max(1e-6, total * 1e-4)) {
        // The merged outline: manifold gives outers counter-clockwise and holes clockwise, the typeface
        // format wants both the other way round. A hole left clockwise would be read as a second
        // letter body, and the counter of an A, a or e would come out filled.
        // Slivers a hundredth of a font unit wide go; they only trouble the CAD kernel.
        const simplified = section.simplify(0.01);
        let polygons: ReturnType<typeof simplified.toPolygons>;
        try {
          polygons = simplified.toPolygons();
        } finally {
          simplified.delete();
        }
        const loops = polygons
          .filter((polygon) => polygon.length >= 3)
          .map((polygon) => {
            const points = polygon.map(([x, y]) => ({ x, y }));
            return { points, area: signedArea(points) };
          });
        const outers = loops.filter((loop) => loop.area > 0).map((loop) => ({ ...loop, holes: [] as Point[][] }));
        // Each hole is written right after the outer it lies in (the smallest that holds it): three.js
        // gives a hole to the body before it where it cannot tell, as with an island inside a counter.
        for (const hole of loops.filter((loop) => loop.area < 0)) {
          const home = outers
            .filter((outer) => pointInPolygon(hole.points[0], outer.points))
            .sort((a, b) => a.area - b.area)[0] ?? outers[0];
          home?.holes.push(hole.points);
        }
        return outers.flatMap((outer) => [outer.points, ...outer.holes]).map((points) => {
          const ordered = [...points].reverse();
          return { start: ordered[0], segments: ordered.slice(1).map((point) => ({ type: "L" as const, x: point.x, y: point.y })) };
        });
      }
    } catch {
      // Extreme coordinates from malformed glyphs can overflow Clipper inside CrossSection; fall back to nesting orientation.
    } finally {
      section?.delete();
    }
  }
  return orientedByNesting(sampled).map((entry) => entry.contour);
}

type SampledContour = { contour: Contour; points: Point[]; area: number };
type YBandIndex = { minY: number; scale: number; bands: number; buckets: number[][] };
type BoxedContour = SampledContour & { minX: number; maxX: number; minY: number; maxY: number; absArea: number; yIndex?: YBandIndex | null };

function buildYBandIndex(polygon: Point[], minY: number, maxY: number): YBandIndex | null {
  const span = maxY - minY;
  if (!(span > 0)) return null;
  const bands = Math.min(128, Math.max(16, Math.floor(polygon.length / 8)));
  const scale = bands / span;
  if (!(scale > 0 && Number.isFinite(scale))) return null;
  const buckets: number[][] = Array.from({ length: bands }, () => []);
  const len = polygon.length;
  for (let i = 0, j = len - 1; i < len; j = i, i += 1) {
    const ay = polygon[i].y;
    const by = polygon[j].y;
    if (ay === by) continue;
    const lo = ay < by ? ay : by;
    const hi = ay < by ? by : ay;
    const raw0 = Math.floor((lo - minY) * scale);
    const raw1 = Math.floor((hi - minY) * scale);
    const b0 = raw0 < 0 ? 0 : raw0 >= bands ? bands - 1 : raw0;
    const b1 = raw1 < 0 ? 0 : raw1 >= bands ? bands - 1 : raw1;
    for (let b = b0; b <= b1; b += 1) buckets[b].push(i);
  }
  return { minY, scale, bands, buckets };
}

function pointInIndexedPolygon(point: Point, polygon: Point[], index: YBandIndex): boolean {
  const py = point.y;
  const raw = Math.floor((py - index.minY) * index.scale);
  const bucket = index.buckets[raw < 0 ? 0 : raw >= index.bands ? index.bands - 1 : raw];
  const px = point.x;
  const len = polygon.length;
  let inside = false;
  for (let k = 0; k < bucket.length; k += 1) {
    const i = bucket[k];
    const a = polygon[i];
    const b = polygon[i === 0 ? len - 1 : i - 1];
    if ((a.y > py) !== (b.y > py) && px < ((b.x - a.x) * (py - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}

function mostlyInside(points: Point[], other: BoxedContour): boolean {
  const total = points.length;
  const needed = Math.floor(total / 2) + 1;
  let inside = 0;
  if (other.points.length >= 64) {
    if (other.yIndex === undefined) other.yIndex = buildYBandIndex(other.points, other.minY, other.maxY);
    const yIndex = other.yIndex;
    if (yIndex) {
      for (let p = 0; p < total; p += 1) {
        if (pointInIndexedPolygon(points[p], other.points, yIndex)) {
          inside += 1;
          if (inside >= needed) return true;
        } else if (inside + (total - 1 - p) < needed) {
          return false;
        }
      }
      return false;
    }
  }
  for (let p = 0; p < total; p += 1) {
    if (pointInPolygon(points[p], other.points)) {
      inside += 1;
      if (inside >= needed) return true;
    } else if (inside + (total - 1 - p) < needed) {
      return false;
    }
  }
  return false;
}

/**
 * Each contour turned the way its place asks for: outer or hole by how many other contours hold it, an outer
 * clockwise (negative area). A contour without area encloses nothing and is dropped.
 * "Holds" goes by most of a contour's points, not by one: an ogonek or cedilla that only touches
 * its letter starts on the letter's edge, and judged by that point alone it was taken for a hole.
 */
function orientedByNesting(sampled: SampledContour[]) {
  const boxed: BoxedContour[] = [];
  for (const entry of sampled) {
    const absArea = Math.abs(entry.area);
    if (absArea > 1e-6) boxed.push({ ...entry, ...pointsBox(entry.points), absArea });
  }
  return boxed.map((entry, index) => {
    const holders: number[] = [];
    for (let otherIndex = 0; otherIndex < boxed.length; otherIndex += 1) {
      if (otherIndex === index) continue;
      const other = boxed[otherIndex];
      if (
        other.absArea > entry.absArea
        && other.minX <= entry.minX && other.maxX >= entry.maxX && other.minY <= entry.minY && other.maxY >= entry.maxY
        && mostlyInside(entry.points, other)
      ) {
        holders.push(otherIndex);
      }
    }
    const wantsClockwise = holders.length % 2 === 0;
    const turned = wantsClockwise !== entry.area < 0;
    return { contour: turned ? reverseContour(entry.contour) : entry.contour, turned, hole: !wantsClockwise, holders, size: entry.absArea };
  });
}

/** The contours of a typeface outline string, or null when it is not one this module wrote. */
function contoursFromOutline(outline: string): Contour[] | null {
  const tokens = outline.split(" ").filter(Boolean);
  const contours: Contour[] = [];
  let current: Contour | null = null;
  let at = 0;
  const numbers = (count: number) => {
    const values = tokens.slice(at + 1, at + 1 + count).map(Number);
    at += 1 + count;
    return values.length === count && values.every(Number.isFinite) ? values : null;
  };
  while (at < tokens.length) {
    const command = tokens[at];
    if (command === "m") {
      const values = numbers(2);
      if (!values) return null;
      current = { start: { x: values[0], y: values[1] }, segments: [] };
      contours.push(current);
    } else if (!current) {
      return null;
    } else if (command === "l") {
      const values = numbers(2);
      if (!values) return null;
      current.segments.push({ type: "L", x: values[0], y: values[1] });
    } else if (command === "q") {
      const values = numbers(4);
      if (!values) return null;
      current.segments.push({ type: "Q", x: values[0], y: values[1], x1: values[2], y1: values[3] });
    } else if (command === "b") {
      const values = numbers(6);
      if (!values) return null;
      current.segments.push({ type: "C", x: values[0], y: values[1], x1: values[2], y1: values[3], x2: values[4], y2: values[5] });
    } else {
      return null;
    }
  }
  return contours;
}

/** Set on a typeface whose outlines are known to be turned right; one without it is looked through once. */
const OUTLINES_CHECKED = 2;

/**
 * A typeface read by an earlier version, put right. Two faults went into the stored outlines then: the counters
 * of a merged letter ran the same way round as its body and came out filled (A, B, O, a, e in a font whose strokes
 * overlap), and a mark that only touches its letter (the ogonek of a-ogonek) was written as a hole and vanished.
 * The original file is not kept, so the stored outlines are turned as their nesting asks; a glyph that is right
 * stays untouched. Returns the same object when nothing was to do.
 */
export function repairedTypefaceData(data: FontData): FontData {
  const marked = data as FontData & { outlinesChecked?: number };
  if (marked.outlinesChecked === OUTLINES_CHECKED) return data;
  const glyphs: Record<string, TypefaceGlyph> = {};
  for (const [character, glyph] of Object.entries(data.glyphs as Record<string, TypefaceGlyph>)) {
    glyphs[character] = glyph;
    if (typeof glyph?.o !== "string" || !glyph.o) continue;
    const contours = contoursFromOutline(glyph.o);
    if (!contours || contours.length < 2) continue;
    const sampled = contours.map((contour) => {
      const points = sampleContour(contour);
      return { contour, points, area: signedArea(points) };
    });
    // A contour without area is never written; one here means the outline came from elsewhere.
    if (sampled.some((entry) => entry.points.length < 3 || Math.abs(entry.area) <= 1e-6)) continue;
    const oriented = orientedByNesting(sampled);
    if (!oriented.some((entry) => entry.turned)) continue;
    // Each hole right after the smallest body that holds it, as a letter read now is written.
    const bodies = oriented.map((entry, index) => ({ entry, index })).filter(({ entry }) => !entry.hole);
    const written: Contour[] = [];
    const placed = new Set<number>();
    for (const body of bodies) {
      written.push(body.entry.contour);
      oriented.forEach((entry, index) => {
        if (!entry.hole || placed.has(index)) return;
        const home = entry.holders.filter((holder) => !oriented[holder].hole).sort((a, b) => oriented[a].size - oriented[b].size)[0];
        if (home !== body.index) return;
        written.push(entry.contour);
        placed.add(index);
      });
    }
    oriented.forEach((entry, index) => {
      if (entry.hole && !placed.has(index)) written.push(entry.contour);
    });
    // three.js keeps the outline it has read on the glyph itself; a copy of it would go on drawing the old one.
    const fresh = { ...glyph, o: outlineString(written) } as TypefaceGlyph & { _cachedOutline?: unknown };
    delete fresh._cachedOutline;
    glyphs[character] = fresh;
  }
  return { ...data, glyphs, outlinesChecked: OUTLINES_CHECKED } as FontData;
}

const OUTLINE_ALLOWED_CHARS = /^[mlqb0-9eE.+\- ]*$/;

const round = (value: number) => {
  if (!Number.isFinite(value)) return "0";
  // Above 1e13, multiplying by 100 exceeds Number.MAX_SAFE_INTEGER (losing precision) or overflows to Infinity.
  const rounded = Math.abs(value) >= 1e13 ? Math.round(value) : Math.round(value * 100) / 100;
  return String(rounded);
};

/** The typeface format's outline: m, l, q (end, control) and b (end, control 1, control 2). */
export function outlineString(contours: Contour[]) {
  const parts: string[] = [];
  for (const contour of contours) {
    parts.push("m", round(contour.start.x), round(contour.start.y));
    for (const segment of contour.segments) {
      if (segment.type === "L") parts.push("l", round(segment.x), round(segment.y));
      else if (segment.type === "Q") parts.push("q", round(segment.x), round(segment.y), round(segment.x1), round(segment.y1));
      else parts.push("b", round(segment.x), round(segment.y), round(segment.x1), round(segment.y1), round(segment.x2), round(segment.y2));
    }
  }
  return parts.join(" ");
}

function contoursBounds(contours: Contour[]) {
  let min = Infinity;
  let max = -Infinity;
  for (const contour of contours) {
    if (contour.start.x < min) min = contour.start.x;
    if (contour.start.x > max) max = contour.start.x;
    for (const segment of contour.segments) {
      if (segment.x < min) min = segment.x;
      if (segment.x > max) max = segment.x;
    }
  }
  return min <= max ? { min, max } : { min: 0, max: 0 };
}

/** Explains why a file could not be read, in words the editor can show. */
export class CustomFontError extends Error {}

function coverageGlyphs(coverage: GsubSubtable["coverage"], maxGlyphs = 0x10000): number[] {
  if (!coverage) return [];
  const limit = Math.max(0, Math.min(0x10000, Math.floor(maxGlyphs)));
  if (coverage.format === 1) return (coverage.glyphs ?? []).slice(0, limit);
  const glyphs: number[] = [];
  for (const range of coverage.ranges ?? []) {
    const start = Math.max(0, Math.floor(range.start));
    const end = Math.min(limit - 1, Math.floor(range.end));
    if (!Number.isFinite(start) || !Number.isFinite(end) || start > end) continue;
    for (let glyph = start; glyph <= end && glyphs.length < limit; glyph += 1) glyphs.push(glyph);
    if (glyphs.length >= limit) break;
  }
  return glyphs;
}

/** The GSUB subtables of one feature for Arabic, each with its real lookup type (an extension lookup unwrapped). */
function arabicSubtables(gsub: GsubTable, tag: string): Array<{ type: number; table: GsubSubtable }> {
  const script = gsub.scripts.find((entry) => entry.tag === "arab") ?? gsub.scripts.find((entry) => entry.tag === "DFLT");
  const langSys = script?.script.defaultLangSys ?? script?.script.langSysRecords[0]?.langSys;
  const subtables: Array<{ type: number; table: GsubSubtable }> = [];
  for (const featureIndex of langSys?.featureIndexes ?? []) {
    const feature = gsub.features[featureIndex];
    if (!feature || feature.tag !== tag) continue;
    for (const lookupIndex of feature.feature.lookupListIndexes) {
      const lookup = gsub.lookups[lookupIndex];
      lookup?.subtables.forEach((table) => {
        if (lookup.lookupType === 7 && table.extension) subtables.push({ type: table.lookupType ?? 0, table: table.extension });
        else subtables.push({ type: lookup.lookupType, table });
      });
    }
  }
  return subtables;
}

/** One glyph for another under a feature: single substitutions, and the one-glyph sequences some fonts write them as. */
export function singleSubstitutions(gsub: GsubTable, tag: string, maxGlyphs = 0x10000): Map<number, number> {
  const map = new Map<number, number>();
  for (const { type, table } of arabicSubtables(gsub, tag)) {
    coverageGlyphs(table.coverage, maxGlyphs).forEach((glyph, index) => {
      if (map.has(glyph)) return;
      if (type === 1) map.set(glyph, table.substFormat === 1 ? (glyph + (table.deltaGlyphId ?? 0)) & 0xffff : table.substitute?.[index] ?? glyph);
      else if (type === 2 && table.sequences?.[index]?.length === 1) map.set(glyph, table.sequences[index][0]);
    });
  }
  return map;
}

/** Two glyphs as one under the given features, keyed "first,second". */
function pairLigatures(gsub: GsubTable, tags: string[], maxGlyphs = 0x10000): Map<string, number> {
  const map = new Map<string, number>();
  for (const tag of tags) {
    for (const { type, table } of arabicSubtables(gsub, tag)) {
      if (type !== 4) continue;
      coverageGlyphs(table.coverage, maxGlyphs).forEach((first, index) => {
        table.ligatureSets?.[index]?.forEach((ligature) => {
          const key = `${first},${ligature.components[0]}`;
          if (ligature.components.length === 1 && !map.has(key)) map.set(key, ligature.ligGlyph);
        });
      });
    }
  }
  return map;
}

/**
 * The shapes Arabic letters take beside their neighbours (#294), read from the font's shaping
 * rules - GSUB init, medi and fina, and the lam-alef ligature under rlig or liga - and put into
 * the character map under the presentation-form characters `shapeText` draws them by. A font
 * that lists those characters itself is read as it is; the rules win where both exist, as they
 * are what the font's designer meant for running text.
 */
function addArabicForms(font: OpentypeFont, byCharacter: Map<number, OpentypeGlyph>) {
  const gsub = font.tables.gsub;
  if (!gsub) return;
  const maxGlyphs = Math.min(0x10000, Math.max(1, font.glyphs.length));
  const byForm = [null, singleSubstitutions(gsub, "fina", maxGlyphs), singleSubstitutions(gsub, "init", maxGlyphs), singleSubstitutions(gsub, "medi", maxGlyphs)];
  if (byForm.every((map) => !map?.size)) return;
  const glyphIndex = (char: string) => font.charToGlyphIndex(char) || 0;
  for (const { letter, forms } of arabicLetterForms()) {
    const base = glyphIndex(letter);
    if (!base) continue;
    forms.forEach((code, formIndex) => {
      const index = formIndex > 0 && code ? byForm[formIndex]?.get(base) : undefined;
      if (index && index > 0 && index < font.glyphs.length) {
        const glyph = font.glyphs.get(index);
        if (glyph) byCharacter.set(code, glyph);
      }
    });
  }
  const ligatures = pairLigatures(gsub, ["rlig", "liga", "calt"], maxGlyphs);
  const lam = glyphIndex("ل");
  if (!lam || !ligatures.size) return;
  const [fina, init, medi] = [byForm[1]!, byForm[2]!, byForm[3]!];
  for (const { alef, forms } of lamAlefLigatures()) {
    const alefIndex = glyphIndex(alef);
    if (!alefIndex) continue;
    const isolated = ligatures.get(`${init.get(lam)},${fina.get(alefIndex)}`) ?? ligatures.get(`${lam},${alefIndex}`);
    const final = ligatures.get(`${medi.get(lam)},${fina.get(alefIndex)}`);
    if (isolated && isolated > 0 && isolated < font.glyphs.length) {
      const glyph = font.glyphs.get(isolated);
      if (glyph) byCharacter.set(forms[0], glyph);
    }
    if (final && final > 0 && final < font.glyphs.length) {
      const glyph = font.glyphs.get(final);
      if (glyph) byCharacter.set(forms[1], glyph);
    }
  }
}

/**
 * A TrueType, OpenType or WOFF file as a typeface the text shape can use. WOFF2 needs a
 * decompressor this does not carry, and a collection (.ttc) holds several fonts; both are refused
 * with a reason.
 */
export type CustomFontScript = "japanese" | "simplified" | "traditional" | "korean";

const HANGUL_FIRST = 0xac00;
const HANGUL_COUNT = 11172;

/** The Hangul syllables, U+AC00 to U+D7A3. */
function hangulSyllables() {
  return Array.from({ length: HANGUL_COUNT }, (_, index) => String.fromCharCode(HANGUL_FIRST + index));
}

/**
 * How rare a Hangul syllable is, from about 0 (가, 나) to 6.5, by how rare its first consonant,
 * vowel and final are: the 11,172 syllables do not all fit into MAX_CUSTOM_FONT_CHARACTERS, so the
 * rarest combinations (a doubled first consonant with a rare vowel and a double final) are left out,
 * while 한, 하, 없, 않, 읽, 왜, 괜, 됐 are kept. Null for anything else.
 */
export function hangulRarity(char: string): number | null {
  const index = (char.codePointAt(0) ?? 0) - HANGUL_FIRST;
  if (index < 0 || index >= HANGUL_COUNT) return null;
  const first = Math.floor(index / 588);
  const vowel = Math.floor((index % 588) / 28);
  const final = index % 28;
  // ㄲ ㄸ ㅃ ㅆ ㅉ ㅋ
  const firstRarity = [1, 4, 8, 10, 13, 15].includes(first) ? 0.7 : 0;
  // ㅏ ㅓ ㅗ ㅜ ㅡ ㅣ, then ㅐ ㅔ ㅕ, the rarest ㅒ ㅙ ㅞ, the rest between.
  const vowelRarity = [0, 4, 8, 13, 18, 20].includes(vowel) ? 0 : [1, 5, 6].includes(vowel) ? 0.3 : [3, 10, 15].includes(vowel) ? 2 : 1;
  // None; ㄱ ㄴ ㄹ ㅇ; ㅁ ㅂ ㅅ ㅆ; ㄷ ㅈ ㅊ ㅌ ㅍ ㅎ and the common double finals ㄶ ㄺ ㄻ ㄼ ㅀ ㅄ; ㄲ ㅋ; the rest.
  const finalRarity = final === 0 ? 0
    : [1, 4, 8, 21].includes(final) ? 1
      : [16, 17, 19, 20].includes(final) ? 1.5
        : [6, 7, 9, 10, 11, 15, 18, 22, 23, 25, 26, 27].includes(final) ? 2.5
          : [2, 24].includes(final) ? 2.8 : 3.5;
  return firstRarity + vowelRarity + finalRarity;
}

/** Arabic letters and the forms addArabicForms makes for them (#294): kept ahead of rarer characters. */
function isArabicCode(code: number) {
  return (code >= 0x0600 && code <= 0x06ff) || (code >= 0x0750 && code <= 0x077f) || (code >= 0xfb50 && code <= 0xfdff) || (code >= 0xfe70 && code <= 0xfeff);
}

/** The share of `characters` a font has. */
function coverage(has: ReadonlySet<string>, characters: Iterable<string>) {
  let total = 0;
  let found = 0;
  for (const char of characters) {
    total += 1;
    if (has.has(char)) found += 1;
  }
  return total === 0 ? 0 : found / total;
}

/**
 * Which language a font with more characters than are kept is made for, by what it has: a
 * simplified-Chinese font has the GB2312 characters Japanese does not use (说, 书), a traditional
 * one the Big5 ones neither has. A font that has both (a pan-CJK one) goes by the browser's
 * language; anything else is taken as Japanese, as before (Issue #1757).
 */
export function customFontScript(has: ReadonlySet<string>, language = typeof navigator === "undefined" ? "" : navigator.language ?? ""): CustomFontScript {
  const japanese = new Set(commonJapaneseCharacters());
  for (const char of level2JapaneseCharacters()) japanese.add(char);
  const gb = gb2312Characters();
  const gbAll = new Set([...gb.level1, ...gb.level2]);
  const big5 = big5Characters();
  const simplifiedOnly = [...gbAll].filter((char) => !japanese.has(char));
  const traditionalOnly = [...big5.level1].filter((char) => !japanese.has(char) && !gbAll.has(char));
  const simplified = coverage(has, simplifiedOnly) >= 0.8;
  const traditional = coverage(has, traditionalOnly) >= 0.8;
  const korean = coverage(has, hangulSyllables()) >= 0.8;
  const lang = language.toLowerCase();
  // A Korean font has the Hangul syllables; a pan-CJK one with them too goes by the browser's language.
  if (korean && (lang.startsWith("ko") || (!simplified && !traditional))) return "korean";
  if (simplified && traditional) {
    if (lang.startsWith("ja")) return "japanese";
    return /^zh-(tw|hk|mo|hant)/.test(lang) ? "traditional" : "simplified";
  }
  if (simplified) return "simplified";
  if (traditional) return "traditional";
  return "japanese";
}

/**
 * The order in which a font's characters are kept, lowest first, when it has more than
 * MAX_CUSTOM_FONT_CHARACTERS. By code point a CJK font would keep the first 8,000 and lose the
 * common characters late in the block: for Japanese the level-1 kanji (郎, 高, 鈴), for Chinese
 * nearly every simplified one (说, 试). So the common ones of the font's language come first.
 */
export function customFontRanks(has: ReadonlySet<string>, language?: string): (char: string) => number {
  const script = customFontScript(has, language);
  const japaneseCommon = commonJapaneseCharacters();
  const tiers: Iterable<string>[] = [];
  const latin: string[] = [];
  for (let code = 0x20; code <= 0x7e; code++) latin.push(String.fromCharCode(code));
  for (let code = 0xa0; code <= 0xff; code++) latin.push(String.fromCharCode(code));
  const gb = gb2312Characters();
  const big5 = big5Characters();
  // Arabic letters with the forms made for them: in a large font they came after the CJK block by code point and were cut off.
  const arabic = has.has("\u0627") ? [...has].filter((char) => isArabicCode(char.codePointAt(0) ?? 0)) : [];
  let hangulTier = -1;
  if (script === "simplified") tiers.push([...latin, ...gb.symbols, ...gb.level1], arabic, gb.level2, japaneseCommon, big5.level1);
  else if (script === "traditional") tiers.push([...latin, ...gb.symbols, ...big5.level1], arabic, japaneseCommon, big5.level2, gb.level1);
  else if (script === "korean") {
    const jamo: string[] = [];
    for (let code = 0x3131; code <= 0x318e; code++) jamo.push(String.fromCharCode(code));
    for (let code = 0x3000; code <= 0x303f; code++) jamo.push(String.fromCharCode(code));
    tiers.push([...latin, ...jamo], arabic);
    // The syllables come next, the common ones first (hangulRarity); hanja after them.
    hangulTier = tiers.length;
    tiers.push([]);
  } else tiers.push(japaneseCommon, arabic, level2JapaneseCharacters());
  const rankOf = new Map<string, number>();
  tiers.forEach((tier, index) => {
    for (const char of tier) if (!rankOf.has(char)) rankOf.set(char, index);
  });
  return (char) => {
    const known = rankOf.get(char);
    if (known !== undefined) return known;
    const rarity = hangulTier >= 0 ? hangulRarity(char) : null;
    return rarity !== null ? hangulTier + rarity / 10 : tiers.length;
  };
}

function finiteOr(value: unknown, fallback: number) {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

const MAX_UNUSED_HINTING_TABLE_BYTES = 1024 * 1024;
const COLOR_TABLE_TAGS = new Set([0x434f4c52, 0x4350414c]); // "COLR", "CPAL"
const HINTING_TABLE_TAGS = new Set([0x6670676d, 0x70726570, 0x63767420]); // "fpgm", "prep", "cvt "

/**
 * Returns a copy of an SFNT or WOFF 1.0 font with matching table directory tags masked so opentype.js skips them,
 * or null when no table matches. Both SFNT and WOFF 1.0 store tag at +0 and uncompressed table length at +12.
 */
function maskFontTables(
  bytes: ArrayBuffer,
  signature: string,
  shouldMask: (tag: number, uncompressedLength: number) => boolean,
): ArrayBuffer | null {
  const isWoff = signature === "wOFF";
  const isSfnt = signature === "\x00\x01\x00\x00" || signature === "true" || signature === "typ1" || signature === "OTTO";
  if (!isWoff && !isSfnt) return null;
  const dirStart = isWoff ? 44 : 12;
  const stride = isWoff ? 20 : 16;
  if (bytes.byteLength < dirStart) return null;
  const view = new DataView(bytes);
  const numTables = Math.min(view.getUint16(isWoff ? 12 : 4, false), Math.floor((bytes.byteLength - dirStart) / stride));
  const MASK = 0x5f5f5f5f; // "____"
  let copy: ArrayBuffer | null = null;
  let copyView: DataView | null = null;
  for (let index = 0; index < numTables; index += 1) {
    const offset = dirStart + index * stride;
    const tag = view.getUint32(offset, false);
    const length = view.getUint32(offset + 12, false);
    if (!shouldMask(tag, length)) continue;
    if (!copy) {
      copy = bytes.slice(0);
      copyView = new DataView(copy);
    }
    copyView!.setUint32(offset, MASK, false);
  }
  return copy;
}

/**
 * Checks a WOFF 1.0 header and table directory before opentype.js decompresses anything: a small compressed file can
 * declare tables far past MAX_CUSTOM_FONT_BYTES (opentype.js allows up to 128 MB by default).
 */
function checkWoffBounds(bytes: ArrayBuffer) {
  if (bytes.byteLength < 44) throw new CustomFontError("font-unreadable");
  const view = new DataView(bytes);
  const numTables = view.getUint16(12, false);
  const totalSfntSize = view.getUint32(16, false);
  if (totalSfntSize > MAX_CUSTOM_FONT_BYTES) throw new CustomFontError("font-too-large");
  if (44 + numTables * 20 > bytes.byteLength) throw new CustomFontError("font-unreadable");
  let totalOrig = 0;
  for (let index = 0; index < numTables; index += 1) {
    const entry = 44 + index * 20;
    const offset = view.getUint32(entry + 4, false);
    const compLength = view.getUint32(entry + 8, false);
    const origLength = view.getUint32(entry + 12, false);
    if (offset + compLength > bytes.byteLength || compLength > origLength) {
      throw new CustomFontError("font-unreadable");
    }
    totalOrig += origLength;
    if (totalOrig > MAX_CUSTOM_FONT_BYTES) throw new CustomFontError("font-too-large");
  }
}

/**
 * Returns a copy of an SFNT or WOFF 1.0 font with its COLR/CPAL table directory tags masked so opentype.js skips them,
 * or null when no such tables are present. We only extract monochrome outlines; opentype.js 2.0.2 reads CPAL's unsigned
 * numColorRecords with signed parseShort(), throwing RangeError on fonts like Windows Segoe UI Emoji (65,429 records).
 */
function withoutColorTables(bytes: ArrayBuffer, signature: string): ArrayBuffer | null {
  return maskFontTables(bytes, signature, (tag) => COLOR_TABLE_TAGS.has(tag));
}

export async function typefaceFromFontFile(bytes: ArrayBuffer, fileName: string, runtime?: ManifoldToplevel): Promise<CustomTypeface> {
  if (bytes.byteLength > MAX_CUSTOM_FONT_BYTES) throw new CustomFontError("font-too-large");
  const signature = new TextDecoder("latin1").decode(new Uint8Array(bytes, 0, Math.min(4, bytes.byteLength)));
  if (signature === "wOF2") throw new CustomFontError("font-woff2");
  if (signature === "ttcf") throw new CustomFontError("font-collection");
  if (signature === "wOFF") checkWoffBounds(bytes);
  const opentype = await loadRepairing(() => import("opentype.js"));
  // opentype.js 2.0.2 accepts `{ maxDecompressedSize }` at runtime; @types/opentype.js still types a single argument.
  const parse = (opentype.parse ?? opentype.default?.parse) as (buffer: ArrayBuffer, options?: { maxDecompressedSize?: number }) => OpentypeFont;
  const parseOptions = { maxDecompressedSize: MAX_CUSTOM_FONT_BYTES };
  // Hinting bytecode tables (fpgm/prep/cvt) are never used for 3D glyph outlines, yet opentype.js eagerly unpacks them
  // into JS number arrays; masking any oversized (>1 MB) one stops compressed WOFF bombs from burning memory and seconds.
  const prepared = maskFontTables(bytes, signature, (tag, length) => HINTING_TABLE_TAGS.has(tag) && length > MAX_UNUSED_HINTING_TABLE_BYTES) ?? bytes;
  let font: OpentypeFont;
  try {
    font = parse(prepared, parseOptions);
  } catch {
    const stripped = withoutColorTables(prepared, signature);
    if (!stripped) throw new CustomFontError("font-unreadable");
    try {
      font = parse(stripped, parseOptions);
    } catch {
      throw new CustomFontError("font-unreadable");
    }
  }
  const nonBlank = (value: string | undefined) => (value?.replace(/[\u0000-\u001f]/g, "").trim() ? value : undefined);
  const englishOrFirst = (record: Record<string, string> | undefined) =>
    nonBlank(record?.en) ?? (record ? Object.values(record).find((value) => nonBlank(value)) : undefined);
  // opentype.js 2 keeps the names per platform; 1.x merged them by language, so an English name on any platform came
  // first. Look for English on every platform before taking the first name of any language.
  const fontNameField = (key: string) => {
    const platforms = [font.names?.windows, font.names?.macintosh, font.names?.unicode];
    for (const platform of platforms) {
      const value = nonBlank(platform?.[key]?.en);
      if (value) return value;
    }
    for (const platform of platforms) {
      const value = englishOrFirst(platform?.[key]);
      if (value) return value;
    }
    return undefined;
  };
  const name = customFontName(fontNameField("fullName") ?? fontNameField("fontFamily"), fileName);
  const resolution = typeof font.unitsPerEm === "number" && Number.isFinite(font.unitsPerEm) && font.unitsPerEm > 0 ? font.unitsPerEm : 1000;
  const byCharacter = new Map<number, OpentypeGlyph>();
  const glyphCount = font.glyphs?.length ?? 0;
  let unreadableGlyphs = 0;
  for (let index = 0; index < glyphCount; index += 1) {
    let glyph: OpentypeGlyph | undefined;
    try {
      glyph = font.glyphs.get(index);
    } catch {
      unreadableGlyphs += 1;
      continue;
    }
    if (!glyph) continue;
    for (const code of glyph.unicodes ?? (glyph.unicode !== undefined ? [glyph.unicode] : [])) {
      if (!byCharacter.has(code)) byCharacter.set(code, glyph);
    }
  }
  try {
    addArabicForms(font, byCharacter);
  } catch {
    // A damaged GSUB table must not stop an otherwise readable font.
  }
  // A character map may name numbers that are no character (a 32-bit cmap allows them): String.fromCodePoint threw a
  // bare RangeError for them instead of "font-unreadable" (Antigravity round 32). They are left out.
  for (const code of [...byCharacter.keys()]) {
    if (!Number.isInteger(code) || code < 0 || code > 0x10ffff) byCharacter.delete(code);
  }
  const rank = customFontRanks(new Set([...byCharacter.keys()].map((code) => String.fromCodePoint(code))));
  const codes = [...byCharacter.keys()].sort((a, b) => rank(String.fromCodePoint(a)) - rank(String.fromCodePoint(b)) || a - b).slice(0, MAX_CUSTOM_FONT_CHARACTERS);
  const glyphs: Record<string, TypefaceGlyph> = {};
  for (const code of codes) {
    const glyph = byCharacter.get(code);
    if (!glyph) continue;
    // opentype.js parses TTF glyf/loca outlines lazily when glyph.path is read; a broken table offset or
    // out-of-range composite reference throws RangeError/TypeError here rather than in parse(bytes).
    let commands: OpentypeGlyph["path"]["commands"];
    try {
      commands = glyph.path?.commands ?? [];
    } catch {
      unreadableGlyphs += 1;
      continue;
    }
    const rawContours = contoursFromCommands(commands);
    let contours = normalizeGlyphContours(rawContours, runtime);
    let o = outlineString(contours);
    // Merging overlapping strokes replaces curves with straight steps; if one complex ornament or distressed
    // glyph grows past MAX_GLYPH_OUTLINE_LENGTH, keep its unmerged curves (or omit that single glyph) rather
    // than storing an outline that checkedTypefaceData would refuse on reload.
    if (o.length > MAX_GLYPH_OUTLINE_LENGTH && runtime) {
      contours = normalizeGlyphContours(rawContours);
      o = outlineString(contours);
    }
    if (o.length > MAX_GLYPH_OUTLINE_LENGTH) continue;
    const bounds = contoursBounds(contours);
    glyphs[String.fromCodePoint(code)] = {
      ha: Math.round(finiteOr(glyph.advanceWidth, resolution * 0.6)),
      x_min: Math.round(finiteOr(glyph.xMin, bounds.min)),
      x_max: Math.round(finiteOr(glyph.xMax, bounds.max)),
      o,
    };
  }
  if (!Object.values(glyphs).some((glyph) => glyph.o.length > 0)) {
    throw new CustomFontError(unreadableGlyphs > 0 ? "font-unreadable" : "font-no-letters");
  }
  const ascender = finiteOr(font.ascender, Math.round(resolution * 0.8));
  const descender = finiteOr(font.descender, -Math.round(resolution * 0.2));
  const head = font.tables?.head;
  const data = {
    glyphs,
    familyName: name,
    ascender,
    descender,
    underlinePosition: finiteOr(font.tables?.post?.underlinePosition, -100),
    underlineThickness: finiteOr(font.tables?.post?.underlineThickness, 50),
    boundingBox: {
      xMin: finiteOr(head?.xMin, 0),
      yMin: finiteOr(head?.yMin, descender),
      xMax: finiteOr(head?.xMax, resolution),
      yMax: finiteOr(head?.yMax, ascender),
    },
    resolution,
    original_font_information: { format: 0, fullName: name },
    outlinesChecked: OUTLINES_CHECKED,
  } as unknown as FontData;
  return { id: await customFontId(bytes), name, data };
}

/**
 * Mends a typeface kept in this browser's database when a single character or header metric fails
 * `checkedTypefaceData`: oversized or malformed glyphs are dropped while every valid character
 * (punctuation, digits, letters) stays, and non-finite metrics fall back to safe defaults.
 * Throws when no drawable glyph remains so a truly damaged record is still skipped.
 */
export function sanitizeStoredTypefaceData(raw: unknown): FontData {
  const data = raw as Record<string, unknown> | null;
  if (!data || typeof data !== "object") throw new Error("Stored entry is not a font");
  const rawGlyphs = data.glyphs as Record<string, unknown> | null | undefined;
  if (!rawGlyphs || typeof rawGlyphs !== "object") throw new Error("Stored font has no glyphs");
  const resolution = typeof data.resolution === "number" && Number.isFinite(data.resolution) && data.resolution > 0
    ? data.resolution
    : 1000;
  const ascender = finiteOr(data.ascender, Math.round(resolution * 0.8));
  const descender = finiteOr(data.descender, -Math.round(resolution * 0.2));
  const rawBox = data.boundingBox as Record<string, unknown> | null | undefined;
  const boundingBox = {
    xMin: finiteOr(rawBox?.xMin, 0),
    yMin: finiteOr(rawBox?.yMin, descender),
    xMax: finiteOr(rawBox?.xMax, resolution),
    yMax: finiteOr(rawBox?.yMax, ascender),
  };
  const validEntries: Array<[string, TypefaceGlyph]> = [];
  for (const [character, rawGlyph] of Object.entries(rawGlyphs)) {
    if ([...character].length !== 1) continue;
    const glyph = rawGlyph as Record<string, unknown> | null;
    if (!glyph || typeof glyph !== "object") continue;
    let o = "";
    let contours: Contour[] = [];
    if (glyph.o !== undefined) {
      if (typeof glyph.o !== "string" || glyph.o.length > MAX_GLYPH_OUTLINE_LENGTH) continue;
      if (!OUTLINE_ALLOWED_CHARS.test(glyph.o)) continue;
      if (glyph.o.trim()) {
        const parsed = contoursFromOutline(glyph.o);
        if (!parsed) continue;
        contours = parsed;
      }
      o = glyph.o;
    }
    const bounds = contoursBounds(contours);
    validEntries.push([
      character,
      {
        ha: Math.round(finiteOr(glyph.ha, resolution * 0.6)),
        x_min: Math.round(finiteOr(glyph.x_min, bounds.min)),
        x_max: Math.round(finiteOr(glyph.x_max, bounds.max)),
        o,
      },
    ]);
  }
  let keptEntries = validEntries;
  if (keptEntries.length > MAX_CUSTOM_FONT_CHARACTERS) {
    const rank = customFontRanks(new Set(keptEntries.map(([char]) => char)));
    keptEntries = [...keptEntries]
      .sort(([a], [b]) => rank(a) - rank(b) || (a.codePointAt(0) ?? 0) - (b.codePointAt(0) ?? 0))
      .slice(0, MAX_CUSTOM_FONT_CHARACTERS);
  }
  const glyphs = Object.fromEntries(keptEntries);
  if (!Object.values(glyphs).some((glyph) => glyph.o.length > 0)) {
    throw new Error("Stored font has no drawable glyphs");
  }
  return {
    ...data,
    glyphs,
    resolution,
    ascender,
    descender,
    underlinePosition: finiteOr(data.underlinePosition, -100),
    underlineThickness: finiteOr(data.underlineThickness, 50),
    boundingBox,
  } as unknown as FontData;
}

/** The typeface with only the characters in `characters` - what a design keeps. */
export function typefaceSubset(data: FontData, characters: Iterable<string>): FontData {
  const all = data.glyphs as Record<string, TypefaceGlyph>;
  const glyphs: Record<string, TypefaceGlyph> = {};
  for (const character of characters) {
    if (all[character]) glyphs[character] = all[character];
  }
  return { ...data, glyphs } as FontData;
}

/**
 * The characters a text uses, each once, with the space a line needs - and, for Arabic, the
 * presentation forms the typeface draws it by (#294), judged by the glyphs it has.
 */
export function textCharacters(text: string, glyphs?: Record<string, unknown>) {
  // Both as typed and put together: which of the two is drawn depends on what the typeface has (textAsDrawn).
  const has = glyphs ? (char: string) => Boolean(glyphs[char]) : undefined;
  const composed = text.normalize("NFC");
  return new Set([...text, ...shapeText(text, has), ...composed, ...shapeText(composed, has), " "]);
}

function clampGlyphCoord(value: number) {
  return value > MAX_GLYPH_COORD ? MAX_GLYPH_COORD : value < -MAX_GLYPH_COORD ? -MAX_GLYPH_COORD : value;
}

function clampHugeContours(contours: Contour[]): Contour[] | null {
  let huge = false;
  for (const contour of contours) {
    if (Math.abs(contour.start.x) > MAX_GLYPH_COORD || Math.abs(contour.start.y) > MAX_GLYPH_COORD) {
      huge = true;
      break;
    }
    for (const seg of contour.segments) {
      if (Math.abs(seg.x) > MAX_GLYPH_COORD || Math.abs(seg.y) > MAX_GLYPH_COORD) {
        huge = true;
        break;
      }
      if (seg.type !== "L" && (Math.abs(seg.x1) > MAX_GLYPH_COORD || Math.abs(seg.y1) > MAX_GLYPH_COORD)) {
        huge = true;
        break;
      }
      if (seg.type === "C" && (Math.abs(seg.x2) > MAX_GLYPH_COORD || Math.abs(seg.y2) > MAX_GLYPH_COORD)) {
        huge = true;
        break;
      }
    }
    if (huge) break;
  }
  if (!huge) return null;
  return contours.map((contour) => ({
    start: { x: clampGlyphCoord(contour.start.x), y: clampGlyphCoord(contour.start.y) },
    segments: contour.segments.map((seg) => {
      if (seg.type === "L") return { type: "L" as const, x: clampGlyphCoord(seg.x), y: clampGlyphCoord(seg.y) };
      if (seg.type === "Q") {
        return { type: "Q" as const, x1: clampGlyphCoord(seg.x1), y1: clampGlyphCoord(seg.y1), x: clampGlyphCoord(seg.x), y: clampGlyphCoord(seg.y) };
      }
      return {
        type: "C" as const,
        x1: clampGlyphCoord(seg.x1),
        y1: clampGlyphCoord(seg.y1),
        x2: clampGlyphCoord(seg.x2),
        y2: clampGlyphCoord(seg.y2),
        x: clampGlyphCoord(seg.x),
        y: clampGlyphCoord(seg.y),
      };
    }),
  }));
}

/**
 * A typeface a design brought along, checked before it is used: finite measures, outlines made of
 * the four commands and numbers only, single characters as keys, within the size limits.
 */
export function checkedTypefaceData(raw: unknown, label: string): FontData {
  const data = raw as Record<string, unknown> | null;
  if (!data || typeof data !== "object") throw new Error(`${label} is not a font`);
  const finite = (value: unknown, name: string) => {
    if (typeof value !== "number" || !Number.isFinite(value)) throw new Error(`${label}.${name} is not a number`);
    return value;
  };
  finite(data.resolution, "resolution");
  if ((data.resolution as number) <= 0) throw new Error(`${label}.resolution must be positive`);
  const box = data.boundingBox as Record<string, unknown> | undefined;
  if (!box || typeof box !== "object") throw new Error(`${label}.boundingBox is missing`);
  ["xMin", "yMin", "xMax", "yMax"].forEach((key) => finite(box[key], `boundingBox.${key}`));
  finite(data.underlineThickness ?? 0, "underlineThickness");
  if (data.ascender !== undefined) finite(data.ascender, "ascender");
  if (data.descender !== undefined) finite(data.descender, "descender");
  const glyphs = data.glyphs as Record<string, unknown> | undefined;
  if (!glyphs || typeof glyphs !== "object") throw new Error(`${label}.glyphs is missing`);
  const entries = Object.entries(glyphs);
  if (entries.length > MAX_CUSTOM_FONT_CHARACTERS) throw new Error(`${label} has too many characters`);
  let clampedGlyphs: Record<string, unknown> | null = null;
  for (const [character, rawGlyph] of entries) {
    if ([...character].length !== 1) throw new Error(`${label} has a glyph key that is not one character`);
    const glyph = rawGlyph as Record<string, unknown> | null;
    if (!glyph || typeof glyph !== "object") throw new Error(`${label} has an invalid glyph`);
    const ha = finite(glyph.ha, "ha");
    const xMin = glyph.x_min !== undefined ? finite(glyph.x_min, "x_min") : undefined;
    const xMax = glyph.x_max !== undefined ? finite(glyph.x_max, "x_max") : undefined;
    let clampedOutline: string | null = null;
    if (glyph.o !== undefined) {
      if (typeof glyph.o !== "string" || glyph.o.length > MAX_GLYPH_OUTLINE_LENGTH) throw new Error(`${label} has an invalid outline`);
      if (!OUTLINE_ALLOWED_CHARS.test(glyph.o)) throw new Error(`${label} has an outline with unknown commands`);
      // Each command with its count of numbers, each a finite one: "m 1e400 0" passed the characters above and drew
      // from infinity (Antigravity round 32).
      if (glyph.o.trim()) {
        const contours = contoursFromOutline(glyph.o);
        if (!contours) throw new Error(`${label} has an invalid outline`);
        const clamped = clampHugeContours(contours);
        if (clamped) clampedOutline = outlineString(clamped);
      }
    }
    const hugeMetric = Math.abs(ha) > MAX_GLYPH_COORD
      || (xMin !== undefined && Math.abs(xMin) > MAX_GLYPH_COORD)
      || (xMax !== undefined && Math.abs(xMax) > MAX_GLYPH_COORD);
    if (clampedOutline !== null || hugeMetric) {
      clampedGlyphs ??= { ...glyphs };
      const patched: Record<string, unknown> = {
        ...glyph,
        ha: clampGlyphCoord(ha),
        ...(xMin !== undefined ? { x_min: clampGlyphCoord(xMin) } : {}),
        ...(xMax !== undefined ? { x_max: clampGlyphCoord(xMax) } : {}),
        ...(clampedOutline !== null ? { o: clampedOutline } : {}),
      };
      delete patched._cachedOutline;
      clampedGlyphs[character] = patched;
    }
  }
  return (clampedGlyphs ? { ...data, glyphs: clampedGlyphs } : data) as unknown as FontData;
}
