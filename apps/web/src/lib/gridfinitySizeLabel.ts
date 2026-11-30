import type { TransformOverlayState } from "@/components/workplane/transformOverlayTypes";
import { touchModeShowsHandle, type TransformHandleMode } from "@/lib/touchHandleMode";

/** How far from a move arrow's middle a compartment's size keeps, in pixels: half the 34 x 18 px button's diagonal and a gap. */
const ARROW_CLEARANCE = 22;

/**
 * Where a compartment's size goes on the screen so the move arrows do not cover it (Discussion #1799): where it is, or
 * straight up or down to the nearest height just above or below an arrow that is clear of every arrow and between the
 * compartment's top and bottom on the screen; null if there is none, and the size is left out, as it is in a compartment
 * too small for it. Not handleClearOfOthers, which moves a point, not a box kept inside its compartment.
 */
export function gridfinitySizeLabelPlace(at: { x: number; y: number }, label: { width: number; height: number }, room: { top: number; bottom: number }, arrows: readonly { x: number; y: number }[]) {
  const covered = (y: number) => arrows.some((arrow) => Math.hypot(Math.max(Math.abs(arrow.x - at.x) - label.width / 2, 0), Math.max(Math.abs(arrow.y - y) - label.height / 2, 0)) < ARROW_CLEARANCE);
  if (!covered(at.y)) return at;
  const reach = ARROW_CLEARANCE + label.height / 2;
  const y = arrows.flatMap((arrow) => [arrow.y - reach, arrow.y + reach])
    .filter((place) => place - label.height / 2 >= room.top && place + label.height / 2 <= room.bottom && !covered(place))
    .sort((a, b) => Math.abs(a - at.y) - Math.abs(b - at.y))[0];
  return y === undefined ? null : { x: at.x, y };
}

/**
 * The move arrows TransformOverlay draws over a bin that shows its sizes, which is never locked: the X and Y arrows
 * (Discussion #1434) unless they are switched off, and the lift arrow, each only in a handle mode that shows it.
 */
export function gridfinitySizeLabelArrows(overlay: Pick<TransformOverlayState, "slideHandles" | "handles"> | null, showSlideArrows: boolean, mode: TransformHandleMode) {
  if (!overlay) return [];
  const slides = showSlideArrows && touchModeShowsHandle(mode, "slide") ? overlay.slideHandles : [];
  return [...slides, ...(touchModeShowsHandle(mode, "lift") ? overlay.handles.filter((handle) => handle.kind === "lift") : [])];
}
