/**
 * Zooming into a picture that is worked in, such as the Tool insert window's (Discussion #3084): the picture is an SVG
 * drawing, and what it shows is a part of the whole, in the drawing's own measures. No part (null) is the whole picture,
 * so a picture that grows, as a tray does with a label, is still shown whole.
 */

export type PicturePart = { left: number; top: number; width: number; height: number };
type Spot = { x: number; y: number };

/** The closest the picture comes: a sheet of A4 then shows a part about 10 mm wide. */
export const MAX_PICTURE_ZOOM = 20;
/** One click on the zoom buttons. */
export const PICTURE_ZOOM_STEP = 1.5;

/** How many times larger than the whole picture a part is shown. */
export function pictureZoomOf(part: PicturePart | null, whole: PicturePart) {
  return part ? Math.max(whole.width / part.width, whole.height / part.height) : 1;
}

function startWithin(start: number, size: number, wholeStart: number, wholeSize: number) {
  if (size >= wholeSize) return wholeStart + (wholeSize - size) / 2;
  return Math.min(wholeStart + wholeSize - size, Math.max(wholeStart, start));
}

/** The part moved back into the picture where it reaches past its edge. */
export function partWithin(part: PicturePart, whole: PicturePart): PicturePart {
  return {
    ...part,
    left: startWithin(part.left, part.width, whole.left, whole.width),
    top: startWithin(part.top, part.height, whole.top, whole.height),
  };
}

/** The part shown `factor` times larger, with the spot `at` staying where it is on the screen; null once the whole picture shows. */
export function zoomedPart(part: PicturePart | null, whole: PicturePart, at: Spot, factor: number): PicturePart | null {
  const before = pictureZoomOf(part, whole);
  if (!Number.isFinite(factor) || factor <= 0) return part;
  const zoom = Math.min(MAX_PICTURE_ZOOM, before * factor);
  if (!(zoom > 1.001)) return null;
  const shown = part ? partWithin(part, whole) : whole;
  const share = before / zoom;
  return partWithin({
    left: at.x - (at.x - shown.left) * share,
    top: at.y - (at.y - shown.top) * share,
    width: shown.width * share,
    height: shown.height * share,
  }, whole);
}

/** The part slid by some of the picture's measures, no further than the picture's edge. */
export function movedPart(part: PicturePart | null, whole: PicturePart, dx: number, dy: number): PicturePart | null {
  return part ? partWithin({ ...part, left: part.left + dx, top: part.top + dy }, whole) : null;
}

/** The part of the same picture at another scale. */
export function scaledPart(part: PicturePart | null, x: number, y: number): PicturePart | null {
  return part ? { left: part.left * x, top: part.top * y, width: part.width * x, height: part.height * y } : null;
}
