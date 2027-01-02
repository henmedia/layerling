import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { readJsonFile, readShownVersion, withCatalogueServer } from "../catalogue-print/vite.mjs";

export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

/** For the tools catalogue only: exports SHORTCUT_GROUPS from ShortcutsModal.tsx without changing the app. */
function shortcutsModalPlugin() {
  const modal = /[\\/]ShortcutsModal\.tsx$/;
  return {
    name: "tools-catalogue",
    enforce: "pre",
    transform(code, id) {
      if (!modal.test(id)) return null;
      return { code: `${code}\nexport { SHORTCUT_GROUPS };\n`, map: null };
    },
  };
}

function readUi(language) {
  const fallback = readJsonFile(root, "docs/tools-catalogue/ui.en.json");
  const file = path.join(root, "docs/tools-catalogue", `ui.${language}.json`);
  if (!existsSync(file)) return fallback;
  return { ...fallback, ...readJsonFile(root, "docs/tools-catalogue", `ui.${language}.json`) };
}

function readToolCards(language, requireGuide) {
  const candidate = language === "en"
    ? path.join(root, "apps/web/public/guide/tool-cards.json")
    : path.join(root, "apps/web/public/guide", language, "tool-cards.json");
  if (!existsSync(candidate)) {
    if (requireGuide) {
      throw new Error(`Tools catalogue: missing ${path.relative(root, candidate)}. Run "npm run guide" first.`);
    }
    return {};
  }
  return readJsonFile(candidate);
}

/**
 * Reads workspace settings, common properties, editing/view/sketch tools and keyboard shortcuts from the editor's
 * own TypeScript sources in one language at a time through a shared Vite SSR server.
 */
export async function withToolsCatalogue(use, { requireGuide = true } = {}) {
  const version = readShownVersion(root);
  return await withCatalogueServer(root, async (server) => {
    const module = await server.ssrLoadModule("/scripts/tools-catalogue/collect.ts");
    const { LANGUAGES } = await server.ssrLoadModule("@/lib/languages");
    return await use(async (language) => ({
      ...(await module.collect(language, readUi(language), version, root, readToolCards(language, requireGuide))),
      language,
      version,
    }), LANGUAGES);
  }, { plugins: [shortcutsModalPlugin()] });
}
