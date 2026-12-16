import { isMacPointer } from "@/lib/cameraMouseButtons";

/**
 * What one mouse-wheel notch counts for in the zoom (#331).
 *
 * OrbitControls scales the camera distance by how far the browser says the wheel has turned. That
 * number differs: Chrome on Windows sends 100 for a notch, Safari on a Mac with a plain mouse sent
 * 12, so a notch there zoomed an eighth as much, with the zoom speed at its top. A step that
 * arrives alone and is smaller than a notch is a notch of a mouse and counts as one. A trackpad or
 * a smooth wheel sends many small steps in a row; those stay as they come.
 */
export const WHEEL_NOTCH_DELTA = 100;

/**
 * A pinch on a trackpad arrives as Ctrl wheel steps far smaller than a notch. OrbitControls counts them ten times
 * over, but the count above replaces the step it reads, so the pinch has to be multiplied here, or it zooms a tenth
 * as far: Chrome on a Mac and on Linux (mail, 21.10.2026). Ctrl held with a mouse wheel sends a notch and stays as it is.
 */
export const PINCH_WHEEL_FACTOR = 10;

/**
 * A wheel counted in lines or pages sends 3 lines or 1 page for a notch, not pixels: Firefox, and Windows with
 * "scroll one screen at a time" (Edge, 22.10.2026: deltaY 1 in page mode, so a notch zoomed a hundredth of its
 * size, whatever the zoom speed). OrbitControls reads the number as pixels, so it is turned into them here.
 */
export const WHEEL_LINE_DELTA = WHEEL_NOTCH_DELTA / 3;
export const WHEEL_PAGE_DELTA = WHEEL_NOTCH_DELTA;

/** A step this long after the one before it stands alone: a notch, not a stream of a trackpad. */
export const WHEEL_ALONE_GAP_MS = 80;

/**
 * What wheelDeltaY counts for a notch, whatever the lines set per notch. A finely resolved wheel sends a
 * notch in parts, each with its share of it (Issue #2756). Chrome and Edge divide the number by the device
 * pixel ratio and cut it to a whole one: a notch is 80 on a screen at 150 %.
 */
export const WHEEL_DELTA_NOTCH = 120;

export type WheelZoomInput = { deltaY: number; deltaMode: number; ctrlKey: boolean; wheelDeltaY?: number; view?: object | null };

/**
 * Whether a small pixel step is a part of a notch, or a step of a trackpad, rather than a whole notch.
 * Not asked on a Mac: a whole notch of a plain mouse is that small there (#331).
 */
function isPartOfNotch(event: WheelZoomInput, mac: boolean, pixelRatio: number) {
  if (mac || event.wheelDeltaY === undefined) return false;
  // One more than received, for what was cut off: a whole notch always comes out above 120 then.
  return (Math.abs(event.wheelDeltaY) + 1) * pixelRatio <= WHEEL_DELTA_NOTCH;
}

/** The pixel ratio of the window the event came from: the second view can stand on a screen of another scale. */
function pixelRatioOf(event: WheelZoomInput) {
  const own = (event.view as { devicePixelRatio?: number } | null | undefined)?.devicePixelRatio;
  return own || (typeof window !== "undefined" && window.devicePixelRatio) || 1;
}

/**
 * Asks a wheel event for its mode before anything reads its step, so that Firefox gives it in lines: React reads
 * deltaY first when it makes its own event. A call, so that the build does not drop the read as unused.
 */
export function askWheelMode(event: WheelZoomInput): number {
  return Reflect.get(event, "deltaMode");
}

const forwardedFrom = new WeakMap<object, WheelZoomInput>();

/** Notes which wheel step of the browser a copy sent on to the view stands for: wheelDeltaY is lost in the copy. */
export function noteForwardedWheel(copy: object, source: WheelZoomInput) {
  forwardedFrom.set(copy, source);
}

/**
 * The wheel step that zooms as far as a pinch on a trackpad did (#439 forum): Safari on a Mac sends no wheel steps
 * for a pinch, only a gesture with a scale, so the scale it grew by since the last event is turned into the step
 * OrbitControls would have read, which scales the distance by 0.95 ^ (zoom speed * step / 100). Spreading
 * (a ratio above 1) comes closer, so its step is negative. It goes out as a Ctrl wheel step, which
 * wheelZoomDelta multiplies by PINCH_WHEEL_FACTOR, so it is that much smaller here.
 */
export function pinchWheelDelta(ratio: number, zoomSpeed: number): number | null {
  if (!Number.isFinite(ratio) || ratio <= 0 || !Number.isFinite(zoomSpeed) || zoomSpeed <= 0) return null;
  const step = (100 * Math.log(ratio)) / (zoomSpeed * -Math.log(0.95)) / PINCH_WHEEL_FACTOR;
  return Math.abs(step) < 1e-3 ? null : -step;
}

/**
 * The step OrbitControls should count for this wheel event. deltaMode is read before deltaY on purpose: Firefox
 * gives a mouse wheel in lines only to a page that asks for the mode first, and in pixels of the font size otherwise.
 */
export function wheelZoomDelta(received: WheelZoomInput, msSinceLastWheel: number, mac = isMacPointer(), pixelRatio?: number): number {
  const event = forwardedFrom.get(received) ?? received;
  const mode = event.deltaMode;
  const deltaY = event.deltaY;
  if (event.ctrlKey && mode === 0 && Math.abs(deltaY) < WHEEL_NOTCH_DELTA) return deltaY * PINCH_WHEEL_FACTOR;
  if (mode === 1) return deltaY * WHEEL_LINE_DELTA;
  if (mode === 2) return deltaY * WHEEL_PAGE_DELTA;
  if (event.ctrlKey) return deltaY;
  const size = Math.abs(deltaY);
  if (size === 0 || size >= WHEEL_NOTCH_DELTA) return deltaY;
  if (!(msSinceLastWheel >= WHEEL_ALONE_GAP_MS) || isPartOfNotch(event, mac, pixelRatio ?? pixelRatioOf(event))) return deltaY;
  return Math.sign(deltaY) * WHEEL_NOTCH_DELTA;
}
