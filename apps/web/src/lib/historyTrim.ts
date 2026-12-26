/**
 * A design whose history and meshes make the stored package too big for the project format (#475)
 * is written again with fewer history steps, so it is saved at all instead of failing at every change.
 */

/** Whether a failed save was refused for the size of the package, not for another reason. */
export function isProjectTooLargeError(error: unknown): boolean {
  return error instanceof Error && /exceeds the (?:64 MB|512 MB|1 GB) project file limit|too many stored assets for the project format|too many undo states for the project format/i.test(error.message);
}

/**
 * Whether a failed save was refused for one piece too big for the format: a mesh, a body's display edges or a
 * stored file. A smaller history lets the save through when that piece lies in an older step only - a mesh of
 * millions of triangles simplified since - so it is tried; the design as it stands is always kept, and when the
 * piece is in it the save fails with this error, which has a text of its own (error.projectPartTooLarge):
 * deleting the history would not help there.
 */
export function isProjectPartTooLargeError(error: unknown): boolean {
  return error instanceof Error && /(Imported mesh|Display edges) (is|are) too large for a layerling project file|exceeds the per-asset size limit/i.test(error.message);
}

/**
 * Whether packing the design ran the browser out of memory (Discussion #1652): with meshes of millions of triangles a
 * whole history can be more than the tab can hold while it is packed, so it is packed again with fewer steps, as a
 * package too big for the format is. The texts are those userErrors.ts turns into error.outOfMemory.
 * Chrome's TextEncoder says it as a DOMException (UnknownError, "Failed to allocate buffer") when the design's
 * text is too large to encode (Facebook, Dream Studios).
 */
export function isOutOfMemoryError(error: unknown): boolean {
  if (error instanceof RangeError) return true;
  return error instanceof Error && /Array buffer allocation failed|Invalid array length|Invalid typed array length|Out of memory|Cannot allocate memory|allocation failed|Failed to allocate/i.test(error.message);
}

/** Whether a smaller history may let the save through: the package was too big, or packing it ran out of memory. */
export function isRetriedWithLessHistory(error: unknown): boolean {
  return isProjectTooLargeError(error) || isProjectPartTooLargeError(error) || isOutOfMemoryError(error);
}

/** Whether the browser said it has no room left (the name is the standard one; the texts differ between browsers). */
export function isStorageFullError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const { name, message } = error as { name?: unknown; message?: unknown };
  return name === "QuotaExceededError" || (typeof message === "string" && /quota/i.test(message));
}

/**
 * How long to wait before a failed save is tried again: the usual wait after the first failure, twice as long
 * after each further one, five minutes at most. A save that fails for the design itself fails every time.
 */
export function serverSaveRetryDelay(baseMs: number, failures: number): number {
  return Math.min(5 * 60_000, baseMs * 2 ** Math.max(0, Math.min(failures, 12) - 1));
}

/**
 * The newest `keep` steps of a history, with the step the design stands at kept even when it lies further
 * back (so Redo stays where it was). The index moves with the cut.
 */
export function trimHistoryWindow<T>(history: readonly T[], historyIndex: number, keep: number): { history: T[]; historyIndex: number } {
  const total = history.length;
  const index = Math.min(Math.max(0, Math.round(historyIndex)), Math.max(0, total - 1));
  const wanted = Math.max(1, Math.round(keep));
  if (total <= wanted) return { history: [...history], historyIndex: index };
  const start = Math.min(total - wanted, index);
  return { history: history.slice(start), historyIndex: index - start };
}

/** The sizes to try, from half the history down to the current step alone: 42 gives 21, 11, 6, 3, 2, 1. */
export function historyTrimSteps(total: number): number[] {
  const steps: number[] = [];
  let keep = Math.ceil(total / 2);
  while (keep >= 1) {
    if (steps[steps.length - 1] !== keep) steps.push(keep);
    if (keep === 1) break;
    keep = Math.ceil(keep / 2);
  }
  return steps;
}

/**
 * Packs and writes a design, and when that fails for its size packs and writes it again with fewer history steps,
 * so the design is saved at all: the package too big for the format or for the memory of the tab (#475, Discussion
 * #1652), or the browser refusing to store it (#1728) - Chrome on a Mac turned down one large write with a
 * QuotaExceededError while a small test write and 3 % of its room in use said nothing was full. A write that runs
 * out of memory (Chrome: UnknownError, "Failed to allocate") is tried smaller too; any other failed write is not,
 * since storage that refuses every write (#1639) would cost the history for nothing. Any other error, or no
 * smaller history left to try, fails the save as before.
 */
export async function saveWithLessHistoryIfNeeded<T, P>(
  history: readonly T[],
  historyIndex: number,
  pack: (history: T[], historyIndex: number) => Promise<P>,
  write: (pack: P) => Promise<void>,
  superseded?: () => boolean,
): Promise<{ historyTrimmed?: { kept: number; total: number } }> {
  const shrinks = (error: unknown, writing: boolean) => (writing ? isStorageFullError(error) || isOutOfMemoryError(error) : isRetriedWithLessHistory(error));
  if (superseded?.()) throw new Error("Save superseded");
  let firstError: unknown;
  let writing = false;
  try {
    const packed = await pack([...history], historyIndex);
    if (superseded?.()) throw new Error("Save superseded");
    writing = true;
    await write(packed);
    return {};
  } catch (error) {
    if (superseded?.() || !shrinks(error, writing) || history.length <= 1) throw error;
    firstError = error;
  }
  const tryWindow = async (entries: T[], index: number) => {
    if (superseded?.()) throw new Error("Save superseded");
    writing = false;
    try {
      const packed = await pack(entries, index);
      if (superseded?.()) throw new Error("Save superseded");
      writing = true;
      await write(packed);
      return { historyTrimmed: { kept: entries.length, total: history.length } };
    } catch (error) {
      if (superseded?.() || !shrinks(error, writing)) throw error;
      return null;
    }
  };
  let lastLength = history.length;
  for (const keep of historyTrimSteps(history.length)) {
    const trimmed = trimHistoryWindow(history, historyIndex, keep);
    // When historyIndex lies far back, smaller `keep` values stop shrinking once the cut reaches historyIndex.
    if (trimmed.history.length >= lastLength) continue;
    lastLength = trimmed.history.length;
    const saved = await tryWindow(trimmed.history, trimmed.historyIndex);
    if (saved) return saved;
  }
  // Keeping the redo tail still did not fit (e.g. the user undid a huge mesh): drop the undone steps and retry.
  const index = Math.min(Math.max(0, Math.round(historyIndex)), Math.max(0, history.length - 1));
  if (index < history.length - 1) {
    const undoOnly = history.slice(0, index + 1);
    const savedUndo = await tryWindow(undoOnly, index);
    if (savedUndo) return savedUndo;
    let lastUndoLength = undoOnly.length;
    for (const keep of historyTrimSteps(undoOnly.length)) {
      const trimmed = trimHistoryWindow(undoOnly, index, keep);
      if (trimmed.history.length >= lastUndoLength) continue;
      lastUndoLength = trimmed.history.length;
      const saved = await tryWindow(trimmed.history, trimmed.historyIndex);
      if (saved) return saved;
    }
  }
  throw firstError;
}
