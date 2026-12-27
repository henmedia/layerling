// Stages the occt-wasm runtime (Emscripten glue + 22 MB WASM) into the web app's
// public/ folder so the STEP exporter can load it lazily at runtime. The kernel is
// imported via a webpackIgnore dynamic import from /occt/, deliberately bypassing
// the Next.js bundler — Emscripten glue does not survive bundling. The copied files
// are gitignored; this script runs before dev/build to recreate them from the package.
import { cp, mkdir, readFile, readdir, rm } from "node:fs/promises";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { isMainScript } from "./is-main-script.mjs";

const defaultRoot = join(dirname(fileURLToPath(import.meta.url)), "..");

// The kernel carries OCCT (LGPL-2.1 + OCCT exception), RapidJSON (MIT), and the occt-wasm
// facade (MIT / Apache-2.0): every licence file named in SOURCE.txt travels with the binary.
export const OCCT_NOTICE_FILES = [
  "LICENSE_LGPL_21.txt",
  "OCCT_LGPL_EXCEPTION.txt",
  "LICENSE_RAPIDJSON.txt",
  "LICENSE-MIT",
  "LICENSE-APACHE",
  "SOURCE.txt",
];

export async function stageOcctWasm(root = defaultRoot) {
  const pkg = join(root, "node_modules", "occt-wasm");
  const src = join(pkg, "dist");
  const occtRoot = join(root, "apps", "web", "public", "occt");

  if (!existsSync(src)) {
    throw new Error(`[copy-occt-wasm] occt-wasm not installed at ${src}. Run \`npm install\` first.`);
  }

  // The files keep their names from one kernel release to the next, so a browser
  // could pair freshly bundled app code with a cached older kernel. Each version
  // gets its own folder instead; the app reads the same version at build time.
  const { version } = JSON.parse(await readFile(join(pkg, "package.json"), "utf8"));
  const dest = join(occtRoot, version);
  await mkdir(occtRoot, { recursive: true });
  for (const entry of await readdir(occtRoot)) {
    if (entry !== version) await rm(join(occtRoot, entry), { recursive: true, force: true });
  }
  await mkdir(dest, { recursive: true });

  const entries = await readdir(src);
  const wanted = entries.filter((name) => name.endsWith(".js") || name.endsWith(".wasm"));
  await Promise.all(wanted.map((name) => cp(join(src, name), join(dest, name))));

  const notices = OCCT_NOTICE_FILES.filter((name) => existsSync(join(pkg, name)));
  await Promise.all(notices.map((name) => cp(join(pkg, name), join(dest, name))));

  return { version, dest, wanted, notices };
}

if (isMainScript(import.meta.url)) {
  try {
    const { version, wanted } = await stageOcctWasm();
    console.log(`[copy-occt-wasm] staged ${wanted.length} files into apps/web/public/occt/${version}/`);
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exit(1);
  }
}
