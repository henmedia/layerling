import * as THREE from "three";
import { TextGeometry } from "three/examples/jsm/geometries/TextGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { Font } from "three/examples/jsm/loaders/FontLoader.js";
import { shapeText, textNeedsShaping } from "@/lib/arabicShaping";
import { normalizeSketchStroke } from "@/lib/sketchStroke";
import { customFontEntry, customFontRevision, ensureJapaneseGlyphs, fontChangeCount, textAsDrawn, textFont, textFontsLoaded } from "@/lib/textFonts";
import { isCustomFontId } from "@/lib/customFonts";
import { MAX_TEXT_RADIUS, MIN_TEXT_RADIUS } from "@/lib/letterSizeLimits";
import { shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import { kernBetween, kernedFont } from "@/lib/textKerning";
import { textLogoBridge, textLogoOf, textLogoShapes, textLogoSplit } from "@/lib/textLogo";
import { scaledTextPath, textPathScaleRange, textPathRun, waveTextPath, type TextPathRun } from "@/lib/textPath";
import type { FreeKeyring, TextKeyring, TextKeyringSide, TextPath, WorkplaneShape } from "@/types/layerling";

/** Font size the straight text is laid out at before it is fitted into its box. */
const LAYOUT_SIZE = 20;
export const DEFAULT_TEXT_SIZE = 10;
export { MAX_TEXT_RADIUS, MIN_TEXT_RADIUS } from "@/lib/letterSizeLimits";
/** Longest arc the lettering may take, as a share of the full circle - leaves a gap so the ends never meet. */
const MAX_ARC_SHARE = 0.84;

/** Curved text that closes its circle (#1840): a line of letters only, a column of upright letters has no such thing. */
export function textClosesCircle(shape: Pick<WorkplaneShape, "textCurved" | "textVertical" | "textFullCircle" | "textPath">): boolean {
  return Boolean(shape.textCurved && shape.textFullCircle && !shape.textVertical && !shape.textPath);
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function textOf(shape: Pick<WorkplaneShape, "text" | "font">) {
  const text = textAsDrawn(shape.text ?? "TEXT", shape.font ?? "Multilanguage").trim() || " ";
  // Kana or kanji: fetch the Japanese face if it is not here yet; the text is drawn again when it is.
  ensureJapaneseGlyphs(text);
  return text;
}

/**
 * The characters the typeface draws for a text, left to right: Arabic and Hebrew shaped and
 * turned round (#294) with the forms this typeface has, anything else as typed.
 */
export function displayTextOf(shape: Pick<WorkplaneShape, "text" | "font">) {
  const text = textOf(shape);
  // Also without shaping: the invisible direction marks a copied text can bring would be drawn as "?".
  if (!textNeedsShaping(text)) return shapeText(text) || " ";
  const glyphs = (textFont(shape.font ?? "Multilanguage").data as { glyphs?: Record<string, unknown> }).glyphs ?? {};
  return shapeText(text, (char) => Boolean(glyphs[char])) || " ";
}

/** At most this many distinct missing characters are named in the hint before an ellipsis. */
export const MAX_MISSING_GLYPHS_SHOWN = 5;

type MissingGlyphsResult = { characters: string[]; more: boolean };
const MISSING_GLYPHS_CACHE_LIMIT = 32;
let missingGlyphsRevision = -1;
const missingGlyphsCache = new Map<string, MissingGlyphsResult>();

/**
 * The distinct characters of `text` for which `fontName` has no glyph and three.js draws "?"
 * instead, in the order they appear. Follows the same `textAsDrawn` -> `shapeText` ->
 * `font.data.glyphs[char]` lookup as `generateShapes`, so real "?", spaces, line breaks,
 * custom-font emojis with their own outline, composed accents, and shaped Arabic/Hebrew/Thai/CJK
 * characters that the font provides never give false alarms.
 */
export function missingFontCharacters(
  text: string,
  fontName: string | undefined,
  options?: { vertical?: boolean; multiline?: boolean },
): MissingGlyphsResult {
  if (!textFontsLoaded() || !text) return { characters: [], more: false };
  const resolved = fontName ?? "Multilanguage";
  const vertical = Boolean(options?.vertical);
  const multiline = Boolean(options?.multiline);
  const revision = fontChangeCount();
  if (revision !== missingGlyphsRevision) {
    missingGlyphsCache.clear();
    missingGlyphsRevision = revision;
  }
  const cacheKey = `${resolved}\0${vertical ? 1 : 0}${multiline ? 1 : 0}\0${text}`;
  const cached = missingGlyphsCache.get(cacheKey);
  if (cached) return cached;

  const lines = multiline
    ? text.split(/\r?\n/).map((line) => line.trim()).filter((line) => line.length > 0)
    : (() => {
        const trimmed = text.trim();
        return trimmed ? [trimmed] : [];
      })();
  if (!lines.length) {
    const empty: MissingGlyphsResult = { characters: [], more: false };
    missingGlyphsCache.set(cacheKey, empty);
    return empty;
  }

  const font = textFont(resolved);
  const glyphs = (font.data as { glyphs?: Record<string, unknown> }).glyphs;
  if (!glyphs) return { characters: [], more: false };
  const hasGlyph = (char: string) => Object.prototype.hasOwnProperty.call(glyphs, char) && Boolean(glyphs[char]);

  const characters: string[] = [];
  const seen = new Set<string>();
  let more = false;
  outer: for (const line of lines) {
    const prepared = textAsDrawn(line, resolved);
    const drawn = textNeedsShaping(prepared) ? shapeText(prepared, hasGlyph) : shapeText(prepared);
    for (const char of drawn) {
      if (char === "\n" || char === "?") continue;
      if (vertical && !char.trim()) continue;
      if (hasGlyph(char) || seen.has(char)) continue;
      if (characters.length >= MAX_MISSING_GLYPHS_SHOWN) {
        more = true;
        break outer;
      }
      seen.add(char);
      characters.push(char);
    }
  }
  const result: MissingGlyphsResult = { characters, more };
  if (missingGlyphsCache.size >= MISSING_GLYPHS_CACHE_LIMIT) {
    missingGlyphsCache.delete(missingGlyphsCache.keys().next().value as string);
  }
  missingGlyphsCache.set(cacheKey, result);
  return result;
}

/** The space between letters (#594), in per cent of the letter size, either way. */
export const MIN_TEXT_SPACING = -50;
export const MAX_TEXT_SPACING = 300;

/** The spacing a shape asks for, in per cent: 0 when it has none. */
export function textSpacingOf(shape: Pick<WorkplaneShape, "textSpacing">): number {
  const value = Number(shape.textSpacing);
  return Number.isFinite(value) ? clamp(value, MIN_TEXT_SPACING, MAX_TEXT_SPACING) : 0;
}

/** How wide the letters of curved text are drawn (#1196), in per cent of their own width, either way. */
export const MIN_TEXT_LETTER_WIDTH = 25;
export const MAX_TEXT_LETTER_WIDTH = 400;

/** The letter width a shape asks for, as a factor: 1 when it has none. */
export function textLetterWidthOf(shape: Pick<WorkplaneShape, "textLetterWidth">): number {
  const value = Number(shape.textLetterWidth);
  return Number.isFinite(value) && value > 0 ? clamp(value, MIN_TEXT_LETTER_WIDTH, MAX_TEXT_LETTER_WIDTH) / 100 : 1;
}

/**
 * The copies kept per font, the one used last longest. Every step of the spacing's slider asks for another one, and
 * each holds a glyph table of its own - over 7,000 entries once the Japanese characters are here.
 */
const SPACED_FONTS_KEPT = 16;
const spacedFonts = new WeakMap<Font, { revision: number; byPercent: Map<number, Font> }>();

const COMBINING_MARK = /^[\p{Mn}\p{Me}]$/u;

/** Groups each base character with any trailing non-spacing/enclosing combining marks (Thai vowels/tones, Arabic harakat, Hebrew niqqud). */
function clusterCharacters(text: string): string[] {
  const clusters: string[] = [];
  for (const char of [...text]) {
    if (COMBINING_MARK.test(char) && clusters.length > 0 && clusters[clusters.length - 1].trim()) {
      clusters[clusters.length - 1] += char;
    } else {
      clusters.push(char);
    }
  }
  return clusters;
}

/**
 * The typeface with every glyph's advance widened or narrowed by `percent` of the letter size (#594). The layout of
 * three.js moves the pen by each glyph's own advance, so a copy of the font with those advances changed is the one
 * place the spacing has to enter: the straight line, its measure and the curved text all read it from there.
 */
export function spacedFont(font: Font, percent: number): Font {
  if (!percent) return font;
  // The Japanese and Chinese characters are lent to a font in place when their file arrives: a copy made before
  // that has none of them and would go on drawing "?" for them.
  const revision = customFontRevision(undefined);
  let kept = spacedFonts.get(font);
  if (!kept || kept.revision !== revision) {
    kept = { revision, byPercent: new Map() };
    spacedFonts.set(font, kept);
  }
  const byPercent = kept.byPercent;
  const known = byPercent.get(percent);
  if (known) {
    byPercent.delete(percent);
    byPercent.set(percent, known);
    return known;
  }
  const data = font.data as unknown as { resolution?: number; glyphs?: Record<string, { ha?: number }> };
  const extra = ((data.resolution || 1000) * percent) / 100;
  const glyphs: Record<string, unknown> = {};
  Object.entries(data.glyphs ?? {}).forEach(([char, glyph]) => {
    // Zero-advance combining marks (Thai tones/vowels, Arabic harakat, Hebrew niqqud) sit over their base letter:
    // adding letter spacing to them would detach the mark and double the gap after accented letters.
    if ((glyph.ha ?? 0) === 0 && COMBINING_MARK.test(char)) {
      glyphs[char] = glyph;
      return;
    }
    const next = (glyph.ha ?? 0) + extra;
    glyphs[char] = { ...glyph, ha: next < 0 ? 1 : next };
  });
  const made = new Font({ ...(font.data as object), glyphs } as ConstructorParameters<typeof Font>[0]);
  byPercent.set(percent, made);
  if (byPercent.size > SPACED_FONTS_KEPT) byPercent.delete(byPercent.keys().next().value as number);
  return made;
}

/** The typeface a shape's text is laid out with: its font, with its spacing and, when switched on, its kerning (#1297). */
export function textLayoutFont(shape: Pick<WorkplaneShape, "font" | "text" | "textSpacing" | "textKerning">): Font {
  // Arabic and Hebrew letters join up and read from the right: a gap between them would break the words (#594).
  const shaped = textNeedsShaping(shape.text ?? "");
  const base = textFont(shape.font ?? "Multilanguage");
  const spaced = spacedFont(base, shaped ? 0 : textSpacingOf(shape));
  // Kerned on the font's own advances, so the spacing stays as set on top of it; without it the font is as before.
  return shape.textKerning && !shaped ? kernedFont(spaced, base) : spaced;
}

/** The gap between two letters of vertical text, in parts of a capital's height, with no spacing set. */
const VERTICAL_GAP = 0.35;

/** Moves every point of a glyph outline, its holes included; a point two curves share is moved once. */
function translateGlyph(glyph: THREE.Shape, dx: number, dy: number) {
  const moved = new Set<THREE.Vector2>();
  [glyph, ...glyph.holes].forEach((path) => path.curves.forEach((curve) => {
    for (const key of ["v0", "v1", "v2", "v3"] as const) {
      const point = (curve as unknown as Record<string, THREE.Vector2 | undefined>)[key];
      if (point instanceof THREE.Vector2 && !moved.has(point)) {
        point.x += dx;
        point.y += dy;
        moved.add(point);
      }
    }
  }));
}

/**
 * The outlines of straight text at `size`, as the font lays out the line - or, for vertical text (#981), the
 * letters stacked top to bottom, each centred on one upright line, a gap of about a third of a capital between
 * them plus the spacing in per cent of the letter size. A space leaves the room of a capital. Everything that
 * draws or measures straight text takes its outlines from here.
 */
/**
 * A name tag's name on two lines (Discussion #2604): the words before the first space and the rest, or null for a text
 * that is not set on two lines, is vertical or curved, or has no space to break at.
 */
export function textTwoLinesOf(shape: Pick<WorkplaneShape, "text" | "textTwoLines" | "textVertical" | "textCurved">): [string, string] | null {
  if (!shape.textTwoLines || shape.textVertical || shape.textCurved) return null;
  const words = (shape.text ?? "TEXT").trim();
  const space = words.search(/\s/);
  if (space <= 0) return null;
  const rest = words.slice(space).trim();
  return rest ? [words.slice(0, space), rest] : null;
}

/** The distance between the baselines of a name on two lines, in capital heights. */
/** A name tag layer that can be a rectangular plate (Discussion #2604): a straight line of letters, neither curved nor upright. */
export function textTakesPlate(shape: Pick<WorkplaneShape, "textPlate" | "textCurved" | "textVertical">) {
  return Boolean(shape.textPlate) && !shape.textCurved && !shape.textVertical;
}

export const TEXT_LINE_LEADING = 1.4;

export function straightTextShapes(shape: Pick<WorkplaneShape, "text" | "font" | "textSpacing" | "textKerning" | "textVertical" | "textTwoLines" | "textCurved">, size: number): THREE.Shape[] {
  const font = textLayoutFont(shape);
  const lines = textTwoLinesOf(shape);
  if (lines) {
    const cap = capHeightOf(textFont(shape.font ?? "Multilanguage"), size);
    const shapes: THREE.Shape[] = [];
    lines.forEach((line, index) => {
      const glyphs = font.generateShapes(displayTextOf({ text: line, font: shape.font }), size);
      let minX = Infinity;
      let maxX = -Infinity;
      glyphs.forEach((glyph) => glyph.getPoints().forEach((point) => {
        minX = Math.min(minX, point.x);
        maxX = Math.max(maxX, point.x);
      }));
      // Each line is centred on the middle of its own letters; the second stands one leading below the first.
      const shift = Number.isFinite(minX) ? -(minX / 2 + maxX / 2) : 0;
      glyphs.forEach((glyph) => translateGlyph(glyph, shift, -index * cap * TEXT_LINE_LEADING));
      shapes.push(...glyphs);
    });
    return shapes;
  }
  const text = displayTextOf(shape);
  if (!shape.textVertical) return font.generateShapes(text, size);
  const plain = textFont(shape.font ?? "Multilanguage");
  const cap = capHeightOf(plain, size);
  const gap = Math.max(0, cap * VERTICAL_GAP + (size * textSpacingOf(shape)) / 100);
  const shapes: THREE.Shape[] = [];
  let top = 0;
  for (const char of clusterCharacters(text)) {
    const glyphs = char.trim() ? plain.generateShapes(char, size) : [];
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    glyphs.forEach((glyph) => glyph.getPoints().forEach((point) => {
      minX = Math.min(minX, point.x);
      maxX = Math.max(maxX, point.x);
      minY = Math.min(minY, point.y);
      maxY = Math.max(maxY, point.y);
    }));
    if (!Number.isFinite(minX)) {
      top -= cap + gap;
      continue;
    }
    glyphs.forEach((glyph) => translateGlyph(glyph, -(minX / 2 + maxX / 2), top - maxY));
    shapes.push(...glyphs);
    top -= maxY - minY + gap;
  }
  return shapes;
}

function textOptions(shape: WorkplaneShape, size: number) {
  const bevel = Number.isFinite(shape.bevel) ? clamp(shape.bevel!, 0, 8) : 0;
  const fontName = shape.font ?? "Multilanguage";
  return {
    font: textLayoutFont(shape),
    size,
    depth: shape.height,
    curveSegments: fontName === "Stencil" ? 1 : 8,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel * 0.22,
    bevelSize: bevel * 0.16,
    // At most what the properties field offers (24): a saved design or an MCP call with more would make every letter's
    // rounding millions of triangles (round 40).
    // Whole steps, as those give (audit gp34-66): with a fraction three.js leaves corners without a place.
    bevelSegments: Math.min(24, Math.max(1, Number.isFinite(shape.segments) ? Math.round(shape.segments!) : 0)),
  };
}

/** How far the pen moves after a character or base+marks cluster - the font's own advance, so "i" and "m" sit as the typeface intends. */
function advanceOf(font: Font, char: string, size: number): number {
  const data = font.data as { resolution?: number; glyphs?: Record<string, { ha?: number }> };
  const resolution = data.resolution || 1000;
  const one = (unit: string) => {
    const glyph = data.glyphs?.[unit] ?? data.glyphs?.["?"];
    return glyph?.ha !== undefined ? (glyph.ha * size) / resolution : size * 0.6;
  };
  if (char.length <= 1) return one(char);
  const parts = [...char];
  if (parts.length <= 1) return one(char);
  return parts.reduce((sum, part) => sum + one(part), 0);
}

/** Height of a capital above the baseline - the band a line of text occupies. */
export function capHeightOf(font: Font, size: number): number {
  const shapes = font.generateShapes("H", size);
  let top = 0;
  shapes.forEach((outline) => outline.getPoints().forEach((point) => { top = Math.max(top, point.y); }));
  return top > 0 ? top : size * 0.7;
}

export function curvedRadius(shape: WorkplaneShape) {
  const value = shape.textRadius;
  return typeof value === "number" && Number.isFinite(value) ? clamp(value, MIN_TEXT_RADIUS, MAX_TEXT_RADIUS) : 30;
}

/** The smallest letters on a circle or a curve, in mm. */
const MIN_CURVED_TEXT_SIZE = 0.5;

function curvedSize(shape: WorkplaneShape) {
  return Math.max(MIN_CURVED_TEXT_SIZE, shape.textSize ?? DEFAULT_TEXT_SIZE);
}

/**
 * How far a fill mode (#215) reaches out beyond the letters: a stroke outside or the widened
 * letters by the line width, a centred stroke by half of it. The shape's box is the box of the
 * whole body, so the letters are fitted into the box less this reach all round.
 */
export function textFillExtent(shape: Pick<WorkplaneShape, "textStroke">): number {
  const stroke = normalizeSketchStroke(shape.textStroke);
  if (!stroke) return 0;
  return stroke.align === "outside" || stroke.align === "grow" ? stroke.width : stroke.align === "center" ? stroke.width / 2 : 0;
}

export const TEXT_KEYRING_SIDES: readonly TextKeyringSide[] = ["left", "right", "top"];
/**
 * The ear of a name tag's key ring hole (#215), as the tab plazmabokor measured on a printed one:
 * 6.5 mm wide round a 3 mm hole - a 1.75 mm wall either side - its far end a half circle round
 * the hole. The hole's edge is 2 mm beyond the bottom layer, so the tab sticks out 6.75 mm. The
 * walls and that distance stay as they are; the tab grows with the hole.
 */
export const DEFAULT_KEYRING_DIAMETER = 3;
export const MIN_KEYRING_DIAMETER = 1;
export const MAX_KEYRING_DIAMETER = 20;
export const KEYRING_TAB_WALL = 1.75;
export const KEYRING_HOLE_EDGE_DISTANCE = 2;
/** A hole sits off the letters' box by up to this much either way: inside it where the letters are thin in the tab's band. */
export const MAX_KEYRING_OFFSET = 1000;

/**
 * A freely placed key ring hole (#598) as stored: a corner it keeps to, the hole's distance from it,
 * the ear's direction and length, all within MAX_KEYRING_OFFSET mm. Undefined for anything else.
 */
export function normalizeFreeKeyring(value: unknown): FreeKeyring | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) return undefined;
  const candidate = value as Record<string, unknown>;
  const numbers = [candidate.dx, candidate.dz, candidate.angle, candidate.length].map(Number);
  if (!numbers.every(Number.isFinite)) return undefined;
  const [dx, dz, angle, length] = numbers;
  return {
    ax: Number(candidate.ax) < 0 ? -1 : 1,
    az: Number(candidate.az) < 0 ? -1 : 1,
    dx: clamp(dx, -MAX_KEYRING_OFFSET, MAX_KEYRING_OFFSET),
    dz: clamp(dz, -MAX_KEYRING_OFFSET, MAX_KEYRING_OFFSET),
    angle: ((angle % 360) + 360) % 360,
    length: clamp(length, 0, MAX_KEYRING_OFFSET),
  };
}

/** Whether a stored free key ring hole (#598) is one layerling writes: corners of -1 or 1, finite numbers within range. */
export function isFreeKeyring(value: unknown): value is FreeKeyring {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const candidate = value as Record<string, unknown>;
  const finite = (entry: unknown): entry is number => typeof entry === "number" && Number.isFinite(entry);
  return (candidate.ax === -1 || candidate.ax === 1) && (candidate.az === -1 || candidate.az === 1)
    && finite(candidate.dx) && Math.abs(candidate.dx) <= MAX_KEYRING_OFFSET
    && finite(candidate.dz) && Math.abs(candidate.dz) <= MAX_KEYRING_OFFSET
    && finite(candidate.angle) && finite(candidate.length) && candidate.length >= 0 && candidate.length <= MAX_KEYRING_OFFSET;
}

/** The direction a free ear (#598) runs in from its hole, as a unit step in x and z. */
export function freeKeyringDirection(free: Pick<FreeKeyring, "angle">) {
  const radians = THREE.MathUtils.degToRad(free.angle);
  return { x: Math.cos(radians), z: Math.sin(radians) };
}

/**
 * The straight part of a free ear (#598) round a hole at `center`: a strip as wide as the ear, from
 * the hole's middle `length` mm along the ear's direction - the ear is this and a disc round the hole.
 */
export function freeKeyringStrip(center: { x: number; z: number }, diameter: number, free: Pick<FreeKeyring, "angle" | "length">): [number, number][] {
  const radius = keyringEarRadius(diameter);
  const along = freeKeyringDirection(free);
  const across = { x: -along.z, z: along.x };
  const end = { x: center.x + along.x * free.length, z: center.z + along.z * free.length };
  const corner = (point: { x: number; z: number }, sign: number): [number, number] => [point.x + sign * across.x * radius, point.z + sign * across.z * radius];
  // Counter-clockwise in x/z, as the 2D kernel takes an outer ring.
  const ring = [corner(center, -1), corner(end, -1), corner(end, 1), corner(center, 1)];
  const area = ring.reduce((sum, [x, z], index) => {
    const [nextX, nextZ] = ring[(index + 1) % ring.length];
    return sum + x * nextZ - nextX * z;
  }, 0);
  return area < 0 ? ring.reverse() : ring;
}

/** How far a free ear (#598) reaches from its hole's middle, the disc round the hole and the strip. */
export function freeKeyringExtent(diameter: number, free: Pick<FreeKeyring, "angle" | "length">) {
  const radius = keyringEarRadius(diameter);
  const strip = freeKeyringStrip({ x: 0, z: 0 }, diameter, free);
  return {
    minX: Math.min(-radius, ...strip.map(([x]) => x)),
    maxX: Math.max(radius, ...strip.map(([x]) => x)),
    minZ: Math.min(-radius, ...strip.map(([, z]) => z)),
    maxZ: Math.max(radius, ...strip.map(([, z]) => z)),
  };
}

/** The middle of a free key ring hole (#598) from the middle of a box `width` by `depth`: off the corner it keeps to. */
export function freeKeyringCenter(free: Pick<FreeKeyring, "ax" | "az" | "dx" | "dz">, box: { width: number; depth: number }) {
  return { x: free.ax * box.width / 2 + free.dx, z: free.az * box.depth / 2 + free.dz };
}

/**
 * A hole at `center` from the middle of a box `width` by `depth`, with its ear towards `angle` for
 * `length` mm, as a free key ring hole (#598): kept to the corner of the box it is nearest to.
 */
export function freeKeyringAt(center: { x: number; z: number }, box: { width: number; depth: number }, angle: number, length: number): FreeKeyring {
  const ax = center.x < 0 ? -1 : 1;
  const az = center.z < 0 ? -1 : 1;
  const round = (value: number) => Math.round(value * 1000) / 1000;
  return normalizeFreeKeyring({ ax, az, dx: round(center.x - ax * box.width / 2), dz: round(center.z - az * box.depth / 2), angle: round(angle), length: round(length) })!;
}

export function normalizeTextKeyring(value: unknown): TextKeyring | undefined {
  if (!value || typeof value !== "object") return undefined;
  const candidate = value as Partial<TextKeyring>;
  const diameter = Number(candidate.diameter);
  const offset = Number(candidate.offset);
  const along = Number(candidate.along ?? 0);
  if (!Number.isFinite(diameter) || diameter <= 0 || !Number.isFinite(offset)) return undefined;
  const free = normalizeFreeKeyring(candidate.free);
  return {
    side: TEXT_KEYRING_SIDES.includes(candidate.side as TextKeyringSide) ? candidate.side as TextKeyringSide : "left",
    diameter: clamp(diameter, MIN_KEYRING_DIAMETER, MAX_KEYRING_DIAMETER),
    offset: clamp(offset, -MAX_KEYRING_OFFSET, MAX_KEYRING_OFFSET),
    ...(Number.isFinite(along) && along !== 0 ? { along: clamp(along, -MAX_KEYRING_OFFSET, MAX_KEYRING_OFFSET) } : {}),
    ...(candidate.ear ? { ear: true } : {}),
    ...(free ? { free } : {}),
  };
}

/**
 * Whether a stored key ring hole is one layerling writes (#215): a known side, a diameter within
 * range, an offset and a shift along the side within MAX_KEYRING_OFFSET mm either way and the ear switch. A file with
 * anything else is refused rather than read as something else.
 */
export function isTextKeyring(value: unknown): value is TextKeyring {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const candidate = value as Record<string, unknown>;
  const finite = (entry: unknown): entry is number => typeof entry === "number" && Number.isFinite(entry);
  return TEXT_KEYRING_SIDES.includes(candidate.side as TextKeyringSide)
    && finite(candidate.diameter) && candidate.diameter >= MIN_KEYRING_DIAMETER && candidate.diameter <= MAX_KEYRING_DIAMETER
    && finite(candidate.offset) && Math.abs(candidate.offset) <= MAX_KEYRING_OFFSET
    && (candidate.along === undefined || (finite(candidate.along) && Math.abs(candidate.along) <= MAX_KEYRING_OFFSET))
    && (candidate.ear === undefined || typeof candidate.ear === "boolean")
    && (candidate.free === undefined || isFreeKeyring(candidate.free));
}

/** The opposite side for a second key ring hole (Discussion #2690): left <-> right, top -> right. */
export function oppositeKeyringSide(side: TextKeyringSide): TextKeyringSide {
  return side === "right" ? "left" : "right";
}

/** The key ring hole a text is drawn with (#215) - straight text only, curved text has none. */
export function textKeyringOf(shape: Pick<WorkplaneShape, "textKeyring" | "textCurved">): TextKeyring | undefined {
  return shape.textCurved ? undefined : normalizeTextKeyring(shape.textKeyring);
}

/** The optional second key ring hole a text is drawn with (Discussion #2690) - straight text only. */
export function textKeyring2Of(shape: Pick<WorkplaneShape, "textKeyring2" | "textCurved">): TextKeyring | undefined {
  return shape.textCurved ? undefined : normalizeTextKeyring(shape.textKeyring2);
}

/** Every key ring hole a text carries (first and optional second), straight text only. */
export function textKeyringsOf(shape: Pick<WorkplaneShape, "textKeyring" | "textKeyring2" | "textCurved">): TextKeyring[] {
  const first = textKeyringOf(shape);
  const second = textKeyring2Of(shape);
  return [first, second].filter((ring): ring is TextKeyring => Boolean(ring));
}

/** The radius of the ear's half circle round a key ring hole of this diameter: half the tab's width, the hole and a wall either side. */
export function keyringEarRadius(diameter: number) {
  return diameter / 2 + KEYRING_TAB_WALL;
}

/**
 * How far a key ring tab can be moved off the middle of its side (#671), either way: its whole
 * width stays within the side of the bottom layer, `across` mm long, so the box keeps its size.
 */
export function keyringAlongLimit(across: number, diameter: number) {
  return Math.max(0, across / 2 - keyringEarRadius(diameter));
}

/**
 * How far the ear reaches out beyond the letters and the fill's reach on each side (#215): on its
 * one side for a hole on a side; for a free hole (#598) on the sides of the corner it keeps to,
 * which do not change with the letters. Seen from above the tops of the letters are towards -z.
 */
export function textKeyringReaches(shape: Pick<WorkplaneShape, "textKeyring" | "textKeyring2" | "textCurved" | "textStroke">): { left: number; right: number; top: number; bottom: number } {
  const reaches = { left: 0, right: 0, top: 0, bottom: 0 };
  const keyrings = textKeyringsOf(shape);
  if (!keyrings.length) return reaches;
  const extent = textFillExtent(shape);
  for (const keyring of keyrings) {
    if (!keyring.ear) continue;
    if (keyring.free) {
      const { free } = keyring;
      const ear = freeKeyringExtent(keyring.diameter, free);
      if (free.ax < 0) reaches.left = Math.max(reaches.left, Math.max(0, -(free.dx + ear.minX) - extent));
      if (free.ax > 0) reaches.right = Math.max(reaches.right, Math.max(0, free.dx + ear.maxX - extent));
      if (free.az < 0) reaches.top = Math.max(reaches.top, Math.max(0, -(free.dz + ear.minZ) - extent));
      if (free.az > 0) reaches.bottom = Math.max(reaches.bottom, Math.max(0, free.dz + ear.maxZ - extent));
    } else {
      const reach = Math.max(0, keyring.offset + keyringEarRadius(keyring.diameter) - extent);
      reaches[keyring.side] = Math.max(reaches[keyring.side], reach);
    }
  }
  return reaches;
}

/**
 * The scale that fits a straight line of this size into the letters' box (#382): one for both
 * directions, so the letters keep their proportions, or - with `textStretch` - one for each, so
 * they fill the box and can be made lower or narrower.
 */
export function textFitScale(shape: Pick<WorkplaneShape, "textStretch" | "textCurved">, letters: { width: number; depth: number }, line: { width: number; depth: number }) {
  const x = letters.width / line.width;
  const y = letters.depth / line.depth;
  if (shape.textStretch && !shape.textCurved) return { x, y };
  const scale = Math.min(x, y);
  return { x: scale, y: scale };
}

/** The box the letters themselves are laid out in: the shape's box less the fill's reach and the ear's. */
export function textLetterBox(shape: WorkplaneShape) {
  const extent = textFillExtent(shape);
  const reach = textKeyringReaches(shape);
  return {
    width: Math.max(1, shapeWidth(shape) - 2 * extent - reach.left - reach.right),
    depth: Math.max(1, shapeDepth(shape) - 2 * extent - reach.top - reach.bottom),
  };
}

/** The box a text needs round letters of this size: the fill's reach all round, the ear's on its side. */
export function textBoxAroundLetters(shape: WorkplaneShape, letters: { width: number; depth: number }) {
  const extent = textFillExtent(shape);
  const reach = textKeyringReaches(shape);
  const width = letters.width + 2 * extent + reach.left + reach.right;
  const depth = letters.depth + 2 * extent + reach.top + reach.bottom;
  return { width, depth, size: Math.max(width, depth) };
}

/**
 * Where the middle of the letters sits in the shape's own frame: the middle of the box, unless an
 * ear takes room on one side - then the letters move half of that to the other side.
 */
export function textLetterOffset(shape: WorkplaneShape): { x: number; z: number } {
  const reach = textKeyringReaches(shape);
  // Seen from above the letters read along +x with their tops towards -z.
  return { x: (reach.left - reach.right) / 2, z: (reach.top - reach.bottom) / 2 };
}

/**
 * Where along its side the middle of a key ring hole lies (#671), in the shape's own frame: the
 * letters' middle moved by `along`, up on the left and right (towards -z, where the tops of the
 * letters are), to the right on top.
 */
export function keyringBandCenter(middle: { x: number; z: number }, side: TextKeyringSide, along = 0) {
  return side === "top" ? { x: middle.x + along, z: middle.z } : { x: middle.x, z: middle.z - along };
}

/** The middle of a given key ring hole in the shape's own frame. */
export function textKeyringCenterFor(shape: WorkplaneShape, keyring: TextKeyring): { x: number; z: number } {
  const letters = textLetterBox(shape);
  if (keyring.free) {
    const center = freeKeyringCenter(keyring.free, letters);
    const free = textLetterOffset(shape);
    return { x: free.x + center.x, z: free.z + center.z };
  }
  const middle = keyringBandCenter(textLetterOffset(shape), keyring.side, keyring.along);
  if (keyring.side === "top") return { x: middle.x, z: middle.z - letters.depth / 2 - keyring.offset };
  const direction = keyring.side === "right" ? 1 : -1;
  return { x: middle.x + direction * (letters.width / 2 + keyring.offset), z: middle.z };
}

/** Every key ring hole on the shape together with its middle in the shape's own frame. */
export function textKeyringCenters(shape: WorkplaneShape): Array<{ keyring: TextKeyring; center: { x: number; z: number } }> {
  return textKeyringsOf(shape).map((keyring) => ({ keyring, center: textKeyringCenterFor(shape, keyring) }));
}

/** The letters' footprint with the fill's reach added: what the shape's width and depth hold. */
function withFillReach(shape: Pick<WorkplaneShape, "textStroke">, footprint: { width: number; depth: number }) {
  const extent = textFillExtent(shape);
  return { width: footprint.width + 2 * extent, depth: footprint.depth + 2 * extent };
}

/**
 * A change of the fill keeps the letters as they are and moves the box instead: a stroke of
 * 1.5 mm outside makes the body 3 mm wider and deeper, back to an area takes it away again.
 */
export function textFillPatch(shape: WorkplaneShape, patch: Partial<WorkplaneShape>): Partial<WorkplaneShape> {
  if (!("textStroke" in patch) && !("textKeyring" in patch) && !("textKeyring2" in patch)) return patch;
  const letters = textLetterBox(shape);
  const before = textBoxAroundLetters(shape, letters);
  // A key ring's ear (#215) takes room on its side the same way.
  const after = textBoxAroundLetters({ ...shape, ...patch } as WorkplaneShape, letters);
  if (Math.abs(after.width - before.width) < 1e-9 && Math.abs(after.depth - before.depth) < 1e-9) return patch;
  return { ...patch, ...after };
}

/**
 * Curved text at its real measures: the baseline lies on a circle of
 * `textRadius`, the letters stand `textSize` tall. Every glyph keeps the
 * font's baseline (y = 0), so "a", "T", "g" and "." line up exactly as in a
 * straight line - only the line itself is bent. The centre of the circle stays
 * at the origin, so centring the text on a round body puts it concentric.
 *
 * Returns the text options and, for every character that draws something, the
 * matrix that takes its TextGeometry (at the letter size, thickness along +Z) to its
 * place on the circle. The edge tool puts each glyph's exact outline through
 * the same matrices, so its CAD bodies land on the drawn letters. `index` is the character's
 * place in the text: upside down the line runs the other way round.
 */
export function curvedTextLayout(shape: WorkplaneShape) {
  const text = displayTextOf(shape);
  const radius = curvedRadius(shape);
  const baseFont = textFont(shape.font ?? "Multilanguage");
  if (shape.textVertical && !shape.textPath) return curvedColumnLayout(shape, text, radius, baseFont);
  // The spacing (#594) goes into the advances; a glyph still sits in the middle of its own natural width.
  const font = textLayoutFont(shape);
  let size = curvedSize(shape);
  const chars = clusterCharacters(text);
  // Wider or narrower letters (#1196): the glyph and its own advance stretch along the arc, the spacing stays as set.
  const stretch = textLetterWidthOf(shape);
  const advanceAt = (char: string, letterSize: number) => advanceOf(font, char, letterSize) + (stretch - 1) * advanceOf(baseFont, char, letterSize);

  // Too long for the circle: shrink the letters rather than let the ends overlap.
  // Kerning narrows with the letters, as straight text, which is scaled as a whole: at full width, narrow letters such as
  // "AV" were pulled over each other (Antigravity round 33).
  const baseChar = (cluster: string) => (cluster.length <= 1 ? cluster : [...cluster][0]);
  const kernAt = (left: string, right: string, letterSize: number) => stretch * kernBetween(font, baseChar(left), baseChar(right), letterSize);
  const lineLength = (letterSize: number) => chars.reduce((sum, char, index) => sum + advanceAt(char, letterSize) + (index + 1 < chars.length ? kernAt(char, chars[index + 1], letterSize) : 0), 0);
  // All the way round (#1840): the line closes the circle. Between the last letter and the first lies what lies between
  // two words - a space, when the text has any - and the room left over is shared out evenly behind every character, so
  // the join looks like every other gap ("1 2 3 ... 31" as a date ring). The join lies opposite the middle of the line.
  const closing = textClosesCircle(shape);
  const joinSpace = (letterSize: number) => (closing && chars.some((char) => !char.trim()) ? advanceAt(" ", letterSize) : 0);
  const circle = 2 * Math.PI * radius;
  // A curve of its own (Discussion #1853) takes the whole of its length.
  const run = shape.textPath ? textPathRun(shape.textPath, Boolean(shape.textInward) && !shape.textPath.upright) : null;
  const naturalLength = lineLength(size) + joinSpace(size);
  const maxLength = run ? run.length : closing ? circle : circle * MAX_ARC_SHARE;
  if (naturalLength > maxLength) size *= maxLength / naturalLength;
  const slots = chars.length + (joinSpace(size) > 0 ? 1 : 0);
  const spread = closing ? Math.max(0, circle - lineLength(size) - joinSpace(size)) / Math.max(1, slots) : 0;

  // Upside down: the straight line turned over before it is bent - the letters
  // swap order and each turns half round about the middle of the capital band,
  // so the line keeps its place on the circle and reads from the other side.
  const flipped = Boolean(shape.textFlipped) && !shape.textPath?.upright;
  const ordered = flipped ? [...chars].reverse() : chars;
  const advances = ordered.map((char) => advanceAt(char, size) + spread);
  // Kerning (#1297) between neighbours, taken in reading order: upside down the line runs the other way round.
  const kerns = ordered.map((char, index) => {
    const next = ordered[index + 1];
    if (next === undefined) return 0;
    return flipped ? kernAt(next, char, size) : kernAt(char, next, size);
  });
  const totalLength = advances.reduce((sum, advance) => sum + advance, 0) + kerns.reduce((sum, kern) => sum + kern, 0);
  const bandMiddle = capHeightOf(font, size) / 2;
  const inward = Boolean(shape.textInward);
  const options = textOptions(shape, size);
  const glyphs: Array<{ char: string; index: number; matrix: THREE.Matrix4 }> = [];

  if (run && shape.textPath?.upright) {
    const placed = uprightPlaces(run, (scale) => advances.map((advance) => advance * scale), (scale) => kerns.map((kern) => kern * scale), bandMiddle * 2);
    const letterSize = size * placed.scale;
    ordered.forEach((char, index) => {
      if (!char.trim()) return;
      const place = run.at(placed.centres[index]);
      const matrix = new THREE.Matrix4().makeTranslation(place.x - (stretch * advanceOf(baseFont, char, letterSize)) / 2, 0, place.z);
      matrix.multiply(new THREE.Matrix4().makeRotationX(-Math.PI / 2));
      if (stretch !== 1) matrix.multiply(new THREE.Matrix4().makeScale(stretch, 1, 1));
      glyphs.push({ char, index: flipped ? chars.length - 1 - index : index, matrix });
    });
    return { options: textOptions(shape, letterSize), glyphs };
  }

  let along = -totalLength / 2;
  ordered.forEach((char, index) => {
    const advance = advances[index];
    const centre = along + advance / 2;
    const angle = centre / radius;
    along += advance + kerns[index];
    if (!char.trim()) return;

    // Built right to left: the first factor is the last step.
    const matrix = new THREE.Matrix4();
    if (run) {
      // On its own curve: the letter stands on the curve's point, leaning as the curve runs under its width, so a
      // letter over a corner leans half-way.
      const at = run.middle + centre;
      const place = run.at(at);
      const way = run.direction(at - advance / 2, at + advance / 2);
      matrix.makeTranslation(place.x, 0, place.z).multiply(new THREE.Matrix4().makeRotationY(Math.atan2(-way.z, way.x)));
    } else if (inward) {
      // Along the bottom of the circle, read left to right, letters pointing at the centre.
      matrix.makeTranslation(radius * Math.sin(angle), 0, radius * Math.cos(angle)).multiply(new THREE.Matrix4().makeRotationY(angle));
    } else {
      // Along the top of the circle, letters pointing away from the centre.
      matrix.makeTranslation(radius * Math.sin(angle), 0, -radius * Math.cos(angle)).multiply(new THREE.Matrix4().makeRotationY(-angle));
    }
    if (flipped) {
      matrix
        .multiply(new THREE.Matrix4().makeTranslation(0, 0, -bandMiddle))
        .multiply(new THREE.Matrix4().makeRotationY(Math.PI))
        .multiply(new THREE.Matrix4().makeTranslation(0, 0, bandMiddle));
    }
    // Centre the glyph's own width on its arc point - horizontally only, the baseline stays at z = 0. With spacing the
    // arc point is the middle of the wider box, so the extra room lies half before and half behind the glyph.
    matrix.multiply(new THREE.Matrix4().makeTranslation(-(stretch * advanceOf(baseFont, char, size)) / 2, 0, 0));
    // Flat on the workplane: letter height points to -Z, thickness to +Y.
    matrix.multiply(new THREE.Matrix4().makeRotationX(-Math.PI / 2));
    if (stretch !== 1) matrix.multiply(new THREE.Matrix4().makeScale(stretch, 1, 1));
    glyphs.push({ char, index: flipped ? chars.length - 1 - index : index, matrix });
  });
  return { options, glyphs };
}

/** How far upright letters above each other stand apart, as a share of a capital's height. */
const UPRIGHT_LINE = 1.35;

/**
 * Where upright letters stand along a curve of their own (Discussion #1853), as distances along it. On a level stretch they
 * follow each other as on a line; where the curve climbs they need only their width across or their height up, whichever
 * is reached first, so they neither overlap nor drift apart. `scale` is below 1 when they had to shrink to fit.
 */
function uprightPlaces(run: TextPathRun, advancesAt: (scale: number) => number[], kernsAt: (scale: number) => number[], capHeight: number): { centres: number[]; scale: number } {
  const lay = (scale: number) => {
    const advances = advancesAt(scale);
    const kerns = kernsAt(scale);
    const line = capHeight * UPRIGHT_LINE * scale;
    const room = (width: number, at: number) => {
      const way = run.direction(at - width / 2, at + width / 2);
      return Math.min(width / Math.max(1e-6, Math.abs(way.x)), Math.max(line, 1e-3) / Math.max(1e-6, Math.abs(way.z)));
    };
    // The room depends on where the line starts, and the start on the room: a few rounds settle it.
    let start = run.middle - advances.reduce((sum, advance) => sum + advance, 0) / 2;
    let centres: number[] = [];
    let total = 0;
    for (let round = 0; round < 12; round += 1) {
      centres = [];
      let at = start;
      advances.forEach((advance, index) => {
        const half = room(Math.max(1e-3, advance), at + advance / 2) / 2;
        centres.push(at + half);
        at += 2 * half + kerns[index];
      });
      total = at - start;
      const next = run.middle - total / 2;
      if (Math.abs(next - start) < 1e-3) break;
      start = (start + next) / 2;
    }
    return { centres, total };
  };
  let scale = 1;
  let placed = lay(scale);
  for (let round = 0; round < 8 && placed.total > run.length * 1.001; round += 1) {
    scale *= run.length / placed.total;
    placed = lay(scale);
  }
  return { centres: placed.centres, scale };
}

/**
 * Vertical text on a curve (#981): the letters one under another as in straight vertical text - the same gap, a space the room
 * of a capital - but the column follows the circle of `textRadius` at its left side, bulging outwards, the middle of the column
 * at the circle's 9 o'clock; "inward" puts it on the right side instead. Every letter keeps standing upright, only its place
 * runs along the arc, so a name down the rim of a disk reads as it would written by hand. A column too long for the circle
 * shrinks its letters like curved text does.
 */
function curvedColumnLayout(shape: WorkplaneShape, text: string, radius: number, baseFont: Font) {
  const chars = clusterCharacters(text);
  let size = curvedSize(shape);
  const measure = (letterSize: number) => {
    const cap = capHeightOf(baseFont, letterSize);
    const gap = Math.max(0, cap * VERTICAL_GAP + (letterSize * textSpacingOf(shape)) / 100);
    const letters = chars.map((char) => {
      let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
      if (char.trim()) {
        baseFont.generateShapes(char, letterSize).forEach((glyph) => glyph.getPoints().forEach((point) => {
          minX = Math.min(minX, point.x);
          maxX = Math.max(maxX, point.x);
          minY = Math.min(minY, point.y);
          maxY = Math.max(maxY, point.y);
        }));
      }
      return Number.isFinite(minX) ? { char, cx: (minX + maxX) / 2, cy: (minY + maxY) / 2, height: maxY - minY } : { char: "", cx: 0, cy: 0, height: cap };
    });
    const total = letters.reduce((sum, letter) => sum + letter.height + gap, 0) - gap;
    return { letters, gap, total };
  };
  let layout = measure(size);
  const maxLength = 2 * Math.PI * radius * MAX_ARC_SHARE;
  if (layout.total > maxLength) {
    size *= maxLength / layout.total;
    layout = measure(size);
  }
  const options = textOptions(shape, size);
  const inward = Boolean(shape.textInward);
  const glyphs: Array<{ char: string; index: number; matrix: THREE.Matrix4 }> = [];
  let start = -layout.total / 2;
  layout.letters.forEach((letter, index) => {
    const angle = (start + letter.height / 2) / radius;
    start += letter.height + layout.gap;
    if (!letter.char) return;
    const matrix = new THREE.Matrix4().makeTranslation((inward ? 1 : -1) * radius * Math.cos(angle), 0, radius * Math.sin(angle));
    // Flat on the workplane: letter height points to -Z, thickness to +Y; the glyph's own middle sits on the arc point,
    // as wide as the letter width asks (#1196).
    matrix.multiply(new THREE.Matrix4().makeRotationX(-Math.PI / 2));
    const stretch = textLetterWidthOf(shape);
    if (stretch !== 1) matrix.multiply(new THREE.Matrix4().makeScale(stretch, 1, 1));
    matrix.multiply(new THREE.Matrix4().makeTranslation(-letter.cx, -letter.cy, 0));
    glyphs.push({ char: letter.char, index, matrix });
  });
  return { options, glyphs };
}

export function buildCurvedText(shape: WorkplaneShape): THREE.BufferGeometry | null {
  const { options, glyphs } = curvedTextLayout(shape);
  const placed: THREE.BufferGeometry[] = [];
  for (const { char, matrix } of glyphs) {
    const piece = new TextGeometry(char, options);
    if (!piece.getAttribute("position")?.count) {
      piece.dispose();
      continue;
    }
    placed.push(piece.applyMatrix4(matrix));
  }
  if (!placed.length) return null;
  const merged = mergeGeometries(placed, false);
  placed.forEach((glyph) => glyph.dispose());
  merged.computeBoundingBox();
  const box = merged.boundingBox;
  if (box && !box.isEmpty()) merged.translate(0, -box.min.y, 0);
  return merged;
}

/**
 * Curved text whose box is the letters' own (#2196): every new curved text, and older ones once moved over. A text that
 * closes its circle (#1840) keeps the circle's centre as its middle - its box is the ring's anyway, and centring it on
 * a round body is what such a ring is for.
 */
export function curvedTextTight(shape: Pick<WorkplaneShape, "textArcTight" | "textCurved" | "textVertical" | "textFullCircle" | "textPath">): boolean {
  return Boolean(shape.textPath) || (Boolean(shape.textArcTight) && !textClosesCircle(shape));
}

/**
 * The box of curved text as laid out about the circle's centre, and where its middle lies there. Tight, it is the
 * letters' own box. Otherwise - curved text from before #2196 - it is symmetric about the centre: as wide and deep as
 * the lettering reaches out on either side, with the empty room that holds, and its middle is the centre.
 */
function curvedExtent(geometry: THREE.BufferGeometry, tight: boolean) {
  geometry.computeBoundingBox();
  const box = geometry.boundingBox;
  if (!box || box.isEmpty()) return null;
  if (tight) {
    return {
      width: Math.max(0.1, box.max.x - box.min.x),
      depth: Math.max(0.1, box.max.z - box.min.z),
      x: (box.min.x + box.max.x) / 2,
      z: (box.min.z + box.max.z) / 2,
    };
  }
  return {
    width: Math.max(0.1, 2 * Math.max(Math.abs(box.min.x), Math.abs(box.max.x))),
    depth: Math.max(0.1, 2 * Math.max(Math.abs(box.min.z), Math.abs(box.max.z))),
    x: 0,
    z: 0,
  };
}

/**
 * The uniform scale that fits curved text into its box - 1 when the box
 * already matches (within 1e-3), as it normally does.
 */
export function curvedTextFitScale(shape: WorkplaneShape, curved: THREE.BufferGeometry): number {
  const extent = curvedExtent(curved, curvedTextTight(shape));
  if (!extent) return 1;
  const letters = textLetterBox(shape);
  const scale = Math.min(letters.width / extent.width, letters.depth / extent.depth);
  return Number.isFinite(scale) && Math.abs(scale - 1) > 1e-3 ? scale : 1;
}

type CurvedMeasure = { width: number; depth: number; x: number; z: number; empty?: boolean };
const footprintCache = new Map<string, CurvedMeasure>();

/** The box curved text takes at its own radius and letter size, and its middle about the circle's centre. */
function curvedTextMeasure(shape: WorkplaneShape, tight = curvedTextTight(shape)): CurvedMeasure {
  const key = JSON.stringify([textOf(shape), shape.font ?? "Multilanguage", customFontRevision(shape.font), curvedSize(shape), curvedRadius(shape), Boolean(shape.textInward), Boolean(shape.textFlipped), Boolean(shape.textVertical), shape.bevel ?? 0, shape.bevel ? (shape.segments ?? 0) : 0, textSpacingOf(shape), Boolean(shape.textKerning), textLetterWidthOf(shape), textClosesCircle(shape), tight, shape.textPath ?? null]);
  const cached = footprintCache.get(key);
  if (cached) return cached;
  const geometry = buildCurvedText({ ...shape, height: 1 });
  let result: CurvedMeasure = { width: curvedSize(shape), depth: curvedSize(shape), x: 0, z: 0, empty: true };
  if (geometry) {
    result = curvedExtent(geometry, tight) ?? result;
    geometry.dispose();
  }
  footprintCache.set(key, result);
  // One entry for every text typed letter by letter: the oldest go.
  if (footprintCache.size > 256) footprintCache.delete(footprintCache.keys().next().value!);
  return result;
}

/** The fit scale of `curvedTextFitScale`, from the cached measure instead of a text built again (the circle overlay asks on every change). */
function curvedFitFromMeasure(shape: WorkplaneShape): number {
  const measure = curvedTextMeasure(shape);
  if (measure.empty) return 1;
  const letters = textLetterBox(shape);
  const scale = Math.min(letters.width / measure.width, letters.depth / measure.depth);
  return Number.isFinite(scale) && Math.abs(scale - 1) > 1e-3 ? scale : 1;
}

/** The width and depth curved text takes at its own radius and letter size. */
export function curvedTextFootprint(shape: WorkplaneShape): { width: number; depth: number } {
  const { width, depth } = curvedTextMeasure(shape);
  return { width, depth };
}

/** Where the circle's centre lies from the middle of a curved text's box (#2196), unscaled; 0, 0 for an older text. */
function curvedCircleOffset(shape: WorkplaneShape) {
  const { x, z } = curvedTextMeasure(shape);
  return { x: -x, z: -z };
}

/** Takes a point of the shape's own frame (x, y, z) to the workplane as the shape is mirrored and turned. */
function shapeFrameVector(shape: WorkplaneShape, x: number, y: number, z: number) {
  const vector = new THREE.Vector3(x, y, z).multiply(new THREE.Vector3(shape.mirrorX ? -1 : 1, shape.mirrorY ? -1 : 1, shape.mirrorZ ? -1 : 1));
  return vector.applyEuler(new THREE.Euler(
    THREE.MathUtils.degToRad(shape.rotationX ?? 0),
    THREE.MathUtils.degToRad(shape.rotation),
    THREE.MathUtils.degToRad(shape.rotationZ ?? 0),
    "XYZ",
  ));
}

/**
 * Where the circle of a curved text has its centre on the plate (x, z): the box's middle on an older text or a closed
 * ring, off it towards the circle on one with a box of its own letters (#2196) - turned, mirrored and scaled as drawn.
 */
export function curvedTextCircleCentre(shape: WorkplaneShape): { x: number; z: number } {
  const fit = curvedFitFromMeasure(shape);
  const offset = curvedCircleOffset(shape);
  const world = shapeFrameVector(shape, offset.x * fit, 0, offset.z * fit);
  return { x: shape.x + world.x, z: shape.z + world.z };
}

/**
 * The circle of a curved text as it is drawn, in the shape's own frame (before it is turned): the centre as it lies from
 * the middle of the shape, mirrored as drawn, and the radius of the baseline as scaled to fit the box (Discussion #2585).
 */
export function curvedTextCircleInFrame(shape: WorkplaneShape): { x: number; z: number; radius: number } {
  const fit = curvedFitFromMeasure(shape);
  const offset = curvedCircleOffset(shape);
  return {
    x: offset.x * fit * (shape.mirrorX ? -1 : 1),
    z: offset.z * fit * (shape.mirrorZ ? -1 : 1),
    radius: curvedRadius(shape) * fit,
  };
}

/**
 * "Centre on the circle" (#2196): the move that puts a curved text's circle centre on `target`, so the lettering runs
 * round a disc or ring concentric with it, as centring the two used to do while the box was the circle's.
 */
export function curvedTextCentredOn(shape: WorkplaneShape, target: { x: number; z: number }): Pick<WorkplaneShape, "x" | "z"> {
  const centre = curvedTextCircleCentre(shape);
  const round = (value: number) => Number(value.toFixed(4));
  return { x: round(shape.x + target.x - centre.x), z: round(shape.z + target.z - centre.z) };
}

/** Whether the letters of a text can be measured now: not while its own font is still being read or kana and kanji may still load. */
export function curvedTextMeasurable(shape: WorkplaneShape): boolean {
  return textFontsLoaded() && !(isCustomFontId(shape.font) && !customFontEntry(shape.font as string)) && !/[⺀-鿿豈-﫿＀-￯]/.test(shape.text ?? "");
}

/**
 * Curved text from before #2196 moved over to a box of its own letters, or the shape unchanged. The letters stay where
 * they are on the plate: the shape moves by the way from the circle's centre to their middle, mirrored and turned as it
 * is, and its box shrinks to them. A text with a fillet or chamfer, or with a body made in the old frame, keeps the old
 * box; so does one whose font is not here yet (a font of one's own still being read, kana or kanji still loading), as its
 * letters cannot be measured - it is moved over the next time it passes through, once they can.
 */
export function curvedTextMovedOver(shape: WorkplaneShape): WorkplaneShape {
  if (shape.kind !== "text" || !shape.textCurved || shape.textArcTight || shape.textPath) return shape;
  if (textClosesCircle(shape)) return { ...shape, textArcTight: true };
  if (shape.edgeTreatments?.length || shape.edgeTreatmentHistory?.length || shape.cadBrep || shape.importedMesh) return shape;
  if (!curvedTextMeasurable(shape)) return shape;
  const display = buildCurvedText({ ...shape, height: 1 });
  if (!display) return { ...shape, textArcTight: true };
  // An older box that did not match (a stray width) drew the letters scaled to fit it: they keep that size.
  const fit = curvedTextFitScale(shape, display);
  display.dispose();
  const sized: WorkplaneShape = fit === 1 ? shape : {
    ...shape,
    textSize: Number((curvedSize(shape) * fit).toFixed(3)),
    textRadius: Number(clamp(curvedRadius(shape) * fit, MIN_TEXT_RADIUS, MAX_TEXT_RADIUS).toFixed(3)),
  };
  const middle = curvedTextMeasure(sized, true);
  const shift = shapeFrameVector(shape, middle.x, 0, middle.z);
  const box = withFillReach(sized, middle);
  const round = (value: number) => Number(value.toFixed(4));
  return {
    ...sized,
    textArcTight: true,
    x: round(shape.x + shift.x),
    z: round(shape.z + shift.z),
    ...(Math.abs(shift.y) > 1e-9 ? { elevation: round((shape.elevation ?? 0) + shift.y) } : {}),
    width: box.width,
    depth: box.depth,
    size: Math.max(box.width, box.depth),
  };
}

/** Width and depth of the straight line at layout size, before it is fitted into its box. */
function straightTextExtent(shape: WorkplaneShape) {
  const geometry = new THREE.ExtrudeGeometry(straightTextShapes(shape, LAYOUT_SIZE), textOptions({ ...shape, height: 1 }, LAYOUT_SIZE));
  geometry.computeBoundingBox();
  const box = geometry.boundingBox;
  const extent = box ? { width: Math.max(1, box.max.x - box.min.x), depth: Math.max(1, box.max.y - box.min.y) } : { width: LAYOUT_SIZE, depth: LAYOUT_SIZE };
  geometry.dispose();
  return extent;
}

const CURVE_KEYS = ["textCurved", "textVertical", "textRadius", "textInward", "textFlipped", "textSize", "text", "font", "bevel", "textStroke", "textSpacing", "textKerning", "textLetterWidth", "textFullCircle", "textPath"] as const;

/**
 * Keeps curved text and its box in step. Straight text simply fills its box;
 * curved text is defined by radius and letter size, so the box follows them:
 *
 * - switching the curve on takes the letter size the straight text had,
 * - switching it off lays the straight line out at that letter size again,
 * - changing text, font, radius or size re-measures the box,
 * - pulling a handle scales radius and letter size together, so the values in
 *   the inspector always match what is drawn.
 *
 * A text on a curve of its own (Discussion #1853) keeps that curve where it lies while words, size or the curve itself
 * change: the box moves with the letters, the shape's place with the box.
 */
export function curvedTextPatch(shape: WorkplaneShape, patch: Partial<WorkplaneShape>): Partial<WorkplaneShape> {
  if (shape.kind !== "text") return patch;
  const switched = pathSwitchPatch(shape, patch);
  const boxed = curvedTextBoxPatch(shape, switched);
  return CURVE_KEYS.some((key) => key in switched) ? pathKeptPatch(shape, boxed) : boxed;
}

/** Settings that go together with a curve of one's own: it is curved text, and neither a column nor a closed ring. */
function pathSwitchPatch(shape: WorkplaneShape, patch: Partial<WorkplaneShape>): Partial<WorkplaneShape> {
  if (patch.textPath) return { ...patch, textCurved: true, textArcTight: true, textVertical: undefined, textFullCircle: undefined };
  if (!shape.textPath || "textPath" in patch) return patch;
  // Straight again, a column or a ring: the curve goes.
  return patch.textCurved === false || patch.textVertical || patch.textFullCircle ? { ...patch, textPath: undefined } : patch;
}

/** Moves the shape with its letters' middle, so the curve under them stays where it is - unless the box was resized or the shape placed. */
function pathKeptPatch(shape: WorkplaneShape, patch: Partial<WorkplaneShape>): Partial<WorkplaneShape> {
  const next = { ...shape, ...patch } as WorkplaneShape;
  if (!shape.textCurved || !shape.textPath || !next.textCurved || !next.textPath) return patch;
  if ("x" in patch || "z" in patch || "elevation" in patch) return patch;
  const before = textPathMiddle(shape);
  const after = textPathMiddle(next);
  const move = shapeFrameVector(shape, after.x - before.x, 0, after.z - before.z);
  const round = (value: number) => Number(value.toFixed(4));
  if (Math.hypot(move.x, move.y, move.z) < 1e-4) return patch;
  return {
    ...patch,
    x: round(shape.x + move.x),
    z: round(shape.z + move.z),
    ...(Math.abs(move.y) > 1e-9 ? { elevation: round((shape.elevation ?? 0) + move.y) } : {}),
  };
}

/** The point of a text's own curve, as drawn, that lies in the middle of its box. */
export function textPathMiddle(shape: WorkplaneShape): { x: number; z: number } {
  const fit = curvedFitFromMeasure(shape);
  const { x, z } = curvedTextMeasure(shape);
  return { x: x * fit, z: z * fit };
}

/** A text's own curve at the size it is drawn at (its box normally fits it, so this is the curve itself). */
export function textPathAsDrawn(shape: WorkplaneShape): { path: TextPath; fit: number } | null {
  if (!shape.textPath) return null;
  const fit = curvedFitFromMeasure(shape);
  return { path: fit === 1 ? shape.textPath : scaledTextPath(shape.textPath, fit), fit };
}

/** The curve a text gets when it is first put on one: a wave with room for its line at the size it has. */
export function startingTextPath(shape: WorkplaneShape): TextPath {
  const size = shape.textCurved ? curvedSize(shape) : straightLetterSize(shape);
  return waveTextPath((straightTextExtent({ ...shape, textCurved: false, textVertical: undefined, textTwoLines: undefined }).width * size * textLetterWidthOf(shape)) / LAYOUT_SIZE);
}

function straightLetterSize(shape: WorkplaneShape): number {
  const extent = straightTextExtent(shape);
  const letters = textLetterBox(shape);
  return LAYOUT_SIZE * Math.min(letters.width / extent.width, letters.depth / extent.depth);
}

function curvedTextBoxPatch(shape: WorkplaneShape, patch: Partial<WorkplaneShape>): Partial<WorkplaneShape> {
  const next = { ...shape, ...patch } as WorkplaneShape;
  if (next.kind !== "text") return patch;
  const wasCurved = Boolean(shape.textCurved);
  const isCurved = Boolean(next.textCurved);
  // Straight text: only a changed fill moves the box (textFillPatch); the letters fill the rest.
  if (!wasCurved && !isCurved) return textFillPatch(shape, patch);
  const boxOf = (footprint: { width: number; depth: number }) => {
    const box = withFillReach(next, footprint);
    return { ...box, size: Math.max(box.width, box.depth) };
  };

  if (!wasCurved && isCurved) {
    const textSize = Number((patch.textSize ?? straightLetterSize(shape)).toFixed(2));
    const textRadius = patch.textRadius ?? shape.textRadius ?? Math.max(MIN_TEXT_RADIUS, Math.round(shapeWidth(shape) / Math.PI));
    // A box of the letters' own (#2196): the bent line stays where the straight one was.
    return { ...patch, textSize, textRadius, textArcTight: true, ...boxOf(curvedTextFootprint({ ...next, textSize, textRadius, textArcTight: true })) };
  }

  if (wasCurved && !isCurved) {
    const extent = straightTextExtent(next);
    const scale = curvedSize(next) / LAYOUT_SIZE;
    return { ...patch, ...boxOf({ width: extent.width * scale, depth: extent.depth * scale }) };
  }

  const touchesCurve = CURVE_KEYS.some((key) => key in patch);
  const resized = patch.width !== undefined || patch.depth !== undefined || patch.size !== undefined;
  if (resized && !touchesCurve) {
    const current = withFillReach(shape, curvedTextFootprint(shape));
    const factors = [
      patch.width !== undefined ? patch.width / current.width : null,
      patch.depth !== undefined ? patch.depth / current.depth : null,
      patch.width === undefined && patch.depth === undefined && patch.size !== undefined ? patch.size / Math.max(current.width, current.depth) : null,
    ].filter((factor): factor is number => factor !== null && Number.isFinite(factor) && factor > 0);
    // One handle pulled: follow it. Both: the smaller step, so the text still fits.
    const factor = factors.length ? Math.min(...factors) : 1;
    if (shape.textPath) {
      // Letters and curve shrink and grow by the same factor, so both stop where one of them ends: the smallest letter, the shortest and the widest curve.
      const { least, most } = textPathScaleRange(shape.textPath);
      const kept = Math.min(most, Math.max(least, MIN_CURVED_TEXT_SIZE / curvedSize(shape), factor));
      const textSize = Math.max(MIN_CURVED_TEXT_SIZE, Number((curvedSize(shape) * kept).toFixed(2)));
      const textPath = scaledTextPath(shape.textPath, textSize / curvedSize(shape));
      return { ...patch, textSize, textPath, ...boxOf(curvedTextFootprint({ ...next, textSize, textPath })) };
    }
    const textSize = Math.max(MIN_CURVED_TEXT_SIZE, Number((curvedSize(shape) * factor).toFixed(2)));
    const textRadius = Number(clamp(curvedRadius(shape) * factor, MIN_TEXT_RADIUS, MAX_TEXT_RADIUS).toFixed(2));
    return { ...patch, textSize, textRadius, ...boxOf(curvedTextFootprint({ ...next, textSize, textRadius })) };
  }

  if (touchesCurve) {
    return { ...patch, ...boxOf(curvedTextFootprint(next)) };
  }
  return patch;
}

/**
 * A new radius from the inspector (#981): the letters stay where they sit and only bend more or less. The circle's centre is
 * the shape's middle, so on its own a bigger radius pushed the text away from it - a column off the plate to the left. The
 * middle of the text lies on the circle at 12 o'clock (6 with "along the bottom"), a column at 9 (3); the shape moves the
 * other way by the change of radius, turned and mirrored as the shape is.
 */
export function curvedRadiusPatch(shape: WorkplaneShape, textRadius: number): Partial<WorkplaneShape> {
  // A closed circle (#1840) has no middle letter to hold in place: it grows about its centre.
  if (textClosesCircle(shape)) return { textRadius };
  const next = { ...shape, textRadius };
  const side = shape.textInward ? 1 : -1;
  // The middle letter's point on the circle, from the middle of the box: on an older text the box's middle is the
  // circle's centre; on one with a box of its own letters (#2196) it is their middle, which moves as the bend changes.
  const anchor = (text: WorkplaneShape) => {
    const radius = curvedRadius(text);
    const centre = curvedCircleOffset(text);
    return shape.textVertical ? { x: centre.x + side * radius, z: centre.z } : { x: centre.x, z: centre.z + side * radius };
  };
  const before = anchor(shape);
  const after = anchor(next);
  const move = shapeFrameVector(shape, before.x - after.x, 0, before.z - after.z);
  const round = (value: number) => Number(value.toFixed(3));
  return {
    textRadius,
    x: round(shape.x + move.x),
    z: round(shape.z + move.z),
    ...(Math.abs(move.y) > 1e-9 ? { elevation: round((shape.elevation ?? 0) + move.y) } : {}),
  };
}

export type TextGlyphShape = { glyph: THREE.Shape; map: (point: THREE.Vector2) => { x: number; z: number } };

/**
 * The glyphs of a text as the font's outlines, each with the map that takes its points to the
 * workplane (x/z, in mm, about the shape's own centre) - straight text scaled and centred the
 * way createTextGeometry fits it into the letter box, curved text through the matrix that
 * places its display glyph on the circle and the same fit. The exact outlines for the edge
 * tool and the fill modes (#215) both start from these. Null when nothing is drawn.
 */
export function textGlyphShapes(shape: WorkplaneShape): { glyphs: TextGlyphShape[]; curveSegments: number } | null {
  const fontName = shape.font ?? "Multilanguage";
  const curveSegments = fontName === "Stencil" ? 1 : 8;
  const glyphs: TextGlyphShape[] = [];
  if (shape.textCurved) {
    const measure = curvedTextMeasure(shape);
    if (measure.empty) return null;
    const fit = curvedFitFromMeasure(shape);
    // Moved as the display is (#2196), so the exact outlines land on the drawn letters.
    const middle = { x: measure.x, z: measure.z };
    const { options, glyphs: placed } = curvedTextLayout(shape);
    placed.forEach(({ char, matrix }) => {
      const map = (point: THREE.Vector2) => {
        const world = new THREE.Vector3(point.x, point.y, 0).applyMatrix4(matrix);
        return { x: fit * (world.x - middle.x), z: fit * (world.z - middle.z) };
      };
      options.font.generateShapes(char, options.size).forEach((glyph) => glyphs.push({ glyph, map }));
    });
  } else if (textTakesPlate(shape) && shape.textLogo?.draw !== "only") {
    // A plate under the letters (Discussion #2604): one rectangle round letters and logo, which the layer's widening rounds.
    const box = textLetterBox(shape);
    const middle = textLetterOffset(shape);
    const half = { x: box.width / 2, z: box.depth / 2 };
    const corners = [[-half.x, -half.z], [half.x, -half.z], [half.x, half.z], [-half.x, half.z]].map(([x, z]) => new THREE.Vector2(x + middle.x, z + middle.z));
    // Counter-clockwise in x/z, as an outline is (the logo's bridge does the same).
    let area = 0;
    for (let i = 0, j = corners.length - 1; i < corners.length; j = i++) area += (corners[j].x - corners[i].x) * (corners[j].y + corners[i].y);
    if (area < 0) corners.reverse();
    glyphs.push({ glyph: new THREE.Shape(corners), map: (point) => ({ x: point.x, z: point.y }) });
  } else {
    const shapes = straightTextShapes(shape, LAYOUT_SIZE);
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    shapes.forEach((glyph) => {
      const sampled = glyph.extractPoints(curveSegments);
      [sampled.shape, ...sampled.holes].forEach((points) => points.forEach((point) => {
        minX = Math.min(minX, point.x);
        maxX = Math.max(maxX, point.x);
        minY = Math.min(minY, point.y);
        maxY = Math.max(maxY, point.y);
      }));
    });
    // With a logo (Discussion #2604) the letters have their part of the box, the logo the rest.
    const logo = textLogoOf(shape);
    const split = textLogoSplit(logo, textLetterBox(shape));
    const scale = textFitScale(shape, split.letters, { width: Math.max(1, maxX - minX), depth: Math.max(1, maxY - minY) });
    // Scaled, turned flat (font y becomes -z) and centred, as the display does - beside an ear, off centre by it.
    const offset = textLetterOffset(shape);
    const middle = { x: offset.x + split.lettersMiddle.x, z: offset.z + split.lettersMiddle.z };
    const map = (point: THREE.Vector2) => ({
      x: scale.x * point.x - (scale.x * (minX + maxX)) / 2 + middle.x,
      z: -scale.y * point.y + (scale.y * (minY + maxY)) / 2 + middle.z,
    });
    // A logo part (draw "only") never draws letters, even where the text cannot carry the logo (upright, curved, stretched).
    if (logo?.draw !== "only" && shape.textLogo?.draw !== "only") shapes.forEach((glyph) => glyphs.push({ glyph, map }));
    if (logo && logo.draw !== "without") {
      const at = { x: offset.x + split.logoMiddle.x, z: offset.z + split.logoMiddle.z };
      const place = (point: THREE.Vector2) => ({ x: point.x + at.x, z: point.y + at.z });
      const logoShapes = textLogoShapes(logo);
      logoShapes.forEach((glyph) => glyphs.push({ glyph, map: place }));
      // A layer under the letters that reaches past them is one piece: a bridge fills the gap between logo and letters.
      // One that does not (no extra width) follows letters and logo only, so the bridge would stand out on its own there.
      if (logo.draw === "with" && textFillExtent(shape) > 0) {
        const outlines = (list: THREE.Shape[], to: (point: THREE.Vector2) => { x: number; z: number }) => list.map((glyph) => glyph.extractPoints(curveSegments).shape.map(to));
        const bridge = textLogoBridge(logo.place, outlines(logoShapes, place), outlines(shapes, map));
        if (bridge) glyphs.push({ glyph: new THREE.Shape(bridge.map((point) => new THREE.Vector2(point.x, point.z))), map: (point) => ({ x: point.x, z: point.y }) });
      }
    }
  }
  return glyphs.length ? { glyphs, curveSegments } : null;
}

/**
 * The character each of textGlyphShapes' outlines belongs to, with its place in the text (an "i" has two outlines), in
 * the order of those outlines. A logo's outlines come after the letters' and are not in the list. Null for a plate,
 * which has no letters, and for Arabic and Hebrew: what is drawn there are joined forms from the left, not the letters
 * as typed.
 */
export function textGlyphCharacters(shape: WorkplaneShape): { char: string; index: number }[] | null {
  if (textTakesPlate(shape) || shape.textLogo?.draw === "only" || textNeedsShaping(shape.text ?? "")) return null;
  const font = textFont(shape.font ?? "Multilanguage");
  const straight = textTwoLinesOf(shape)?.map((line) => displayTextOf({ text: line, font: shape.font })).join("") ?? displayTextOf(shape);
  const drawn = shape.textCurved
    ? curvedTextLayout(shape).glyphs
    : (shape.textVertical ? clusterCharacters(straight) : [...straight]).map((char, index) => ({ char, index }));
  // A straight line draws a tab, or half of a line break, as the "?" of a character the font does not have; a column does not.
  return drawn.flatMap(({ char, index }) => (char.trim() || !shape.textVertical ? font.generateShapes(char, LAYOUT_SIZE).map(() => ({ char: char.trim() || "?", index })) : []));
}

/**
 * Placeholder geometry returned when a text or fill leaves nothing behind (e.g. Narrower wider than all strokes,
 * a flush pocket consuming the whole layer, or a cable channel swallowing a thin text). Tagged `userData.emptyFill`
 * so the viewport skips drawing it and mesh/boolean/export paths treat it as empty rather than a 0.001 mm needle.
 */
export function emptyTextGeometry(height = 0.001): THREE.BufferGeometry {
  const empty = new THREE.BoxGeometry(0.001, Math.max(0.001, height), 0.001);
  empty.userData.emptyFill = true;
  empty.computeBoundingBox();
  return empty;
}

export function createTextGeometry(shape: WorkplaneShape): THREE.BufferGeometry {
  if (shape.textCurved) {
    const curved = buildCurvedText(shape);
    if (!curved) return emptyTextGeometry(shape.height);
    // The letters' middle in the middle of the box (#2196); an older text keeps the circle's centre there.
    const middle = curvedExtent(curved, curvedTextTight(shape));
    if (middle && (middle.x !== 0 || middle.z !== 0)) curved.translate(-middle.x, 0, -middle.z);
    // The box normally matches already; if it does not (older data, a stray
    // width), fit uniformly so the drawing never leaves its own frame.
    const scale = curvedTextFitScale(shape, curved);
    if (scale !== 1) curved.scale(scale, 1, scale);
    curved.computeVertexNormals();
    return curved;
  }

  // TextGeometry extrudes font.generateShapes; vertical text (#981) has outlines of its own.
  const geometry = new THREE.ExtrudeGeometry(straightTextShapes(shape, LAYOUT_SIZE), textOptions(shape, LAYOUT_SIZE));
  geometry.computeBoundingBox();
  const box = geometry.boundingBox;
  if (box && !box.isEmpty()) {
    const textWidth = Math.max(1, box.max.x - box.min.x);
    const textDepth = Math.max(1, box.max.y - box.min.y);
    // Beside a logo (Discussion #2604) the letters fit their part of the box; a tag with a logo is drawn through the
    // fill path (textFill.ts), this is what shows until the 2D kernel has loaded.
    const letters = textLogoSplit(textLogoOf(shape), textLetterBox(shape)).letters;
    const scale = textFitScale(shape, letters, { width: textWidth, depth: textDepth });
    geometry.scale(scale.x, scale.y, 1);
  }

  geometry.rotateX(-Math.PI / 2);
  geometry.computeBoundingBox();
  const rotatedBox = geometry.boundingBox;
  if (rotatedBox && !rotatedBox.isEmpty()) {
    const offset = textLetterOffset(shape);
    const beside = textLogoSplit(textLogoOf(shape), textLetterBox(shape)).lettersMiddle;
    const middle = { x: offset.x + beside.x, z: offset.z + beside.z };
    geometry.translate(
      -(rotatedBox.min.x + rotatedBox.max.x) / 2 + middle.x,
      -rotatedBox.min.y,
      -(rotatedBox.min.z + rotatedBox.max.z) / 2 + middle.z,
    );
  }
  return geometry;
}
