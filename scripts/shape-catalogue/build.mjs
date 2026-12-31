/**
 * Builds the shape catalogue as a PDF: npm run shapes:pdf [-- output.pdf]
 * Names, settings, ranges and hints come from the editor's code (collect.ts), the purpose and example of each shape
 * from docs/shape-catalogue/texts.en.json. A shape without a text stops the build. English only for now.
 * Needs Edge or Chrome (CHROME_PATH) to print.
 */
import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { findChromium } from "../find-chromium.mjs";
import { loadCatalogue, root } from "./load.mjs";
import { prepare, renderPage } from "./page.mjs";

const HOW_TO = [
  ["Range or choices", "For a number this is what the slider offers; lengths are in mm, angles in degrees. A + means you may type a larger value into the field, up to 100,000; where typing goes to another limit, that limit is given. Some limits depend on the size of the shape; they are given for a new shape as it comes from the library."],
  ["Starts at", "The value a new shape has. Your own saved defaults can change it, and so can the play measured for your printer."],
  ["Shown with …", "These settings appear only when another setting has the value named, for example a switch that is on or off or a number above 0."],
  ["Solid or hole", "Every shape is a solid or a hole. A hole removes material from the solids it is grouped with. Colour is chosen on the Solid button, and every shape can be made transparent."],
  ["Position and rotation", "Every shape can be moved and turned, by dragging its handles or by typing numbers. These are not repeated for each shape."],
  ["Own settings", "Some shapes have panels of their own, for example the layers of a name tag or the pockets of a tool insert. Simple shapes also have the switch “Keep-shape zone”, which makes them a helper: what they cover in another body stays as it is while that body is scaled or stretched. The user guide on layerling.com explains them."],
];

/** Laying out and printing take some 10 seconds each. */
const BROWSER_LIMIT_MS = 240_000;

const output = path.resolve(process.argv[2] ?? path.join(root, "output", "layerling-shapes-en.pdf"));
const { sections, problems } = await loadCatalogue();
if (problems.length) throw new Error(`Shape catalogue: ${problems.length} problem(s) while reading the settings:\n${problems.join("\n")}`);
const texts = JSON.parse(readFileSync(path.join(root, "docs/shape-catalogue/texts.en.json"), "utf8"));
const { version } = JSON.parse(readFileSync(path.join(root, "package.json"), "utf8"));
const publicDir = path.join(root, "apps/web/public");
const assetUrl = (file) => {
  const asset = path.join(publicDir, file);
  if (!existsSync(asset)) throw new Error(`Shape catalogue: the picture ${asset} is missing.`);
  return pathToFileURL(asset).href;
};
const html = renderPage({ sections: prepare(sections, texts), version, howTo: HOW_TO, wordmark: assetUrl("assets/layerling/layerling-wordmark-light.svg"), assetUrl });

const browser = findChromium();
if (!browser) throw new Error("Shape catalogue: no Edge or Chrome found. Set CHROME_PATH.");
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
