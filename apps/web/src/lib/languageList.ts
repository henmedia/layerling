import { LANGUAGES } from "@/lib/languages";

/** Where the languages a person wants to see in the language list are kept (Discussion #2432). */
export const LANGUAGE_LIST_STORAGE_KEY = "layerling.languageList";

/**
 * The languages the list shows, or null for all of them. Anything stored that is not a language
 * of ours is dropped; an empty or complete choice counts as "all".
 */
export function visibleLanguages(): readonly string[] | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(LANGUAGE_LIST_STORAGE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return null;
    const known = LANGUAGES.filter((code) => parsed.includes(code));
    return known.length === 0 || known.length === LANGUAGES.length ? null : known;
  } catch {
    return null;
  }
}

export function writeLanguageList(list: readonly string[] | null) {
  if (typeof window === "undefined") return;
  try {
    if (!list || list.length === 0 || list.length === LANGUAGES.length) window.localStorage.removeItem(LANGUAGE_LIST_STORAGE_KEY);
    else window.localStorage.setItem(LANGUAGE_LIST_STORAGE_KEY, JSON.stringify(list));
  } catch {
    // A browser that refuses storage keeps the choice for this visit only.
  }
}
