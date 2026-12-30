/*
 * Grade 1 & Grade 2 (UEB) English Braille generator (ISO 17049), Discussions #2908 & #2947.
 *
 * Dots inside each 2 × 3 cell are numbered down the left column (1, 2, 3) and down the right column (4, 5, 6).
 * Reading direction runs left to right along +X; lines run top to bottom along +Z (tops towards -Z, matching textBlock).
 * Domes are spherical caps with base diameter `brailleDotDiameter` and height `brailleDotHeight`:
 * sphere radius R = (r² + h²) / (2h). Standing on the plate (y = braillePlateThickness) or directly on y = 0 when plate is off.
 * Unicode 6-dot Braille patterns (U+2800..U+283F) are accepted directly in every mode; 8-dot patterns (U+2840..U+28FF) are skipped.
 * The third mode, "ascii", takes text that is already braille in North American ASCII braille (BRF) and translates nothing.
 */

export type BrailleDotNumber = 1 | 2 | 3 | 4 | 5 | 6;
export type BrailleCell = readonly BrailleDotNumber[];
export type BrailleGrade = "grade1" | "grade2" | "ascii";

export const BRAILLE_GRADES: readonly BrailleGrade[] = ["grade1", "grade2", "ascii"];

/** ISO 17049 nominal values (mm). */
export const BRAILLE_ISO_DEFAULTS = {
  brailleDotDiameter: 1.5,
  brailleDotHeight: 0.5,
  brailleDotSpacing: 2.5,
  brailleCellSpacing: 6.0,
  brailleLineSpacing: 10.0,
} as const;

export const BRAILLE_DEFAULTS = {
  brailleText: "Braille",
  brailleGrade: "grade1" as BrailleGrade,
  ...BRAILLE_ISO_DEFAULTS,
  braillePlate: true,
  braillePlateThickness: 2.0,
  brailleMargin: 3.0,
} as const;

/** ISO 17049:2013 recommended ranges (mm) for quiet out-of-range hints (never blocking). */
export const BRAILLE_ISO_RANGES = {
  brailleDotDiameter: { min: 1.0, max: 1.7 },
  brailleDotHeight: { min: 0.3, max: 0.7 },
  brailleDotSpacing: { min: 2.2, max: 2.8 },
  brailleCellSpacing: { min: 5.1, max: 6.8 },
  brailleLineSpacing: { min: 10.0, max: 15.0 },
} as const;

export type BrailleIsoKey = keyof typeof BRAILLE_ISO_RANGES;

export const BRAILLE_LIMITS = {
  brailleDotDiameter: { min: 0.5, max: 4.0 },
  brailleDotHeight: { min: 0.15, max: 2.0 },
  brailleDotSpacing: { min: 1.2, max: 6.0 },
  brailleCellSpacing: { min: 3.0, max: 16.0 },
  brailleLineSpacing: { min: 6.0, max: 25.0 },
  braillePlateThickness: { min: 0.4, max: 50.0 },
  brailleMargin: { min: 0, max: 50.0 },
} as const;

export type BrailleNumberKey = keyof typeof BRAILLE_LIMITS;

export const BRAILLE_MAX_TEXT_LENGTH = 500;
export const BRAILLE_MAX_CELLS_LENGTH = 4000;
export const BRAILLE_PLATE_MAX_SIZE = 5000;

export type BrailleSettings = {
  brailleText: string;
  brailleGrade: BrailleGrade;
  /** Pre-translated Unicode 6-dot braille cells (U+2800..U+283F + newlines) stored on Grade 2 shapes for synchronous geometry. */
  brailleCells?: string;
  brailleDotDiameter: number;
  brailleDotHeight: number;
  brailleDotSpacing: number;
  brailleCellSpacing: number;
  brailleLineSpacing: number;
  braillePlate: boolean;
  braillePlateThickness: number;
  brailleMargin: number;
  /** Optional explicit plate width (mm); unset = gridWidth + 2 × brailleMargin (never smaller than gridWidth). */
  braillePlateWidth?: number;
  /** Optional explicit plate depth (mm); unset = gridDepth + 2 × brailleMargin (never smaller than gridDepth). */
  braillePlateDepth?: number;
};

export type BrailleFields = Partial<BrailleSettings>;

export const BRAILLE_KEYS: readonly (keyof BrailleSettings)[] = [
  "brailleText",
  "brailleGrade",
  "brailleCells",
  "brailleDotDiameter",
  "brailleDotHeight",
  "brailleDotSpacing",
  "brailleCellSpacing",
  "brailleLineSpacing",
  "braillePlate",
  "braillePlateThickness",
  "brailleMargin",
  "braillePlateWidth",
  "braillePlateDepth",
];

export const BRAILLE_ISO_KEYS: readonly BrailleIsoKey[] = [
  "brailleDotDiameter",
  "brailleDotHeight",
  "brailleDotSpacing",
  "brailleCellSpacing",
  "brailleLineSpacing",
];

/** Grade 1 English braille letters a–z (dots 1-2-3 left column, 4-5-6 right column). */
export const BRAILLE_LETTERS: Readonly<Record<string, BrailleCell>> = {
  a: [1],
  b: [1, 2],
  c: [1, 4],
  d: [1, 4, 5],
  e: [1, 5],
  f: [1, 2, 4],
  g: [1, 2, 4, 5],
  h: [1, 2, 5],
  i: [2, 4],
  j: [2, 4, 5],
  k: [1, 3],
  l: [1, 2, 3],
  m: [1, 3, 4],
  n: [1, 3, 4, 5],
  o: [1, 3, 5],
  p: [1, 2, 3, 4],
  q: [1, 2, 3, 4, 5],
  r: [1, 2, 3, 5],
  s: [2, 3, 4],
  t: [2, 3, 4, 5],
  u: [1, 3, 6],
  v: [1, 2, 3, 6],
  w: [2, 4, 5, 6],
  x: [1, 3, 4, 6],
  y: [1, 3, 4, 5, 6],
  z: [1, 3, 5, 6],
};

/** Digits 1–9, 0 reuse letters a–j preceded by the number sign (3456). */
export const BRAILLE_DIGITS: Readonly<Record<string, BrailleCell>> = {
  "1": BRAILLE_LETTERS.a,
  "2": BRAILLE_LETTERS.b,
  "3": BRAILLE_LETTERS.c,
  "4": BRAILLE_LETTERS.d,
  "5": BRAILLE_LETTERS.e,
  "6": BRAILLE_LETTERS.f,
  "7": BRAILLE_LETTERS.g,
  "8": BRAILLE_LETTERS.h,
  "9": BRAILLE_LETTERS.i,
  "0": BRAILLE_LETTERS.j,
};

export const BRAILLE_CAPITAL_SIGN: BrailleCell = [6];
export const BRAILLE_NUMBER_SIGN: BrailleCell = [3, 4, 5, 6];
export const BRAILLE_LETTER_SIGN: BrailleCell = [5, 6];

/** UEB punctuation cells (ICEB Rules of Unified English Braille, Section 7). */
export const BRAILLE_PUNCTUATION: Readonly<Record<string, readonly BrailleCell[]>> = {
  ",": [[2]],
  ";": [[2, 3]],
  ":": [[2, 5]],
  ".": [[2, 5, 6]],
  "!": [[2, 3, 5]],
  "?": [[2, 3, 6]],
  "'": [[3]],
  "-": [[3, 6]],
  "(": [[5], [1, 2, 6]],
  ")": [[5], [3, 4, 5]],
  "/": [[4, 5, 6], [3, 4]],
  " ": [[]],
};

function round3(value: number): number {
  return Math.round(value * 1000) / 1000;
}

function round6(value: number): number {
  return Math.round(value * 1_000_000) / 1_000_000;
}

export function isUnicodeBraille6(ch: string): boolean {
  if (ch.length !== 1) return false;
  const code = ch.charCodeAt(0);
  return code >= 0x2800 && code <= 0x283f;
}

export function isUnicodeBraille8(ch: string): boolean {
  if (ch.length !== 1) return false;
  const code = ch.charCodeAt(0);
  return code >= 0x2840 && code <= 0x28ff;
}

/** Decodes a 6-dot Unicode Braille character (U+2800..U+283F) into its dot numbers 1..6. */
export function unicodeBrailleToCell(ch: string): BrailleCell {
  const mask = ch.charCodeAt(0) - 0x2800;
  const dots: BrailleDotNumber[] = [];
  if (mask & 0x01) dots.push(1);
  if (mask & 0x02) dots.push(2);
  if (mask & 0x04) dots.push(3);
  if (mask & 0x08) dots.push(4);
  if (mask & 0x10) dots.push(5);
  if (mask & 0x20) dots.push(6);
  return dots;
}

/** Parses a newline-separated string of 6-dot Unicode Braille characters (U+2800..U+283F) into cell lines. */
export function parseBrailleCells(cellsText: string): BrailleCell[][] {
  return cellsText.replace(/\r\n?/g, "\n").split("\n").map((line) => {
    const cells: BrailleCell[] = [];
    for (let i = 0; i < line.length; i += 1) {
      const ch = line[i];
      if (isUnicodeBraille6(ch)) cells.push(unicodeBrailleToCell(ch));
    }
    return cells;
  });
}

/** Whether `value` is a valid stored brailleCells string (only U+2800..U+283F and newlines within the length cap). */
export function isValidBrailleCells(value: string): boolean {
  if (value.length > BRAILLE_MAX_CELLS_LENGTH) return false;
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code !== 0x0a && (code < 0x2800 || code > 0x283f)) return false;
  }
  return true;
}

export function normalizeBrailleText(value: unknown): string {
  if (typeof value !== "string") return BRAILLE_DEFAULTS.brailleText;
  return value.replace(/\r\n?/g, "\n").slice(0, BRAILLE_MAX_TEXT_LENGTH);
}

export function normalizeBrailleGrade(value: unknown): BrailleGrade {
  return value === "grade2" || value === "ascii" ? value : "grade1";
}

export function normalizeBrailleCells(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const normalized = value.replace(/\r\n?/g, "\n");
  let out = "";
  for (let i = 0; i < normalized.length && out.length < BRAILLE_MAX_CELLS_LENGTH; i += 1) {
    const code = normalized.charCodeAt(i);
    if (code === 0x0a || (code >= 0x2800 && code <= 0x283f)) out += normalized[i];
  }
  return out;
}

export function normalizeBrailleNumber(key: BrailleNumberKey, value: unknown): number {
  const numeric = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(numeric)) return BRAILLE_DEFAULTS[key];
  const { min, max } = BRAILLE_LIMITS[key];
  return round3(Math.min(max, Math.max(min, numeric)));
}

export function normalizeBraillePlate(value: unknown): boolean {
  return typeof value === "boolean" ? value : BRAILLE_DEFAULTS.braillePlate;
}

/** Optional plate width/depth override in mm; unset or <= 0 means automatic (grid + 2 × margin). */
export function normalizeBraillePlateSize(value: unknown): number | undefined {
  if (value === undefined || value === null || value === "") return undefined;
  const numeric = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(numeric) || numeric <= 0) return undefined;
  return round3(Math.min(BRAILLE_PLATE_MAX_SIZE, numeric));
}

export function brailleSettings(fields?: BrailleFields | null): BrailleSettings {
  const brailleGrade = normalizeBrailleGrade(fields?.brailleGrade);
  return {
    brailleText: fields?.brailleText === undefined ? BRAILLE_DEFAULTS.brailleText : normalizeBrailleText(fields.brailleText),
    brailleGrade,
    brailleCells: brailleGrade === "grade2" ? normalizeBrailleCells(fields?.brailleCells) : undefined,
    brailleDotDiameter: normalizeBrailleNumber("brailleDotDiameter", fields?.brailleDotDiameter),
    brailleDotHeight: normalizeBrailleNumber("brailleDotHeight", fields?.brailleDotHeight),
    brailleDotSpacing: normalizeBrailleNumber("brailleDotSpacing", fields?.brailleDotSpacing),
    brailleCellSpacing: normalizeBrailleNumber("brailleCellSpacing", fields?.brailleCellSpacing),
    brailleLineSpacing: normalizeBrailleNumber("brailleLineSpacing", fields?.brailleLineSpacing),
    braillePlate: normalizeBraillePlate(fields?.braillePlate),
    braillePlateThickness: normalizeBrailleNumber("braillePlateThickness", fields?.braillePlateThickness),
    brailleMargin: normalizeBrailleNumber("brailleMargin", fields?.brailleMargin),
    braillePlateWidth: normalizeBraillePlateSize(fields?.braillePlateWidth),
    braillePlateDepth: normalizeBraillePlateSize(fields?.braillePlateDepth),
  };
}

export type BrailleGrade2Translation = {
  /** Newline-separated Unicode 6-dot braille cells (U+2800..U+283F). */
  cells: string;
  /** Unique characters that could not be translated in Grade 2, in order of first appearance. */
  skipped: string[];
};

let grade2SyncTranslator: ((text: string) => BrailleGrade2Translation | null) | null = null;

/** Registered by brailleLiblouis.ts so synchronous layout/edit helpers can use liblouis once it is loaded. */
export function registerBrailleGrade2Translator(fn: (text: string) => BrailleGrade2Translation | null): void {
  grade2SyncTranslator = fn;
}

/** Returns a Grade 2 translation synchronously when liblouis is already loaded, or null. */
export function translateGrade2SyncIfLoaded(text: string): BrailleGrade2Translation | null {
  return grade2SyncTranslator ? grade2SyncTranslator(text) : null;
}

export type BrailleEncoded = {
  lines: BrailleCell[][];
  /** Unique characters that are not in the Grade 1 English braille table, in order of first appearance. */
  skipped: string[];
};

const BRAILLE_CAPITALS_TERMINATOR: readonly BrailleCell[] = [[6], [3]];
/** English inflectional/ordinal suffixes that keep capitals word mode + terminator on 2-cap runs (UEB 8.8.1: CDs, OKd, XIth, RVing). */
const BRAILLE_CAP_WORD_SUFFIXES = new Set(["s", "d", "ed", "ing", "st", "nd", "rd", "th"]);

function isAsciiDigit(ch: string | undefined): boolean {
  return ch !== undefined && ch >= "0" && ch <= "9";
}

function isAsciiLower(ch: string | undefined): boolean {
  return ch !== undefined && ch >= "a" && ch <= "z";
}

function isAsciiUpper(ch: string | undefined): boolean {
  return ch !== undefined && ch >= "A" && ch <= "Z";
}

function isAsciiLetter(ch: string | undefined): boolean {
  return isAsciiLower(ch) || isAsciiUpper(ch);
}

type CapitalisedPassage = { start: number; end: number };

function tokenEndsSentence(line: string, start: number, end: number): boolean {
  let k = end;
  while (k >= start && line[k] === ")") k -= 1;
  if (k < start) return false;
  const ch = line[k];
  if (ch === "!" || ch === "?") return true;
  return ch === "." && !(k > start && line[k - 1] === ".");
}

/**
 * Finds UEB capitalised passages on a filtered single line (UEB 8.5.1-8.5.4, 8.6.1-8.6.3, 8.7.1):
 * maximal spans of 3+ space-delimited all-caps symbols-sequences (allowing neutral numbers/punctuation inside,
 * trimmed per UEB 8.5.4 so 1-2 capitalised words closing/opening an adjacent mixed-case sentence stay outside,
 * extending across attached closing punctuation and nested parentheses per UEB 8.6.2, and supporting mid-token
 * termination before '/' per UEB 8.6.3) where passage mode does not add extra indicator cells over single/word signs.
 */
function findCapitalisedPassages(line: string): CapitalisedPassage[] {
  type SlashPrefix = { lastUpper: number; slashIndex: number; indicatorCells: number };
  type Token = {
    start: number;
    end: number;
    firstUpper: number;
    lastUpper: number;
    upperCount: number;
    lowerCount: number;
    indicatorCells: number;
    endsSentence: boolean;
    slashPrefix: SlashPrefix | null;
  };
  const tokens: Token[] = [];
  let i = 0;
  while (i < line.length) {
    if (line[i] === " ") {
      i += 1;
      continue;
    }
    const tokStart = i;
    let firstUpper = -1;
    let lastUpper = -1;
    let upperCount = 0;
    let lowerCount = 0;
    let indicatorCells = 0;
    let upperRun = 0;
    let slashBeforeLower = -1;
    let prefixUpperCount = 0;
    let prefixLastUpper = -1;
    let prefixIndicatorCells = 0;
    while (i < line.length && line[i] !== " ") {
      const ch = line[i];
      if (isAsciiUpper(ch)) {
        if (firstUpper < 0) firstUpper = i;
        lastUpper = i;
        upperCount += 1;
        upperRun += 1;
      } else {
        if (upperRun > 0) {
          indicatorCells += upperRun === 1 ? 1 : 2;
          upperRun = 0;
        }
        if (ch === "/" && lowerCount === 0 && slashBeforeLower < 0) {
          slashBeforeLower = i;
          prefixUpperCount = upperCount;
          prefixLastUpper = lastUpper;
          prefixIndicatorCells = indicatorCells;
        } else if (isAsciiLower(ch)) {
          lowerCount += 1;
        }
      }
      i += 1;
    }
    if (upperRun > 0) indicatorCells += upperRun === 1 ? 1 : 2;
    const tokEnd = i - 1;
    const slashPrefix: SlashPrefix | null =
      lowerCount > 0 && slashBeforeLower > tokStart && prefixUpperCount >= 2
        ? { lastUpper: prefixLastUpper, slashIndex: slashBeforeLower, indicatorCells: prefixIndicatorCells }
        : null;
    tokens.push({
      start: tokStart,
      end: tokEnd,
      firstUpper,
      lastUpper,
      upperCount,
      lowerCount,
      indicatorCells,
      endsSentence: tokenEndsSentence(line, tokStart, tokEnd),
      slashPrefix,
    });
  }

  const passages: CapitalisedPassage[] = [];
  let idx = 0;
  while (idx < tokens.length) {
    if (tokens[idx].lowerCount > 0) {
      idx += 1;
      continue;
    }
    let runStart = idx;
    while (idx < tokens.length && tokens[idx].lowerCount === 0) idx += 1;
    let runEnd = idx - 1;
    // UEB 8.6.3 ("INITIALS OF WRITER/initials of secretary"): a mixed-case token starting with an
    // all-caps word (2+ capitals) immediately before '/' can close a passage right before '/'.
    let endingSlashPrefix: SlashPrefix | null =
      idx < tokens.length && runEnd >= runStart && !tokens[runEnd].endsSentence ? tokens[idx].slashPrefix : null;

    while (runStart <= runEnd && tokens[runStart].upperCount === 0) runStart += 1;
    if (!endingSlashPrefix) {
      while (runEnd >= runStart && tokens[runEnd].upperCount === 0) runEnd -= 1;
    }
    if (runStart > runEnd) continue;

    // UEB 8.5.4: a 1-2 word all-caps tail closing a preceding mixed-case sentence (e.g.
    // "He worked for the ABC. A BBC journalist", "Go to point A. BUT NOT YET!", "(See Attachment A). A CSP")
    // stays outside any following capitalised passage.
    let prevIdx = runStart - 1;
    while (
      prevIdx >= 0 &&
      tokens[prevIdx].upperCount === 0 &&
      tokens[prevIdx].lowerCount === 0 &&
      !tokens[prevIdx].endsSentence
    ) {
      prevIdx -= 1;
    }
    if (prevIdx >= 0 && tokens[prevIdx].lowerCount > 0 && !tokens[prevIdx].endsSentence) {
      let wordsBefore = 0;
      const limit = endingSlashPrefix ? runEnd : runEnd - 1;
      for (let k = runStart; k <= limit; k += 1) {
        if (tokens[k].upperCount > 0) wordsBefore += 1;
        if (wordsBefore > 2) break;
        if (tokens[k].endsSentence) {
          runStart = k + 1;
          while (runStart <= runEnd && tokens[runStart].upperCount === 0) runStart += 1;
          break;
        }
      }
    }

    // Symmetrically (UEB 8.5.4): a 1-2 word all-caps head opening a following mixed-case sentence
    // after sentence-ending punctuation stays outside the preceding passage.
    if (!endingSlashPrefix) {
      let nextIdx = runEnd + 1;
      while (nextIdx < tokens.length && tokens[nextIdx].upperCount === 0 && tokens[nextIdx].lowerCount === 0) {
        nextIdx += 1;
      }
      if (nextIdx < tokens.length && tokens[nextIdx].lowerCount > 0 && !tokens[runEnd].endsSentence) {
        let wordsAfter = 0;
        for (let k = runEnd; k > runStart; k -= 1) {
          if (tokens[k].upperCount > 0) wordsAfter += 1;
          if (wordsAfter > 2) break;
          if (tokens[k - 1].endsSentence) {
            runEnd = k - 1;
            while (runEnd >= runStart && tokens[runEnd].upperCount === 0) runEnd -= 1;
            break;
          }
        }
      }
    }
    if (runStart > runEnd) continue;

    let allCapsWords = endingSlashPrefix ? 1 : 0;
    let nonPassageCells = endingSlashPrefix ? endingSlashPrefix.indicatorCells : 0;
    for (let k = runStart; k <= runEnd; k += 1) {
      if (tokens[k].upperCount > 0) {
        allCapsWords += 1;
        nonPassageCells += tokens[k].indicatorCells;
      }
    }
    if (allCapsWords >= 3 && nonPassageCells >= 5) {
      const start = tokens[runStart].firstUpper;
      const lastUpper = endingSlashPrefix ? endingSlashPrefix.lastUpper : tokens[runEnd].lastUpper;
      const tokenLimit = endingSlashPrefix ? endingSlashPrefix.slashIndex - 1 : tokens[runEnd].end;

      // UEB 8.6.2: place the capitals terminator after closing punctuation belonging to the passage,
      // nesting paired parentheses in reverse order of opening ("CAUTION: WET PAINT!" -> ...⠖⠠⠄,
      // "IT'S A HOAX! (APRIL FOOL!)" -> ...⠖⠐⠜⠠⠄, "(DO NOT ENTER!)" -> ⠐⠣...⠖⠠⠄⠐⠜).
      let openParensInside = 0;
      for (let p = start; p <= lastUpper; p += 1) {
        if (line[p] === "(") openParensInside += 1;
        else if (line[p] === ")" && openParensInside > 0) openParensInside -= 1;
      }
      let end = lastUpper;
      while (end < tokenLimit) {
        const nextCh = line[end + 1];
        if (nextCh === ")") {
          if (openParensInside > 0) {
            openParensInside -= 1;
            end += 1;
          } else {
            break;
          }
        } else if (nextCh === ".") {
          // Include a single full stop, but stop before an ellipsis (".." / "...").
          if (end + 2 <= tokenLimit && line[end + 2] === ".") break;
          end += 1;
        } else if (
          nextCh === "!" ||
          nextCh === "?" ||
          nextCh === "," ||
          nextCh === ";" ||
          nextCh === ":" ||
          nextCh === "'"
        ) {
          end += 1;
        } else {
          break;
        }
      }
      passages.push({ start, end });
    }
  }
  return passages;
}

function encodeGrade1Segment(cleanLine: string, cells: BrailleCell[]): void {
  if (cleanLine.length === 0) return;
  const passages = findCapitalisedPassages(cleanLine);
  let passageIndex = 0;
  let inPassage = false;
  let inNumber = false;

  for (let i = 0; i < cleanLine.length; i += 1) {
    if (passageIndex < passages.length && i === passages[passageIndex].start) {
      // UEB 8.5.1 & 8.7.1: capitalised passage indicator (dots 6, 6, 6) immediately before the first capital letter.
      // UEB 6.3.1: capital indicator also terminates numeric mode.
      cells.push(BRAILLE_CAPITAL_SIGN, BRAILLE_CAPITAL_SIGN, BRAILLE_CAPITAL_SIGN);
      inNumber = false;
      inPassage = true;
    }

    const ch = cleanLine[i];
    if (isAsciiDigit(ch)) {
      if (!inNumber) {
        cells.push(BRAILLE_NUMBER_SIGN);
        inNumber = true;
      }
      cells.push(BRAILLE_DIGITS[ch]);
    } else if (isAsciiLower(ch)) {
      if (inNumber) {
        // UEB 6.5.2: lowercase a-j immediately following a digit, period or comma in numeric mode needs dots 56.
        if (ch <= "j") cells.push(BRAILLE_LETTER_SIGN);
        inNumber = false;
      }
      cells.push(BRAILLE_LETTERS[ch]);
    } else if (isAsciiUpper(ch)) {
      if (inPassage) {
        const lower = ch.toLowerCase();
        if (inNumber) {
          // Inside a capitalised passage, no dot-6 cell precedes the letter, so A-J after a digit/./, needs dots 56 (UEB 6.5.2).
          if (lower <= "j") cells.push(BRAILLE_LETTER_SIGN);
          inNumber = false;
        }
        cells.push(BRAILLE_LETTERS[lower]);
      } else {
        let end = i + 1;
        while (end < cleanLine.length && isAsciiUpper(cleanLine[end])) end += 1;
        const runLen = end - i;
        // UEB 6.3.1 & 6.5.2: capital indicator (dot 6 or dots 6, 6) terminates numeric mode; no grade-1 indicator precedes A-J.
        inNumber = false;
        if (runLen === 1) {
          // UEB 8.3.1: single capital letter takes dot 6.
          cells.push(BRAILLE_CAPITAL_SIGN, BRAILLE_LETTERS[ch.toLowerCase()]);
        } else if (isAsciiLower(cleanLine[end])) {
          let lowEnd = end + 1;
          while (lowEnd < cleanLine.length && isAsciiLower(cleanLine[lowEnd])) lowEnd += 1;
          const lowerTail = cleanLine.slice(end, lowEnd);
          const endsLettersSeq = !isAsciiLetter(cleanLine[lowEnd]);

          if (runLen === 2) {
            if (endsLettersSeq && BRAILLE_CAP_WORD_SUFFIXES.has(lowerTail)) {
              // UEB 8.8.1: retain capitals word mode + terminator for inflected 2-letter acronyms/numerals (CDs, OKd, XIth, RVing).
              cells.push(
                BRAILLE_CAPITAL_SIGN,
                BRAILLE_CAPITAL_SIGN,
                BRAILLE_LETTERS[cleanLine[i].toLowerCase()],
                BRAILLE_LETTERS[cleanLine[i + 1].toLowerCase()],
                ...BRAILLE_CAPITALS_TERMINATOR,
              );
            } else {
              // UEB 8.8.2 & 8.8.3: a 2-capital run before lowercase in a mixed-case expression takes single capital signs (MHz, BSc, KBr, KCl, ATandT).
              cells.push(
                BRAILLE_CAPITAL_SIGN,
                BRAILLE_LETTERS[cleanLine[i].toLowerCase()],
                BRAILLE_CAPITAL_SIGN,
                BRAILLE_LETTERS[cleanLine[i + 1].toLowerCase()],
              );
            }
          } else {
            const lastCap = cleanLine[end - 1];
            const isCamelCaseNext = isAsciiUpper(cleanLine[lowEnd]) && isAsciiLower(cleanLine[lowEnd + 1]);
            const isConsonantAcronymPrefix =
              !isAsciiLetter(cleanLine[i - 1]) && !/[AEIOUY]/.test(cleanLine.slice(i, end - 1));
            const splitLastCap =
              lowerTail.length >= 2 &&
              lastCap.toLowerCase() !== lowerTail[0] &&
              !BRAILLE_CAP_WORD_SUFFIXES.has(lowerTail) &&
              (isCamelCaseNext || isConsonantAcronymPrefix);

            cells.push(BRAILLE_CAPITAL_SIGN, BRAILLE_CAPITAL_SIGN);
            if (splitLastCap) {
              // UEB 8.4.2, 8.8.1 & 8.8.2: single capital sign terminates word mode before a Title-Case subunit (TVOntario, www.BLASTSoundMachine.com).
              for (let k = i; k < end - 1; k += 1) cells.push(BRAILLE_LETTERS[cleanLine[k].toLowerCase()]);
              cells.push(BRAILLE_CAPITAL_SIGN, BRAILLE_LETTERS[lastCap.toLowerCase()]);
            } else {
              // UEB 8.4.2, 8.6.3, 8.8.1 & 8.8.2: returning to lowercase mid-word requires the capitals terminator (ABCs, WALKing, unSELFish, PRESent).
              for (let k = i; k < end; k += 1) cells.push(BRAILLE_LETTERS[cleanLine[k].toLowerCase()]);
              cells.push(...BRAILLE_CAPITALS_TERMINATOR);
            }
          }
          i = end - 1;
        } else {
          // UEB 8.4.1: sequence of 2+ capitals not followed by lowercase takes the capitalised word indicator (dots 6, 6).
          cells.push(BRAILLE_CAPITAL_SIGN, BRAILLE_CAPITAL_SIGN);
          for (let k = i; k < end; k += 1) cells.push(BRAILLE_LETTERS[cleanLine[k].toLowerCase()]);
          i = end - 1;
        }
      }
    } else if (inNumber && (ch === "." || ch === ",")) {
      // UEB 6.2.1: full stop (decimal point) and comma continue numeric mode.
      cells.push(...BRAILLE_PUNCTUATION[ch]);
    } else if (!inNumber && ch === "." && isAsciiDigit(cleanLine[i + 1]) && !isAsciiLetter(cleanLine[i - 1]) && cleanLine[i - 1] !== ".") {
      // UEB 6.2.1 / 6.7: leading decimal point before a digit starts numeric mode before dots 256.
      cells.push(BRAILLE_NUMBER_SIGN);
      inNumber = true;
      cells.push(...BRAILLE_PUNCTUATION[ch]);
    } else {
      // UEB 6.3.1: spaces, colons, hyphens, slashes, parentheses and other punctuation terminate numeric mode.
      inNumber = false;
      cells.push(...BRAILLE_PUNCTUATION[ch]);
    }

    if (inPassage && i === passages[passageIndex].end) {
      // UEB 8.5.3, 8.6.1 & 8.6.2: capitals terminator (dots 6, 3) immediately after the final capitalised letter.
      cells.push(...BRAILLE_CAPITALS_TERMINATOR);
      inPassage = false;
      passageIndex += 1;
    }
  }
}

/**
 * North American ASCII braille (BRF): the character at index n stands for the cell whose dots are the bits of n
 * (dot 1 = 1, dot 2 = 2, dot 3 = 4, dot 4 = 8, dot 5 = 16, dot 6 = 32).
 */
const ASCII_BRAILLE = " A1B'K2L@CIF/MSP\"E3H9O6R^DJG>NTQ,*5<-U8V.%[$+X!&;:4\\0Z7(_?W]#Y)=";

/** Quotes that a word processor puts in place of the typed ' and " of ASCII braille. */
const ASCII_BRAILLE_QUOTES: Readonly<Record<string, string>> = { "\u2018": "'", "\u2019": "'", "\u201C": "\"", "\u201D": "\"" };

/** The cell one character of ASCII braille stands for, or null. Lower case and `{|}~ count as their upper-case partners. */
function asciiBrailleCell(ch: string): BrailleCell | null {
  const plain = ASCII_BRAILLE_QUOTES[ch] ?? ch;
  let code = plain.charCodeAt(0);
  if (code >= 0x60 && code <= 0x7e) code -= 0x20;
  if (code < 0x20 || code > 0x5f) return null;
  const mask = ASCII_BRAILLE.indexOf(String.fromCharCode(code));
  return ([1, 2, 3, 4, 5, 6] as const).filter((dot) => mask & (1 << (dot - 1)));
}

/** Reads multi-line ASCII braille (BRF) or Unicode 6-dot braille cell by cell; other characters are reported in `skipped`. */
export function encodeAsciiBraille(text: string): BrailleEncoded {
  const skipped: string[] = [];
  // BRF files break their pages with a form feed, which starts a new line here; a closing one, and the old
  // end-of-file sign Ctrl+Z, stand for nothing.
  const lines = text
    .replace(/\r\n?/g, "\n")
    .replace(/\x1a+$/, "")
    .replace(/\n?\f$/, "")
    .replace(/\n?\f\n?/g, "\n")
    .split("\n")
    .map((rawLine) => {
      const cells: BrailleCell[] = [];
      for (const ch of rawLine) {
        // A tab has no cell of its own; it keeps the words apart as one blank cell.
        const cell = isUnicodeBraille6(ch) ? unicodeBrailleToCell(ch) : asciiBrailleCell(ch === "\t" ? " " : ch);
        if (cell) cells.push(cell);
        else if (!skipped.includes(ch)) skipped.push(ch);
      }
      return cells;
    });
  return { lines, skipped };
}

/**
 * Encodes multi-line text into Grade 1 English braille cells.
 * Direct 6-dot Unicode Braille patterns (U+2800..U+283F) are placed verbatim; 8-dot patterns (U+2840..U+28FF)
 * and other unknown characters are omitted and reported in `skipped`.
 */
export function encodeBraille(text: string): BrailleEncoded {
  const normalized = text.normalize("NFC").replace(/\r\n?/g, "\n");
  const rawLines = normalized.split("\n");
  const lines: BrailleCell[][] = [];
  const skipped: string[] = [];
  const skippedSeen = new Set<string>();

  for (const rawLine of rawLines) {
    const cells: BrailleCell[] = [];
    let cleanSegment = "";
    for (const ch of rawLine) {
      if (isUnicodeBraille6(ch)) {
        encodeGrade1Segment(cleanSegment, cells);
        cleanSegment = "";
        cells.push(unicodeBrailleToCell(ch));
      } else if (isAsciiDigit(ch) || isAsciiLetter(ch) || ch in BRAILLE_PUNCTUATION) {
        cleanSegment += ch;
      } else if (!skippedSeen.has(ch)) {
        skippedSeen.add(ch);
        skipped.push(ch);
      }
    }
    encodeGrade1Segment(cleanSegment, cells);
    lines.push(cells);
  }
  return { lines, skipped };
}

/** Sphere radius R = (r² + h²) / (2h) of a spherical cap with base radius `r` and height `h`. */
export function brailleDomeSphereRadius(baseRadius: number, height: number): number {
  return (baseRadius * baseRadius + height * height) / (2 * height);
}

/** Exact volume of one spherical cap dome: V = (π h / 6) * (3 r² + h²). */
export function brailleDomeVolume(baseRadius: number, height: number): number {
  return (Math.PI * height / 6) * (3 * baseRadius * baseRadius + height * height);
}

export type BrailleDotPoint = { x: number; z: number };

export type BrailleLayout = {
  settings: BrailleSettings;
  encoded: BrailleEncoded;
  dots: BrailleDotPoint[];
  /** Base radius r = dotDiameter / 2. */
  dotBaseRadius: number;
  /** Maximum horizontal radius of a dome (equals dotBaseRadius when h <= r, or sphereRadius when h > r). */
  dotOuterRadius: number;
  /** Sphere radius R = (r² + h²) / (2h). */
  sphereRadius: number;
  /** Cell grid width without plate margin. */
  gridWidth: number;
  /** Cell grid depth without plate margin. */
  gridDepth: number;
  /** Total bounding-box width along X (mm). */
  width: number;
  /** Total bounding-box depth along Z (mm). */
  depth: number;
  /** Total bounding-box height along Y (mm). */
  height: number;
  /** Elevation of the dot bases (plateThickness when plate is on, 0 when off). */
  baseY: number;
  /** Total number of cells across all lines. */
  cellCount: number;
  /** True when two neighbouring domes touch or overlap horizontally. */
  dotsOverlap: boolean;
};

export function brailleLayout(fields?: BrailleFields | null): BrailleLayout {
  const settings = brailleSettings(fields);
  let encoded: BrailleEncoded;
  if (settings.brailleGrade === "grade2") {
    const live = translateGrade2SyncIfLoaded(settings.brailleText);
    if (settings.brailleCells !== undefined) {
      encoded = {
        lines: parseBrailleCells(settings.brailleCells),
        skipped: live?.skipped ?? [],
      };
    } else if (live) {
      encoded = {
        lines: parseBrailleCells(live.cells),
        skipped: live.skipped,
      };
    } else {
      encoded = encodeBraille(settings.brailleText);
    }
  } else if (settings.brailleGrade === "ascii") {
    encoded = encodeAsciiBraille(settings.brailleText);
  } else {
    encoded = encodeBraille(settings.brailleText);
  }
  const dotBaseRadius = settings.brailleDotDiameter / 2;
  const h = settings.brailleDotHeight;
  const sphereRadius = brailleDomeSphereRadius(dotBaseRadius, h);
  const dotOuterRadius = h > dotBaseRadius ? sphereRadius : dotBaseRadius;

  const rawDots: Array<{ u: number; v: number }> = [];
  let cellCount = 0;
  let maxCells = 1;
  for (let lineIndex = 0; lineIndex < encoded.lines.length; lineIndex += 1) {
    const cells = encoded.lines[lineIndex];
    cellCount += cells.length;
    if (cells.length > maxCells) maxCells = cells.length;
    for (let cellIndex = 0; cellIndex < cells.length; cellIndex += 1) {
      const cell = cells[cellIndex];
      for (const dot of cell) {
        const col = dot <= 3 ? 0 : 1;
        const row = (dot - 1) % 3;
        rawDots.push({
          u: cellIndex * settings.brailleCellSpacing + col * settings.brailleDotSpacing,
          v: lineIndex * settings.brailleLineSpacing + row * settings.brailleDotSpacing,
        });
      }
    }
  }

  const lineCount = Math.max(1, encoded.lines.length);
  const gridSpanU = (maxCells - 1) * settings.brailleCellSpacing + settings.brailleDotSpacing;
  const gridSpanV = (lineCount - 1) * settings.brailleLineSpacing + 2 * settings.brailleDotSpacing;
  const gridWidth = round3(gridSpanU + 2 * dotOuterRadius);
  const gridDepth = round3(gridSpanV + 2 * dotOuterRadius);

  let width: number;
  let depth: number;
  let height: number;
  let baseY: number;
  let shiftU: number;
  let shiftV: number;

  if (settings.braillePlate) {
    const autoWidth = round3(gridWidth + 2 * settings.brailleMargin);
    const autoDepth = round3(gridDepth + 2 * settings.brailleMargin);
    width = settings.braillePlateWidth !== undefined ? round3(Math.max(gridWidth, settings.braillePlateWidth)) : autoWidth;
    depth = settings.braillePlateDepth !== undefined ? round3(Math.max(gridDepth, settings.braillePlateDepth)) : autoDepth;
    height = round3(settings.braillePlateThickness + (rawDots.length > 0 ? h : 0));
    baseY = settings.braillePlateThickness;
    shiftU = gridSpanU / 2;
    shiftV = gridSpanV / 2;
  } else {
    height = round3(h);
    baseY = 0;
    if (rawDots.length > 0) {
      let minU = Infinity;
      let maxU = -Infinity;
      let minV = Infinity;
      let maxV = -Infinity;
      for (const d of rawDots) {
        if (d.u < minU) minU = d.u;
        if (d.u > maxU) maxU = d.u;
        if (d.v < minV) minV = d.v;
        if (d.v > maxV) maxV = d.v;
      }
      width = round3(maxU - minU + 2 * dotOuterRadius);
      depth = round3(maxV - minV + 2 * dotOuterRadius);
      shiftU = (minU + maxU) / 2;
      shiftV = (minV + maxV) / 2;
    } else {
      width = gridWidth;
      depth = gridDepth;
      shiftU = gridSpanU / 2;
      shiftV = gridSpanV / 2;
    }
  }

  const dots: BrailleDotPoint[] = rawDots.map((d) => ({
    x: round6(d.u - shiftU),
    z: round6(d.v - shiftV),
  }));

  // Check if any two domes could touch or overlap (minimum horizontal separation vs 2 * dotOuterRadius).
  const minClear = 2 * dotOuterRadius + 1e-3;
  const dotsOverlap =
    settings.brailleDotSpacing <= minClear ||
    (maxCells > 1 && settings.brailleCellSpacing - settings.brailleDotSpacing <= minClear) ||
    (lineCount > 1 && settings.brailleLineSpacing - 2 * settings.brailleDotSpacing <= minClear);

  return {
    settings,
    encoded,
    dots,
    dotBaseRadius,
    dotOuterRadius,
    sphereRadius,
    gridWidth,
    gridDepth,
    width,
    depth,
    height,
    baseY,
    cellCount,
    dotsOverlap,
  };
}

export function brailleNaturalSize(fields?: BrailleFields | null): { width: number; depth: number; height: number } {
  const layout = brailleLayout(fields);
  return { width: layout.width, depth: layout.depth, height: layout.height };
}

/** ISO 17049 keys whose current value lies outside the standard range (for quiet inspector hints). */
export function brailleIsoOutOfRangeKeys(fields?: BrailleFields | null): BrailleIsoKey[] {
  const s = brailleSettings(fields);
  const eps = 1e-6;
  return BRAILLE_ISO_KEYS.filter((key) => s[key] < BRAILLE_ISO_RANGES[key].min - eps || s[key] > BRAILLE_ISO_RANGES[key].max + eps);
}

/** Whether all five ISO 17049 dot/spacing values match the ISO defaults. */
export function brailleIsIsoDefault(fields?: BrailleFields | null): boolean {
  const s = brailleSettings(fields);
  return BRAILLE_ISO_KEYS.every((key) => Math.abs(s[key] - BRAILLE_ISO_DEFAULTS[key]) <= 1e-6);
}
