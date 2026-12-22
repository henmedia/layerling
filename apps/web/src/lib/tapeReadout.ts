/**
 * Where a readout that follows the tape measure's pointer goes. It sits above the point, because the mouse arrow
 * reaches down and to the right of it and would hide the number. Near the top of the view, where there is no room
 * above, it goes below the arrow instead. `lift` is how far a readout already there (the centre hint) takes it.
 */
export function tapeReadoutPlacement(screenY: number, lines: number, lift = 0): { top: number; above: boolean } {
  const height = 8 + 14.4 * lines;
  if (screenY >= 12 + lift + height) return { top: screenY - 12 - lift, above: true };
  return { top: screenY + 28 + lift, above: false };
}
