import { visibleLanguages } from "@/lib/languageList";
import { META_CACHE } from "@/lib/offlineCopyRelease";

/**
 * Which languages the offline copy holds. The service worker (scripts/generate-service-worker.mjs) stores only those
 * used on this computer - all 27 were a third of the download - and cannot read the page's settings, so the page
 * writes them down for it: the one in use, those picked for a short language list, and the ones used before.
 */
export const LANGUAGES_KEY = "/__layerling-languages";
export const LANGUAGES_SIGNAL = "layerling-languages";

/** So many are kept: who tries out every language does not fill the computer with them. */
export const KEPT_LANGUAGES = 6;

/** The languages to keep, the newest first; English is part of the program and takes no place. */
export function languagesToKeep(current: string, picked: readonly string[] | null, earlier: readonly string[]): string[] {
  // A list of more than a handful is no choice of what someone uses.
  const chosen = picked && picked.length <= KEPT_LANGUAGES ? picked : [];
  return [...new Set([current, ...chosen, ...earlier])].filter((code) => code !== "en").slice(0, KEPT_LANGUAGES);
}

let writing: Promise<void> = Promise.resolve();

/** Writes the language down for the service worker. Never throws and never takes long: a browser may refuse its storage. */
export function noteLanguageInUse(language: string, storage: CacheStorage | undefined = typeof caches === "undefined" ? undefined : caches): Promise<void> {
  if (!storage) return Promise.resolve();
  const write = writing.then(async () => {
    const meta = await storage.open(META_CACHE);
    const noted = await meta.match(LANGUAGES_KEY);
    let earlier: unknown = null;
    try {
      earlier = noted ? await noted.json() : null;
    } catch {
      // Unreadable: written anew below.
    }
    const before = Array.isArray(earlier) ? earlier.filter((code): code is string => typeof code === "string") : [];
    const keep = languagesToKeep(language, visibleLanguages(), before);
    if (noted && JSON.stringify(keep) === JSON.stringify(earlier)) return;
    await meta.put(LANGUAGES_KEY, new Response(JSON.stringify(keep), { headers: { "content-type": "application/json" } }));
  }).catch(() => undefined);
  writing = Promise.race([write, new Promise<void>((resolve) => setTimeout(resolve, 2000))]);
  return writing;
}
