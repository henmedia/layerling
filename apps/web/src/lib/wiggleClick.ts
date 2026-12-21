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

let started: (DragSpot & { at: number; strayed: boolean }) | null = null;

const far = (from: DragSpot, to: DragSpot) => Math.hypot(to.clientX - from.clientX, to.clientY - from.clientY) > WIGGLE_CLICK_PX;

/** Remembers that the drag left the spot, so that bringing it back is no click. */
export function noteDragOver({ clientX, clientY }: DragSpot) {
  if (started && (clientX !== 0 || clientY !== 0) && far(started, { clientX, clientY })) started.strayed = true;
}

export function noteDragStart({ clientX, clientY }: DragSpot, now = performance.now()) {
  started = { clientX, clientY, at: now, strayed: false };
  if (typeof window !== "undefined") window.addEventListener("dragover", noteDragOver, true);
}

/** Whether the drag that ends here barely moved; asked once, at the dragend. */
export function endedNearStart(end: DragSpot, now = performance.now()) {
  const from = started;
  started = null;
  if (typeof window !== "undefined") window.removeEventListener("dragover", noteDragOver, true);
  if (!from || from.strayed || now - from.at > WIGGLE_CLICK_MS) return false;
  const { clientX, clientY } = end;
  if (clientX === 0 && clientY === 0) return false;
  if (typeof window !== "undefined" && (clientX < 0 || clientY < 0 || clientX > window.innerWidth || clientY > window.innerHeight)) return false;
  return !far(from, end);
}

/** dragend of a button that a click puts in: nothing took the drop and it barely moved, so it is clicked. */
export function clickIfWiggle(event: DragSpot & { dataTransfer: { dropEffect: string }; currentTarget: { click(): void } }) {
  if (endedNearStart(event) && event.dataTransfer.dropEffect === "none") event.currentTarget.click();
}
