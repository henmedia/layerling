/**
 * A few lines about a design, read on the start page without opening it (Discussion #2278): its size, the
 * material, which version it is, whether it was printed. Kept per design like its drawing number
 * (lib/drawingInfo.ts): beside it in the browser under its id, and in its `.lyl` file, so it goes along
 * into backups, onto the server and into a copy. It is not part of the undo history.
 */

/** The longest description kept; more than enough for a few notes, little enough for the browser's small store. */
export const DESIGN_DESCRIPTION_MAX_LENGTH = 2000;

export const DESIGN_DESCRIPTION_STORAGE_PREFIX = "layerling.designDescription.";

/** The text as kept: its lines as typed, without control characters, trailing spaces or empty lines at either end. */
export function normalizeDesignDescription(value: unknown): string {
  if (typeof value !== "string") return "";
  const text = value
    .replace(/\r\n?/g, "\n")
    .replace(/[\u0000-\u0008\u000b-\u001f\u007f]+/g, " ")
    .split("\n")
    .map((line) => line.replace(/\s+$/, ""))
    .join("\n")
    .replace(/^\n+|\n+$/g, "");
  return Array.from(text).slice(0, DESIGN_DESCRIPTION_MAX_LENGTH).join("").trim();
}

export function readDesignDescription(projectId: string | null | undefined): string {
  if (!projectId) return "";
  try {
    return normalizeDesignDescription(window.localStorage.getItem(DESIGN_DESCRIPTION_STORAGE_PREFIX + projectId));
  } catch {
    return "";
  }
}

export function writeDesignDescription(projectId: string | null | undefined, description: string | null | undefined) {
  if (!projectId) return;
  try {
    const kept = normalizeDesignDescription(description);
    if (kept) window.localStorage.setItem(DESIGN_DESCRIPTION_STORAGE_PREFIX + projectId, kept);
    else window.localStorage.removeItem(DESIGN_DESCRIPTION_STORAGE_PREFIX + projectId);
  } catch {
    // Without storage the text lasts until the page is left.
  }
}
