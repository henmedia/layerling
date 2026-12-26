/** Calls `done` once when this pointer is lifted or cancelled, wherever on the page that happens. */
export function whenPointerLifts(pointerId: number, done: () => void) {
  const end = (event: PointerEvent) => {
    if (event.pointerId !== pointerId) return;
    window.removeEventListener("pointerup", end, true);
    window.removeEventListener("pointercancel", end, true);
    done();
  };
  window.addEventListener("pointerup", end, true);
  window.addEventListener("pointercancel", end, true);
}

export type Press = { x: number; y: number; at: number };

const SECOND_PRESS_MS = 450;

/**
 * Whether a press is the second of a double click: soon after the last one and within `reach` px of it. A pointerdown
 * does not count its clicks (its `detail` is always 0), and `dblclick` comes only after both have been taken.
 */
export function isSecondPress(last: Press | null, press: Press, reach: number) {
  return Boolean(last) && press.at - last!.at < SECOND_PRESS_MS && Math.hypot(press.x - last!.x, press.y - last!.y) <= reach;
}
