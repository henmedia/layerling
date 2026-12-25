/**
 * The key a press means for the editor's shortcuts, whatever keyboard it comes from (Discussion #1993). Plain
 * functions, no React.
 */

type Press = { key?: string; code?: string };

/** A letter or sign of another script - Cyrillic, Greek, Hebrew, Arabic - with no Latin letter in it. */
const OTHER_SCRIPT = /^(?=.*[\p{L}\p{M}])[^\p{Script=Latin}]+$/u;

/**
 * Keys in a letter's place that carry no letter of their own: the Hebrew keyboard writes "/" on Q and "'" on W, the
 * Greek one ";" (with Shift ":") on Q. No Latin keyboard puts these signs in these places.
 */
const SIGNS_ON_LETTER_KEYS: Readonly<Record<string, string>> = { KeyQ: "/;:", KeyW: "'" };

/**
 * The key in lower case. A Latin keyboard's letter is the letter on the key, so Z stays Z on a German keyboard and A
 * on a French one. A keyboard of another script has no Latin letters to go by: there the key's place names the letter.
 */
export function pressedKey(event: Press): string {
  // Chrome sends keydown without a key when an autofill suggestion is picked.
  const key = event.key ?? "";
  const letter = /^Key([A-Z])$/.exec(event.code ?? "")?.[1];
  const byPlace = OTHER_SCRIPT.test(key) || (key.length === 1 && SIGNS_ON_LETTER_KEYS[event.code ?? ""]?.includes(key));
  return letter && byPlace ? letter.toLowerCase() : key.toLowerCase();
}

/**
 * Whether a press is the given letter (lower case a-z): the letter typed, or the letter's key when that typed no a-z
 * letter. Option on a Mac turns the key into another character ("ç" on C, "∂" on D, or a dead key), so there the key's
 * place counts; on Dvorak or Colemak the key in C's place types another a-z letter, and then it is that letter.
 */
export function isLetterPressed(event: Press, letter: string): boolean {
  const key = pressedKey(event);
  return key === letter || (event.code === `Key${letter.toUpperCase()}` && !/^[a-z]$/.test(key));
}

/**
 * Ctrl+S (Cmd+S on a Mac), on any keyboard: the editor saves with it. A dialog that keeps the keys from the design
 * behind it lets this one through, or the browser offers to save the web page instead.
 */
export function isSaveShortcut(event: Press & { ctrlKey?: boolean; metaKey?: boolean; shiftKey?: boolean; altKey?: boolean }) {
  return Boolean(event.ctrlKey || event.metaKey) && !event.shiftKey && !event.altKey && pressedKey(event) === "s";
}

/** Undo and redo - Ctrl+Z, Ctrl+Shift+Z, Ctrl+Y, with Cmd on a Mac - as the editor takes them, on any keyboard. */
export function isUndoShortcut(event: Press & { ctrlKey?: boolean; metaKey?: boolean; shiftKey?: boolean; altKey?: boolean }) {
  if (!(event.ctrlKey || event.metaKey) || event.altKey) return false;
  const key = pressedKey(event);
  return key === "z" || (key === "y" && !event.shiftKey);
}

/** Signs the editor has a use for (zoom, the snap step, the typed angle); on a digit's key they stay what they are. */
const SIGNS_IN_USE = new Set(["+", "=", "-", "_", ",", ".", "<"]);

/**
 * The digit a press means, or null: the digit typed, or else the one of the key's place, since a French or Czech
 * keyboard writes digits only with Shift. A sign the editor uses itself stays that sign.
 */
export function pressedDigit(event: Press): string | null {
  const key = event.key ?? "";
  if (/^[0-9]$/.test(key)) return key;
  if (SIGNS_IN_USE.has(key)) return null;
  return /^Digit([0-9])$/.exec(event.code ?? "")?.[1] ?? null;
}
