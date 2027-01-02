/**
 * Builds the 5 compact printable PDF guides (`cheatsheet`, `3dprint`, `sketch`, `quickstart`,
 * `hardware`) from the editor's own constants and message tables.
 *
 *   npm run guides:pdf -- [--only <id>] [--lang <code> | --all] [outDir]
 *
 * Run `npm run guide` first so `tool-cards.json` is up to date.
 */
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { lowerPriority } from "../share-the-machine.mjs";
import { printHtmlToPdf } from "../catalogue-print/print.mjs";
import { GUIDE_IDS, root, withPdfGuides } from "./load.mjs";
import { renderGuidePage } from "./page.mjs";

const CONCURRENCY = 5;

export const guideFile = (guideId, language) =>
  `layerling-${guideId}${language === "en" ? "" : `-${language}`}.pdf`;

const publicDir = path.join(root, "apps/web/public");
const assetUrl = (file) => {
  const asset = path.join(publicDir, file);
  if (!existsSync(asset)) throw new Error(`PDF guides: missing asset ${asset}.`);
  return pathToFileURL(asset).href;
};

function parseArgs(argv) {
  let language = "en";
  let all = false;
  let only = null;
  let target = null;
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === "--all") all = true;
    else if (argv[i] === "--lang" && argv[i + 1]) language = argv[++i];
    else if (argv[i] === "--only" && argv[i + 1]) only = argv[++i];
    else target = argv[i];
  }
  const guides = only ? [only] : GUIDE_IDS;
  for (const g of guides) {
    if (!GUIDE_IDS.includes(g)) throw new Error(`Unknown guide "${g}". Expected one of: ${GUIDE_IDS.join(", ")}`);
  }
  return { language, all, guides, target };
}

function runLangWorker(scriptPath, language, only, outDir) {
  const args = [scriptPath, "--lang", language];
  if (only) args.push("--only", only);
  args.push(outDir);
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, args, { stdio: "inherit" });
    child.on("error", reject);
    child.on("close", (code) => (code === 0 ? resolve() : reject(new Error(`guides:pdf (${language}) exited with ${code}`))));
  });
}

async function main() {
  lowerPriority();
  const { language, all, guides, target } = parseArgs(process.argv.slice(2));
  const outDir = target ? path.resolve(target) : path.join(root, "apps/web/public/downloads");
  const wordmark = assetUrl("assets/layerling/layerling-wordmark-light.svg");

  if (all) {
    const { LANGUAGES } = await withPdfGuides(async (_collect, languages) => ({ LANGUAGES: [...languages] }), { requireGuide: false });
    const only = guides.length === 1 ? guides[0] : null;
    const scriptPath = fileURLToPath(import.meta.url);
    console.log(`${guides.length * LANGUAGES.length} PDFs (${guides.length} guides × ${LANGUAGES.length} languages), ${CONCURRENCY} languages at once`);
    const queue = [...LANGUAGES];
    const workers = Array.from({ length: Math.min(CONCURRENCY, queue.length) }, async () => {
      while (queue.length > 0) {
        const lang = queue.shift();
        await runLangWorker(scriptPath, lang, only, outDir);
      }
    });
    await Promise.all(workers);
    return;
  }

  await withPdfGuides(async (collectGuide, languages) => {
    if (!languages.includes(language)) throw new Error(`Unknown language "${language}".`);
    for (const guideId of guides) {
      const data = await collectGuide(guideId, language);
      const html = renderGuidePage({ ...data, wordmark });
      printHtmlToPdf({
        html,
        output: path.join(outDir, guideFile(guideId, language)),
        label: `PDF guide (${guideId}, ${language})`,
        tempPrefix: `layerling-guide-${guideId}-`,
        formatSummary: ({ output, pages, sizeMb }) => `${output} (${pages} pages, ${sizeMb} MB)`,
      });
    }
  });
}

const isEntry = path.resolve(process.argv[1] || "") === path.resolve(fileURLToPath(import.meta.url));
if (isEntry) {
  main().catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  });
}
