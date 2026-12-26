import { zlibSync } from "fflate";
import { shapeText } from "@/lib/arabicShaping";
import { fieldRings } from "@/lib/rasterTrace";

/**
 * Lines of a drawing the PDF's own fonts cannot write - Cyrillic, Greek, Arabic, Hebrew, Thai, the accented
 * letters Helvetica lacks (ě, ł, ő, ş) and whatever else a title is typed in - as outlines. The browser draws the line on a canvas in the device's fonts, as it does on the SVG
 * and in the interface: letters joined, marks stacked, right to left where the script runs that way. The edge of that
 * picture is traced (marching squares on the grey edge pixels, so finer than a pixel) and goes into the PDF as one
 * shape per line, which prints sharp at any size. No font file is loaded for it, and none is put into the PDF. Under
 * each shape lies its text in letters that paint nothing, so the line is still found, selected and copied.
 */

/** A line as painted: how opaque each pixel is (0-255, with an empty border), where the line starts and how far it runs. */
export type PaintedLine = { width: number; height: number; alpha: ArrayLike<number>; originX: number; baseline: number; advance: number };
/** Draws `text` in letters `size` pixels high (the em). */
export type LinePainter = (text: string, size: number, rightToLeft: boolean) => PaintedLine | null;

/** A line's outline in OUTLINE_UNITS per em, y up from the baseline. */
export type TextOutline = { /** How far the line runs, in em. */ width: number; path: string; bounds: [number, number, number, number]; /** Its letters from left to right as they stand. */ letters: string };
export type DrawingTextOutliner = {
  language: string;
  /** Whether the device has a font with this letter. */
  has: (char: string) => boolean;
  outline: (text: string) => TextOutline | null;
};

export const OUTLINE_UNITS = 2000;
/** Pixels per em. The sheet's largest letters are 4 mm, so one pixel is at most 0.025 mm and the traced edge about a tenth of that; a 600 dpi printer's dot is 0.042 mm. */
const TRACE_SIZE = 160;
/** The widest and tallest canvas every browser takes; a longer or taller line is painted smaller, and the sheet shrinks it to its cell anyway. */
const MAX_CANVAS_WIDTH = 8000;
const MAX_CANVAS_HEIGHT = 2000;
const painterMeasure = new WeakMap<LinePainter, (text: string, size: number, rightToLeft: boolean) => { width: number; height: number } | null>();
/** How far, in pixels, the outline may leave the traced edge. */
const TOLERANCE = 0.12;
const PROBE_SIZE = 48;
/** Never assigned a character, so what is painted for it is what the device shows for a letter it has no font for. */
const UNASSIGNED = "\u0378";

const RIGHT_TO_LEFT = new Set(["ar", "he"]);
const ISOLATE = "\u2068", ISOLATE_END = "\u2069";
/** Text of its own direction inside a line: a title, a number or a date keeps its order whatever stands beside it. */
export const isolated = (value: string) => `${ISOLATE}${value.replace(/[\u2066-\u2069]/g, "")}${ISOLATE_END}`;

/**
 * The letters of a line from left to right as they stand (arabicShaping.ts without its joined forms), each isolated
 * piece ordered by itself: an unused private character holds its place among the words round it.
 */
export function lettersAsTheyStand(text: string, rightToLeft: boolean): string {
  const pieces = new Map<string, string>();
  let nextCode = 0xe000;
  const held = text.replace(/\u2068([^\u2068\u2069]*)\u2069/g, (_, piece: string) => {
    while (nextCode <= 0xf8ff && text.includes(String.fromCharCode(nextCode))) nextCode += 1;
    const key = String.fromCharCode(nextCode++);
    pieces.set(key, piece);
    return key;
  });
  const plain = () => false;
  // A reader turns a right-to-left word round letter by letter, so a mark stands before its letter here to follow it there.
  return shapeText(`${rightToLeft ? "\u200f" : "\u200e"}${held}`, plain)
    .replace(/[\ue000-\uf8ff]/g, (c) => { const piece = pieces.get(c); return piece === undefined ? c : shapeText(piece, plain); })
    .replace(/([\u0590-\u08ff])(\p{M}+)/gu, (_, letter: string, marks: string) => [...marks].reverse().join("") + letter);
}

/** A letter without its accent, for where nothing better can be written: ě as e, ł as l. */
export const withoutAccents = (value: string) => value.normalize("NFD").replace(/\p{M}/gu, "").replace(/Ł/g, "L").replace(/ł/g, "l").replace(/ı/g, "i");

type Point = { x: number; y: number };

/** The line through the points that stays within `tolerance` of all of them (Douglas-Peucker); the ends stay. */
function thinned(points: readonly Point[], tolerance: number): Point[] {
  const keep = new Uint8Array(points.length);
  keep[0] = keep[points.length - 1] = 1;
  const open: Array<[number, number]> = [[0, points.length - 1]];
  for (let part = open.pop(); part; part = open.pop()) {
    const [from, to] = part;
    const a = points[from]!, b = points[to]!;
    const dx = b.x - a.x, dy = b.y - a.y, length = Math.hypot(dx, dy);
    let farthest = -1, most = tolerance;
    for (let i = from + 1; i < to; i += 1) {
      const p = points[i]!;
      const away = length > 1e-9 ? Math.abs((p.x - a.x) * dy - (p.y - a.y) * dx) / length : Math.hypot(p.x - a.x, p.y - a.y);
      if (away > most) { most = away; farthest = i; }
    }
    if (farthest < 0) continue;
    keep[farthest] = 1;
    open.push([from, farthest], [farthest, to]);
  }
  return points.filter((_, i) => keep[i]);
}

/** The painted line's edge as PDF path operators. The rings run either way round, so they are filled by the even-odd rule. */
export function tracedLine(painted: PaintedLine, size: number, letters: string): TextOutline {
  const { width, height, alpha, originX, baseline } = painted;
  const scale = OUTLINE_UNITS / size;
  const parts: string[] = [];
  let left = Infinity, bottom = Infinity, right = -Infinity, top = -Infinity;
  for (const ring of fieldRings(new Float32Array(alpha), width, height, 127.5)) {
    if (ring.length < 3) continue;
    // Halved at the point farthest from the first, since a closed line has no ends of its own to keep.
    let far = 0, most = -1;
    ring.forEach((p, i) => { const away = Math.hypot(p.x - ring[0]!.x, p.y - ring[0]!.y); if (away > most) { most = away; far = i; } });
    const closed = [...thinned(ring.slice(0, far + 1), TOLERANCE), ...thinned([...ring.slice(far), ring[0]!], TOLERANCE).slice(1, -1)];
    // fieldRings counts from an extra border pixel, hence the 1.
    const points = closed.map((p) => [Math.round((p.x + 1 - originX) * scale), Math.round((baseline - p.y - 1) * scale)] as const)
      .filter((p, i, all) => { const before = all[(i + all.length - 1) % all.length]!; return p[0] !== before[0] || p[1] !== before[1]; });
    if (points.length < 3) continue;
    for (const [x, y] of points) { left = Math.min(left, x); right = Math.max(right, x); bottom = Math.min(bottom, y); top = Math.max(top, y); }
    parts.push(`${points.map(([x, y], i) => `${x} ${y} ${i ? "l" : "m"}`).join("\n")}\nh`);
  }
  return { width: painted.advance / size, path: parts.join("\n"), bounds: parts.length ? [left, bottom, right, top] : [0, 0, 0, 0], letters };
}

type Ink = { left: number; top: number; right: number; bottom: number };
const isInk = (painted: PaintedLine, x: number, y: number) => painted.alpha[y * painted.width + x]! >= 128;
function inkOf(painted: PaintedLine): Ink | null {
  let ink: Ink | null = null;
  for (let y = 0; y < painted.height; y += 1) for (let x = 0; x < painted.width; x += 1) {
    if (!isInk(painted, x, y)) continue;
    ink = ink ? { left: Math.min(ink.left, x), top: ink.top, right: Math.max(ink.right, x), bottom: y } : { left: x, top: y, right: x, bottom: y };
  }
  return ink;
}

/**
 * Whether `painted` is the box a device draws for a letter it has no font for: the same frame as the box of a character
 * that does not exist. Only the frame counts, since Firefox writes the letter's own code into it.
 */
export function isMissingLetterBox(painted: PaintedLine, box: PaintedLine): boolean {
  const a = inkOf(painted), b = inkOf(box);
  if (!a) return true;
  if (!b || Math.abs(painted.advance - box.advance) > 0.01) return false;
  const width = a.right - a.left, height = a.bottom - a.top;
  if (width !== b.right - b.left || height !== b.bottom - b.top || a.left - painted.originX !== b.left - box.originX || a.top - painted.baseline !== b.top - box.baseline) return false;
  const same = (x: number, y: number) => isInk(painted, a.left + x, a.top + y) === isInk(box, b.left + x, b.top + y);
  for (let x = 0; x <= width; x += 1) if (!same(x, 0) || !same(x, height)) return false;
  for (let y = 0; y <= height; y += 1) if (!same(0, y) || !same(width, y)) return false;
  return true;
}

/** The painter on a canvas of the page, or null where there is none (tests, a worker) or the browser hands out no true pixels. */
export function canvasLinePainter(language: string): LinePainter | null {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  // Which of the national forms a Han letter takes follows the language.
  canvas.lang = language;
  const release = () => { canvas.width = 0; canvas.height = 0; };
  let context: CanvasRenderingContext2D | null = null;
  try {
    context = canvas.getContext("2d", { willReadFrequently: true });
  } catch {
    return null;
  }
  if (!context) return null;
  const ctx = context;
  // A browser set to resist fingerprinting returns white or noise, or throws SecurityError on readback: the PDF then stays as it was without outlines.
  try {
    canvas.width = 16; canvas.height = 8;
    ctx.fillRect(0, 0, 8, 8);
    const check = ctx.getImageData(0, 0, 16, 8).data;
    for (let i = 0; i < 128; i += 1) if ((check[i * 4 + 3]! >= 128) !== (i % 16 < 8)) return null;
  } catch {
    return null;
  } finally {
    release();
  }
  // Resizing the canvas resets its context, so the settings are made for measuring and again for drawing.
  const prepare = (size: number, rightToLeft: boolean) => {
    ctx.font = `${size}px Helvetica, Arial, sans-serif`;
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    ctx.direction = rightToLeft ? "rtl" : "ltr";
    ctx.fillStyle = "#000";
  };
  const layoutBox = (text: string, size: number, rightToLeft: boolean) => {
    // An emoji is asked for in its black and white form: a coloured one (including VS16) would leave a filled disc or square.
    const drawn = text.replace(/\ufe0f/g, "\ufe0e").replace(/\p{Emoji_Presentation}(?!\ufe0e)/gu, "$&\ufe0e");
    prepare(size, rightToLeft);
    const box = ctx.measureText(drawn);
    const left = box.actualBoundingBoxLeft, right = box.actualBoundingBoxRight;
    const ascent = box.actualBoundingBoxAscent, descent = box.actualBoundingBoxDescent;
    if (!Number.isFinite(box.width) || !Number.isFinite(left) || !Number.isFinite(right) || !Number.isFinite(ascent) || !Number.isFinite(descent)) return null;
    const originX = Math.ceil(Math.max(0, left)) + 3;
    const baseline = Math.ceil(Math.max(0, ascent)) + 3;
    // Firefox makes the box only as wide as one stretch of a line that mixes directions (an Arabic name and a date): what stands
    // to its right was cut off. The line never ends before its own advance.
    const width = originX + Math.ceil(Math.max(0, right, box.width)) + 3;
    const height = baseline + Math.ceil(Math.max(0, descent)) + 3;
    return width > 0 && height > 0 ? { drawn, originX, baseline, width, height, advance: box.width } : null;
  };
  const painter: LinePainter = (text, size, rightToLeft) => {
    try {
      const box = layoutBox(text, size, rightToLeft);
      if (!box) return null;
      canvas.width = box.width;
      canvas.height = box.height;
      prepare(size, rightToLeft);
      ctx.fillText(box.drawn, box.originX, box.baseline);
      const { width, height } = canvas;
      if (width <= 0 || height <= 0) return null;
      const data = ctx.getImageData(0, 0, width, height).data;
      const alpha = new Uint8Array(width * height);
      for (let y = 1; y < height - 1; y += 1) for (let x = 1; x < width - 1; x += 1) alpha[y * width + x] = data[(y * width + x) * 4 + 3]!;
      return { width, height, alpha, originX: box.originX, baseline: box.baseline, advance: box.advance };
    } catch {
      return null;
    } finally {
      release();
    }
  };
  painterMeasure.set(painter, (text, size, rightToLeft) => {
    try {
      const box = layoutBox(text, size, rightToLeft);
      return box ? { width: box.width, height: box.height } : null;
    } catch {
      return null;
    }
  });
  return painter;
}

/** Spaces, with the tab and the line breaks a canvas paints as one, and joining/direction controls: never painted alone, so not looked for alone either. */
const NOT_ALONE = /^[\p{Z}\p{Cf}\t\n\f\r]$/u;
const COMBINING_MARK = /^\p{M}$/u;

/** The outlines of a drawing in `language`, or null where nothing can paint them. */
export function drawingTextOutliner(language: string, paint: LinePainter | null = canvasLinePainter(language)): DrawingTextOutliner | null {
  if (!paint) return null;
  const rightToLeft = RIGHT_TO_LEFT.has(language);
  const known = new Map<string, boolean>();
  const lines = new Map<string, TextOutline | null>();
  let missingBox: PaintedLine | null | undefined;
  const has = (char: string) => {
    if (NOT_ALONE.test(char)) return true;
    let found = known.get(char);
    if (found === undefined) {
      missingBox ??= paint(UNASSIGNED, PROBE_SIZE, false);
      const painted = paint(char, PROBE_SIZE, false);
      // Zero-ink combining marks (such as VS15/VS16) are valid; missing marks paint the device's missing-letter box.
      found = Boolean(painted && (COMBINING_MARK.test(char) && !inkOf(painted) ? true : !(missingBox ? isMissingLetterBox(painted, missingBox) : !inkOf(painted))));
      known.set(char, found);
    }
    return found;
  };
  const outline = (text: string) => {
    let line = lines.get(text);
    if (line === undefined) {
      // A letter no font has is a question mark, as in the PDF's own fonts, not an empty box; its marks go with it,
      // since a font without the letter has none for them either. Marks on a present letter (and standalone marks) are
      // checked too so missing marks never draw empty boxes. An accented letter still has its plain one.
      const shown = text.replace(/(\P{M})(\p{M}*)|(\p{M})/gu, (whole, letter: string | undefined, marks: string | undefined, loneMark: string | undefined) => {
        if (loneMark !== undefined) return has(loneMark) ? loneMark : "?";
        if (has(letter!)) return marks ? letter! + [...marks].map((mark) => (has(mark) ? mark : "?")).join("") : whole;
        const plain = withoutAccents(letter!);
        return plain && plain !== letter! && [...plain].every(has) ? plain : "?";
      });
      const measure = painterMeasure.get(paint);
      const box = measure ? measure(shown, PROBE_SIZE, rightToLeft) : paint(shown, PROBE_SIZE, rightToLeft);
      const maxForWidth = box && box.width > 0 ? Math.floor(MAX_CANVAS_WIDTH / (box.width / PROBE_SIZE)) : TRACE_SIZE;
      const maxForHeight = box && box.height > 0 ? Math.floor(MAX_CANVAS_HEIGHT / (box.height / PROBE_SIZE)) : TRACE_SIZE;
      const size = Math.max(1, Math.min(TRACE_SIZE, maxForWidth, maxForHeight));
      const painted = box && paint(shown, size, rightToLeft);
      line = painted ? tracedLine(painted, size, lettersAsTheyStand(text, rightToLeft)) : null;
      lines.set(text, line);
    }
    return line;
  };
  return { language, has, outline };
}

const utf16Hex = (value: string) => Array.from({ length: value.length }, (_, i) => value.charCodeAt(i).toString(16).toUpperCase().padStart(4, "0")).join("");
/** A compressed stream, one character per byte: the PDF is put together as text and its offsets count characters. */
function packedStream(entries: string, content: string): string {
  const bytes = zlibSync(new TextEncoder().encode(content), { level: 9 });
  let packed = "";
  for (let i = 0; i < bytes.length; i += 8192) packed += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return `<< ${entries}/Filter /FlateDecode /Length ${bytes.length} >>\nstream\n${packed}\nendstream`;
}

const hexByte = (value: number) => value.toString(16).toUpperCase().padStart(2, "0");
/** Decimal number without scientific notation (forbidden by PDF 1.4). */
function pdfDecimal(value: number, digits: number): string {
  if (!Number.isFinite(value)) return "0";
  const fixed = value.toFixed(digits).replace(/\.?0+$/, "");
  return fixed === "-0" || fixed === "" ? "0" : fixed;
}
/** The unseen letters all have one width, in thousandths of their size, and are stretched to the length of their line. */
const UNSEEN_WIDTH = 500;

/**
 * The outlined lines as PDF: `draw` paints line n with its left end at x, y (in points, as `size`), and `objects` are
 * the PDF objects behind it, the first one numbered `firstId`: the font(s) of the unseen letters (split into banks of
 * 255 single-byte codes, omitted when there are no letters), what each of them says, and a shape for each line. The
 * first font goes by the name `font`, extra banks by `${font}_1` ..., and the shapes by L1, L2 ...
 */
export function outlinedLinesForPdf(lines: readonly TextOutline[], firstId: number, font: string) {
  // From left to right as they stand: a reader turns right-to-left words round again when it copies them.
  const seen = lines.map((line) => [...line.letters]);
  const letters = [...new Set(seen.flat())];
  const banks = Array.from({ length: Math.ceil(letters.length / 255) }, (_, bank) => letters.slice(bank * 255, bank * 255 + 255));
  const bankFont = (bank: number) => (bank === 0 ? font : `${font}_${bank}`);
  const entry = new Map<string, { bank: number; code: number }>();
  banks.forEach((bankLetters, bank) => bankLetters.forEach((letter, i) => entry.set(letter, { bank, code: i + 1 })));
  const objects: string[] = [];
  const fontEntries: string[] = [];
  if (banks.length > 0) {
    const charProcId = firstId + 2;
    const charProc = packedStream("", `${UNSEEN_WIDTH} 0 d0`);
    banks.forEach((bankLetters, bank) => {
      const fontObjId = firstId + objects.length;
      const toUnicodeId = fontObjId + 1;
      const unicode = [
        "/CIDInit /ProcSet findresource begin", "12 dict begin", "begincmap",
        "/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def", "/CMapName /Adobe-Identity-UCS def", "/CMapType 2 def",
        "1 begincodespacerange", "<00> <FF>", "endcodespacerange",
        // A CMap lists at most 100 letters at a time.
        ...Array.from({ length: Math.ceil(bankLetters.length / 100) }, (_, block) => bankLetters.slice(block * 100, block * 100 + 100)).flatMap((block, bIdx) =>
          [`${block.length} beginbfchar`, ...block.map((letter, j) => `<${hexByte(bIdx * 100 + j + 1)}> <${utf16Hex(letter)}>`), "endbfchar"]),
        "endcmap", "CMapName currentdict /CMap defineresource pop", "end", "end",
      ].join("\n");
      const names = bankLetters.map((_, i) => `/u${i + 1}`);
      objects.push(
        `<< /Type /Font /Subtype /Type3 /FontBBox [0 -250 ${UNSEEN_WIDTH} 750] /FontMatrix [0.001 0 0 0.001 0 0] /Resources << >> /FirstChar 1 /LastChar ${bankLetters.length} /Widths [${bankLetters.map(() => UNSEEN_WIDTH).join(" ")}] /Encoding << /Type /Encoding /Differences [1 ${names.join(" ")}] >> /CharProcs << ${names.map((name) => `${name} ${charProcId} 0 R`).join(" ")} >> /ToUnicode ${toUnicodeId} 0 R >>`,
        packedStream("", unicode),
      );
      if (bank === 0) objects.push(charProc);
      fontEntries.push(`/${bankFont(bank)} ${fontObjId} 0 R`);
    });
  }
  const xObjectFirstId = firstId + objects.length;
  for (const line of lines) {
    objects.push(packedStream(`/Type /XObject /Subtype /Form /BBox [${line.bounds.join(" ")}] /Resources << >> `, line.path ? `${line.path}\nf*` : ""));
  }
  const draw = (index: number, x: string, y: string, size: number) => {
    const scale = pdfDecimal(size / OUTLINE_UNITS, 7);
    const mapped = seen[index]!.flatMap((letter) => entry.get(letter) ?? []);
    const stretch = mapped.length ? pdfDecimal((lines[index]!.width * 1000 * 100) / (mapped.length * UNSEEN_WIDTH), 3) : "0";
    let unseen = "";
    if (Number(stretch) > 0) {
      const runs: Array<{ bank: number; codes: number[] }> = [];
      for (const item of mapped) {
        const last = runs[runs.length - 1];
        if (last && last.bank === item.bank) last.codes.push(item.code);
        else runs.push({ bank: item.bank, codes: [item.code] });
      }
      const ops = runs.map((run) => `/${bankFont(run.bank)} ${OUTLINE_UNITS} Tf <${run.codes.map(hexByte).join("")}> Tj`).join(" ");
      unseen = ` BT ${stretch} Tz ${ops} ET`;
    }
    return `q ${scale} 0 0 ${scale} ${x} ${y} cm /L${index + 1} Do${unseen} Q`;
  };
  return { objects, draw, fonts: fontEntries.join(" "), resources: lines.map((_, i) => `/L${i + 1} ${xObjectFirstId + i} 0 R`).join(" ") };
}
