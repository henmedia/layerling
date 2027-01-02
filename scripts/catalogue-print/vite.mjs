import { readFileSync } from "node:fs";
import path from "node:path";
import { createServer } from "vite";
import { shownVersion } from "../../apps/web/src/lib/shownVersion.mjs";

export function readShownVersion(root) {
  return shownVersion(JSON.parse(readFileSync(path.join(root, "package.json"), "utf8")).version);
}

export function readJsonFile(root, ...segments) {
  return JSON.parse(readFileSync(path.join(root, ...segments), "utf8"));
}

/**
 * Starts a silent middleware-mode Vite server for loading editor TypeScript modules in Node.
 * Calls `use(server)` and always closes the server afterwards.
 */
export async function withCatalogueServer(root, use, options = {}) {
  const server = await createServer({
    configFile: false,
    root,
    resolve: { alias: { "@": path.resolve(root, "apps/web/src") } },
    oxc: { jsx: { runtime: "automatic" } },
    server: { middlewareMode: true, hmr: false, watch: null, ws: false },
    optimizeDeps: { noDiscovery: true },
    appType: "custom",
    logLevel: "error",
    plugins: options.plugins ?? [],
  });
  try {
    return await use(server);
  } finally {
    await server.close();
  }
}
