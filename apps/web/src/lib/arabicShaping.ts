/**
 * Arabic and Hebrew in the text shape (#294).
 *
 * The typeface format draws one glyph per character, left to right. Arabic reads right to left,
 * and its letters change shape with their neighbours: ع at the start of عربي is not the ع that
 * stands alone. A font carries those shapes as separate glyphs, and the Unicode block "Arabic
 * Presentation Forms" (U+FB50–U+FEFF) gives each of them a character of its own. `shapeText`
 * turns a text into the string of characters that draws it: every letter replaced by the form
 * its place asks for, lam + alef by their ligature, and the whole put into the order the
 * letters stand in from left to right. The typeface then draws it as it draws any text.
 *
 * The forms come from the font: fonts list them in their character map, or `customFonts.ts`
 * reads them from the font's shaping rules (GSUB init/medi/fina) when it converts the file.
 * A form the font lacks falls back to the plain letter.
 */

/** [isolated, final, initial, medial] presentation forms of a letter; an initial or medial of 0 means the letter joins there but has no form of its own. */
type Forms = readonly [number, number] | readonly [number, number, number, number];

const DUAL = 4;

/** The letters that join to their neighbours, with their presentation forms (Unicode's ArabicShaping, joining types D and R). */
const FORMS: Record<string, Forms> = {
  "آ": [0xfe81, 0xfe82],
  "أ": [0xfe83, 0xfe84],
  "ؤ": [0xfe85, 0xfe86],
  "إ": [0xfe87, 0xfe88],
  "ئ": [0xfe89, 0xfe8a, 0xfe8b, 0xfe8c],
  "ا": [0xfe8d, 0xfe8e],
  "ب": [0xfe8f, 0xfe90, 0xfe91, 0xfe92],
  "ة": [0xfe93, 0xfe94],
  "ت": [0xfe95, 0xfe96, 0xfe97, 0xfe98],
  "ث": [0xfe99, 0xfe9a, 0xfe9b, 0xfe9c],
  "ج": [0xfe9d, 0xfe9e, 0xfe9f, 0xfea0],
  "ح": [0xfea1, 0xfea2, 0xfea3, 0xfea4],
  "خ": [0xfea5, 0xfea6, 0xfea7, 0xfea8],
  "د": [0xfea9, 0xfeaa],
  "ذ": [0xfeab, 0xfeac],
  "ر": [0xfead, 0xfeae],
  "ز": [0xfeaf, 0xfeb0],
  "س": [0xfeb1, 0xfeb2, 0xfeb3, 0xfeb4],
  "ش": [0xfeb5, 0xfeb6, 0xfeb7, 0xfeb8],
  "ص": [0xfeb9, 0xfeba, 0xfebb, 0xfebc],
  "ض": [0xfebd, 0xfebe, 0xfebf, 0xfec0],
  "ط": [0xfec1, 0xfec2, 0xfec3, 0xfec4],
  "ظ": [0xfec5, 0xfec6, 0xfec7, 0xfec8],
  "ع": [0xfec9, 0xfeca, 0xfecb, 0xfecc],
  "غ": [0xfecd, 0xfece, 0xfecf, 0xfed0],
  "ـ": [0x0640, 0x0640, 0x0640, 0x0640],
  "ف": [0xfed1, 0xfed2, 0xfed3, 0xfed4],
  "ق": [0xfed5, 0xfed6, 0xfed7, 0xfed8],
  "ك": [0xfed9, 0xfeda, 0xfedb, 0xfedc],
  "ل": [0xfedd, 0xfede, 0xfedf, 0xfee0],
  "م": [0xfee1, 0xfee2, 0xfee3, 0xfee4],
  "ن": [0xfee5, 0xfee6, 0xfee7, 0xfee8],
  "ه": [0xfee9, 0xfeea, 0xfeeb, 0xfeec],
  "و": [0xfeed, 0xfeee],
  "ى": [0xfeef, 0xfef0, 0xfbe8, 0xfbe9],
  "ي": [0xfef1, 0xfef2, 0xfef3, 0xfef4],
  "ٱ": [0xfb50, 0xfb51],
  "ٹ": [0xfb66, 0xfb67, 0xfb68, 0xfb69],
  "پ": [0xfb56, 0xfb57, 0xfb58, 0xfb59],
  "چ": [0xfb7a, 0xfb7b, 0xfb7c, 0xfb7d],
  "ڈ": [0xfb88, 0xfb89],
  "ڑ": [0xfb8c, 0xfb8d],
  "ژ": [0xfb8a, 0xfb8b],
  "ک": [0xfb8e, 0xfb8f, 0xfb90, 0xfb91],
  "گ": [0xfb92, 0xfb93, 0xfb94, 0xfb95],
  "ں": [0xfb9e, 0xfb9f, 0, 0],
  "ھ": [0xfbaa, 0xfbab, 0xfbac, 0xfbad],
  "ہ": [0xfba6, 0xfba7, 0xfba8, 0xfba9],
  "ی": [0xfbfc, 0xfbfd, 0xfbfe, 0xfbff],
  "ے": [0xfbae, 0xfbaf],
};

/** Lam followed by an alef: the ligature's [isolated, final] forms. */
const LAM_ALEF: Record<string, readonly [number, number]> = {
  "آ": [0xfef5, 0xfef6],
  "أ": [0xfef7, 0xfef8],
  "إ": [0xfef9, 0xfefa],
  "ا": [0xfefb, 0xfefc],
};
const LAM = "ل";
const ZERO_WIDTH_JOINER = "‍";
const ZERO_WIDTH_NON_JOINER = "‌";

/** Scripts written right to left: Hebrew, Arabic and its extensions, Syriac, Thaana, and the presentation forms. */
const RTL = /[\u0590-\u05ff\u0600-\u06ff\u0700-\u074f\u0750-\u077f\u0780-\u07bf\u08a0-\u08ff\ufb1d-\ufdff\ufe70-\ufefc\u200f]/u;
const MARK = /^[\p{Mn}\p{Me}]$/u;
/** Invisible marks that only steer joining or the order of a line: they are not drawn. */
const DIRECTION_MARK = /[\u061c\u200c-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g;
const FORMAT_NO_MARK_ATTACH = /[\u200c\u200d\u202a-\u202e\u2066-\u2069\ufeff]/;
const LETTER_OR_DIGIT = /^[\p{L}\p{Nd}\p{Nl}]$/u;
const REGIONAL_INDICATOR = /^[\u{1f1e6}-\u{1f1ff}]$/u;
const MIRRORED: Record<string, string> = { "(": ")", ")": "(", "[": "]", "]": "[", "{": "}", "}": "{", "<": ">", ">": "<", "«": "»", "»": "«" };
/** Paired brackets of UAX #9 rule N0 (BD16): opening -> closing partner. */
const BRACKET_OPEN: Record<string, string> = { "(": ")", "[": "]", "{": "}" };
const BRACKET_CLOSE = new Set([")", "]", "}"]);

/** The presentation forms a letter can take, for the font conversion: [isolated, final, initial, medial] codes, 0 for none. */
export function arabicLetterForms(): ReadonlyArray<{ letter: string; forms: readonly number[] }> {
  return Object.entries(FORMS)
    .filter(([letter]) => letter !== "ـ")
    .map(([letter, forms]) => ({ letter, forms: [forms[0], forms[1], forms[2] ?? 0, forms[3] ?? 0] }));
}

/** The lam-alef ligatures, for the font conversion: the alef and the [isolated, final] codes. */
export function lamAlefLigatures(): ReadonlyArray<{ alef: string; forms: readonly [number, number] }> {
  return Object.entries(LAM_ALEF).map(([alef, forms]) => ({ alef, forms }));
}

/** Whether a text holds anything written right to left - only then is it shaped. */
export function textNeedsShaping(text: string) {
  return RTL.test(text);
}

/**
 * What a character is to the order of a line, by the classes of the Unicode Bidirectional Algorithm (UAX #9).
 */
type Bidi = "L" | "R" | "AL" | "EN" | "AN" | "ES" | "ET" | "CS" | "NSM" | "BN" | "S" | "WS" | "ON";

const ARABIC_NUMBER = /[\u0600-\u0605\u0660-\u0669\u066b\u066c\u06dd\u0890\u0891\u08e2]/;
// Superscripts and vulgar fractions stay EN so mixed numbers like "1½" keep their order as in 1.214.0.
const EUROPEAN_NUMBER = /[0-9\u06f0-\u06f9\u00b2\u00b3\u00b9\u00bc-\u00be\u2070\u2074-\u2079\u2080-\u2089\u2150-\u215f\u2189\u2488-\u249b\uff10-\uff19]/;
const EUROPEAN_SEPARATOR = /[+\-\u2212\u207a\u207b\u208a\u208b\ufe62\ufe63\uff0b\uff0d]/;
const NUMBER_TERMINATOR = /[#$%\u00a2-\u00a5\u00b0\u00b1\u058f\u0609\u060a\u066a\u09f2\u09f3\u0af1\u0bf9\u0e3f\u17db\u2030-\u2034\u20a0-\u20cf\u212e\u2213\ufe5f\ufe69\ufe6a\uff03-\uff05\uffe0\uffe1\uffe5\uffe6]/;
const COMMON_SEPARATOR = /[.,:/\u00a0\u060c\u202f\u2044\ufe50\ufe52\ufe55\uff0c\uff0e\uff0f\uff1a]/;
const ARABIC_NEUTRAL = /[\u0606\u0607\u060e\u060f\u06de\u06e9\ufd3e\ufd3f]/;
const ARABIC_LETTER = /[\u0600-\u07bf\u0860-\u08ff\ufb50-\ufdff\ufe70-\ufefc]/;
const WHITESPACE = /^[ \u1680\u2000-\u200a\u205f\u3000]$/;

function bidiClass(char: string): Bidi {
  if (char === "\u200e") return "L";
  if (char === "\u200f") return "R";
  if (char === "\u061c") return "AL";
  if (FORMAT_NO_MARK_ATTACH.test(char)) return "BN";
  if (char === "\t") return "S";
  if (MARK.test(char)) return "NSM";
  if (ARABIC_NUMBER.test(char)) return "AN";
  if (EUROPEAN_NUMBER.test(char)) return "EN";
  if (EUROPEAN_SEPARATOR.test(char)) return "ES";
  if (NUMBER_TERMINATOR.test(char)) return "ET";
  if (COMMON_SEPARATOR.test(char)) return "CS";
  if (ARABIC_NEUTRAL.test(char)) return "ON";
  if (ARABIC_LETTER.test(char)) return "AL";
  if (RTL.test(char)) return "R";
  if (WHITESPACE.test(char)) return "WS";
  return LETTER_OR_DIGIT.test(char) || REGIONAL_INDICATOR.test(char) ? "L" : "ON";
}

/**
 * The resolved level of each character of one line, by the Unicode Bidirectional Algorithm (UAX #9: P2–P3,
 * W1–W7, N0–N2, I1–I2, L1). Even levels read left to right, odd levels right to left.
 */
function bidiLevels(classes: readonly Bidi[], chars: readonly string[]): number[] {
  const count = classes.length;
  const first = classes.find((type) => type === "L" || type === "R" || type === "AL");
  const base = first === "R" || first === "AL" ? 1 : 0;
  const levels = new Array<number>(count).fill(base);
  const types: Bidi[] = [...classes];
  const seq: number[] = [];
  for (let index = 0; index < count; index += 1) {
    if (classes[index] !== "BN") seq.push(index);
  }
  const len = seq.length;
  if (len > 0) {
    const embed: "L" | "R" = base === 1 ? "R" : "L";
    const opposite: "L" | "R" = embed === "R" ? "L" : "R";
    const strongForNeutral = (type: Bidi): "L" | "R" | null => (type === "L" ? "L" : type === "R" || type === "EN" || type === "AN" ? "R" : null);

    // W1: non-spacing marks take the type of the preceding character.
    for (let k = 0; k < len; k += 1) {
      const idx = seq[k];
      if (types[idx] !== "NSM") continue;
      types[idx] = k === 0 ? embed : types[seq[k - 1]];
    }
    // W2: a digit after an Arabic letter counts as an Arabic one.
    let strong: Bidi = embed;
    for (let k = 0; k < len; k += 1) {
      const idx = seq[k];
      if (types[idx] === "L" || types[idx] === "R" || types[idx] === "AL") strong = types[idx];
      else if (types[idx] === "EN" && strong === "AL") types[idx] = "AN";
    }
    // W3: AL becomes R.
    for (let k = 0; k < len; k += 1) {
      if (types[seq[k]] === "AL") types[seq[k]] = "R";
    }
    // W4: one separator between two numbers of a kind belongs to them.
    for (let k = 1; k + 1 < len; k += 1) {
      const before = types[seq[k - 1]];
      const type = types[seq[k]];
      const after = types[seq[k + 1]];
      if (before !== after) continue;
      if ((before === "EN" && (type === "ES" || type === "CS")) || (before === "AN" && type === "CS")) types[seq[k]] = before;
    }
    // W5: percent and currency signs beside a European number belong to it.
    for (let k = 0; k < len; k += 1) {
      if (types[seq[k]] !== "ET") continue;
      let end = k;
      while (end < len && types[seq[end]] === "ET") end += 1;
      if ((k > 0 && types[seq[k - 1]] === "EN") || (end < len && types[seq[end]] === "EN")) {
        for (let j = k; j < end; j += 1) types[seq[j]] = "EN";
      }
      k = end - 1;
    }
    // W6: remaining separators and terminators become neutral.
    for (let k = 0; k < len; k += 1) {
      const t = types[seq[k]];
      if (t === "ES" || t === "ET" || t === "CS") types[seq[k]] = "ON";
    }
    // W7: a European number after a left-to-right letter is part of that text.
    strong = embed;
    for (let k = 0; k < len; k += 1) {
      const idx = seq[k];
      if (types[idx] === "L" || types[idx] === "R") strong = types[idx];
      else if (types[idx] === "EN" && strong === "L") types[idx] = "L";
    }
    // N0 (BD16): matched bracket pairs take the direction of what they hold (or their context).
    const openStack: Array<{ pos: number; close: string }> = [];
    const pairs: Array<[number, number]> = [];
    for (let k = 0; k < len; k += 1) {
      const idx = seq[k];
      if (types[idx] !== "ON") continue;
      const ch = chars[idx];
      const partner = BRACKET_OPEN[ch];
      if (partner) {
        if (openStack.length >= 63) break;
        openStack.push({ pos: k, close: partner });
      } else if (BRACKET_CLOSE.has(ch)) {
        for (let s = openStack.length - 1; s >= 0; s -= 1) {
          if (openStack[s].close === ch) {
            pairs.push([openStack[s].pos, k]);
            openStack.length = s;
            break;
          }
        }
      }
    }
    pairs.sort((a, b) => a[0] - b[0]);
    for (const [openPos, closePos] of pairs) {
      let hasEmbed = false;
      let hasOpposite = false;
      for (let k = openPos + 1; k < closePos; k += 1) {
        const s = strongForNeutral(types[seq[k]]);
        if (s === embed) {
          hasEmbed = true;
          break;
        }
        if (s === opposite) hasOpposite = true;
      }
      let resolved: "L" | "R" | null = null;
      if (hasEmbed) {
        resolved = embed;
      } else if (hasOpposite) {
        let context: "L" | "R" = embed;
        for (let k = openPos - 1; k >= 0; k -= 1) {
          const s = strongForNeutral(types[seq[k]]);
          if (s) {
            context = s;
            break;
          }
        }
        resolved = context;
      }
      if (resolved) {
        types[seq[openPos]] = resolved;
        types[seq[closePos]] = resolved;
        for (const pos of [openPos, closePos]) {
          for (let k = pos + 1; k < len && classes[seq[k]] === "NSM"; k += 1) types[seq[k]] = resolved;
        }
      }
    }
    // N1, N2: neutrals between two stretches of one direction take it, else the paragraph direction.
    for (let k = 0; k < len; k += 1) {
      const t = types[seq[k]];
      if (t !== "S" && t !== "WS" && t !== "ON") continue;
      let end = k;
      while (end < len && (types[seq[end]] === "S" || types[seq[end]] === "WS" || types[seq[end]] === "ON")) end += 1;
      const before = k > 0 ? strongForNeutral(types[seq[k - 1]]) : embed;
      const after = end < len ? strongForNeutral(types[seq[end]]) : embed;
      const resolved = before === after && before ? before : embed;
      for (let j = k; j < end; j += 1) types[seq[j]] = resolved;
      k = end - 1;
    }
    // I1, I2: implicit levels.
    for (let k = 0; k < len; k += 1) {
      const idx = seq[k];
      const t = types[idx];
      if (base === 0) {
        levels[idx] = t === "R" ? 1 : t === "EN" || t === "AN" ? 2 : 0;
      } else {
        levels[idx] = t === "L" || t === "EN" || t === "AN" ? 2 : 1;
      }
    }
  }

  // L1: trailing whitespace and segment separators reset to the line's base level.
  for (let index = count - 1; index >= 0 && (classes[index] === "WS" || classes[index] === "BN"); index -= 1) levels[index] = base;
  for (let index = 0; index < count; index += 1) {
    if (classes[index] !== "S") continue;
    levels[index] = base;
    for (let back = index - 1; back >= 0 && (classes[back] === "WS" || classes[back] === "BN"); back -= 1) levels[back] = base;
  }
  return levels;
}

/** Whether a letter joins to the one after it (dual-joining), judged by the letter alone. */
function joinsNext(char: string) {
  return char === ZERO_WIDTH_JOINER || FORMS[char]?.length === DUAL;
}

/** Whether a letter joins to the one before it (dual- or right-joining). */
function joinsPrevious(char: string) {
  return char === ZERO_WIDTH_JOINER || char in FORMS;
}

/**
 * The characters that draw `text` in a typeface that knows the presentation forms: each Arabic
 * letter in the form its neighbours give it, lam + alef as one ligature, every stretch of
 * right-to-left text turned round so the first letter stands on the right. `hasGlyph` says
 * which characters the typeface draws; a form it lacks stays the plain letter, so a font
 * without Arabic shapes still shows the letters in the right order. Text without right-to-left
 * characters comes back unchanged (apart from invisible direction/joining controls).
 */
export function shapeText(text: string, hasGlyph: (char: string) => boolean = () => true): string {
  if (!textNeedsShaping(text)) return text.replace(DIRECTION_MARK, "");
  if (text.includes("\n")) {
    return text.split(/(\r?\n)/).map((part, index) => (index % 2 === 1 ? part : shapeText(part, hasGlyph))).join("");
  }
  // Letters with their marks: a mark follows its letter and is skipped when looking for neighbours.
  // Marks never attach to invisible joining or explicit bidi format controls, which are dropped later.
  const letters: string[] = [];
  const marksAfter: string[][] = [];
  Array.from(text).forEach((char) => {
    if (MARK.test(char) && letters.length) {
      let target = letters.length - 1;
      while (target > 0 && (letters[target] === ZERO_WIDTH_JOINER || letters[target] === ZERO_WIDTH_NON_JOINER)) target -= 1;
      if (!FORMAT_NO_MARK_ATTACH.test(letters[target])) {
        marksAfter[target].push(char);
        return;
      }
    }
    letters.push(char);
    marksAfter.push([]);
  });

  // Contextual forms, in logical order.
  const shaped: Array<{ char: string; marks: string[]; bidi: Bidi }> = [];
  for (let index = 0; index < letters.length; index += 1) {
    const char = letters[index];
    if (char === ZERO_WIDTH_JOINER || char === ZERO_WIDTH_NON_JOINER) continue;
    const forms = FORMS[char];
    const bidi = bidiClass(char);
    if (!forms) {
      shaped.push({ char, marks: marksAfter[index], bidi });
      continue;
    }
    const previous = index > 0 ? letters[index - 1] : "";
    const next = index + 1 < letters.length ? letters[index + 1] : "";
    const joinedBefore = previous !== "" && joinsNext(previous);
    const joinedAfter = forms.length === DUAL && next !== "" && joinsPrevious(next);
    if (char === LAM && next in LAM_ALEF) {
      const ligature = String.fromCodePoint(LAM_ALEF[next][joinedBefore ? 1 : 0]);
      if (hasGlyph(ligature)) {
        shaped.push({ char: ligature, marks: [...marksAfter[index], ...marksAfter[index + 1]], bidi });
        index += 1;
        continue;
      }
    }
    const code = joinedBefore && joinedAfter ? forms[3] : joinedBefore ? forms[1] : joinedAfter ? forms[2] : forms[0];
    const form = code ? String.fromCodePoint(code) : char;
    shaped.push({ char: hasGlyph(form) ? form : char, marks: marksAfter[index], bidi });
  }

  // L2: from the highest level down to the lowest odd level, every stretch at that level or above is turned round.
  const classes = shaped.map((entry) => entry.bidi);
  const levels = bidiLevels(classes, shaped.map((entry) => entry.char));
  const order = shaped.map((_, index) => index).filter((index) => classes[index] !== "BN");
  let maxLevel = 0;
  let minOdd = Infinity;
  for (const index of order) {
    const level = levels[index];
    if (level > maxLevel) maxLevel = level;
    if (level % 2 === 1 && level < minOdd) minOdd = level;
  }
  for (let level = maxLevel; level >= minOdd; level -= 1) {
    for (let from = 0; from < order.length; from += 1) {
      if (levels[order[from]] < level) continue;
      let to = from;
      while (to < order.length && levels[order[to]] >= level) to += 1;
      for (let left = from, right = to - 1; left < right; left += 1, right -= 1) [order[left], order[right]] = [order[right], order[left]];
      from = to;
    }
  }
  return order.map((index) => {
    const { char, marks } = shaped[index];
    return (levels[index] % 2 === 1 ? MIRRORED[char] ?? char : char) + marks.join("");
  }).join("").replace(DIRECTION_MARK, "");
}
