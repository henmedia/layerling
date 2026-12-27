import { getLanguage, messageForms, numberLocale, translate, type Language, type MessageKey } from "@/lib/i18n";
import { BOOLEAN_TRIANGLE_LIMIT_PRESETS, MAX_BOOLEAN_TRIANGLE_LIMIT } from "@/lib/workplaneSettings";

/**
 * The messages that stop at the workspace setting "Cut imported meshes up to". Both name the way out, but the number
 * reads like a fixed limit of the browser (Discussion #3090), so the status bar gives them a button that raises it.
 * Told by their text, as in noticeHelp.ts: many tools pass the finished sentence on.
 */
const LIMIT_MESSAGES: readonly MessageKey[] = ["status.cutTooComplex", "status.groupNotMerged"];

/** Above the presets the limit goes up in steps of this many triangles. */
const RAISE_STEP = 500_000;
/** Room above the count in the message: a tool may count the parts it adds a little differently. */
const RAISE_ROOM = 1.05;

/** A number as formatTriangleCount writes it: digits of the language with its separators between them. */
const NUMBER = "\\p{Nd}(?:[\\p{Nd}.,'\\u2019\\u066c\\s]*\\p{Nd})?";
const escaped = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const patternsByLanguage = new Map<Language, RegExp[]>();

function patternsFor(language: Language): RegExp[] {
  const known = patternsByLanguage.get(language);
  if (known) return known;
  const patterns = LIMIT_MESSAGES.flatMap((key) => messageForms(language, key)).map((template) =>
    new RegExp(template.split(/(\{\w+\})/).map((part) => (
      part === "{triangles}" ? `(?<triangles>${NUMBER})` : part === "{limit}" ? NUMBER : escaped(part)
    )).join(""), "u"));
  patternsByLanguage.set(language, patterns);
  return patterns;
}

/** The triangle count in a message about the limit, or null when it is not such a message. */
function trianglesInMessage(message: string, language: Language): number | null {
  for (const pattern of patternsFor(language)) {
    const written = pattern.exec(message)?.groups?.triangles;
    if (!written) continue;
    const digits = Array.from({ length: 10 }, (_, digit) => digit.toLocaleString(numberLocale(language)));
    const plain = Array.from(written, (char) => {
      const digit = digits.indexOf(char);
      return digit >= 0 ? String(digit) : /[0-9]/.test(char) ? char : "";
    }).join("");
    if (plain) return Number(plain);
  }
  return null;
}

/**
 * Why Group did not cut its hole, with the way that needs no grouping: an export takes an ungrouped hole out of each
 * body on its own, far quicker than joining the bodies first, and keeps their colours (Discussion #3090). Only for a cut
 * too large for the limit, the time or the memory, and only for Group: tools that make their hole have none to leave.
 */
export function withLooseHoleHint(message: string, holds: boolean, language: Language = getLanguage()): string {
  const tooLarge = message === translate(language, "status.computeTimedOut")
    || message === translate(language, "error.outOfMemory")
    || trianglesInMessage(message, language) !== null;
  if (!holds || !tooLarge) return message;
  return `${/[.!?。]$/.test(message) ? message : `${message}.`} ${translate(language, "status.holeMayStayLoose")}`;
}

/**
 * The limit that lets the mesh of this message through: the next preset that holds it, above those the next half
 * million. Null for any other message, for a mesh above the highest limit, and once the limit is high enough.
 */
export function raisedTriangleLimit(message: string | null | undefined, current: number, language: Language = getLanguage()): number | null {
  const triangles = message ? trianglesInMessage(message, language) : null;
  if (triangles === null || triangles <= current || triangles > MAX_BOOLEAN_TRIANGLE_LIMIT) return null;
  const needed = triangles * RAISE_ROOM;
  const preset = BOOLEAN_TRIANGLE_LIMIT_PRESETS.find(({ limit }) => limit > current && limit >= needed);
  return preset?.limit ?? Math.min(MAX_BOOLEAN_TRIANGLE_LIMIT, Math.ceil(needed / RAISE_STEP) * RAISE_STEP);
}
