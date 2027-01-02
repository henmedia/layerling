import { spawn, spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, rmSync, statSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { findChromium } from "../find-chromium.mjs";
import { lowerPriority } from "../share-the-machine.mjs";

/** Laying out and printing take some 10 seconds each. */
export const BROWSER_LIMIT_MS = 240_000;

export function parseCatalogueArgs(argv, label) {
  const every = argv[0] === "--all";
  const chosen = argv[0] === "--lang" ? argv[1] : "en";
  const target = argv[0] === "--all" ? argv[1] : argv[0] === "--lang" ? argv[2] : argv[0];
  if (every && !target) throw new Error(`${label}: --all needs a folder.`);
  return { every, chosen, target };
}

export function printHtmlToPdf({ html, output, label, tempPrefix = "layerling-catalogue-", formatSummary }) {
  const browser = findChromium();
  if (!browser) throw new Error(`${label}: no Edge or Chrome found. Set CHROME_PATH.`);
  const work = mkdtempSync(path.join(os.tmpdir(), tempPrefix));
  try {
    const page = path.join(work, "catalogue.html");
    writeFileSync(page, html);
    mkdirSync(path.dirname(output), { recursive: true });
    const common = ["--headless=new", "--disable-gpu", "--allow-file-access-from-files", `--user-data-dir=${path.join(work, "profile")}`, "--virtual-time-budget=60000"];
    const run = (args, options) => {
      const result = spawnSync(browser, [...common, ...args, pathToFileURL(page).href], { timeout: BROWSER_LIMIT_MS, ...options });
      if (result.error) throw new Error(`${label}: ${browser} did not finish: ${result.error.message}`);
      return result;
    };
    const check = run(["--dump-dom"], { encoding: "utf8", maxBuffer: 256 * 1024 * 1024 });
    const state = /<body data-overflow="([^"]*)" data-pages="(\d+)"/.exec(check.stdout ?? "");
    if (!state) throw new Error(`${label}: the page did not finish laying out.`);
    if (state[1] !== "0") throw new Error(`${label}: sheets too full: ${state[1]}`);
    // Printed beside the target first: a failed print leaves the catalogue that is there.
    const printed = path.join(work, "catalogue.pdf");
    run(["--no-pdf-header-footer", "--generate-pdf-document-outline", `--print-to-pdf=${printed}`], { stdio: "ignore" });
    if (!existsSync(printed)) throw new Error(`${label}: the browser wrote no PDF.`);
    try {
      copyFileSync(printed, output);
    } catch (error) {
      throw new Error(`${label}: ${output} cannot be written (open in another program?): ${error.message}`);
    }
    const pages = Number(state[2]);
    const sizeMb = (statSync(output).size / 1e6).toFixed(1);
    console.log(formatSummary ? formatSummary({ output, pages, sizeMb }) : `${output}\n${pages} pages, ${sizeMb} MB`);
    return { pages, sizeMb };
  } finally {
    rmSync(work, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  }
}

/** Runs either `--all <folder>` (parallel child processes) or a single `--lang <l> [output]` build. */
export async function runCatalogueCli({ entryUrl, root, label, catalogueFile, withData, printOne, argv = process.argv.slice(2) }) {
  lowerPriority();
  const { every, chosen, target } = parseCatalogueArgs(argv, label);
  const browser = findChromium();
  if (!browser) throw new Error(`${label}: no Edge or Chrome found. Set CHROME_PATH.`);

  if (every) {
    const languages = await withData(async (_read, list) => list);
    // Half the processors, and no more than the free memory carries (a server and a browser each).
    const atOnce = Math.max(1, Math.min(8, Math.floor(os.availableParallelism() / 2), Math.floor(os.freemem() / 1.5e9)));
    const waiting = [...languages];
    const failed = [];
    const one = (language) => new Promise((done) => {
      const output = path.resolve(target, catalogueFile(language));
      const child = spawn(process.execPath, [fileURLToPath(entryUrl), "--lang", language, output], { cwd: root, stdio: ["ignore", "pipe", "pipe"] });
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
          console.error(`${label} (${language}) failed: ${problem}`);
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
    if (failed.length) throw new Error(`${label}: ${failed.length} language(s) not built: ${failed.join(", ")}`);
    return;
  }

  await withData(async (read, languages) => {
    if (!languages.includes(chosen)) throw new Error(`${label}: there is no language "${chosen}".`);
    printOne(await read(chosen), path.resolve(target ?? path.join(root, "output", catalogueFile(chosen))));
  });
}
