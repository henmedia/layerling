import type { NextConfig } from "next";
import { readFileSync } from "node:fs";
import path from "node:path";

const isStaticExport = process.env.STATIC_EXPORT === "true";
// Set by docker/Dockerfile only: a build by hand keeps working with `next start`, which refuses a standalone build.
const isStandalone = process.env.LAYERLING_STANDALONE === "true";
const buildCpus = Math.max(0, Math.floor(Number(process.env.LAYERLING_BUILD_CPUS)) || 0);
// Set by whoever runs `npm run typecheck` (tsc, incremental, about 5 s) beside or before the build: the release script
// and the CI. `next build` then leaves out its own check of the types, the largest step of the static export
// (26 of 55 s, 06.11.2026). Left unset - a build by hand, the deploy scripts - it checks them as before.
const typesCheckedElsewhere = process.env.LAYERLING_TYPES_CHECKED === "1";
// `next dev` writes a source map into every module: more than half of the server's memory. Next gives the server half of
// the computer's memory, and with the maps a laptop with 8 GB ran out of it before the first page (#3320). So they are
// left out, unless whoever looks for an error in the browser's debugger wants them: LAYERLING_DEV_SOURCE_MAPS=1.
const devSourceMaps = process.env.LAYERLING_DEV_SOURCE_MAPS === "1";
const extraAllowedDevOrigins = (process.env.LAYERLING_ALLOWED_DEV_ORIGINS ?? "")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

const occtRuntimeVersion: string = JSON.parse(
  readFileSync(path.resolve(process.cwd(), "node_modules", "occt-wasm", "package.json"), "utf8"),
).version;
// The cut of the Japanese typeface scripts/build-japanese-typeface.mjs staged (the folder under
// public/fonts/japanese/); empty before it has run, and the text then finds no Japanese letters.
let japaneseFontVersion = "";
try {
  japaneseFontVersion = readFileSync(path.resolve(process.cwd(), "apps", "web", "public", "fonts", "japanese", "version.txt"), "utf8").trim();
} catch {
  // not built yet
}
// The app's own version, so files with a fixed name (the Graphite stylesheet)
// can carry it and a browser cache cannot hand out last release's copy.
const appVersion: string = JSON.parse(readFileSync(path.resolve(process.cwd(), "package.json"), "utf8")).version;

// The guide moved under /guide/ (1.217): bookmarks and links to the old folders, and to the page names German,
// Dutch and Slovenian had, are sent on. A static export has no redirects; a web server in front does that there.
const guideOld: { folders: Record<string, string>; pages: Record<string, Record<string, string>> } = JSON.parse(
  readFileSync(path.resolve(process.cwd(), "apps", "web", "src", "lib", "guideOldAddresses.json"), "utf8"),
);
const guideRedirects = Object.entries(guideOld.folders).flatMap(([from, to]) => [
  ...Object.entries(guideOld.pages[from] ?? {}).map(([page, english]) => ({ source: `/${from}/${page}.html`, destination: `/${to}/${english}.html`, permanent: true })),
  { source: `/${from}`, destination: `/${to}/index.html`, permanent: true },
  { source: `/${from}/:path+`, destination: `/${to}/:path+`, permanent: true },
]);

const nextConfig: NextConfig = {
  outputFileTracingRoot: path.resolve(process.cwd()),
  devIndicators: false,
  // Keep the live development compiler isolated from `next build`. Sharing
  // `.next` lets a production verification build invalidate chunks used by a
  // running dev server, which also breaks API routes such as project snapshots.
  distDir: isStaticExport ? ".next-export" : process.env.NODE_ENV === "development" ? ".next-dev" : ".next",
  allowedDevOrigins: ["localhost", "127.0.0.1", ...extraAllowedDevOrigins],
  env: {
    NEXT_PUBLIC_STATIC_EXPORT: isStaticExport ? "true" : "false",
    NEXT_PUBLIC_OCCT_RUNTIME_VERSION: occtRuntimeVersion,
    NEXT_PUBLIC_JAPANESE_FONT_VERSION: japaneseFontVersion,
    NEXT_PUBLIC_APP_VERSION: appVersion,
    // Page and CAD workers compare it (lib/buildStamp.ts); the export script sets one per build.
    NEXT_PUBLIC_BUILD_ID: process.env.LAYERLING_BUILD_ID || appVersion,
  },
  images: {
    unoptimized: true
  },
  ...(typesCheckedElsewhere ? { typescript: { ignoreBuildErrors: true } } : {}),
  // Next.js 16 builds with Turbopack by default and refuses a `webpack` hook
  // without a `turbopack` entry. The empty entry accepts Turbopack's defaults
  // there; Next.js 15 ignores it for webpack builds (#217).
  turbopack: {},
  webpack: (config, { dev, isServer, webpack }) => {
    // `devtool` is off already: Next writes the maps of development with a plugin of its own, so that one goes.
    if (dev && !devSourceMaps) {
      config.plugins = config.plugins.filter((plugin: { constructor?: { name?: string } } | null) => plugin?.constructor?.name !== "EvalSourceMapDevToolPlugin");
    }
    // What the browser of a production build gets of the languages: the start page's sentences first, the others with
    // the editor (scripts/start-page-sentences.mjs). The server, which writes the page, reads them whole.
    const splitsSentences = !dev && !isServer;
    config.plugins.push(new webpack.DefinePlugin({ "process.env.LAYERLING_SENTENCES_SPLIT": JSON.stringify(String(splitsSentences)) }));
    if (splitsSentences) {
      const part = (name: string, resourceQuery: unknown) => ({
        test: /[\\/]lib[\\/]messages\.[a-z-]+\.ts$/,
        resourceQuery,
        enforce: "pre",
        use: [{ loader: path.resolve(process.cwd(), "scripts", "split-sentences-loader.mjs"), options: { part: name } }],
      });
      config.module.rules.push(part("rest", /part=rest/), part("start", { not: [/part=rest/] }));
    }
    // The webpack cache on disk grew to gigabytes over many builds; entries nobody used for three
    // days can go (the default is two months). Production builds write it uncompressed by default
    // (Next leaves that to its own hosting), which was about three times the size.
    if (config.cache && typeof config.cache === "object") {
      config.cache.maxAge = 3 * 24 * 60 * 60 * 1000;
      if (!dev) config.cache.compression = "gzip";
      // Modules keep the maps they were stored with, or none: one cache for each of the two.
      else if (devSourceMaps) config.cache.version = `${config.cache.version ?? ""}|source-maps`;
    }
    return config;
  },
  ...(isStaticExport
    ? {
        output: "export" as const,
        trailingSlash: true,
      }
    : {
        ...(isStandalone ? { output: "standalone" as const } : {}),
        async redirects() {
          return guideRedirects;
        },
        async headers() {
          return [
            {
              source: "/:path*",
              headers: [{ key: "X-Content-Type-Options", value: "nosniff" }],
            },
          ];
        },
      }),
  // How many workers the build may start; the release script leaves two threads free with it, so the machine
  // stays usable while it builds. Left out, Next takes all cores but one.
  ...(buildCpus ? { experimental: { cpus: buildCpus } } : {}),
};

export default nextConfig;
