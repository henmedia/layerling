/**
 * Builds the shape catalogue as PDFs, one per language of the program:
 *   npm run shapes:pdf [-- output.pdf]            English
 *   npm run shapes:pdf -- --lang de [output.pdf]  one language
 *   npm run shapes:pdf -- --all folder            every language into that folder, several at once
 * Names, settings, ranges and hints come from the editor's code (collect.ts), the purpose and example of each shape
 * from docs/shape-catalogue/texts.<lang>.json, the pages' own sentences from ui.<lang>.json there. A missing text
 * stops that language's build. Needs Edge or Chrome (CHROME_PATH) to print.
 */
import { existsSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { printHtmlToPdf, runCatalogueCli } from "../catalogue-print/print.mjs";
import { root, withCatalogue } from "./load.mjs";
import { prepare, renderPage } from "./page.mjs";

/** The file a language's catalogue is published under: English keeps the name it has had. */
export const catalogueFile = (language) => (language === "en" ? "layerling-shapes.pdf" : `layerling-shapes-${language}.pdf`);

const publicDir = path.join(root, "apps/web/public");
const assetUrl = (file) => {
  const asset = path.join(publicDir, file);
  if (!existsSync(asset)) throw new Error(`Shape catalogue: the picture ${asset} is missing.`);
  return pathToFileURL(asset).href;
};

function print(catalogue, output) {
  const { sections, problems, texts, strings, language, htmlLang, locale, version } = catalogue;
  if (problems.length) throw new Error(`Shape catalogue: ${problems.length} problem(s) while reading the settings:\n${problems.join("\n")}`);
  const html = renderPage({ sections: prepare(sections, texts, strings, language), version, strings, language, htmlLang, locale, wordmark: assetUrl("assets/layerling/layerling-wordmark-light.svg"), assetUrl });
  const shapes = sections.reduce((sum, section) => sum + section.shapes.length, 0);
  printHtmlToPdf({
    html,
    output,
    label: "Shape catalogue",
    tempPrefix: "layerling-catalogue-",
    formatSummary: ({ output: out, pages, sizeMb }) => `${out}\n${shapes} shapes, ${pages} pages, ${sizeMb} MB`,
  });
}

await runCatalogueCli({
  entryUrl: import.meta.url,
  root,
  label: "Shape catalogue",
  catalogueFile,
  withData: withCatalogue,
  printOne: print,
});
