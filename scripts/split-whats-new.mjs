import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { isMainScript } from "./is-main-script.mjs";

// Writes "What's new" once per language into apps/web/public/whats-new/<language>.json: each card's texts in English
// and in that language only. apps/web/src/lib/whatsNew.json stays the one file kept in Git - the release adds its
// cards there, and an installation fetches it from GitHub to preview an update - but it carries every card in all 27
// languages, 2.3 MB, which every returning visitor loaded after each update to read one of them (Antigravity round
// 31). Run with the guide on every dev, build and export run; the folder is not kept in Git.

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const source = join(root, "apps", "web", "src", "lib", "whatsNew.json");
const target = join(root, "apps", "web", "public", "whats-new");

const { LANGUAGES } = await import(pathToFileURL(join(root, "apps", "web", "src", "lib", "languages.ts")).href);

/** A text in several languages: an object with an English string. */
function isText(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value) && typeof value.en === "string";
}

/** `value` with every text cut down to English and `language`. */
export function forLanguage(value, language) {
  if (Array.isArray(value)) return value.map((item) => forLanguage(item, language));
  if (isText(value)) {
    const own = value[language];
    return language !== "en" && typeof own === "string" ? { en: value.en, [language]: own } : { en: value.en };
  }
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, forLanguage(item, language)]));
  return value;
}

async function main() {
  const entries = JSON.parse(await readFile(source, "utf8"));
  await rm(target, { recursive: true, force: true });
  await mkdir(target, { recursive: true });
  let largest = 0;
  for (const language of LANGUAGES) {
    const text = JSON.stringify(forLanguage(entries, language));
    largest = Math.max(largest, text.length);
    await writeFile(join(target, `${language}.json`), text);
  }
  console.log(`What's new: ${LANGUAGES.length} languages, at most ${Math.round(largest / 1024)} KB each`);
}

if (isMainScript(import.meta.url)) await main();
