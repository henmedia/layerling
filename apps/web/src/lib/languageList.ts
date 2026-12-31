import { LANGUAGES } from "@/lib/languages";

/** Where the languages a person wants to see in the language list are kept (Discussion #2432). */
export const LANGUAGE_LIST_STORAGE_KEY = "layerling.languageList";
/** Sent to the window when the short language list changes, so the offline copy keeps those languages too. */
export const LANGUAGE_LIST_CHANGED_EVENT = "layerling:language-list-changed";

/** What this visit chose when the browser refused to store it: the list then holds for the visit only. */
let visitChoice: readonly string[] | null | undefined;

function onlyKnown(parsed: unknown): readonly string[] | null {
  if (!Array.isArray(parsed)) return null;
  const known = LANGUAGES.filter((code) => parsed.includes(code));
  return known.length === 0 || known.length === LANGUAGES.length ? null : known;
}

/**
 * The languages the list shows, or null for all of them. Anything stored that is not a language
 * of ours is dropped; an empty or complete choice counts as "all".
 */
export function visibleLanguages(): readonly string[] | null {
  if (visitChoice !== undefined) return visitChoice;
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(LANGUAGE_LIST_STORAGE_KEY);
    return raw ? onlyKnown(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

export function writeLanguageList(list: readonly string[] | null) {
  const choice = onlyKnown(list);
  if (typeof window === "undefined") return;
  try {
    if (choice) window.localStorage.setItem(LANGUAGE_LIST_STORAGE_KEY, JSON.stringify(choice));
    else window.localStorage.removeItem(LANGUAGE_LIST_STORAGE_KEY);
    visitChoice = undefined;
  } catch {
    // A browser that refuses storage keeps the choice for this visit only.
    visitChoice = choice;
  }
  if (typeof window.dispatchEvent === "function" && typeof Event === "function") {
    window.dispatchEvent(new Event(LANGUAGE_LIST_CHANGED_EVENT));
  }
}
