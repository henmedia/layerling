/**
 * The browser's Back inside an open design. On a mouse whose wheel tilts, a slightly crooked push of the middle button,
 * meant to move the view, also tilts the wheel to the left, which many mice send as Back. So a Back that comes while the
 * middle button is held, or right after it was, keeps the design in front, and a browser setting can switch Back off for
 * the design altogether.
 *
 * The start page stays beneath the design either way (startPageHistory.ts): without that entry Back would leave
 * layerling, with no `popstate` to catch it.
 */
export const BROWSER_BACK_LEAVES_STORAGE_KEY = "layerling.editor.browserBackLeaves";
/** Fired on the window when the setting changes in this tab. */
export const BROWSER_BACK_EVENT = "layerling:browser-back";
/** How long after the middle button was last seen down a Back still counts as part of that press. */
export const MIDDLE_BUTTON_BACK_GUARD_MS = 400;

/** On unless it was switched off. */
export function readBrowserBackLeaves(): boolean {
  try {
    return window.localStorage.getItem(BROWSER_BACK_LEAVES_STORAGE_KEY) !== "false";
  } catch {
    return true;
  }
}

export function writeBrowserBackLeaves(on: boolean) {
  try {
    if (on) window.localStorage.removeItem(BROWSER_BACK_LEAVES_STORAGE_KEY);
    else window.localStorage.setItem(BROWSER_BACK_LEAVES_STORAGE_KEY, "false");
  } catch {
    // Without storage the setting cannot be kept.
  }
  window.dispatchEvent(new Event(BROWSER_BACK_EVENT));
}

/**
 * Watches the middle button on the window. `blocks` says whether a Back now is to be ignored; while it is, and
 * `inDesign` says a design is in front, the two side buttons of a mouse are kept from the browser too. `stop` takes the
 * listeners off again.
 */
export function watchBrowserBack(inDesign: () => boolean, now: () => number = () => performance.now()) {
  let held = false;
  let seenAt = -Infinity;
  const release = () => {
    if (held) seenAt = now();
    held = false;
  };
  // A release outside the window is not heard; the next pointer event tells which buttons are still down.
  const pointer = (event: Event) => {
    const { button, buttons } = event as PointerEvent;
    if (((buttons ?? 0) & 4) !== 0) {
      held = true;
      seenAt = now();
      return;
    }
    release();
    if (button === 1) seenAt = now();
  };
  const blocks = () => !readBrowserBackLeaves() || held || now() - seenAt < MIDDLE_BUTTON_BACK_GUARD_MS;
  const sideButton = (event: MouseEvent) => {
    if ((event.button === 3 || event.button === 4) && inDesign() && blocks()) event.preventDefault();
  };
  // A press on a part that does not take the pointer can be let go outside the window without a word.
  const left = (event: Event) => {
    if ((event as PointerEvent).relatedTarget === null) release();
  };
  const hidden = () => {
    if (document.hidden) release();
  };
  // Mouse events too would do nothing more for the middle button: a view that takes the pointer may suppress them.
  const pointerKinds = ["pointerdown", "pointermove", "pointerup", "lostpointercapture"] as const;
  const mouseKinds = ["mousedown", "mouseup", "auxclick"] as const;
  pointerKinds.forEach((kind) => window.addEventListener(kind, pointer, true));
  mouseKinds.forEach((kind) => window.addEventListener(kind, sideButton, true));
  window.addEventListener("pointercancel", release, true);
  window.addEventListener("blur", release);
  window.addEventListener("pagehide", release);
  document.addEventListener("visibilitychange", hidden);
  document.documentElement.addEventListener("pointerleave", left);
  return {
    blocks,
    stop() {
      pointerKinds.forEach((kind) => window.removeEventListener(kind, pointer, true));
      mouseKinds.forEach((kind) => window.removeEventListener(kind, sideButton, true));
      window.removeEventListener("pointercancel", release, true);
      window.removeEventListener("blur", release);
      window.removeEventListener("pagehide", release);
      document.removeEventListener("visibilitychange", hidden);
      document.documentElement.removeEventListener("pointerleave", left);
    },
  };
}
