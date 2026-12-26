/**
 * Calls `done` once when this pointer is lifted or cancelled, or when the window loses focus or the tab is hidden
 * before that happens. Returns a cleanup that removes the listeners without calling `done`.
 */
export function whenPointerLifts(pointerId: number, done: () => void): () => void {
  let active = true;
  const stop = () => {
    if (!active) return;
    active = false;
    window.removeEventListener("pointerup", onPointer, true);
    window.removeEventListener("pointercancel", onPointer, true);
    window.removeEventListener("blur", settle);
    document.removeEventListener("visibilitychange", onVisibility);
  };
  const settle = () => {
    if (!active) return;
    stop();
    done();
  };
  const onPointer = (event: PointerEvent) => {
    if (event.pointerId !== pointerId) return;
    settle();
  };
  const onVisibility = () => {
    if (document.visibilityState !== "visible") settle();
  };
  window.addEventListener("pointerup", onPointer, true);
  window.addEventListener("pointercancel", onPointer, true);
  window.addEventListener("blur", settle);
  document.addEventListener("visibilitychange", onVisibility);
  return stop;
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
