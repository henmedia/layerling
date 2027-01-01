import { isFramed } from "@/lib/startPageHistory";

/**
 * Embed display mode, read from the `embed` query parameter or detected from `isFramed()`:
 * - `null`: ordinary browser tab without `&embed`
 * - `"embed"`: embedded (`&embed`, `&embed=1`, or any value other than `"0"`/`"false"`/`"school"`)
 * - `"school"`: school embed (`&embed=school`), which also hides the Facebook link in the footer
 *
 * Latched once at module load and kept in `sessionStorage` so navigating to the start page
 * (`showStartAddress()`, which rewrites the URL to `/`) and reloading the page in the same tab or
 * iframe preserve the initial embed mode.
 */
export type EmbedParamMode = null | "embed" | "school";

const STORAGE_KEY = "layerling.embedMode";

export function parseEmbedParam(search: string): EmbedParamMode {
  const params = new URLSearchParams(search);
  if (!params.has("embed")) return null;
  const raw = (params.get("embed") ?? "").trim().toLowerCase();
  if (raw === "0" || raw === "false") return null;
  if (raw === "school") return "school";
  return "embed";
}

function readStoredMode(): EmbedParamMode {
  try {
    const stored = window.sessionStorage?.getItem(STORAGE_KEY);
    return stored === "school" || stored === "embed" ? stored : null;
  } catch {
    return null;
  }
}

function writeStoredMode(mode: EmbedParamMode): void {
  try {
    if (mode === null) {
      window.sessionStorage?.removeItem(STORAGE_KEY);
    } else {
      window.sessionStorage?.setItem(STORAGE_KEY, mode);
    }
  } catch {
    // Storage blocked (for example strict third-party iframe privacy): in-memory latch still holds.
  }
}

function resolveInitialParamMode(): EmbedParamMode {
  const params = new URLSearchParams(window.location.search);
  if (params.has("embed")) {
    const mode = parseEmbedParam(window.location.search);
    writeStoredMode(mode);
    return mode;
  }
  return readStoredMode();
}

let latched: EmbedParamMode | undefined = typeof window === "undefined"
  ? undefined
  : resolveInitialParamMode();

function currentParamMode(): EmbedParamMode {
  if (typeof window === "undefined") return null;
  if (latched === undefined) {
    latched = resolveInitialParamMode();
  }
  return latched;
}

/** True when running inside an iframe or opened with `?embed` / `&embed=school`. */
export function isEmbedded(): boolean {
  if (typeof window === "undefined") return false;
  return currentParamMode() !== null || isFramed();
}

/** True when opened with `&embed=school` (hides the Facebook link in the footer). */
export function isSchoolEmbed(): boolean {
  if (typeof window === "undefined") return false;
  return currentParamMode() === "school";
}

/** @internal Resets the latched embed parameter for tests; the next call reads `window.location.search` again. */
export function resetEmbedModeForTests(): void {
  latched = undefined;
}
