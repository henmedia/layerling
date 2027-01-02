import type { Language } from "@/lib/languages";

export type PdfGuideId = "shapes" | "tools" | "cheatsheet" | "3dprint" | "sketch" | "quickstart" | "hardware";

/** Download URL for any official layerling PDF catalogue or cheat sheet in the given language. */
export const pdfGuideUrl = (id: PdfGuideId, language: Language) =>
  `https://layerling.com/downloads/layerling-${id}${language === "en" ? "" : `-${language}`}.pdf`;

/** Made by the release from the editor's own settings (scripts/shape-catalogue). */
export const shapeCatalogueUrl = (language: Language) => pdfGuideUrl("shapes", language);

/** Made by the release from the editor's workspace settings, tools and shortcuts (scripts/tools-catalogue). */
export const toolsCatalogueUrl = (language: Language) => pdfGuideUrl("tools", language);
