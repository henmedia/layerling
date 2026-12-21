/*
 * A mouse that moves a few pixels during a click starts the browser's drag, and the click is gone: the drag ends
 * where it began and nothing happens (Discussion #2920). Such a drag counts as the click it was meant to be.
 * A dragend that reports the corner 0/0 has no coordinates (some browsers) and is left alone.
 */

/** A drag that ends no farther than this from where it began, in pixels, was a click with a shaky hand. */
export const WIGGLE_CLICK_PX = 25;

type DragSpot = { clientX: number; clientY: number };

let started: DragSpot | null = null;

export function noteDragStart({ clientX, clientY }: DragSpot) {
  started = { clientX, clientY };
}

/** Whether the drag that ends here barely moved; asked once, at the dragend. */
export function endedNearStart({ clientX, clientY }: DragSpot) {
  const from = started;
  started = null;
  return from !== null && (clientX !== 0 || clientY !== 0) && Math.hypot(clientX - from.clientX, clientY - from.clientY) <= WIGGLE_CLICK_PX;
}

/** dragend of a button that a click puts in: nothing took the drop and it barely moved, so it is clicked. */
export function clickIfWiggle(event: DragSpot & { dataTransfer: { dropEffect: string }; currentTarget: { click(): void } }) {
  if (endedNearStart(event) && event.dataTransfer.dropEffect === "none") event.currentTarget.click();
}
