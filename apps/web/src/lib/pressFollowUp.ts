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
