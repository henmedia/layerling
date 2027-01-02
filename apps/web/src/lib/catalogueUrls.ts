import type { Language } from "@/lib/languages";

/** Made by the release from the editor's own settings (scripts/shape-catalogue). */
export const shapeCatalogueUrl = (language: Language) =>
  `https://layerling.com/downloads/layerling-shapes${language === "en" ? "" : `-${language}`}.pdf`;

/** Made by the release from the editor's workspace settings, tools and shortcuts (scripts/tools-catalogue). */
export const toolsCatalogueUrl = (language: Language) =>
  `https://layerling.com/downloads/layerling-tools${language === "en" ? "" : `-${language}`}.pdf`;
