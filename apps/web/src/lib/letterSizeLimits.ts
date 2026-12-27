/**
 * Text limits kept in a module of their own, with no imports: the start page reads the saved shape defaults
 * (workplaneSettings.ts) and must not pull the text code, and three.js with it, along.
 */
export const MAX_LETTER_SIZE = 400;
export const MIN_TEXT_RADIUS = 5;
export const MAX_TEXT_RADIUS = 5000;
