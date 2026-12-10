/*
 * What layerling puts on its clipboards. A copy lands in up to three places -
 * the tab itself, the browser's small local storage (for other tabs) and the
 * system clipboard (for other browsers) - and any of them can fail or be too
 * small for a large mesh. Each copy therefore carries the moment it was made,
 * and pasting takes the newest one: an older copy left behind somewhere can no
 * longer slip in instead of what was just copied.
 */

/** Above this a copy stays out of local storage: it holds only about 5 MB, which the project list needs too. */
export const LOCAL_CLIPBOARD_LIMIT = 1_000_000;

/**
 * Whether a copy is also put through a hidden text field and the browser's copy command. That is
 * the way in for a page without the clipboard API, but selecting a huge text in a field takes
 * seconds and grows faster than the text: a copy of a mesh of 125,000 triangles froze the page for
 * nine seconds, one of 720,000 for minutes (#431). A copy above the limit is left to the clipboard
 * API, which writes without holding the page up; where there is none it stays in the tab.
 */
export function copyViaSelectionField(length: number, hasClipboardApi: boolean) {
  return !hasClipboardApi || length <= LOCAL_CLIPBOARD_LIMIT;
}

/**
 * `fonts`: the own fonts the copied text uses that another tab may not have (one embedded in an opened .lyl and never
 * stored in the browser), as the .lyl file carries them; without them a text pasted in another tab fell back to the
 * standard font.
 */
export type ClipboardPayload<T> = { copiedAt: number; shapes: T[]; fonts?: unknown[] };

/** The text for local storage and the system clipboard; `shapesJson` (and `fontsJson`) the already serialised arrays. */
export function encodeClipboardPayload(shapesJson: string, copiedAt: number, fontsJson?: string) {
  const fonts = fontsJson && fontsJson !== "[]" ? `,"fonts":${fontsJson}` : "";
  return `{"copiedAt":${Math.max(0, Math.floor(copiedAt))},"shapes":${shapesJson}${fonts}}`;
}

/** Reads what an earlier or current layerling wrote; a bare array (before stamps) counts as oldest. */
export function decodeClipboardPayload(text: string): ClipboardPayload<unknown> | null {
  try {
    const parsed = JSON.parse(text) as unknown;
    if (Array.isArray(parsed)) return { copiedAt: 0, shapes: parsed };
    if (parsed && typeof parsed === "object") {
      const { copiedAt, shapes, fonts } = parsed as { copiedAt?: unknown; shapes?: unknown; fonts?: unknown };
      if (Array.isArray(shapes)) {
        const stamp = typeof copiedAt === "number" && Number.isFinite(copiedAt) ? copiedAt : 0;
        return Array.isArray(fonts) && fonts.length ? { copiedAt: stamp, shapes, fonts } : { copiedAt: stamp, shapes };
      }
    }
  } catch {
    // not ours
  }
  return null;
}

/** The newest copy that holds something; on a tie the earlier candidate wins. */
export function newestClipboard<T>(candidates: Array<ClipboardPayload<T> | null | undefined>): ClipboardPayload<T> | null {
  let best: ClipboardPayload<T> | null = null;
  for (const candidate of candidates) {
    if (!candidate || candidate.shapes.length === 0) continue;
    if (!best || candidate.copiedAt > best.copiedAt) best = candidate;
  }
  return best;
}
