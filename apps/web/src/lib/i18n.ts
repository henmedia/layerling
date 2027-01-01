import { MESSAGES_EN, type MessageKey } from "@/lib/messages.en";
import { setLoadedAlongside } from "@/lib/loadAlongside";
import { PROGRAM_FILE_MISSING_EVENT } from "@/lib/newVersionWatch";
import { loadFileRepairing, repairProgramFile } from "@/lib/programFileRepair";
import {
  DEFAULT_LANGUAGE,
  LANGUAGE_INFO,
  LANGUAGE_TAG_ALIASES,
  LANGUAGES,
  isLanguage,
  languageFromTag,
  type Language,
} from "@/lib/languages";

export { DEFAULT_LANGUAGE, LANGUAGE_INFO, LANGUAGES, isLanguage, languageFromTag };
export type { Language };
export const LANGUAGE_STORAGE_KEY = "layerling.language";
/** Sent to the window with the language as its detail when its sentences could not be fetched and the old one stays. */
export const LANGUAGE_NOT_LOADED_EVENT = "layerling:language-not-loaded";

/** Each language's own name, for the language list. */
export const LANGUAGE_NAMES: Record<Language, string> = Object.fromEntries(
  LANGUAGES.map((language) => [language, LANGUAGE_INFO[language].name]),
) as Record<Language, string>;

export type PluralCategory = Intl.LDMLPluralRule;
export type PluralMessageKey = `${MessageKey}.${Exclude<PluralCategory, "other">}`;

/**
 * A language's sentences. A language that is not complete leaves out the ones it has not
 * translated yet, and the English sentence shows in their place. Languages with extra plural
 * categories (`zero`, `one`, `two`, `few`, `many`) may also define `${key}.${category}` variants.
 */
export type Catalogue = Partial<Record<MessageKey | PluralMessageKey, string>>;
export type CatalogueLoader = () => Promise<Catalogue>;

/**
 * The sentences of every language that has been loaded, and the way to fetch the others. English
 * is always there, it is what every other language falls back to. Every other language, German
 * too, is a file of its own that the browser fetches only when someone chooses it, so a language
 * adds nothing to the page everybody loads (German was built in until Antigravity round 31 and
 * weighed some 640 KB of every visitor's first JavaScript; the German text for search engines is
 * written by the server's layout, which reads the German sentences itself).
 *
 * In the production build each of these files holds only what the start page can show, some 800 of 10,000 sentences
 * (scripts/start-page-sentences.mjs); `rests` fetches the others of a language. `loadWhole` asks for them, for every
 * language in use from then on. Everywhere else (`next dev`, the server, tests) the files are whole and `rests` is empty.
 */
const own = Object.prototype.hasOwnProperty;

export function createCatalogueStore(
  initial: Partial<Record<string, Catalogue>>,
  loaders: Partial<Record<string, CatalogueLoader>>,
  rests: Partial<Record<string, CatalogueLoader>> = {},
  onMissing: () => void = () => undefined,
  onRestLoaded: (language: string) => void = () => undefined,
) {
  const loaded: Partial<Record<string, Catalogue>> = Object.assign(Object.create(null), initial);
  const loading = new Map<string, Promise<void>>();
  /** The languages of which only the start page's sentences are there, or will be. */
  const partial = new Set(Object.keys(rests));
  let whole = false;
  const sentenceSets = new Map<string, Set<string>>();
  const templateLists = new Map<string, RegExp[]>();
  const isThere = (language: string) => Boolean(loaded[language]) && !(whole && partial.has(language));
  const add = (language: string, sentences: Catalogue, complete: boolean) => {
    const completed = complete && partial.has(language);
    loaded[language] = loaded[language] ? { ...loaded[language], ...sentences } : sentences;
    if (complete) partial.delete(language);
    sentenceSets.delete(language);
    templateLists.delete(language);
    if (completed) onRestLoaded(language);
  };
  const parts = new Map<string, Promise<Catalogue>>();
  const fetchPart = (name: string, loader: CatalogueLoader): Promise<Catalogue> => {
    let pending = parts.get(name);
    if (!pending) {
      // Asked for inside a promise: in a worker webpack fetches a part at once and throws when it does not come, which
      // went past every catch below and ended the worker's job.
      pending = (async () => loader())()
        // Damaged on this computer it is replaced; one that merely did not arrive is the caller's to ask for again.
        .catch(async (error: unknown) => {
          if (await repairProgramFile(error)) return loadFileRepairing(loader);
          throw error;
        })
        .finally(() => {
          parts.delete(name);
        });
      parts.set(name, pending);
    }
    return pending;
  };
  const load = (language: string): Promise<void> => {
    if (isThere(language)) return Promise.resolve();
    const start = loaded[language] ? null : own.call(loaders, language) ? loaders[language] : undefined;
    if (start === undefined) return Promise.reject(new Error(`No catalogue for ${language}`));
    const rest = whole && partial.has(language) ? rests[language] : undefined;
    const name = rest ? `${language} whole` : language;
    let pending = loading.get(name);
    if (!pending) {
      // Added together: with only the rest there, the language would count as loaded.
      pending = Promise.all([start ? fetchPart(language, start) : {}, rest ? fetchPart(`${language} rest`, rest) : {}])
        .then(([first, others]) => add(language, { ...first, ...others }, Boolean(rest)))
        .finally(() => {
          loading.delete(name);
        });
      loading.set(name, pending);
    }
    return pending;
  };
  return {
    /**
     * Whether a text is one of a language's own sentences, as it stands or with its {placeholders} filled in: a Dutch
     * message with a count in it, plain ASCII with "is" and "of", was taken for English and wrapped as an unknown error
     * (Issue #1562).
     */
    hasSentence(language: string, text: string): boolean {
      const catalogue = loaded[language];
      if (!catalogue) return false;
      let sentences = sentenceSets.get(language);
      if (!sentences) {
        sentences = new Set(Object.values(catalogue));
        sentenceSets.set(language, sentences);
      }
      if (sentences.has(text)) return true;
      let templates = templateLists.get(language);
      if (!templates) {
        templates = Object.values(catalogue)
          .filter((sentence) => /\{\w+\}/.test(sentence) && sentence.replace(/\{\w+\}/g, "").trim().length >= 12)
          .map((sentence) => new RegExp(`^${sentence.split(/\{\w+\}/).map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join(".+?")}$`, "s"));
        templateLists.set(language, templates);
      }
      return templates.some((template) => template.test(text));
    },
    isLoaded: isThere,
    /** Fetches a language's sentences once; resolves when they are there. */
    load,
    /** From now on languages are fetched whole; resolves when these are. */
    loadWhole(languages: readonly string[]): Promise<void> {
      whole = true;
      return Promise.all(languages.map(load)).then(() => undefined);
    },
    add,
    /** The sentence in a language; English where that language does not have it, the key as the last resort. */
    text(language: string, key: MessageKey): string {
      const catalogue = loaded[language];
      if (catalogue && own.call(catalogue, key) && catalogue[key] !== undefined) return catalogue[key]!;
      const english = loaded.en;
      if (english && own.call(english, key) && english[key] !== undefined) {
        if (language !== DEFAULT_LANGUAGE && partial.has(language)) onMissing();
        return english[key]!;
      }
      if (own.call(MESSAGES_EN, key)) {
        if (language !== DEFAULT_LANGUAGE && partial.has(language)) onMissing();
        return MESSAGES_EN[key];
      }
      if (!partial.has("en")) return key;
      // Not one of the start page's, and the others are not there yet: better nothing for a moment than its key.
      onMissing();
      return "";
    },
    /** The sentence in a language without English fallback, used for optional plural variants. */
    ownText(language: string, key: string): string | undefined {
      const catalogue = loaded[language] as Record<string, string> | undefined;
      return catalogue && own.call(catalogue, key) ? catalogue[key] : undefined;
    },
  };
}

/**
 * Fetching a further language: one line per language that is not built in, `() => import("@/lib/messages.xx").then((module) => module.MESSAGES_XX)`.
 * The name of its file ("language-xx") tells the service worker which language it is (scripts/generate-service-worker.mjs).
 */
const LOADERS: Partial<Record<Language, CatalogueLoader>> = {
  de: () => import(/* webpackChunkName: "language-de" */ "@/lib/messages.de").then((module) => module.MESSAGES_DE),
  cs: () => import(/* webpackChunkName: "language-cs" */ "@/lib/messages.cs").then((module) => module.MESSAGES_CS),
  nl: () => import(/* webpackChunkName: "language-nl" */ "@/lib/messages.nl").then((module) => module.MESSAGES_NL),
  nb: () => import(/* webpackChunkName: "language-nb" */ "@/lib/messages.nb").then((module) => module.MESSAGES_NB),
  da: () => import(/* webpackChunkName: "language-da" */ "@/lib/messages.da").then((module) => module.MESSAGES_DA),
  es: () => import(/* webpackChunkName: "language-es" */ "@/lib/messages.es").then((module) => module.MESSAGES_ES),
  fr: () => import(/* webpackChunkName: "language-fr" */ "@/lib/messages.fr").then((module) => module.MESSAGES_FR),
  ms: () => import(/* webpackChunkName: "language-ms" */ "@/lib/messages.ms").then((module) => module.MESSAGES_MS),
  // Polish is a separate chunk: only browsers that pick Polish download it.
  pl: () => import(/* webpackChunkName: "language-pl" */ "@/lib/messages.pl").then((module) => module.MESSAGES_PL),
  "pt-br": () => import(/* webpackChunkName: "language-pt-br" */ "@/lib/messages.pt-br").then((module) => module.MESSAGES_PT_BR),
  "pt-pt": () => import(/* webpackChunkName: "language-pt-pt" */ "@/lib/messages.pt-pt").then((module) => module.MESSAGES_PT_PT),
  // Russian is a separate chunk as well: the fork adds it, the author has no Russian.
  ru: () => import(/* webpackChunkName: "language-ru" */ "@/lib/messages.ru").then((module) => module.MESSAGES_RU),
  uk: () => import(/* webpackChunkName: "language-uk" */ "@/lib/messages.uk").then((module) => module.MESSAGES_UK),
  ro: () => import(/* webpackChunkName: "language-ro" */ "@/lib/messages.ro").then((module) => module.MESSAGES_RO),
  sl: () => import(/* webpackChunkName: "language-sl" */ "@/lib/messages.sl").then((module) => module.MESSAGES_SL),
  sv: () => import(/* webpackChunkName: "language-sv" */ "@/lib/messages.sv").then((module) => module.MESSAGES_SV),
  fi: () => import(/* webpackChunkName: "language-fi" */ "@/lib/messages.fi").then((module) => module.MESSAGES_FI),
  tr: () => import(/* webpackChunkName: "language-tr" */ "@/lib/messages.tr").then((module) => module.MESSAGES_TR),
  hu: () => import(/* webpackChunkName: "language-hu" */ "@/lib/messages.hu").then((module) => module.MESSAGES_HU),
  it: () => import(/* webpackChunkName: "language-it" */ "@/lib/messages.it").then((module) => module.MESSAGES_IT),
  he: () => import(/* webpackChunkName: "language-he" */ "@/lib/messages.he").then((module) => module.MESSAGES_HE),
  ar: () => import(/* webpackChunkName: "language-ar" */ "@/lib/messages.ar").then((module) => module.MESSAGES_AR),
  ja: () => import(/* webpackChunkName: "language-ja" */ "@/lib/messages.ja").then((module) => module.MESSAGES_JA),
  th: () => import(/* webpackChunkName: "language-th" */ "@/lib/messages.th").then((module) => module.MESSAGES_TH),
  ko: () => import(/* webpackChunkName: "language-ko" */ "@/lib/messages.ko").then((module) => module.MESSAGES_KO),
  "zh-cn": () => import(/* webpackChunkName: "language-zh-cn" */ "@/lib/messages.zh-cn").then((module) => module.MESSAGES_ZH_CN),
  "zh-tw": () => import(/* webpackChunkName: "language-zh-tw" */ "@/lib/messages.zh-tw").then((module) => module.MESSAGES_ZH_TW),
};

/** Whether this build splits the languages' files (next.config.ts): what runs in the browser of the production build. */
const SENTENCES_SPLIT = process.env.LAYERLING_SENTENCES_SPLIT === "true";

/** The sentences the start page does not show, each language's in a file of its own. */
const REST_LOADERS: Partial<Record<Language, CatalogueLoader>> = SENTENCES_SPLIT ? {
  en: () => import(/* webpackChunkName: "language-en-rest" */ "@/lib/messages.en?part=rest").then((module) => module.MESSAGES_EN),
  de: () => import(/* webpackChunkName: "language-de-rest" */ "@/lib/messages.de?part=rest").then((module) => module.MESSAGES_DE),
  cs: () => import(/* webpackChunkName: "language-cs-rest" */ "@/lib/messages.cs?part=rest").then((module) => module.MESSAGES_CS),
  nl: () => import(/* webpackChunkName: "language-nl-rest" */ "@/lib/messages.nl?part=rest").then((module) => module.MESSAGES_NL),
  nb: () => import(/* webpackChunkName: "language-nb-rest" */ "@/lib/messages.nb?part=rest").then((module) => module.MESSAGES_NB),
  da: () => import(/* webpackChunkName: "language-da-rest" */ "@/lib/messages.da?part=rest").then((module) => module.MESSAGES_DA),
  es: () => import(/* webpackChunkName: "language-es-rest" */ "@/lib/messages.es?part=rest").then((module) => module.MESSAGES_ES),
  fr: () => import(/* webpackChunkName: "language-fr-rest" */ "@/lib/messages.fr?part=rest").then((module) => module.MESSAGES_FR),
  ms: () => import(/* webpackChunkName: "language-ms-rest" */ "@/lib/messages.ms?part=rest").then((module) => module.MESSAGES_MS),
  pl: () => import(/* webpackChunkName: "language-pl-rest" */ "@/lib/messages.pl?part=rest").then((module) => module.MESSAGES_PL),
  "pt-br": () => import(/* webpackChunkName: "language-pt-br-rest" */ "@/lib/messages.pt-br?part=rest").then((module) => module.MESSAGES_PT_BR),
  "pt-pt": () => import(/* webpackChunkName: "language-pt-pt-rest" */ "@/lib/messages.pt-pt?part=rest").then((module) => module.MESSAGES_PT_PT),
  ru: () => import(/* webpackChunkName: "language-ru-rest" */ "@/lib/messages.ru?part=rest").then((module) => module.MESSAGES_RU),
  uk: () => import(/* webpackChunkName: "language-uk-rest" */ "@/lib/messages.uk?part=rest").then((module) => module.MESSAGES_UK),
  ro: () => import(/* webpackChunkName: "language-ro-rest" */ "@/lib/messages.ro?part=rest").then((module) => module.MESSAGES_RO),
  sl: () => import(/* webpackChunkName: "language-sl-rest" */ "@/lib/messages.sl?part=rest").then((module) => module.MESSAGES_SL),
  sv: () => import(/* webpackChunkName: "language-sv-rest" */ "@/lib/messages.sv?part=rest").then((module) => module.MESSAGES_SV),
  fi: () => import(/* webpackChunkName: "language-fi-rest" */ "@/lib/messages.fi?part=rest").then((module) => module.MESSAGES_FI),
  tr: () => import(/* webpackChunkName: "language-tr-rest" */ "@/lib/messages.tr?part=rest").then((module) => module.MESSAGES_TR),
  hu: () => import(/* webpackChunkName: "language-hu-rest" */ "@/lib/messages.hu?part=rest").then((module) => module.MESSAGES_HU),
  it: () => import(/* webpackChunkName: "language-it-rest" */ "@/lib/messages.it?part=rest").then((module) => module.MESSAGES_IT),
  he: () => import(/* webpackChunkName: "language-he-rest" */ "@/lib/messages.he?part=rest").then((module) => module.MESSAGES_HE),
  ar: () => import(/* webpackChunkName: "language-ar-rest" */ "@/lib/messages.ar?part=rest").then((module) => module.MESSAGES_AR),
  ja: () => import(/* webpackChunkName: "language-ja-rest" */ "@/lib/messages.ja?part=rest").then((module) => module.MESSAGES_JA),
  th: () => import(/* webpackChunkName: "language-th-rest" */ "@/lib/messages.th?part=rest").then((module) => module.MESSAGES_TH),
  ko: () => import(/* webpackChunkName: "language-ko-rest" */ "@/lib/messages.ko?part=rest").then((module) => module.MESSAGES_KO),
  "zh-cn": () => import(/* webpackChunkName: "language-zh-cn-rest" */ "@/lib/messages.zh-cn?part=rest").then((module) => module.MESSAGES_ZH_CN),
  "zh-tw": () => import(/* webpackChunkName: "language-zh-tw-rest" */ "@/lib/messages.zh-tw?part=rest").then((module) => module.MESSAGES_ZH_TW),
} : {};

const catalogues = createCatalogueStore({ en: MESSAGES_EN }, LOADERS, REST_LOADERS, () => {
  if (sentencesAwaited) return;
  sentencesAwaited = true;
  // A sentence the build did not find in the start page's files (a key put together at run time): shown when it is there.
  void loadAllSentences().catch(() => {
    sentencesAwaited = false;
  });
}, () => {
  drawSentencesAnew();
});

let sentencesAwaited = false;
let sentencesMissed = false;
let onlineRetryArmed = false;
let sentencesRevision = 0;

function drawSentencesAnew(): void {
  sentencesRevision += 1;
  listeners.forEach((listener) => listener());
}

/**
 * Tells the open page. A worker has none, and `typeof window` does not say so: the production build takes it for "object"
 * there too, so a language file that did not arrive ended the worker's job with "window is not defined" instead of
 * leaving it in English.
 */
function tellPage(type: string, detail: string): void {
  try {
    window.dispatchEvent(new CustomEvent(type, { detail }));
  } catch {
    // No page here.
  }
}

function armOnlineRetry(): void {
  if (onlineRetryArmed) return;
  try {
    window.addEventListener("online", () => {
      onlineRetryArmed = false;
      if (sentencesMissed) void loadAllSentences();
    }, { once: true });
    onlineRetryArmed = true;
  } catch {
    // A worker has no window: its next job asks for the sentences again.
  }
}

/** Counts up when sentences arrived that were asked for before they were there (useLanguage draws anew then). */
export function getSentencesRevision(): number {
  return sentencesRevision;
}

/**
 * Fetches the sentences the start page does without, English and the language in use. Every part of the program that is
 * loaded later comes with them (loadRepairing), so the editor and its windows find all of theirs.
 */
export function loadAllSentences(): Promise<void> {
  if (!SENTENCES_SPLIT) return Promise.resolve();
  // Asked for before the start page has set its language: the one it is about to set. A worker has no start page and was
  // told its language with the job. The document tells the two apart: the build takes `typeof window` for "object" in
  // both, and reading the window in a worker threw, so nothing there could load the CAD kernel while it spoke English.
  const language = requested === DEFAULT_LANGUAGE && chosen === null && typeof document !== "undefined" ? detectLanguage() : requested;
  const english = catalogues.loadWhole([DEFAULT_LANGUAGE]);
  if (language === DEFAULT_LANGUAGE) return english;
  // Without those of the language the part still opens, with English ones between: the page hears of it, and the next
  // part (or a returning connection) asks again. One immediate retry matches loadFileRepairing for transient network drops.
  const ofLanguage = catalogues.loadWhole([language])
    .catch(() => catalogues.loadWhole([language]))
    .then(() => {
      sentencesMissed = false;
    }, (error: unknown) => {
      sentencesMissed = true;
      armOnlineRetry();
      tellPage(PROGRAM_FILE_MISSING_EVENT, String(error));
    });
  return Promise.all([english, ofLanguage]).then(() => undefined);
}

if (SENTENCES_SPLIT) setLoadedAlongside(loadAllSentences);

/** The English sentences a worker brings along itself (lib/allEnglishSentences.ts): it has no start page. */
export function addEnglishSentences(sentences: Catalogue): void {
  catalogues.add(DEFAULT_LANGUAGE, sentences, true);
  void catalogues.loadWhole([]);
}

/**
 * Fetches a language's sentences without switching to it; resolves when they are there, or at once for English and
 * a language already loaded. A failed fetch rejects.
 */
export function ensureLanguageLoaded(language: Language): Promise<void> {
  return catalogues.load(language);
}

/** Whether a language's sentences are there, so switching to it is immediate. */
export function isLanguageLoaded(language: Language): boolean {
  return catalogues.isLoaded(language);
}

/**
 * The current language lives in a module-level store rather than in React
 * context: notices are produced in plain callbacks and helpers all over the
 * editor, and those need `t()` without a hook.
 */
let current: Language = DEFAULT_LANGUAGE;
/** The language the person asked for last, which may still be loading; an earlier request that finishes later is dropped. */
let requested: Language = DEFAULT_LANGUAGE;
const listeners = new Set<() => void>();

/**
 * React stays out of this module on purpose: it is reached from server code
 * through the project format, and a hook import there fails the build. The
 * hook that wraps this lives in `useLanguage.ts`.
 */
export function subscribeToLanguage(listener: () => void) {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key !== LANGUAGE_STORAGE_KEY && event.key !== null) return;
    const next = detectLanguage();
    if (next !== requested) void setLanguage(next, false);
  };
  if (typeof window !== "undefined") window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    if (typeof window !== "undefined") window.removeEventListener("storage", onStorage);
  };
}

export function getLanguage(): Language {
  return current;
}

/** The language currently active or being loaded. */
export function getRequestedLanguage(): Language {
  return requested;
}

/** The language the person chose themselves in this visit, or null (Antigravity round 33). */
let chosen: Language | null = null;

/** The language chosen by hand in this visit, even where the browser keeps no storage; null when none was. */
export function chosenLanguage(): Language | null {
  return chosen;
}

function applyLanguage(language: Language, persist: boolean) {
  // A choice is kept even when it is the language already shown: English picked while the browser's own language was
  // still loading was never stored, and the next visit went back to the browser's (Antigravity round 33).
  if (persist) chosen = language;
  if (persist && typeof window !== "undefined") {
    try {
      window.localStorage.setItem(LANGUAGE_STORAGE_KEY, language);
    } catch {
      // A browser that refuses storage still gets the language for this visit.
    }
  }
  // Screen readers and hyphenation read this, not just the eye - and the
  // boot script may already have painted the browser's language before a
  // choice of English or a failed load keeps `current` on "en", so sync
  // <html lang> even when `language === current`.
  if (typeof document !== "undefined") {
    document.documentElement.lang = LANGUAGE_INFO[language].htmlLang;
  }
  if (language === current) return;
  current = language;
  listeners.forEach((listener) => listener());
}

/**
 * Switches the interface language. A language that is built in switches at once; any other is
 * fetched first and switches when its sentences are there, which the returned promise reports.
 * If the fetch fails the language stays as it was.
 */
export function setLanguage(language: Language, persist = true): Promise<void> {
  requested = language;
  if (catalogues.isLoaded(language)) {
    applyLanguage(language, persist);
    return Promise.resolve();
  }
  return catalogues
    .load(language)
    .then(() => {
      if (requested === language) applyLanguage(language, persist);
    })
    .catch((error: unknown) => {
      tellPage(PROGRAM_FILE_MISSING_EVENT, String(error));
      if (requested === language) {
        requested = current;
        if (typeof document !== "undefined") {
          document.documentElement.lang = LANGUAGE_INFO[current].htmlLang;
        }
        tellPage(LANGUAGE_NOT_LOADED_EVENT, language);
      }
    });
}

/** Stored choice first, then what the browser asks for, then English. */
export function detectLanguage(): Language {
  if (typeof window === "undefined") return DEFAULT_LANGUAGE;
  try {
    const stored = window.localStorage.getItem(LANGUAGE_STORAGE_KEY);
    if (isLanguage(stored)) return stored;
  } catch {
    // Fall through to the browser's own preference.
  }
  const tags = window.navigator.languages?.length ? window.navigator.languages : [window.navigator.language];
  for (const tag of tags) {
    const language = languageFromTag(tag);
    if (language) return language;
  }
  return DEFAULT_LANGUAGE;
}

// In the browser the language the visitor will get starts loading as this module is read, before the start page
// mounts: by the time it asks for it (setLanguage(detectLanguage())), the sentences are mostly there already.
if (typeof window !== "undefined" && typeof document !== "undefined") {
  const detected = detectLanguage();
  if (!catalogues.isLoaded(detected)) void catalogues.load(detected).catch(() => undefined);
}

/**
 * Runs in the page head before anything is drawn and gives <html lang> the language detectLanguage will pick, so
 * a browser translator reads the page in its real language from the start. Read as English, a German page was
 * translated into German and "Hell" became "Hölle" (forum); a language layerling does not speak stays "en", and
 * the translator may turn it into that language (#681).
 */
export const LANGUAGE_BOOT_SCRIPT = `try{var m=${JSON.stringify(
  Object.fromEntries(LANGUAGES.map((language) => [language, LANGUAGE_INFO[language].htmlLang])),
)},a=${JSON.stringify(LANGUAGE_TAG_ALIASES)},h=Object.prototype.hasOwnProperty,l=null;try{var s=localStorage.getItem(${JSON.stringify(LANGUAGE_STORAGE_KEY)});if(h.call(m,s))l=s}catch(e){}if(!l){var t=navigator.languages&&navigator.languages.length?navigator.languages:[navigator.language];for(var i=0;i<t.length&&!l;i++){var p=String(t[i]||"").trim().toLowerCase().replace(/_/g,"-").split("-"),r=p.slice(0,2).join("-"),q=p.length>=3&&p[1].length===4?p[0]+"-"+p[2]:"";l=h.call(m,r)?r:h.call(a,r)?a[r]:q&&h.call(m,q)?q:q&&h.call(a,q)?a[q]:h.call(m,p[0])?p[0]:h.call(a,p[0])?a[p[0]]:null}}document.documentElement.lang=m[l||${JSON.stringify(DEFAULT_LANGUAGE)}]}catch(e){}`;

const pluralRulesCache = new Map<Language, Intl.PluralRules>();

/** The CLDR plural category for `count` in `language` (`zero`, `one`, `two`, `few`, `many`, `other`). */
export function pluralCategory(language: Language, count: number): PluralCategory {
  let rules = pluralRulesCache.get(language);
  if (!rules) {
    rules = new Intl.PluralRules(LANGUAGE_INFO[language].htmlLang);
    pluralRulesCache.set(language, rules);
  }
  return rules.select(count);
}

/** Whether a language writes a comma before the decimals; asked for every number in a message, so it is kept. */
const commaLanguages = new Map<Language, boolean>();
function writesDecimalComma(language: Language): boolean {
  let comma = commaLanguages.get(language);
  if (comma === undefined) {
    comma = new Intl.NumberFormat(numberLocale(language)).formatToParts(1.5).some((part) => part.type === "decimal" && part.value === ",");
    commaLanguages.set(language, comma);
  }
  return comma;
}

/**
 * A number, or a measure written with a point ("12.50 mm"), as people read it in this language: with a comma where it
 * writes one, its digits as they are. For notices, hints and buttons only: a field that is typed in, a file, a stored name
 * and the MCP bridge keep the point. Numbers handed to `t` as numbers are written this way by themselves.
 */
export function shownNumber(value: number | string, language: Language = current): string {
  const text = String(value);
  return writesDecimalComma(language) ? text.replace(/(\d)\.(?=\d)/g, "$1,") : text;
}

function interpolate(template: string, language: Language, values?: Record<string, string | number>): string {
  if (!values) return template;
  return template.replace(/\{(\w+)\}/g, (match, name: string) => {
    if (!Object.prototype.hasOwnProperty.call(values, name)) return match;
    const value = values[name];
    return typeof value === "number" ? shownNumber(value, language) : String(value);
  });
}

export function translate(
  language: Language,
  key: MessageKey,
  values?: Record<string, string | number>,
): string {
  return interpolate(catalogues.text(language, key), language, values);
}

/**
 * Picks the right plural form for `count` in `language`: exact 1 uses `oneKey`; every other
 * count asks `Intl.PluralRules` for its category and uses `${otherKey}.${category}` when the
 * active language defines it, otherwise `otherKey`. A message without a singular of its own passes the
 * same key twice; its 1 then takes the language's `one` form too, where there is one.
 */
export function translatePlural(
  language: Language,
  count: number,
  oneKey: MessageKey,
  otherKey: MessageKey,
  values?: Record<string, string | number>,
): string {
  const merged = values ? { count, ...values } : { count };
  if (count === 1 && oneKey !== otherKey) return translate(language, oneKey, merged);
  const category = pluralCategory(language, count);
  if (category !== "other") {
    const variant = catalogues.ownText(language, `${otherKey}.${category}`);
    if (variant !== undefined) return interpolate(variant, language, merged);
  }
  return translate(language, otherKey, merged);
}

/** Every wording a key can have in a language: its text and the plural forms that language adds to it. */
export function messageForms(language: Language, key: MessageKey): string[] {
  const variants = (["zero", "one", "two", "few", "many"] as const).flatMap((category) => catalogues.ownText(language, `${key}.${category}`) ?? []);
  return [translate(language, key), ...variants];
}

/** The everyday form: uses whatever language is current right now. */
export function t(key: MessageKey, values?: Record<string, string | number>): string {
  return translate(current, key, values);
}

/** The everyday plural form: picks `oneKey`, a language-specific variant of `otherKey`, or `otherKey`. */
export function tPlural(
  count: number,
  oneKey: MessageKey,
  otherKey: MessageKey,
  values?: Record<string, string | number>,
): string {
  return translatePlural(current, count, oneKey, otherKey, values);
}

/** Whether a text is one of the current language's own interface sentences, as it stands. */
export function isInterfaceSentence(text: string, language: Language = current): boolean {
  return catalogues.hasSentence(language, text);
}

/** A text that exists in some languages, in the current one or else in English. */
export function localizedText(text: { en: string } & Partial<Record<Language, string>>, language: Language): string {
  return (own.call(text, language) ? text[language] : undefined) || text.en;
}

/** The locale this language writes its numbers in. */
export function numberLocale(language: Language = current): string {
  return LANGUAGE_INFO[language].numberLocale;
}

export type { MessageKey };
