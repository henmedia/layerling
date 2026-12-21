/*
 * A mouse that moves a few pixels during a click starts the browser's drag, and the click is gone: the drag ends
 * where it began and nothing happens (Discussion #2920). Such a drag counts as the click it was meant to be.
 * A dragend that reports the corner 0/0 has no coordinates (some browsers) and is left alone.
 */

/** A drag that ends no farther than this from where it began, in pixels, was a click with a shaky hand. */
export const WIGGLE_CLICK_PX = 25;
/** And no longer than this, in ms: a drag held longer was meant, or cancelled with Escape after a moment's thought. */
export const WIGGLE_CLICK_MS = 600;

type DragSpot = { clientX: number; clientY: number };

let started: (DragSpot & { at: number }) | null = null;
let expireTimer: ReturnType<typeof setTimeout> | null = null;

const far = (from: DragSpot, to: DragSpot) => Math.hypot(to.clientX - from.clientX, to.clientY - from.clientY) > WIGGLE_CLICK_PX;

function stopWatching() {
  if (expireTimer !== null) {
    clearTimeout(expireTimer);
    expireTimer = null;
  }
  if (typeof window !== "undefined") {
    window.removeEventListener("dragover", noteDragOver, true);
    window.removeEventListener("keydown", cancelOnEscape, true);
    window.removeEventListener("pointerdown", cancelDrag, true);
    window.removeEventListener("dragend", cancelDrag, false);
  }
}

function cancelDrag() {
  started = null;
  stopWatching();
}

function cancelOnEscape(event: { key: string }) {
  if (event.key === "Escape") cancelDrag();
}

/** Remembers that the drag left the spot, so that bringing it back is no click. */
export function noteDragOver({ clientX, clientY }: DragSpot) {
  if (started && (clientX !== 0 || clientY !== 0) && far(started, { clientX, clientY })) cancelDrag();
}

export function noteDragStart({ clientX, clientY }: DragSpot, now = performance.now()) {
  stopWatching();
  started = { clientX, clientY, at: now };
  if (typeof window !== "undefined") {
    window.addEventListener("dragover", noteDragOver, true);
    window.addEventListener("keydown", cancelOnEscape, true);
    window.addEventListener("pointerdown", cancelDrag, true);
    window.addEventListener("dragend", cancelDrag, false);
    // Past WIGGLE_CLICK_MS the drag can no longer count as a click: drop the listeners even if the tile unmounted without dragend.
    expireTimer = setTimeout(cancelDrag, WIGGLE_CLICK_MS + 50);
  }
}

/** Whether the drag that ends here barely moved; asked once, at the dragend. */
export function endedNearStart(end: DragSpot, now = performance.now()) {
  const from = started;
  cancelDrag();
  if (!from || now - from.at > WIGGLE_CLICK_MS) return false;
  const { clientX, clientY } = end;
  if (clientX === 0 && clientY === 0) return false;
  if (typeof window !== "undefined" && (clientX < 0 || clientY < 0 || clientX > window.innerWidth || clientY > window.innerHeight)) return false;
  return !far(from, end);
}

/** dragend of a button that a click puts in: nothing took the drop and it barely moved, so it is clicked. */
export function clickIfWiggle(event: DragSpot & { dataTransfer: { dropEffect: string }; currentTarget: { click(): void } }) {
  if (endedNearStart(event) && event.dataTransfer.dropEffect === "none") event.currentTarget.click();
}
