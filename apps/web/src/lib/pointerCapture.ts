/**
 * Captures a pointer for a drag. A pointer that is already gone - a touch lifted before the
 * handler ran, a pen that left the screen - makes `setPointerCapture` throw, which would stop the
 * whole handler; the drag then simply follows the pointer without the capture.
 */
export function capturePointer(element: Element | null | undefined, pointerId: number) {
  try {
    element?.setPointerCapture(pointerId);
    for (const [id, holder] of holders) if (!holder.hasPointerCapture?.(id)) holders.delete(id);
    if (element) holders.set(pointerId, element);
  } catch {
    // Nothing to capture any more.
  }
}

/** The element each pointer was captured by last; what is let go again is dropped with the next capture. */
const holders = new Map<number, Element>();

/**
 * Whether a drag that is running belongs to another pointer that is still down: a second finger on the same grip, or on
 * another grip of the same part, must not take the drag over, or the first finger's end is never heard. Asked of the
 * browser and not of the drag alone: one whose end never came (the pointer left without a word) gives way to the next press.
 */
export function dragHeldByAnotherPointer(drag: { pointerId: number } | null | undefined, pointerId: number) {
  if (!drag || drag.pointerId === pointerId) return false;
  return holders.get(drag.pointerId)?.hasPointerCapture?.(drag.pointerId) === true;
}
