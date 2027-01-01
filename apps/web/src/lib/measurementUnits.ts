import { numberLocale, t, type MessageKey } from "@/lib/i18n";
import type { MeasurementAccuracy, WorkplaneWorkspaceSettings } from "@/types/layerling";

const MILLIMETERS_PER_INCH = 25.4;
const MILLIMETERS_PER_FOOT = 304.8;
const MILLIMETERS_PER_STUD = 8;

type WorkspaceScaleOption = {
  label: string;
  displayLabel: string;
  millimetersPerDisplayUnit: number;
};

const METRIC_SCALE_OPTIONS: WorkspaceScaleOption[] = [
  { label: "1:1 (millimeters)", displayLabel: "mm", millimetersPerDisplayUnit: 1 },
  { label: "1:10 (centimeters)", displayLabel: "cm", millimetersPerDisplayUnit: 10 },
  { label: "1:1000 (meters)", displayLabel: "m", millimetersPerDisplayUnit: 1000 },
];

const IMPERIAL_SCALE_OPTIONS: WorkspaceScaleOption[] = [
  { label: "1:1 (inches)", displayLabel: "in", millimetersPerDisplayUnit: MILLIMETERS_PER_INCH },
  { label: "1:1 (feet)", displayLabel: "ft", millimetersPerDisplayUnit: MILLIMETERS_PER_FOOT },
];

const BRICK_SCALE_OPTIONS: WorkspaceScaleOption[] = [
  { label: "1:1 (studs)", displayLabel: "stud", millimetersPerDisplayUnit: MILLIMETERS_PER_STUD },
];

export const WORKSPACE_UNIT_OPTIONS = ["Metric (Default)", "Imperial", "Bricks"] as const;

export type LengthDisplayUnit = {
  label: string;
  millimetersPerUnit: number;
};

function scaleEntriesForUnits(units: string) {
  if (units === "Imperial") return IMPERIAL_SCALE_OPTIONS;
  if (units === "Bricks") return BRICK_SCALE_OPTIONS;
  return METRIC_SCALE_OPTIONS;
}

export function scaleOptionsForUnits(units: string) {
  return scaleEntriesForUnits(units).map((option) => option.label);
}

export function normalizeScaleForUnits(units: string, scale: string) {
  const options = scaleEntriesForUnits(units);
  const normalizedScale = units !== "Imperial" && units !== "Bricks" && scale === "1:100 (meters)" ? "1:1000 (meters)" : scale;
  return options.some((option) => option.label === normalizedScale) ? normalizedScale : options[0].label;
}

function scaleEntryForWorkspace(workspace: Pick<WorkplaneWorkspaceSettings, "units" | "scale">) {
  const options = scaleEntriesForUnits(workspace.units);
  const normalizedScale = normalizeScaleForUnits(workspace.units, workspace.scale);
  return options.find((option) => option.label === normalizedScale) ?? options[0];
}

export function lengthDisplayUnit(workspace: Pick<WorkplaneWorkspaceSettings, "units" | "scale">): LengthDisplayUnit {
  const scale = scaleEntryForWorkspace(workspace);
  return { label: scale.displayLabel, millimetersPerUnit: scale.millimetersPerDisplayUnit };
}

export function millimetersToDisplay(value: number, workspace: Pick<WorkplaneWorkspaceSettings, "units" | "scale">) {
  return value / lengthDisplayUnit(workspace).millimetersPerUnit;
}

export function displayToMillimeters(value: number, workspace: Pick<WorkplaneWorkspaceSettings, "units" | "scale">) {
  return value * lengthDisplayUnit(workspace).millimetersPerUnit;
}

export function displayStepFromMillimeters(step: number, workspace: Pick<WorkplaneWorkspaceSettings, "units" | "scale">) {
  return step / lengthDisplayUnit(workspace).millimetersPerUnit;
}

const VULGAR_FRACTIONS: Record<string, number> = { "½": 1 / 2, "¼": 1 / 4, "¾": 3 / 4, "⅛": 1 / 8, "⅜": 3 / 8, "⅝": 5 / 8, "⅞": 7 / 8 };
const VULGAR_BY_EIGHTHS: Record<number, string> = { 1: "⅛", 2: "¼", 3: "⅜", 4: "½", 5: "⅝", 6: "¾", 7: "⅞" };

const BIDI_MARKS = /[\u200E\u200F\u061C\u202A-\u202E\u2066-\u2069]/g;
const MINUS_SIGNS = /[\u2212\u2013\u2014\u2010\u2011\uFE63\uFF0D]/g;
/** A minus sign or dash after a number takes away: only a hyphen joins a whole number and its inch fraction ("1-5/8"). */
const MINUS_BETWEEN = /([\d)%\u00bd\u00bc\u00be\u215b-\u215e])\s*[\u2212\u2013\u2014\uFE63\uFF0D]\s*/g;

/**
 * Brings digits, signs and separators from Arabic, Persian and full-width keyboards onto ASCII,
 * and drops invisible directional marks copied alongside right-to-left numbers.
 */
function normalizeNumericChars(text: string) {
  return text
    .replace(BIDI_MARKS, "")
    .replace(/[\u0660-\u0669]/g, (digit) => String(digit.charCodeAt(0) - 0x0660))
    .replace(/[\u06F0-\u06F9]/g, (digit) => String(digit.charCodeAt(0) - 0x06f0))
    .replace(/[\uFF10-\uFF19]/g, (digit) => String(digit.charCodeAt(0) - 0xff10))
    .replace(/\u066B/g, ".")
    .replace(/\u066C/g, "")
    .replace(/\u066A/g, "%")
    .replace(/\uFF0E/g, ".")
    .replace(/\uFF0C/g, ",")
    .replace(/\uFF0B/g, "+")
    .replace(/\uFF0A/g, "*")
    .replace(/[\uFF0F\u2044]/g, "/")
    .replace(/\uFF08/g, "(")
    .replace(/\uFF09/g, ")")
    .replace(/\uFF05/g, "%")
    .replace(MINUS_BETWEEN, "$1 - ")
    .replace(MINUS_SIGNS, "-");
}

/** Normalizes decimal and thousands separators in one numeric token while keeping a single comma as decimal. */
function normalizeNumberToken(token: string) {
  const commaIndex = token.lastIndexOf(",");
  const dotIndex = token.lastIndexOf(".");
  if (commaIndex >= 0 && dotIndex >= 0) {
    return commaIndex > dotIndex
      ? token.replace(/\./g, "").replace(",", ".")
      : token.replace(/,/g, "");
  }
  if (commaIndex >= 0) {
    if (/^[+-]?\d{1,3}(?:,\d{3}){2,}$/.test(token)) return token.replace(/,/g, "");
    return token.replace(",", ".");
  }
  if (dotIndex >= 0 && /^[+-]?\d{1,3}(?:\.\d{3}){2,}$/.test(token)) {
    return token.replace(/\./g, "");
  }
  return token;
}

/**
 * Reads an inch fraction as typed or as the labels print it: "5/8", "1 5/8",
 * "1-5/8", "1⅝". Returns null for anything else so decimals take their usual path.
 */
function parseFractionInput(value: string) {
  const text = normalizeNumericChars(value).trim().replace(/[\u00a0\u202f\u2009]/g, " ");
  // A whole number and its fraction are joined by spaces or by one hyphen standing alone ("1-5/8"), and the hyphen
  // only before a proper inch fraction: "2 - 5/8", "20-6/2" and "100 - 10/2" are differences (Antigravity round 33).
  const vulgar = /^([+-]?)(?:(\d+)(\s*|-))?([½¼¾⅛⅜⅝⅞])$/.exec(text);
  if (vulgar) return (vulgar[1] === "-" ? -1 : 1) * (Number(vulgar[2] ?? 0) + VULGAR_FRACTIONS[vulgar[4]]);
  const plain = /^([+-]?)(?:(\d+)(\s+|-))?(\d+)\/(\d+)$/.exec(text);
  if (!plain || Number(plain[5]) === 0) return null;
  const [numerator, denominator] = [Number(plain[4]), Number(plain[5])];
  if (plain[3] === "-" && !(numerator > 0 && numerator < denominator && [2, 4, 8, 16, 32, 64].includes(denominator))) return null;
  return (plain[1] === "-" ? -1 : 1) * (Number(plain[2] ?? 0) + numerator / denominator);
}

/**
 * Inches as a mixed number the way andere Programme prints them: 1.625 becomes "1⅝",
 * 0.1875 "3/16". The value is rounded to the nearest 1/64 in, so this is a
 * display format; typed decimals keep their exact value underneath.
 */
export function formatFractionalInches(inches: number) {
  const sixtyFourths = Math.round(Math.abs(inches) * 64);
  const sign = inches < 0 && sixtyFourths > 0 ? "-" : "";
  const whole = Math.floor(sixtyFourths / 64);
  let numerator = sixtyFourths % 64;
  if (numerator === 0) return `${sign}${whole}`;
  let denominator = 64;
  while (numerator % 2 === 0) {
    numerator /= 2;
    denominator /= 2;
  }
  if (denominator === 8 || denominator === 4 || denominator === 2) {
    return `${sign}${whole || ""}${VULGAR_BY_EIGHTHS[(numerator * 8) / denominator]}`;
  }
  return `${sign}${whole ? `${whole} ` : ""}${numerator}/${denominator}`;
}

/**
 * A little arithmetic in a measure field (#180): `15*3`, `120-2*4`, `(40+2)/2`, with `x`, `\u00d7`
 * and `\u00f7` too. A decimal comma counts like a point. Read by hand - no eval - and NaN for
 * anything that is not a plain sum of numbers.
 */
export function evaluateArithmetic(text: string) {
  const source = withInchFractionsBracketed(normalizeNumericChars(text))
    .replace(/[\s\u00a0]/g, "")
    .replace(/[\u00d7xX]/g, "*")
    .replace(/\u00f7/g, "/")
    .replace(/\d[\d.,]*/g, normalizeNumberToken)
    .replace(/,/g, ".");
  let index = 0;
  let depth = 0;
  const MAX_DEPTH = 128;
  const peek = () => source[index];
  const number = (): number => {
    const match = /^(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/.exec(source.slice(index));
    if (!match) return Number.NaN;
    index += match[0].length;
    return Number(match[0]);
  };
  const factor = (): number => {
    if (depth >= MAX_DEPTH) return Number.NaN;
    depth += 1;
    try {
      if (peek() === "-") {
        index += 1;
        return -factor();
      }
      if (peek() === "+") {
        index += 1;
        return factor();
      }
      if (peek() === "(") {
        index += 1;
        const value = sum();
        if (peek() !== ")") return Number.NaN;
        index += 1;
        return value;
      }
      return number();
    } finally {
      depth -= 1;
    }
  };
  const product = (): number => {
    let value = factor();
    while (peek() === "*" || peek() === "/") {
      const operator = source[index];
      index += 1;
      const right = factor();
      value = operator === "*" ? value * right : value / right;
    }
    return value;
  };
  const sum = (): number => {
    let value = product();
    while (peek() === "+" || peek() === "-") {
      const operator = source[index];
      index += 1;
      const right = product();
      value = operator === "+" ? value + right : value - right;
    }
    return value;
  };
  if (!source) return Number.NaN;
  const result = sum();
  return index === source.length && Number.isFinite(result) ? result : Number.NaN;
}

/**
 * Inch fractions inside a calculation, before the spaces go: "1 3/16 + 1/16" must stay
 * 1 3/16 and not turn into 13/16, and "1\u215d * 2" has to know the eighth. Only a proper
 * fraction whose numerator has no leading zero joins the whole number before it, so a
 * spaced thousands figure like "1 000/4" keeps its old reading. A hyphen is no joiner
 * here: inside a sum it is a minus.
 */
function withInchFractionsBracketed(text: string) {
  let out = text;
  if (out.includes("/")) {
    out = out.replace(/(?<![\d.,])(\d+)[ \u00a0\u202f\u2009]+([1-9]\d*)\/(\d+)(?![\d.,])/g, (whole: string, units: string, numerator: string, denominator: string) =>
      Number(numerator) < Number(denominator) ? `(${units}+${numerator}/${denominator})` : whole);
  }
  if (/[\u00bd\u00bc\u00be\u215b\u215c\u215d\u215e]/.test(out)) {
    out = out.replace(/(?<![\d.,])(?:(\d+)[ \u00a0\u202f\u2009]*)?([\u00bd\u00bc\u00be\u215b\u215c\u215d\u215e])/g, (_whole: string, units: string | undefined, vulgar: string) =>
      `(${units ?? 0}+${VULGAR_FRACTIONS[vulgar]})`);
  }
  return out;
}

/** Whether a field's text is a calculation rather than one number (a leading sign does not count, nor the sign of an exponent like 1e-3 or 1e+3). */
function looksLikeArithmetic(compact: string) {
  return /[*\u00d7\u00f7()xX]/.test(compact) || /.[+\-\u2212\u2013/]/.test(compact.replace(/\d\.?[eE][-+]\d/g, "0"));
}

/** Whether typed text is a calculation worth remembering (#180): arithmetic that works out, not a plain number, fraction, percentage or one length with its unit. */
export function isArithmeticInput(text: string) {
  const readable = lengthInputText(text);
  if (readable !== text) return !LENGTH_ALONE.test(typedLengthSource(text));
  const normalized = normalizeNumericChars(readable);
  const compact = normalized.trim().replace(/[\s\u00a0]/g, "");
  if (!compact || compact.endsWith("%") || parseFractionInput(normalized) !== null || !looksLikeArithmetic(compact)) return false;
  return Number.isFinite(evaluateArithmetic(normalized));
}

type LengthWorkspace = Pick<WorkplaneWorkspaceSettings, "units" | "scale">;

const MILLIMETER_WORKSPACE: LengthWorkspace = { units: "Metric (Default)", scale: "1:1 (millimeters)" };

/** The units a length may be typed with, longest spelling first, so that "mm" is not read as metres. */
const TYPED_LENGTH_UNITS: ReadonlyArray<readonly [spellings: string, millimeters: number]> = [
  ["inches|inch|zoll|in|''|[\"\\u2033\\u201d]", MILLIMETERS_PER_INCH],
  ["feet|foot|ft|['\\u2032\\u2019]", MILLIMETERS_PER_FOOT],
  ["studs|stud", MILLIMETERS_PER_STUD],
  ["mm|\\u043c\\u043c|\\u0645\\u0644\\u0645|\\u0645\\u0645|\\u05de[\"\\u05f4]\\u05de|\\u339c", 1],
  ["cm|\\u0441\\u043c|\\u0633\\u0645|\\u05e1[\"\\u05f4]\\u05de|\\u339d", 10],
  ["m|\\u043c|\\u0645", 1000],
];
const TYPED_UNIT = `(?:${TYPED_LENGTH_UNITS.map(([spellings]) => spellings).join("|")})(?![a-z\\u0430-\\u044f\\u0454\\u0456\\u0457\\u0491\\u05d0-\\u05ea\\u0621-\\u064a])`;
// 12.5, .5 or 1 000; as a fraction 1 5/8, 5/8 or 1\u215d (1 200/4 is twelve hundred, divided)
const TYPED_NUMBER = "(?:\\d{1,3}(?:\\s\\d{3})+(?!\\d)(?:[.,]\\d+)?|[.,]?\\d[\\d.,]*)";
const TYPED_VULGAR = "(?:\\d+\\s*)?[\\u00bd\\u00bc\\u00be\\u215b-\\u215e]";
const TYPED_QUANTITY = `(?:\\d+\\s+[1-9]\\d?\\/\\d+|[1-9]\\d*\\/\\d+|${TYPED_VULGAR}|${TYPED_NUMBER})`;
const LENGTH_WITH_UNIT = new RegExp(`(${TYPED_QUANTITY})\\s*(${TYPED_UNIT})\\s*`, "iy");
// Behind a division sign 4/2 cm is no fraction: 40/4/2 cm divides twice.
const DIVISOR_WITH_UNIT = new RegExp(`(${TYPED_VULGAR}|${TYPED_NUMBER})\\s*(${TYPED_UNIT})\\s*`, "iy");
const PLAIN_QUANTITY = new RegExp(`(?:\\d+\\s+[1-9]\\d?\\/\\d+(?![\\d/])|${TYPED_VULGAR}|${TYPED_NUMBER})\\s*`, "y");
const UNIT_BEHIND_BRACKET = new RegExp(`(${TYPED_UNIT})\\s*`, "iy");
const HAS_UNIT = new RegExp(`[\\d.,)\\u00bd\\u00bc\\u00be\\u215b-\\u215e]\\s*${TYPED_UNIT}`, "i");
const LENGTH_ALONE = new RegExp(`^(?:[+-]\\s*)?(?:${TYPED_QUANTITY}\\s*${TYPED_UNIT}\\s*)+$`, "i");
// 1-5/8 in and 5' 6-1/2": the hyphen joins where the length stands alone; inside a sum it is a minus, as without a unit.
const HYPHENED_FRACTION = new RegExp(`^((?:[+-]\\s*)?(?:${TYPED_QUANTITY}\\s*${TYPED_UNIT}\\s*)?)(\\d+-(?:\\d+\\/\\d+|[\\u00bd\\u00bc\\u00be\\u215b-\\u215e]))(?=\\s*${TYPED_UNIT}$)`, "i");

function typedUnitMillimeters(unit: string) {
  return TYPED_LENGTH_UNITS.find(([spellings]) => new RegExp(`^(?:${spellings})$`, "i").test(unit))?.[1] ?? Number.NaN;
}

function typedLengthSource(text: string) {
  // 1'000 is the Swiss thousand, not one foot and nothing.
  const normalized = normalizeNumericChars(text).trim().replace(/(?<=\d)['\u2019](?=\d{3}(?!\d))/g, "");
  if (!normalized.includes("-")) return normalized;
  return normalized.replace(HYPHENED_FRACTION, (whole: string, before: string, fraction: string) =>
    parseFractionInput(fraction) === null ? whole : before + fraction.replace("-", " "));
}

/** A term of a calculation with units: its value in the field's unit, whether a unit made it a length, and the number and unit it was typed with. */
type LengthTerm = { value: number; isLength: boolean; typed?: { number: number; millimeters: number } };
const UNREAD: LengthTerm = { value: Number.NaN, isLength: false };

/**
 * A calculation in which units stand, in the field's unit. It knows a length from a plain number: 2 x 5 cm and
 * 10 mm / 2 are lengths, while 10 mm x 20 mm (two measures copied together) and 10 mm / 5 mm are none and stay NaN.
 * A unit at the end of a quotient of plain numbers belongs to the whole: (40+2)/2 cm is 21 cm.
 */
function evaluateLengthTerms(source: string, perDisplayUnit: number) {
  let index = 0;
  let depth = 0;
  const MAX_DEPTH = 128;
  const take = (pattern: RegExp) => {
    pattern.lastIndex = index;
    const match = pattern.exec(source);
    if (match) index += match[0].length;
    return match;
  };
  const sign = (pattern: RegExp) => take(pattern)?.[0].trim();
  const lengthTerm = (number: number, unit: string): LengthTerm => {
    const millimeters = typedUnitMillimeters(unit);
    return { value: number * millimeters / perDisplayUnit, isLength: true, typed: { number, millimeters } };
  };
  const factor = (isDivisor: boolean): LengthTerm => {
    if (depth >= MAX_DEPTH) return UNREAD;
    depth += 1;
    try {
      const prefix = sign(/[+-]\s*/y);
      if (prefix) {
        const { value, isLength } = factor(isDivisor);
        return { value: prefix === "-" ? -value : value, isLength };
      }
      if (sign(/\(\s*/y)) {
        const inner = sum();
        if (!sign(/\)\s*/y)) return UNREAD;
        const unit = take(UNIT_BEHIND_BRACKET);
        if (!unit) return { value: inner.value, isLength: inner.isLength };
        return inner.isLength ? UNREAD : lengthTerm(inner.value, unit[1]);
      }
      const pattern = isDivisor ? DIVISOR_WITH_UNIT : LENGTH_WITH_UNIT;
      let part = take(pattern);
      if (!part) {
        const plain = take(PLAIN_QUANTITY);
        return plain ? { value: parseMeasurementInput(plain[0]), isLength: false } : UNREAD;
      }
      let term = lengthTerm(parseMeasurementInput(part[1]), part[2]);
      let last = typedUnitMillimeters(part[2]);
      while ((part = take(pattern))) {
        const next = typedUnitMillimeters(part[2]);
        // "1 m 20 cm" goes on in a smaller unit; "20 mm 30 mm" misses its sign and stays unread.
        if (!(next < last)) return UNREAD;
        last = next;
        term = { value: term.value + parseMeasurementInput(part[1]) * next / perDisplayUnit, isLength: true };
      }
      return term;
    } finally {
      depth -= 1;
    }
  };
  const product = (): LengthTerm => {
    let left = factor(false);
    for (let operator = sign(/[*\u00d7xX/\u00f7]\s*/y); operator; operator = sign(/[*\u00d7xX/\u00f7]\s*/y)) {
      const divides = operator === "/" || operator === "\u00f7";
      const right = factor(divides);
      if (left.isLength && right.isLength) return UNREAD;
      if (!divides) left = { value: left.value * right.value, isLength: left.isLength || right.isLength };
      else if (!right.isLength) left = { value: left.value / right.value, isLength: left.isLength };
      else if (right.typed) left = { value: left.value / right.typed.number * right.typed.millimeters / perDisplayUnit, isLength: true };
      else return UNREAD;
    }
    return left;
  };
  const sum = (): LengthTerm => {
    let left = product();
    for (let operator = sign(/[+-]\s*/y); operator; operator = sign(/[+-]\s*/y)) {
      const right = product();
      left = { value: operator === "+" ? left.value + right.value : left.value - right.value, isLength: left.isLength || right.isLength };
    }
    return left;
  };
  take(/\s*/y);
  const result = sum();
  return index === source.length && result.isLength ? result.value : Number.NaN;
}

/**
 * A length typed or pasted with its unit, as a number in the field's own one: "1 in" in a millimetre field becomes
 * "(25.4)", "1 in + 3 mm" the sum, "1 ft 2 in" and 1'2" one length. A number without a unit is in the field's unit
 * as ever. Text without any unit, and text that makes no length, comes back as it was.
 */
export function lengthInputText(text: string, workspace: LengthWorkspace = MILLIMETER_WORKSPACE) {
  const source = typedLengthSource(text);
  if (!HAS_UNIT.test(source)) return text;
  const value = evaluateLengthTerms(source, lengthDisplayUnit(workspace).millimetersPerUnit);
  return Number.isFinite(value) ? `(${value})` : text;
}

/** What parseMeasurementInput reads, for a field that holds a length: a unit may stand behind a number. In the field's unit, millimetres without a workspace. */
export function parseLengthInput(value: string | number, workspace: LengthWorkspace = MILLIMETER_WORKSPACE) {
  return parseMeasurementInput(typeof value === "string" ? lengthInputText(value, workspace) : value);
}

export function parseMeasurementInput(value: string | number) {
  if (typeof value === "number") return Number.isFinite(value) ? value : Number.NaN;
  const normalizedChars = normalizeNumericChars(value);
  const fraction = parseFractionInput(normalizedChars);
  if (fraction !== null) return fraction;
  const compact = normalizedChars.trim().replace(/[\s\u00a0]/g, "");
  if (!compact) return Number.NaN;
  if (looksLikeArithmetic(compact)) return evaluateArithmetic(normalizedChars);

  const parsed = Number(normalizeNumberToken(compact));
  return Number.isFinite(parsed) ? parsed : Number.NaN;
}

/** Whether a calculation stands in one bracket from its first character to its last, as "(40+10)" does and "(1+2)*(3)" does not. */
function inOneBracket(compact: string) {
  if (!compact.startsWith("(") || !compact.endsWith(")")) return false;
  let depth = 0;
  for (let index = 0; index < compact.length - 1; index += 1) {
    if (compact[index] === "(") depth += 1;
    else if (compact[index] === ")") depth -= 1;
    if (depth === 0) return false;
  }
  return true;
}

/** Whether a text ends in a percent sign, in any script a number field reads (٪, ％). */
export function endsInPercent(text: string) {
  return normalizeNumericChars(text).trim().endsWith("%");
}

/**
 * The percentage in a text that ends in "%": one number, or a calculation in one bracket. NaN for anything else: "10+10%"
 * could mean 10.1 or 11, and read as "(10+10) % of the current value" it made a length of 10 into 2 (#2812).
 */
export function percentInput(text: string) {
  if (!endsInPercent(text)) return Number.NaN;
  const normalized = normalizeNumericChars(text).trim();
  // One plus in front says nothing, and left there it made "+1-5/8%" a subtraction.
  const body = normalized.slice(0, -1).trim().replace(/^\+\s*(?![\s+-])/, "");
  const compact = body.replace(/[\s\u00a0]/g, "");
  if (parseFractionInput(body) === null && looksLikeArithmetic(compact) && !inOneBracket(compact)) return Number.NaN;
  return parseMeasurementInput(body);
}

/**
 * A trailing percent scales the field's current value. `50%` of 200 is 100.
 * Anything else is an absolute measurement in the field's own units.
 */
export function resolveMeasurementInput(raw: string | number, current: number) {
  if (typeof raw !== "string") return parseMeasurementInput(raw);
  const normalized = normalizeNumericChars(raw);
  if (!endsInPercent(normalized)) return parseMeasurementInput(normalized);
  const percent = percentInput(normalized);
  if (!Number.isFinite(percent) || !Number.isFinite(current)) return Number.NaN;
  return current * (percent / 100);
}

export function formatMeasurementNumber(value: number, accuracy: MeasurementAccuracy, _step?: number) {
  if (Math.abs(value) < 0.5e-6) return (0).toFixed(accuracy);
  let decimals = accuracy;
  while (decimals < 6 && Math.abs(value) < 0.5 * 10 ** -decimals) {
    decimals += 1;
  }
  const zeroThreshold = 0.5 * 10 ** -decimals;
  return (Math.abs(value) < zeroThreshold ? 0 : value).toFixed(decimals);
}

/**
 * Unit and scale names are stored in the project and compared by value, so the
 * English wording stays put. These map a stored value to what a person reads.
 */
const OPTION_LABEL_KEYS: Record<string, MessageKey> = {
  "Metric (Default)": "units.metric",
  Imperial: "units.imperial",
  Bricks: "units.bricks",
  "1:1 (millimeters)": "scale.millimeters",
  "1:10 (centimeters)": "scale.centimeters",
  "1:1000 (meters)": "scale.meters",
  "1:1 (inches)": "scale.inches",
  "1:1 (feet)": "scale.feet",
  "1:1 (studs)": "scale.studs",
  Off: "grid.off",
  Brick: "grid.brick",
};

export function measurementOptionLabel(option: string): string {
  const key = OPTION_LABEL_KEYS[option];
  return key ? t(key) : option;
}

// Unit that the labels on the workplane are shown and typed in. The overlay
// code is spread over plain functions, so the current setting lives here
// instead of being passed through every one of them; the editor updates it
// whenever the workspace settings change.
let lengthUnit: Pick<WorkplaneWorkspaceSettings, "units" | "scale"> & { inchFormat?: WorkplaneWorkspaceSettings["inchFormat"] } = { units: "Metric (Default)", scale: "1:1 (millimeters)" };

export function setLengthUnit(workspace: Pick<WorkplaneWorkspaceSettings, "units" | "scale"> & { inchFormat?: WorkplaneWorkspaceSettings["inchFormat"] }) {
  lengthUnit = { units: workspace.units, scale: workspace.scale, inchFormat: workspace.inchFormat };
}

/** The display unit (label and mm per unit) the workplane labels are shown in right now. */
export function currentLengthDisplayUnit(): LengthDisplayUnit {
  return lengthDisplayUnit(lengthUnit);
}

/** Whether inches are shown as fractions or decimals on the workplane right now. */
export function currentInchFormat() {
  return lengthUnit.inchFormat;
}

/** The label of the unit the workplane labels are shown in right now ("mm", "in", ...). */
export function currentLengthUnitLabel() {
  return lengthDisplayUnit(lengthUnit).label;
}

/** Whether inches read as fractions: the default, unless the workspace asks for decimals. */
export function showsInchFractions(workspace: { inchFormat?: WorkplaneWorkspaceSettings["inchFormat"] }) {
  return workspace.inchFormat !== "decimal";
}

/** Whether the active workplane/sketch length unit currently formats inches as fractions. */
export function currentShowsInchFractions() {
  return showsInchFractions(lengthUnit);
}

/** Smallest positive distance (in mm) that does not format as zero in the active workspace length unit at `accuracy`. */
export function currentZeroThresholdMm(
  accuracy: number,
  workspace: Pick<WorkplaneWorkspaceSettings, "units" | "scale"> & { inchFormat?: WorkplaneWorkspaceSettings["inchFormat"] } = lengthUnit,
) {
  const unit = lengthDisplayUnit(workspace);
  const displayZero = unit.label === "in" && showsInchFractions(workspace) ? 0.5 / 64 : 0.5 * 10 ** -accuracy;
  return displayZero * unit.millimetersPerUnit;
}

/** Millimetres printed in the workspace unit; inches as fractions (1⅝) like similar tools, or as decimals. */
export function formatLengthMm(
  value: number,
  accuracy: number,
  workspace: Pick<WorkplaneWorkspaceSettings, "units" | "scale"> & { inchFormat?: WorkplaneWorkspaceSettings["inchFormat"] } = lengthUnit,
) {
  const shown = millimetersToDisplay(value, workspace);
  if (lengthDisplayUnit(workspace).label === "in" && showsInchFractions(workspace)) return formatFractionalInches(shown);
  const zeroThreshold = 0.5 * 10 ** -accuracy;
  const normalized = Math.abs(shown) < zeroThreshold ? 0 : shown;
  return normalized.toFixed(accuracy);
}

/** What the user types is in the workspace unit; the result is millimetres. */
export function parseLengthMm(raw: string | number) {
  return displayToMillimeters(parseLengthInput(raw, lengthUnit), lengthUnit);
}

/** A trailing percent scales the current value (millimetres), anything else is a distance. */
export function resolveLengthMm(raw: string | number, currentMm: number) {
  if (typeof raw === "string" && endsInPercent(raw)) return resolveMeasurementInput(raw, currentMm);
  return parseLengthMm(raw);
}

/**
 * A length in millimetres as a person reads it in a hint or a label, with its unit: "42.5 mm", or "1⅝ in"
 * when the workspace is set to inches (#2099). Trailing zeros are left off, so a whole size reads "40 mm".
 */
export function formatLengthWithUnit(
  valueMm: number,
  workspace: Pick<WorkplaneWorkspaceSettings, "units" | "scale" | "accuracy"> & { inchFormat?: WorkplaneWorkspaceSettings["inchFormat"] },
) {
  const unit = lengthDisplayUnit(workspace);
  const shown = valueMm / unit.millimetersPerUnit;
  if (unit.label === "in" && showsInchFractions(workspace)) {
    const fraction = formatFractionalInches(shown);
    if (fraction !== "0" || Math.abs(shown) < 0.5e-6) return `${fraction} ${unit.label}`;
  }
  let decimals = Math.max(unit.label === "mm" ? 1 : 2, workspace.accuracy);
  if (Math.abs(shown) >= 0.5e-6) {
    while (decimals < 6 && Math.abs(shown) < 0.5 * 10 ** -decimals) decimals += 1;
  }
  const rounded = Number(shown.toFixed(decimals));
  return `${(Object.is(rounded, -0) ? 0 : rounded).toLocaleString(numberLocale(), { maximumFractionDigits: 6 })} ${unit.label}`;
}

/**
 * How many decimals a play or a narrow gap takes in the unit shown, as Check clearance gives them: in inches with two, all from
 * 0.15 to 0.35 mm read "0.01". Undefined in millimetres, where the accuracy set is fine enough. More for one that would read 0.
 */
export function gapDecimals(shown: number, workspace: Pick<WorkplaneWorkspaceSettings, "units" | "scale" | "accuracy">) {
  const unit = lengthDisplayUnit(workspace);
  if (unit.millimetersPerUnit <= 1) return undefined;
  let decimals: number = Math.max(workspace.accuracy, 2 + Math.ceil(Math.log10(unit.millimetersPerUnit)));
  if (Math.abs(shown) >= 0.5e-6) {
    while (decimals < 6 && Math.abs(shown) < 0.5 * 10 ** -decimals) decimals += 1;
  }
  return decimals;
}

/** {@link formatLengthWithUnit} for a play or a narrow gap: with {@link gapDecimals}, and no fraction of an inch, which is too coarse for one. */
export function formatGapWithUnit(valueMm: number, workspace: Parameters<typeof formatLengthWithUnit>[1]) {
  const shown = millimetersToDisplay(valueMm, workspace);
  const decimals = gapDecimals(shown, workspace);
  if (decimals === undefined) return formatLengthWithUnit(valueMm, workspace);
  return `${Number(shown.toFixed(decimals)).toLocaleString(numberLocale(), { maximumFractionDigits: 6 })} ${lengthDisplayUnit(workspace).label}`;
}

/**
 * The measures of one thing for a sentence "{width} × {depth} × {height}": as {@link formatLengthWithUnit}, to a hundredth of a
 * millimetre at least, the unit only behind the last.
 */
export function formatLengthsWithUnit(valuesMm: readonly number[], workspace: Omit<Parameters<typeof formatLengthWithUnit>[1], "accuracy"> & { accuracy?: MeasurementAccuracy }) {
  const shown = { ...workspace, accuracy: Math.max(workspace.accuracy ?? 2, 2) as MeasurementAccuracy };
  const suffix = ` ${lengthDisplayUnit(workspace).label}`;
  return valuesMm.map((value, index) => {
    const text = formatLengthWithUnit(value, shown);
    return index < valuesMm.length - 1 && text.endsWith(suffix) ? text.slice(0, -suffix.length) : text;
  });
}

/**
 * A length in millimetres as a short number without its unit, for a size written into a small drawing where every
 * number is in the same unit: whole millimetres, inches to the nearest eighth (1⅞) or as two decimals, other units to
 * two decimals at most (#2099).
 */
export function formatLengthShort(
  valueMm: number,
  workspace: Pick<WorkplaneWorkspaceSettings, "units" | "scale"> & { inchFormat?: WorkplaneWorkspaceSettings["inchFormat"] },
) {
  const unit = lengthDisplayUnit(workspace);
  const shown = valueMm / unit.millimetersPerUnit;
  if (unit.label === "in" && showsInchFractions(workspace)) {
    const eighth = Math.round(shown * 8) / 8;
    if (eighth !== 0 || Math.abs(shown) < 0.5e-6) return formatFractionalInches(eighth);
    const sixtyFourth = formatFractionalInches(shown);
    if (sixtyFourth !== "0") return sixtyFourth;
  }
  let decimals = unit.label === "mm" ? 0 : 2;
  if (Math.abs(shown) >= 0.5e-6) {
    while (decimals < 6 && Math.abs(shown) < 0.5 * 10 ** -decimals) decimals += 1;
  }
  const rounded = Number(shown.toFixed(decimals));
  return (Object.is(rounded, -0) ? 0 : rounded).toLocaleString(numberLocale(), { maximumFractionDigits: Math.max(2, decimals) });
}

/** {@link formatLengthShort} in the unit the workplane labels are shown in right now, for the labels drawn over the view. */
export function formatCurrentLengthShort(valueMm: number) {
  return formatLengthShort(valueMm, lengthUnit);
}

/** The unit the workplane labels are shown in right now. */
export const currentLengthUnit = () => lengthUnit;

/**
 * A least length as it is written down for somebody to type in: rounded up to what the unit shows in full (a 64th of an
 * inch, or a hundredth of a unit), so what is typed is never a hair too little.
 */
export function leastLengthShown(valueMm: number, workspace: Pick<WorkplaneWorkspaceSettings, "units" | "scale"> & { inchFormat?: WorkplaneWorkspaceSettings["inchFormat"] }) {
  const unit = lengthDisplayUnit(workspace);
  if (unit.millimetersPerUnit <= 1) return valueMm;
  const step = unit.millimetersPerUnit / (unit.label === "in" && showsInchFractions(workspace) ? 64 : 100);
  return Math.ceil(valueMm / step - 1e-9) * step;
}

/** The counterpart of {@link leastLengthShown} for the most something can be: rounded down, so what is typed is never a hair too much. */
export function mostLengthShown(valueMm: number, workspace: Parameters<typeof leastLengthShown>[1]) {
  const unit = lengthDisplayUnit(workspace);
  const step = unit.millimetersPerUnit / (unit.label === "in" && showsInchFractions(workspace) ? 64 : 100);
  return Math.floor(valueMm / step + 1e-6) * step;
}

/** {@link formatLengthWithUnit} in the unit the workplane labels are shown in right now, for notices and error messages. */
export function formatCurrentLengthWithUnit(valueMm: number, accuracy: MeasurementAccuracy = 2) {
  return formatLengthWithUnit(valueMm, { ...lengthUnit, accuracy });
}
