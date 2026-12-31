/**
 * Builds the shape catalogue as PDFs, one per language of the program:
 *   npm run shapes:pdf [-- output.pdf]            English
 *   npm run shapes:pdf -- --lang de [output.pdf]  one language
 *   npm run shapes:pdf -- --all folder            every language into that folder, several at once
 * Names, settings, ranges and hints come from the editor's code (collect.ts), the purpose and example of each shape
 * from docs/shape-catalogue/texts.<lang>.json, the pages' own sentences from ui.<lang>.json there. A missing text
 * stops that language's build. Needs Edge or Chrome (CHROME_PATH) to print.
 */
import { spawn, spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { findChromium } from "../find-chromium.mjs";
import { lowerPriority } from "../share-the-machine.mjs";
import { root, withCatalogue } from "./load.mjs";
import { prepare, renderPage } from "./page.mjs";

lowerPriority();

/** Laying out and printing take some 10 seconds each. */
const BROWSER_LIMIT_MS = 240_000;

/** The file a language's catalogue is published under: English keeps the name it has had. */
export const catalogueFile = (language) => (language === "en" ? "layerling-shapes.pdf" : `layerling-shapes-${language}.pdf`);

const args = process.argv.slice(2);
const every = args[0] === "--all";
const chosen = args[0] === "--lang" ? args[1] : "en";
const target = args[0] === "--all" ? args[1] : args[0] === "--lang" ? args[2] : args[0];
if (every && !target) throw new Error("Shape catalogue: --all needs a folder.");

const publicDir = path.join(root, "apps/web/public");
const assetUrl = (file) => {
  const asset = path.join(publicDir, file);
  if (!existsSync(asset)) throw new Error(`Shape catalogue: the picture ${asset} is missing.`);
  return pathToFileURL(asset).href;
};
const browser = findChromium();
if (!browser) throw new Error("Shape catalogue: no Edge or Chrome found. Set CHROME_PATH.");

function print(catalogue, output) {
  const { sections, problems, texts, strings, language, htmlLang, locale, version } = catalogue;
  if (problems.length) throw new Error(`Shape catalogue: ${problems.length} problem(s) while reading the settings:\n${problems.join("\n")}`);
  const html = renderPage({ sections: prepare(sections, texts, strings, language), version, strings, language, htmlLang, locale, wordmark: assetUrl("assets/layerling/layerling-wordmark-light.svg"), assetUrl });
  const work = mkdtempSync(path.join(os.tmpdir(), "layerling-catalogue-"));
  try {
    const page = path.join(work, "catalogue.html");
    writeFileSync(page, html);
    mkdirSync(path.dirname(output), { recursive: true });
    const common = ["--headless=new", "--disable-gpu", "--allow-file-access-from-files", `--user-data-dir=${path.join(work, "profile")}`, "--virtual-time-budget=60000"];
    const run = (args, options) => {
      const result = spawnSync(browser, [...common, ...args, pathToFileURL(page).href], { timeout: BROWSER_LIMIT_MS, ...options });
      if (result.error) throw new Error(`Shape catalogue: ${browser} did not finish: ${result.error.message}`);
      return result;
    };
    const check = run(["--dump-dom"], { encoding: "utf8", maxBuffer: 256 * 1024 * 1024 });
    const state = /<body data-overflow="([^"]*)" data-pages="(\d+)"/.exec(check.stdout ?? "");
    if (!state) throw new Error("Shape catalogue: the page did not finish laying out.");
    if (state[1] !== "0") throw new Error(`Shape catalogue: sheets too full: ${state[1]}`);
    // Printed beside the target first: a failed print leaves the catalogue that is there.
    const printed = path.join(work, "catalogue.pdf");
    run(["--no-pdf-header-footer", "--generate-pdf-document-outline", `--print-to-pdf=${printed}`], { stdio: "ignore" });
    if (!existsSync(printed)) throw new Error("Shape catalogue: the browser wrote no PDF.");
    try {
      copyFileSync(printed, output);
    } catch (error) {
      throw new Error(`Shape catalogue: ${output} cannot be written (open in another program?): ${error.message}`);
    }
    const shapes = sections.reduce((sum, section) => sum + section.shapes.length, 0);
    console.log(`${output}\n${shapes} shapes, ${state[2]} pages, ${(statSync(output).size / 1e6).toFixed(1)} MB`);
  } finally {
    rmSync(work, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  }
}

/** Several languages at once, each in a process of its own: reading one and printing it takes about a minute. */
async function printAll(languages) {
  // Half the processors, and no more than the free memory carries (a server and a browser each).
  const atOnce = Math.max(1, Math.min(8, Math.floor(os.availableParallelism() / 2), Math.floor(os.freemem() / 1.5e9)));
  const waiting = [...languages];
  const failed = [];
  const one = (language) => new Promise((done) => {
    const output = path.resolve(target, catalogueFile(language));
    const child = spawn(process.execPath, [fileURLToPath(import.meta.url), "--lang", language, output], { cwd: root, stdio: ["ignore", "pipe", "pipe"] });
    let said = "";
    let errors = "";
    child.stdout.on("data", (data) => (said += data));
    child.stderr.on("data", (data) => (errors += data));
    // A process that cannot be started reports "error" and may or may not report "close" afterwards.
    let settled = false;
    const finish = (problem) => {
      if (settled) return;
      settled = true;
      process.stdout.write(said);
      if (problem) {
        failed.push(language);
        console.error(`Shape catalogue (${language}) failed: ${problem}`);
      }
      done();
    };
    child.on("error", (error) => finish(error.message));
    child.on("close", (code, signal) => finish(code === 0 ? "" : errors.slice(-2000) || `ended by ${signal ?? code}`));
  });
  console.log(`${languages.length} languages, ${atOnce} at once`);
  await Promise.all(Array.from({ length: atOnce }, async () => {
    while (waiting.length) await one(waiting.shift());
  }));
  // One language that cannot be built does not keep the others from the release.
  if (failed.length) throw new Error(`Shape catalogue: ${failed.length} language(s) not built: ${failed.join(", ")}`);
}

if (every) {
  await printAll(await withCatalogue(async (read, languages) => languages));
} else {
  await withCatalogue(async (read, languages) => {
    if (!languages.includes(chosen)) throw new Error(`Shape catalogue: there is no language "${chosen}".`);
    print(await read(chosen), path.resolve(target ?? path.join(root, "output", catalogueFile(chosen))));
  });
}
