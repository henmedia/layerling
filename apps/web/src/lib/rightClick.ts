/**
 * A right-button click on the 3D view, told apart from a right-button turn or
 * pan of the camera (Discussion #2507). The press may jitter a few pixels and
 * may be held for any length of time; once the pointer has gone further than
 * that, or the drag was ended by a synthetic release from the hanging-drag
 * guard, letting go opens no menu.
 */
export const RIGHT_CLICK_PIXELS = 5;

export type RightPress = {
  pointerId: number;
  x: number;
  y: number;
  maxDistance: number;
};

type PointerAt = {
  pointerId: number;
  clientX: number;
  clientY: number;
};

type PointerEventLike = {
  pointerId: number;
  button: number;
  type?: string;
  clientX: number;
  clientY: number;
};

const syntheticCameraDragReleases = new WeakSet<Event>();

/** Marks a synthetic `pointerup` dispatched by `endCameraDrag` so the viewport knows it only ends a drag. */
export function markSyntheticCameraDragRelease<T extends Event>(event: T): T {
  syntheticCameraDragReleases.add(event);
  return event;
}

/** Whether `event` is a synthetic `pointerup` from `endCameraDrag`. */
export function isSyntheticCameraDragRelease(event: Event | null | undefined): boolean {
  return Boolean(event && syntheticCameraDragReleases.has(event));
}

/** Starts tracking a right-button press (mouse or pen barrel button, never touch). */
export function startRightPress(event: PointerAt & { pointerType?: string; button: number }): RightPress | null {
  if (event.pointerType === "touch" || event.button !== 2) return null;
  return { pointerId: event.pointerId, x: event.clientX, y: event.clientY, maxDistance: 0 };
}

/** Updates the largest distance the pointer has reached from where the right button went down. */
export function trackRightPressMove(
  press: RightPress | null,
  event: PointerAt & { getCoalescedEvents?: () => PointerAt[] },
): void {
  if (!press || event.pointerId !== press.pointerId) return;
  const samples = typeof event.getCoalescedEvents === "function" ? event.getCoalescedEvents() : [];
  for (const sample of samples) {
    const distance = Math.hypot(sample.clientX - press.x, sample.clientY - press.y);
    if (distance > press.maxDistance) press.maxDistance = distance;
  }
  const distance = Math.hypot(event.clientX - press.x, event.clientY - press.y);
  if (distance > press.maxDistance) press.maxDistance = distance;
}

/**
 * Whether releasing the right button should open the context menu: the same
 * pointer let go cleanly (not cancelled, not a synthetic hanging-drag release)
 * without ever going more than `RIGHT_CLICK_PIXELS` from where it went down.
 */
export function shouldOpenRightClickMenu(
  press: RightPress | null,
  event: PointerEventLike,
  nativeEvent?: Event | null,
): boolean {
  if (!press || event.button !== 2 || event.pointerId !== press.pointerId) return false;
  if (event.type === "pointercancel") return false;
  if (isSyntheticCameraDragRelease(nativeEvent)) return false;
  const releaseDistance = Math.hypot(event.clientX - press.x, event.clientY - press.y);
  return Math.max(press.maxDistance, releaseDistance) <= RIGHT_CLICK_PIXELS;
}
