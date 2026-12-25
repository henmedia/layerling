import { readdir } from "node:fs/promises";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { isMainScript } from "./is-main-script.mjs";

// Where each language stands: how many of the interface's sentences it has, which are missing,
// which of its sentences have no English original any more, whose {placeholders} do not match,
// and how many guide chapters it has translated.
//
//   npm run i18n:status              a table, one line per language
//   npm run i18n:status -- ru        the missing sentences of one language, with their English text
//
// The exit code is 1 when something is wrong that a translator has to fix: a sentence the English
// catalogue no longer has, a mismatching placeholder, an empty sentence - and, for a language
// that is marked complete in languages.ts, a missing sentence or chapter. A language that is not
// complete may be missing sentences; it shows the English ones in their place.
const root = dirname(dirname(fileURLToPath(import.meta.url)));
const library = join(root, "apps", "web", "src", "lib");

const placeholders = (text) => [...String(text).matchAll(/\{([^{}\n]+)\}/g)].map((match) => match[1]).sort();
const PLURAL_SUFFIX = /\.(zero|one|two|few|many)$/;

/** What is wrong, missing and fine in `catalogue` measured against the English `english`. */
export function analyseCatalogue(english, catalogue) {
  const englishKeys = Object.keys(english);
  const own = Object.keys(catalogue);
  const baseOf = (key) => {
    if (Object.hasOwn(english, key) && english[key] !== undefined) return key;
    if (PLURAL_SUFFIX.test(key)) {
      const base = key.replace(PLURAL_SUFFIX, "");
      if (Object.hasOwn(english, base) && english[base] !== undefined && String(english[base]).includes("{count}")) return base;
    }
    return null;
  };
  const missing = englishKeys.filter((key) => !Object.hasOwn(catalogue, key) || catalogue[key] === undefined);
  const unknown = own.filter((key) => baseOf(key) === null);
  const empty = own.filter((key) => baseOf(key) !== null && catalogue[key] !== undefined && String(catalogue[key]).trim() === "");
  const mismatched = own.filter((key) => {
    const base = baseOf(key);
    return base !== null && catalogue[key] !== undefined && JSON.stringify(placeholders(english[base])) !== JSON.stringify(placeholders(catalogue[key]));
  });
  return {
    total: englishKeys.length,
    translated: englishKeys.length - missing.length,
    missing,
    unknown,
    empty,
    mismatched,
  };
}

async function guideChapterNumbers(code) {
  const directory = join(root, "docs", "guide", code);
  if (!existsSync(directory)) return [];
  return (await readdir(directory)).filter((name) => /^\d+-.+\.md$/.test(name)).map((name) => name.split("-")[0]).sort();
}

/** The guide chapters of a language by their number, against the English ones. */
export async function analyseGuide(language, englishChapters) {
  const english = englishChapters ?? (await guideChapterNumbers("en"));
  const own = await guideChapterNumbers(language);
  return { total: english.length, translated: english.filter((number) => own.includes(number)).length };
}

async function load(file, name) {
  const module = await import(pathToFileURL(join(library, file)).href);
  return module[name];
}

export async function loadRegistry() {
  const module = await import(pathToFileURL(join(library, "languages.ts")).href);
  return { languages: module.LANGUAGES, info: module.LANGUAGE_INFO };
}

export async function statusOfAll(onlyLanguage) {
  const { languages, info } = await loadRegistry();
  const nonEnglish = languages.filter((language) => language !== "en");
  const targetLanguages = onlyLanguage ? nonEnglish.filter((language) => language === onlyLanguage) : nonEnglish;
  const [english, englishChapters] = await Promise.all([load("messages.en.ts", "MESSAGES_EN"), guideChapterNumbers("en")]);
  const rows = [];
  for (const language of targetLanguages) {
    const catalogue = await load(`messages.${language}.ts`, `MESSAGES_${language.toUpperCase().replace(/-/g, "_")}`);
    const analysis = analyseCatalogue(english, catalogue);
    const guide = await analyseGuide(language, englishChapters);
    const problems = [];
    if (analysis.unknown.length) problems.push(`${analysis.unknown.length} sentence(s) without an English original`);
    if (analysis.mismatched.length) problems.push(`${analysis.mismatched.length} placeholder mismatch(es)`);
    if (analysis.empty.length) problems.push(`${analysis.empty.length} empty sentence(s)`);
    if (info[language].complete) {
      if (analysis.missing.length) problems.push(`${analysis.missing.length} missing sentence(s)`);
      if (guide.translated < guide.total) problems.push(`${guide.total - guide.translated} missing guide chapter(s)`);
    }
    rows.push({ language, name: info[language].name, complete: info[language].complete, analysis, guide, problems });
  }
  return { english, rows, knownLanguages: nonEnglish };
}

if (isMainScript(import.meta.url)) {
  const wanted = process.argv[2];
  const { english, rows, knownLanguages } = await statusOfAll(wanted);
  if (wanted) {
    const row = rows[0];
    if (!row) {
      console.error(`No language "${wanted}". Known: ${knownLanguages.join(", ") || "(only English)"}`);
      process.exit(2);
    }
    for (const key of row.analysis.missing) console.log(`${key}\n    ${String(english[key]).replace(/\n/g, " ")}`);
    for (const key of row.analysis.unknown) console.log(`${key}\n    (no English original any more: remove it)`);
    for (const key of row.analysis.empty) console.log(`${key}\n    (empty sentence)`);
    for (const key of row.analysis.mismatched) console.log(`${key}\n    (placeholders differ from English)`);
    console.log(`\n${row.name}: ${row.analysis.missing.length} of ${row.analysis.total} sentences missing`);
    process.exit(row.problems.length > 0 ? 1 : 0);
  } else {
    console.log("language        sentences            guide chapters    complete  problems");
    for (const row of rows) {
      const share = `${row.analysis.translated}/${row.analysis.total}`;
      const percent = `${Math.round((row.analysis.translated / row.analysis.total) * 100)} %`;
      console.log(`${row.language.padEnd(2)} ${row.name.padEnd(12)} ${share.padEnd(11)} ${percent.padStart(5)}      ${`${row.guide.translated}/${row.guide.total}`.padEnd(14)}  ${String(row.complete).padEnd(8)}  ${row.problems.join("; ") || "-"}`);
    }
    if (rows.length === 0) console.log("(only English so far)");
    process.exit(rows.some((row) => row.problems.length > 0) ? 1 : 0);
  }
}
