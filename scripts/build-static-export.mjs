import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { lowerPriority } from "./share-the-machine.mjs";

lowerPriority();

// Builds the static export that plain web hosting serves. This exists as a
// script rather than an npm one-liner because setting an environment variable
// inline is written differently on Windows and on everything else, and the
// export has to work on whichever machine is preparing the upload.
//
// Everything is started as `node <entry point>`: npm and npx are batch files on
// Windows, which recent Node versions refuse to spawn without a shell.
const repositoryRoot = dirname(dirname(fileURLToPath(import.meta.url)));

function run(args, extraEnvironment = {}) {
  const result = spawnSync(process.execPath, args, {
    cwd: repositoryRoot,
    stdio: "inherit",
    env: { ...process.env, ...extraEnvironment },
  });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}

run(["scripts/check-node-version.mjs"]);
run(["scripts/copy-occt-wasm.mjs"]);
run(["scripts/copy-manifold.mjs"]);
// Both load .ts files, which newer Node versions mention on every run (#819).
run(["--disable-warning=MODULE_TYPELESS_PACKAGE_JSON", "scripts/build-japanese-typeface.mjs"]);
run(["--disable-warning=MODULE_TYPELESS_PACKAGE_JSON", "scripts/build-guide.mjs"]);
run(["--disable-warning=MODULE_TYPELESS_PACKAGE_JSON", "scripts/split-whats-new.mjs"]);
run(["scripts/generate-graphite-theme.mjs"]);
// Next.js 16 builds with Turbopack unless told otherwise. The CAD worker is
// bundled by webpack, and the check below looks for its webpack runtime, so
// the export asks for webpack there. Next.js 15 builds with webpack already
// and does not know the flag (#217, #218).
const require = createRequire(import.meta.url);
let nextBin;
try {
  nextBin = require.resolve("next/dist/bin/next");
} catch {
  console.error("[build-static-export] next is not installed. Run `npm install` first.");
  process.exit(1);
}
const nextMajor = Number(require("next/package.json").version.split(".")[0]);
run([nextBin, "build", "apps/web", ...(nextMajor >= 16 ? ["--webpack"] : [])], { STATIC_EXPORT: "true", LAYERLING_BUILD_ID: `${Date.now()}` });
run(["scripts/verify-static-worker-assets.mjs"]);
run(["scripts/generate-service-worker.mjs"]);

console.log("Static export ready in apps/web/.next-export/");
