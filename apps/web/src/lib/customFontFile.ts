import type { ManifoldToplevel } from "manifold-3d";
import { CustomFontError, typefaceFromFontFile, type CustomTypeface } from "@/lib/customFonts";
import { storeCustomFont } from "@/lib/customFontStore";
import { t } from "@/lib/i18n";
import { isProgramLoadError } from "@/lib/programLoadError";
import { localizedError } from "@/lib/userErrors";

/* Adding a font of ones own, as the editor does it for a dropped file too: kept apart from FontManagerPanel.tsx, which loads when it is opened (Antigravity round 22). */

/** Why a font could not be added, in the editor's words. */
export function customFontErrorMessage(error: unknown) {
  if (error instanceof CustomFontError) return t(`font.error.${error.message}` as Parameters<typeof t>[0]);
  const raw = error instanceof Error
    ? (error.name === "QuotaExceededError" && !/quota/i.test(error.message) ? `${error.name}: ${error.message}` : error.message || error.name)
    : String(error);
  if (isProgramLoadError(error)) return t("error.programPartLoadFailed");
  return t("font.error.generic", { message: localizedError(raw) });
}

/** Reads a font file and keeps it in this browser; the typeface it became. */
export async function addCustomFontFile(bytes: ArrayBuffer, fileName: string, loadRuntime: () => Promise<ManifoldToplevel>): Promise<CustomTypeface> {
  const typeface = await typefaceFromFontFile(bytes, fileName, await loadRuntime());
  await storeCustomFont(typeface);
  return typeface;
}
