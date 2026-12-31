import path from "node:path";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";

export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

const CARD_NAMES = ["SbcBoardCard", "FanCard", "StepperMotorCard", "LinearRailCard", "EnergyChainCard", "FrenchCleatCard", "FoldingHandleCard", "GEAR_TYPE_OPTIONS"];
/** For the catalogue only: lets cards.ts reach the inspector's cards and see the rows they build. */
function shapeInspectorPlugin() {
  const inspector = /[\\/]ShapeInspector\.tsx$/;
  return {
    name: "shape-catalogue",
    enforce: "pre",
    resolveId(source) {
      return source === "/scripts/shape-catalogue/jsx" ? path.resolve(root, "scripts/shape-catalogue/jsx/index.ts").replaceAll("\\", "/") : null;
    },
    transform(code, id) {
      if (!inspector.test(id)) return null;
      // The inspector's JSX goes through jsx/, which notes the rows; the cards are not exported for the app.
      return { code: `/** @jsxImportSource /scripts/shape-catalogue/jsx */\n${code}\nexport { ${CARD_NAMES.join(", ")} };\n`, map: null };
    },
  };
}

/** The library shapes and their settings, read from the editor's TypeScript (collect.ts). */
export async function loadCatalogue() {
  const server = await createServer({
    configFile: false,
    root,
    resolve: { alias: { "@": path.resolve(root, "apps/web/src") } },
    oxc: { jsx: { runtime: "automatic" } },
    server: { middlewareMode: true, hmr: false, watch: null, ws: false },
    optimizeDeps: { noDiscovery: true },
    appType: "custom",
    logLevel: "error",
    plugins: [shapeInspectorPlugin()],
  });
  try {
    const module = await server.ssrLoadModule("/scripts/shape-catalogue/collect.ts");
    return await module.collect();
  } finally {
    await server.close();
  }
}
