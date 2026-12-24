/**
 * Captures a pointer for a drag. A pointer that is already gone - a touch lifted before the
 * handler ran, a pen that left the screen - makes `setPointerCapture` throw, which would stop the
 * whole handler; the drag then simply follows the pointer without the capture.
 */
export function capturePointer(element: Element | null | undefined, pointerId: number) {
  try {
    element?.setPointerCapture(pointerId);
  } catch {
    // Nothing to capture any more.
  }
}

/** The pointer a drag belongs to and the element that captured it; null as long as none did. */
export type HeldDrag = { pointerId: number; heldBy: Element | null };

/**
 * Whether a drag that is running belongs to another pointer that is still down: a second finger on the same grip, or on
 * another grip of the same part, must not take the drag over, or the first finger's end is never heard. Asked of the
 * element the drag holds and not of the drag alone: one whose end never came (the pointer left without a word) gives way
 * to the next press, also when the same pointer drags something else by then (a mouse always has the same number).
 */
export function dragHeldByAnotherPointer(drag: HeldDrag | null | undefined, pointerId: number) {
  if (!drag || drag.pointerId === pointerId) return false;
  return drag.heldBy?.hasPointerCapture?.(drag.pointerId) === true;
}
