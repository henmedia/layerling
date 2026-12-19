import { normalizeArchPartScale } from "@/lib/archPartShape";
import type { ShapeCustomization, ShapeKind } from "@/types/layerling";

/**
 * The model scale last chosen for a building part (Discussion #2855), kept in this browser: a layout is built in one
 * scale, so the next part from the library starts in it and does not have to be set again each time.
 */
export const ARCH_PART_SCALE_STORAGE_KEY = "layerling.archPartScale";

function browserStorage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

/** The scale kept, as the number behind "1:"; undefined for the scale the catalogue is drawn at or when nothing is kept. */
export function readArchPartScale(storage: Pick<Storage, "getItem"> | null = browserStorage()): number | undefined {
  if (!storage) return undefined;
  try {
    return normalizeArchPartScale(JSON.parse(storage.getItem(ARCH_PART_SCALE_STORAGE_KEY) ?? "null"));
  } catch {
    return undefined;
  }
}

/** Keeps the scale just chosen; the scale the catalogue is drawn at clears what was kept. */
export function rememberArchPartScale(scale: number | undefined, storage: Pick<Storage, "setItem" | "removeItem"> | null = browserStorage()) {
  if (!storage) return;
  try {
    const kept = normalizeArchPartScale(scale);
    if (kept === undefined) storage.removeItem(ARCH_PART_SCALE_STORAGE_KEY);
    else storage.setItem(ARCH_PART_SCALE_STORAGE_KEY, JSON.stringify(kept));
  } catch {
    // A full or blocked storage only means nothing is remembered.
  }
}

/** What a new shape from the library starts with, a building part in the scale kept; any other kind as it was. */
export function withArchPartScale(kind: ShapeKind, saved: ShapeCustomization | undefined, scale: number | undefined = readArchPartScale()): ShapeCustomization | undefined {
  return kind === "archPart" && scale !== undefined ? { ...saved, archPartScale: scale } : saved;
}
