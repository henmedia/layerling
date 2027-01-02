/**
 * Builds the Tools, Settings & Shortcuts reference as PDFs, one per language of the program:
 *   npm run tools:pdf [-- output.pdf]            English
 *   npm run tools:pdf -- --lang de [output.pdf]  one language
 *   npm run tools:pdf -- --all folder            every language into that folder, several at once
 * All names, defaults, tools and shortcuts come directly from the editor's own code and messages.<lang>.ts.
 * Page chrome strings live in docs/tools-catalogue/ui.<lang>.json. Needs Edge or Chrome (CHROME_PATH) to print.
 */
import { existsSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { printHtmlToPdf, runCatalogueCli } from "../catalogue-print/print.mjs";
import { root, withToolsCatalogue } from "./load.mjs";
import { renderPage } from "./page.mjs";

/** The file a language's tools catalogue is published under: English uses layerling-tools.pdf. */
export const catalogueFile = (language) => (language === "en" ? "layerling-tools.pdf" : `layerling-tools-${language}.pdf`);

const publicDir = path.join(root, "apps/web/public");
const assetUrl = (file) => {
  const asset = path.join(publicDir, file);
  if (!existsSync(asset)) throw new Error(`Tools catalogue: the picture ${asset} is missing.`);
  return pathToFileURL(asset).href;
};

function print(catalogue, output) {
  const { chapters, counts, strings, language, htmlLang, locale, version } = catalogue;
  const html = renderPage({
    chapters,
    counts,
    version,
    strings,
    language,
    htmlLang,
    locale,
    wordmark: assetUrl("assets/layerling/layerling-wordmark-light.svg"),
  });
  printHtmlToPdf({
    html,
    output,
    label: "Tools catalogue",
    tempPrefix: "layerling-tools-catalogue-",
    formatSummary: ({ output: out, pages, sizeMb }) =>
      `${out}\n${counts.settings} settings, ${counts.tools} tools, ${counts.shortcuts} shortcuts, ${pages} pages, ${sizeMb} MB`,
  });
}

await runCatalogueCli({
  entryUrl: import.meta.url,
  root,
  label: "Tools catalogue",
  catalogueFile,
  withData: withToolsCatalogue,
  printOne: print,
});
