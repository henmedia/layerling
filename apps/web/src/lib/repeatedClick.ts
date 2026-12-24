/**
 * Whether a click is the second or a later one of a double click. Where a click makes a file, one of a small design is
 * made and saved between the two, and the second click made it again: no flag that says "running" is still up then.
 * A click by key press or by a screen reader has a detail of 0 and counts.
 */
export function isRepeatedClick(event: { detail: number }) {
  return event.detail > 1;
}
