import { MAGNET_POCKET_DEFAULTS } from "@/lib/magnetPocket";

/**
 * The two ticks of the Magnet pocket window, kept in this browser as they were last set (Discussion #2963): the glue well
 * below the pocket, and the same pocket in the part that meets it. Without this both came back on after every reload.
 * The magnet's measures are not kept: they belong to the magnet at hand.
 */
export type MagnetPocketTicks = { well: boolean; both: boolean };

export const MAGNET_POCKET_TICKS_STORAGE_KEY = "layerling.magnetPocket";
const START_TICKS: MagnetPocketTicks = { well: MAGNET_POCKET_DEFAULTS.well, both: true };

function browserStorage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

/** The ticks as last set; one that was never set, or cannot be read, is on. */
export function readMagnetPocketTicks(storage: Pick<Storage, "getItem"> | null = browserStorage()): MagnetPocketTicks {
  try {
    const parsed = JSON.parse(storage?.getItem(MAGNET_POCKET_TICKS_STORAGE_KEY) ?? "null") as Partial<Record<keyof MagnetPocketTicks, unknown>> | null;
    return {
      well: typeof parsed?.well === "boolean" ? parsed.well : START_TICKS.well,
      both: typeof parsed?.both === "boolean" ? parsed.both : START_TICKS.both,
    };
  } catch {
    return { ...START_TICKS };
  }
}

/** Keeps the tick that was changed, next to the other one. */
export function rememberMagnetPocketTicks(patch: Partial<MagnetPocketTicks>, storage: Pick<Storage, "getItem" | "setItem"> | null = browserStorage()) {
  if (!storage) return;
  try {
    storage.setItem(MAGNET_POCKET_TICKS_STORAGE_KEY, JSON.stringify({ ...readMagnetPocketTicks(storage), ...patch }));
  } catch {
    // A full or blocked storage only means nothing is remembered.
  }
}
