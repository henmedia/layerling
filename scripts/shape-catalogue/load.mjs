import path from "node:path";
import { fileURLToPath } from "node:url";
import { readJsonFile, readShownVersion, withCatalogueServer } from "../catalogue-print/vite.mjs";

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

/**
 * The library shapes and their settings, read from the editor's TypeScript (collect.ts). Calls `use` with a function
 * that reads them in one language, so one server serves all of them.
 */
export async function withCatalogue(use) {
  const readJson = (file) => readJsonFile(root, "docs/shape-catalogue", file);
  const version = readShownVersion(root);
  return await withCatalogueServer(root, async (server) => {
    const module = await server.ssrLoadModule("/scripts/shape-catalogue/collect.ts");
    const { LANGUAGES } = await server.ssrLoadModule("@/lib/languages");
    return await use(async (language) => ({
      ...(await module.collect(language, readJson(`ui.${language}.json`), version)),
      texts: readJson(`texts.${language}.json`),
      language,
      version,
    }), LANGUAGES);
  }, { plugins: [shapeInspectorPlugin()] });
}
