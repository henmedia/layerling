import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { readJsonFile, readShownVersion, withCatalogueServer } from "../catalogue-print/vite.mjs";

export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

export const GUIDE_IDS = ["cheatsheet", "3dprint", "sketch", "quickstart", "hardware"];

function shortcutsModalPlugin() {
  const modal = /[\\/]ShortcutsModal\.tsx$/;
  return {
    name: "pdf-guides",
    enforce: "pre",
    transform(code, id) {
      if (!modal.test(id)) return null;
      return { code: `${code}\nexport { SHORTCUT_GROUPS };\n`, map: null };
    },
  };
}

function deepMerge(base, override) {
  if (!override || typeof override !== "object" || Array.isArray(override)) return override ?? base;
  const out = { ...base };
  for (const [k, v] of Object.entries(override)) {
    out[k] = k in base && typeof base[k] === "object" && !Array.isArray(base[k]) && typeof v === "object" && !Array.isArray(v)
      ? deepMerge(base[k], v)
      : v;
  }
  return out;
}

export function readGuideUi(language) {
  const fallback = readJsonFile(root, "docs/pdf-guides/ui.en.json");
  const file = path.join(root, "docs/pdf-guides", `ui.${language}.json`);
  if (!existsSync(file)) return fallback;
  return deepMerge(fallback, readJsonFile(root, "docs/pdf-guides", `ui.${language}.json`));
}

function readToolCards(language, requireGuide) {
  const candidate = language === "en"
    ? path.join(root, "apps/web/public/guide/tool-cards.json")
    : path.join(root, "apps/web/public/guide", language, "tool-cards.json");
  if (!existsSync(candidate)) {
    if (requireGuide) {
      throw new Error(`PDF guides: missing ${path.relative(root, candidate)}. Run "npm run guide" first.`);
    }
    return {};
  }
  return readJsonFile(candidate);
}

/**
 * Loads all 5 compact printable PDF guides from live editor constants and message tables
 * through one shared Vite SSR server.
 */
export async function withPdfGuides(use, { requireGuide = true } = {}) {
  const version = readShownVersion(root);
  return await withCatalogueServer(root, async (server) => {
    const module = await server.ssrLoadModule("/scripts/pdf-guides/collect.ts");
    const { LANGUAGES } = await server.ssrLoadModule("@/lib/languages");
    return await use(async (guideId, language) => ({
      ...(await module.collectGuide(guideId, language, readGuideUi(language), version, readToolCards(language, requireGuide))),
      language,
      version,
    }), LANGUAGES);
  }, { plugins: [shortcutsModalPlugin()] });
}
