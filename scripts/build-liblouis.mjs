// Builds liblouis (contracted braille, Discussion #2947) to WebAssembly and copies the UEB tables next to it
// into apps/web/public/liblouis/. The results are checked in; this script is only needed for a new liblouis
// version. It needs Emscripten on the PATH (source emsdk_env first) and the unpacked release tarball:
//
//   node scripts/build-liblouis.mjs <path to liblouis-x.y.z>
//
// liblouis is LGPL-2.1-or-later (https://github.com/liblouis/liblouis), built here unchanged.
import { execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const source = process.argv[2] && resolve(process.argv[2]);
if (!source) {
  console.error("usage: node scripts/build-liblouis.mjs <path to the unpacked liblouis release>");
  process.exit(1);
}

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const dest = join(root, "apps", "web", "public", "liblouis");
const version = /AC_INIT\(\[liblouis\],\s*\[([\d.]+)\]/i.exec(readFileSync(join(source, "configure.ac"), "utf8"))?.[1];
if (!version) throw new Error(`no liblouis version found in ${source}/configure.ac`);

// What ./configure would generate; liblouis needs nothing else for this build.
const work = mkdtempSync(join(tmpdir(), "liblouis-"));
writeFileSync(join(work, "config.h"), `#define PACKAGE_VERSION "${version}"\n#define VERSION "${version}"\n#define TABLESDIR "/tables"\n`);
writeFileSync(
  join(work, "liblouis.h"),
  readFileSync(join(source, "liblouis", "liblouis.h.in"), "utf8").replace("typedef @WIDECHAR_TYPE@ widechar", "typedef unsigned short int widechar"),
);

const units = [
  "commonTranslationFunctions",
  "compileTranslationTable",
  "logging",
  "lou_backTranslateString",
  "lou_translateString",
  "maketable",
  "metadata",
  "pattern",
  "utils",
];

mkdirSync(join(dest, "tables"), { recursive: true });
const args = [
    "-Os",
    "-w",
    "-DHAVE_CONFIG_H",
    `-I${work}`,
    `-I${join(source, "liblouis")}`,
    ...units.map((unit) => join(source, "liblouis", `${unit}.c`)),
    "-sMODULARIZE",
    "-sEXPORT_ES6",
    "-sENVIRONMENT=web,worker,node",
    "-sFORCE_FILESYSTEM",
    "-sALLOW_MEMORY_GROWTH",
    "-sEXPORTED_FUNCTIONS=_lou_translateString,_lou_checkTable,_lou_free,_lou_version,_malloc,_free",
    "-sEXPORTED_RUNTIME_METHODS=FS,ccall,cwrap,getValue,setValue,HEAPU16,HEAP32",
    "-o",
    join(dest, "liblouis.js"),
];
// On Windows emcc is a batch file and needs a shell, which splits unquoted paths at their spaces.
const windows = process.platform === "win32";
execFileSync("emcc", windows ? args.map((arg) => `"${arg}"`) : args, { stdio: "inherit", shell: windows });

// The table of UEB grade 2 and everything it includes.
const tables = new Set();
function collect(name) {
  if (tables.has(name)) return;
  tables.add(name);
  for (const match of readFileSync(join(source, "tables", name), "latin1").matchAll(/^include\s+(\S+)/gm)) collect(match[1]);
}
collect("en-ueb-g2.ctb");
for (const name of tables) copyFileSync(join(source, "tables", name), join(dest, "tables", name));

copyFileSync(join(source, "COPYING.LESSER"), join(dest, "COPYING.LESSER"));
writeFileSync(
  join(dest, "README.txt"),
  `liblouis ${version}, the braille translator (https://github.com/liblouis/liblouis), LGPL-2.1-or-later, see COPYING.LESSER.\n` +
    `Corresponding source release: https://github.com/liblouis/liblouis/releases/tag/v${version}\n` +
    "Built unchanged to WebAssembly by scripts/build-liblouis.mjs (https://github.com/henmedia/layerling/blob/main/scripts/build-liblouis.mjs);\n" +
    "the files under tables/ are liblouis' own. To rebuild with a modified liblouis, install Emscripten and run:\n" +
    `  node scripts/build-liblouis.mjs <path to unpacked liblouis-${version} source>\n`,
);
rmSync(work, { recursive: true, force: true });
console.log(`[build-liblouis] liblouis ${version} and ${tables.size} tables written to apps/web/public/liblouis`);
