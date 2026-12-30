/**
 * Saving a dense design takes the main thread for a second or more, and a click
 * that arrives meanwhile waits for it. So the autosave holds back while someone
 * is working - dragging, typing, scrolling - and runs in the first pause. It
 * never waits longer than `maxMs`, and a window that goes to the background is
 * saved at once, because it may be frozen or closed before it is idle again.
 */
export const INPUT_PAUSE_MS = 900;
export const INPUT_PAUSE_MAX_MS = 6000;

let lastInputAt = Number.NEGATIVE_INFINITY;
let watching = false;
const activePointers = new Set<number>();

const now = () => (typeof performance !== "undefined" ? performance.now() : Date.now());

/** Remember that someone is working right now. */
export function noteUserInput() {
  lastInputAt = now();
}

/** Whether no pointer is held and at least `quietMs` have passed since the last user input. */
export function isUserInputQuiet(quietMs = INPUT_PAUSE_MS) {
  return activePointers.size === 0 && now() - lastInputAt >= quietMs;
}

/** Starts listening to the work that should hold a save back. Safe to call again. */
export function watchUserInput() {
  if (watching || typeof window === "undefined") return;
  watching = true;
  const options = { capture: true, passive: true } as const;
  // A mouse that only hovers does not count; a held button (a click or drag) does.
  window.addEventListener("pointerdown", (event) => {
    activePointers.add(event.pointerId);
    noteUserInput();
  }, options);
  window.addEventListener("pointerup", (event) => {
    activePointers.delete(event.pointerId);
    noteUserInput();
  }, options);
  window.addEventListener("pointercancel", (event) => {
    activePointers.delete(event.pointerId);
    noteUserInput();
  }, options);
  window.addEventListener("blur", () => {
    activePointers.clear();
  }, { passive: true });
  window.addEventListener("pointermove", (event) => {
    if (event.buttons !== 0) noteUserInput();
  }, options);
  window.addEventListener("keydown", noteUserInput, options);
  window.addEventListener("wheel", noteUserInput, options);
}

/**
 * Resolves once nothing was done for `quietMs`, after `maxMs` at the latest, or when the window is hidden. A button held
 * still is a pause for a save: its release may have been lost, and each save would then wait for `maxMs`. `heldIsInput`
 * is for a picture, which can wait.
 */
export function waitForInputPause(quietMs = INPUT_PAUSE_MS, maxMs = INPUT_PAUSE_MAX_MS, signal?: AbortSignal, heldIsInput = false) {
  return new Promise<void>((resolve) => {
    if (signal?.aborted) return;
    const startedAt = now();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const hidden = () => typeof document !== "undefined" && document.visibilityState === "hidden";
    const cleanup = () => {
      if (timer !== undefined) clearTimeout(timer);
      timer = undefined;
      if (typeof document !== "undefined") document.removeEventListener("visibilitychange", check);
      if (typeof window !== "undefined") window.removeEventListener("pagehide", finish);
      signal?.removeEventListener("abort", cleanup);
    };
    const finish = () => {
      if (signal?.aborted) {
        cleanup();
        return;
      }
      cleanup();
      resolve();
    };
    function check() {
      // Called by the timer and by visibilitychange: one timer at a time, so none runs on after the end.
      if (timer !== undefined) clearTimeout(timer);
      timer = undefined;
      if (signal?.aborted) {
        cleanup();
        return;
      }
      const current = now();
      const quietFor = current - lastInputAt;
      const waited = current - startedAt;
      if (hidden() || (!(heldIsInput && activePointers.size > 0) && quietFor >= quietMs) || waited >= maxMs) {
        finish();
        return;
      }
      const remainingQuiet = heldIsInput && activePointers.size > 0 ? Math.min(250, quietMs) : quietMs - quietFor;
      timer = setTimeout(check, Math.max(16, Math.min(remainingQuiet, maxMs - waited)));
    }
    if (typeof document !== "undefined") document.addEventListener("visibilitychange", check);
    if (typeof window !== "undefined") window.addEventListener("pagehide", finish);
    signal?.addEventListener("abort", cleanup, { once: true });
    check();
  });
}

/**
 * Runs `work` once user input has paused and the browser is idle, so background captures (90-225 ms) do not land
 * inside clicks. Returns a cancel function for clean-up or immediate flush on closing.
 */
export function scheduleWhenIdle(
  work: () => void,
  { quietMs = INPUT_PAUSE_MS, maxMs = INPUT_PAUSE_MAX_MS, idleTimeoutMs = 1200 }: { quietMs?: number; maxMs?: number; idleTimeoutMs?: number } = {},
) {
  watchUserInput();
  let cancelled = false;
  let idleId: number | null = null;
  let abort: AbortController | null = null;
  const startedAt = now();
  const hidden = () => typeof document !== "undefined" && document.visibilityState === "hidden";

  const waitAndRun = () => {
    if (cancelled) return;
    const remainingMax = Math.max(0, maxMs - (now() - startedAt));
    abort = new AbortController();
    void waitForInputPause(quietMs, remainingMax, abort.signal, true).then(() => {
      abort = null;
      if (cancelled) return;
      if (hidden() || typeof window === "undefined" || !("requestIdleCallback" in window)) {
        work();
        return;
      }
      idleId = window.requestIdleCallback(() => {
        idleId = null;
        if (cancelled) return;
        // Input arrived while waiting for the idle slot: yield to the click instead of blocking it.
        if (!hidden() && !isUserInputQuiet(quietMs) && now() - startedAt < maxMs) {
          waitAndRun();
          return;
        }
        work();
      }, { timeout: idleTimeoutMs });
    });
  };
  waitAndRun();

  return () => {
    cancelled = true;
    abort?.abort();
    abort = null;
    if (idleId !== null && typeof window !== "undefined" && "cancelIdleCallback" in window) {
      window.cancelIdleCallback(idleId);
      idleId = null;
    }
  };
}
