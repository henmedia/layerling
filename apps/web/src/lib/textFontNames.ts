/**
 * The names a text's font can have, in a module of its own: the settings read them without the font code and its
 * character tables.
 */
export const BUILT_IN_TEXT_FONTS: readonly string[] = ["Multilanguage", "Sans", "Serif", "Script", "Monospace", "Rounded", "Stencil", "Japanese"];

export const CUSTOM_FONT_PREFIX = "custom:";

export function isCustomFontId(value: unknown): value is `custom:${string}` {
  return typeof value === "string" && value.startsWith(CUSTOM_FONT_PREFIX) && /^custom:[0-9a-f]{16}$/.test(value);
}

/** A built-in font or the id of one's own. Whether this browser still has that one is asked where a text is made. */
export function isTextFontName(value: unknown): value is string {
  return typeof value === "string" && (BUILT_IN_TEXT_FONTS.includes(value) || isCustomFontId(value));
}
