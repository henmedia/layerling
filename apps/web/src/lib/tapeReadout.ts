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

/**
 * The centre hint and the readout beyond it (`lines` 0: none) go to the same side: when the readout has to go below,
 * the hint goes below too, so no gap is left where it would have been.
 */
export function tapeReadoutStack(screenY: number, centreShown: boolean, lines: number) {
  const readout = lines ? tapeReadoutPlacement(screenY, lines, centreShown ? 24 : 0) : null;
  if (!centreShown) return { centre: null, readout };
  const centre = readout && !readout.above ? { top: screenY + 28, above: false } : tapeReadoutPlacement(screenY, 1);
  return { centre, readout };
}

/**
 * The middle of a readout from left to right: at the point, but the whole of it 8 px inside the view. One wider than the
 * view stands in its middle; before either is measured (0) it stays at the point.
 */
export function tapeReadoutLeft(screenX: number, readoutWidth: number, viewWidth: number): number {
  if (!(readoutWidth > 0) || !(viewWidth > 0)) return screenX;
  const half = readoutWidth / 2 + 8;
  return viewWidth < 2 * half ? viewWidth / 2 : Math.min(viewWidth - half, Math.max(half, screenX));
}
