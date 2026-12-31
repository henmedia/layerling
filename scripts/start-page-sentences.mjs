import { readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

// The start page shows some 800 of the more than 10,000 sentences of the interface, and every visitor loaded all of
// them before it could be used: 240 KB of English, and as much again for another language. The production build
// (next.config.ts) therefore splits each lib/messages.<language>.ts in two: what the start page can show, and the
// rest, which comes along with the editor and every other part that is loaded later (lib/i18n.ts). The source files
// stay whole, and so does what `next dev`, the server and the tests read.
//
// Which sentences these are is read from the program itself, at each build: every key that stands in a file the start
// page loads at once. Nobody has to keep a list.

const webSource = join(dirname(dirname(fileURLToPath(import.meta.url))), "apps", "web", "src");
const ENTRIES = ["app/page.tsx", "app/layout.tsx", "app/error.tsx"];
const KEY_LINE = /^\s+"([^"]+)":/;
const PLURAL_FORM = /\.(?:zero|one|two|few|many)$/;

const isCatalogue = (file) => /[\\/]messages\.[a-z-]+\.ts$/.test(file);

/** What a file imports as it is loaded: no types, and nothing fetched later with import(). */
export function importsOf(source) {
  const found = [];
  for (const match of source.matchAll(/^(?:import|export)\s+(?!type\b)(?:[^"';]*?\sfrom\s+)?["']([^"']+)["']/gm)) {
    const names = /^(?:import|export)\s*\{([^}]*)\}/.exec(match[0])?.[1].split(",").map((name) => name.trim()).filter(Boolean);
    if (names?.length && names.every((name) => name.startsWith("type "))) continue;
    found.push(match[1]);
  }
  return found;
}

function fileOf(specifier, from) {
  const base = specifier.startsWith("@/") ? join(webSource, specifier.slice(2)) : specifier.startsWith(".") ? join(dirname(from), specifier) : null;
  if (!base) return null;
  return [base, `${base}.ts`, `${base}.tsx`, join(base, "index.ts"), join(base, "index.tsx")].find((file) => statSync(file, { throwIfNoEntry: false })?.isFile()) ?? null;
}

/** The keys of a catalogue, in the order of its lines. */
export function keysOf(source) {
  return source.split(/\r?\n/).flatMap((line) => KEY_LINE.exec(line)?.[1] ?? []);
}

/** Every file loaded together with these (paths under apps/web/src), themselves included. */
export function filesLoadedBy(entries) {
  const files = new Set();
  const queue = entries.map((entry) => join(webSource, entry));
  while (queue.length > 0) {
    const file = queue.pop();
    if (files.has(file)) continue;
    files.add(file);
    if (isCatalogue(file)) continue;
    for (const specifier of importsOf(readFileSync(file, "utf8"))) {
      const next = fileOf(specifier, file);
      if (next) queue.push(next);
    }
  }
  return [...files];
}

/** The files the start page loads at once, and the keys of the sentences they can show. */
export function readStartPageSentences() {
  const english = join(webSource, "lib", "messages.en.ts");
  const all = keysOf(readFileSync(english, "utf8"));
  const known = new Set(all);
  const keys = new Set();
  const files = filesLoadedBy(ENTRIES);
  for (const file of files) {
    if (isCatalogue(file)) continue;
    const source = readFileSync(file, "utf8");
    for (const [, text] of source.matchAll(/["'`]([\w.-]+)["'`]/g)) if (known.has(text)) keys.add(text);
    // A key put together, t(`area.${name}`): all that begin like this.
    for (const [, start] of source.matchAll(/`([\w-]+\.[\w.-]*)\$\{/g)) for (const key of all) if (key.startsWith(start)) keys.add(key);
  }
  return { keys, files: [...files, english] };
}

let read = null;
/** The same, read once per build. */
export function startPageSentences() {
  return (read ??= readStartPageSentences());
}

/** Half of a catalogue: its `start` or its `rest`. The forms a language adds for counting go with their sentence. */
export function partOfCatalogue(source, part, keys) {
  return source.split("\n").filter((line) => {
    const key = KEY_LINE.exec(line)?.[1];
    if (key === undefined) return true;
    return (keys.has(key) || keys.has(key.replace(PLURAL_FORM, ""))) === (part === "start");
  }).join("\n");
}
