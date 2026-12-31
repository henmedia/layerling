/**
 * Keeps a focused editable field visible when an on-screen keyboard shrinks the visual viewport
 * (both resizes-visual browsers like iOS Safari and resizes-content browsers like Android Chrome)
 * or when rotating the device resizes the panel around the field.
 */

const NON_TEXT_INPUT_TYPES = new Set([
  "button",
  "checkbox",
  "color",
  "file",
  "hidden",
  "image",
  "radio",
  "range",
  "reset",
  "submit",
]);

/** Minimum visual-viewport shrinkage (px) treated as an overlay on-screen keyboard. */
const KEYBOARD_INSET_THRESHOLD_PX = 60;
const EDGE_MARGIN_PX = 8;

export function isKeyboardEditableElement(element: Element | null): element is HTMLElement {
  if (!(element instanceof HTMLElement)) return false;
  if (element instanceof HTMLTextAreaElement || element instanceof HTMLSelectElement) return !element.disabled;
  if (element instanceof HTMLInputElement) {
    return !element.disabled && !element.readOnly && !NON_TEXT_INPUT_TYPES.has(element.type.toLowerCase());
  }
  return element.isContentEditable;
}

function scrollableAncestor(element: HTMLElement): HTMLElement | null {
  for (let cur = element.parentElement; cur && cur !== document.body && cur !== document.documentElement; cur = cur.parentElement) {
    const overflowY = getComputedStyle(cur).overflowY;
    if ((overflowY === "auto" || overflowY === "scroll" || overflowY === "overlay") && cur.scrollHeight > cur.clientHeight + 1) {
      return cur;
    }
  }
  return null;
}

function stickyInset(scroller: HTMLElement, edge: "top" | "bottom"): number {
  const sr = scroller.getBoundingClientRect();
  let inset = 0;
  for (const child of Array.from(scroller.children)) {
    if (!(child instanceof HTMLElement)) continue;
    if (getComputedStyle(child).position !== "sticky") continue;
    const cr = child.getBoundingClientRect();
    if (cr.height <= 0) continue;
    if (edge === "top" && Math.abs(cr.top - sr.top) <= 4) {
      inset = Math.max(inset, cr.height);
    } else if (edge === "bottom" && Math.abs(sr.bottom - cr.bottom) <= 4) {
      inset = Math.max(inset, cr.height);
    }
  }
  return inset;
}

export function visualKeyboardInset(win: Window = window): number {
  const vv = win.visualViewport;
  if (!vv || vv.scale > 1.05) return 0;
  const inset = Math.round(win.innerHeight - (vv.offsetTop + vv.height));
  return inset >= KEYBOARD_INSET_THRESHOLD_PX ? inset : 0;
}

let room: { panel: HTMLElement; inline: string; base: number } | null = null;
let fingerDown = false;

/**
 * Room at the lower end of the panel that holds the focused field, as much as the keyboard covers of it, so that its
 * lowest field can be scrolled clear. Only for a panel that scrolls anyway: one as tall as its content would grow by it.
 * While a finger is down nothing is taken away: the panel would slide under the button or slider being held.
 */
function syncKeyboardRoom(): void {
  const active = document.activeElement;
  const panel = isKeyboardEditableElement(active) && visualKeyboardInset(window) > 0 ? scrollableAncestor(active) : null;
  const vv = window.visualViewport;
  const covered = panel && vv ? Math.max(0, Math.round(panel.getBoundingClientRect().bottom - (vv.offsetTop + vv.height))) : 0;
  if (room && (room.panel !== panel || covered === 0)) {
    if (fingerDown) return;
    room.panel.style.paddingBottom = room.inline;
    room = null;
  }
  if (!panel || covered === 0) return;
  room ??= { panel, inline: panel.style.paddingBottom, base: Number.parseFloat(getComputedStyle(panel).paddingBottom) || 0 };
  const padding = room.base + covered;
  if (fingerDown && padding < (Number.parseFloat(panel.style.paddingBottom) || 0)) return;
  panel.style.paddingBottom = `${padding}px`;
}

/**
 * Ensures the currently focused editable field lies within both the visible visual viewport
 * and its nearest scrolling panel (accounting for sticky headers/footers and overlay keyboards).
 */
export function ensureFocusedFieldVisible(): boolean {
  const active = document.activeElement;
  const editable = isKeyboardEditableElement(active);
  syncKeyboardRoom();
  // Zoomed in with two fingers, the visible part is the user's own choice.
  if (!editable || (window.visualViewport?.scale ?? 1) > 1.05) return false;

  const rect = active.getBoundingClientRect();
  if (rect.width === 0 && rect.height === 0) return false;

  const vv = window.visualViewport;
  const vvTop = vv ? vv.offsetTop : 0;
  const vvBottom = vv ? vv.offsetTop + vv.height : window.innerHeight;
  const scroller = scrollableAncestor(active);

  let topBound = vvTop + EDGE_MARGIN_PX;
  let bottomBound = vvBottom - EDGE_MARGIN_PX;
  if (scroller) {
    const sr = scroller.getBoundingClientRect();
    const headerH = stickyInset(scroller, "top");
    const footerH = stickyInset(scroller, "bottom");
    topBound = Math.max(vvTop, sr.top + headerH) + EDGE_MARGIN_PX;
    bottomBound = Math.min(vvBottom, sr.bottom - footerH) - EDGE_MARGIN_PX;
  }

  if (bottomBound <= topBound) {
    // Very short band: align top of field with topBound so the user sees what they type.
    if (scroller) {
      const delta = Math.round(rect.top - topBound);
      if (Math.abs(delta) >= 1) {
        scroller.scrollTop += delta;
        return true;
      }
    }
    return false;
  }

  if (rect.top >= topBound && rect.bottom <= bottomBound) return false;

  if (scroller) {
    const desiredCenter = (topBound + bottomBound) / 2;
    const fieldCenter = (rect.top + rect.bottom) / 2;
    const delta = Math.round(fieldCenter - desiredCenter);
    if (Math.abs(delta) >= 1) {
      scroller.scrollTop += delta;
      return true;
    }
    return false;
  }

  // A field on the workplane itself: the browser brings it into view. Scrolling its clipped parents here would leave
  // the whole editor shifted once the keyboard is gone.
  return false;
}

let installed = false;

export function installKeyboardViewportGuard(): void {
  if (installed || typeof window === "undefined") return;
  installed = true;
  let frameId: number | null = null;

  const schedule = () => {
    // With a mouse there is no on-screen keyboard: making the window smaller must not scroll a panel.
    if (document.documentElement.dataset.pointer === "mouse") return;
    if (frameId !== null && typeof window.cancelAnimationFrame === "function") {
      window.cancelAnimationFrame(frameId);
      frameId = null;
    }
    if (typeof window.requestAnimationFrame === "function") {
      frameId = window.requestAnimationFrame(() => {
        frameId = null;
        ensureFocusedFieldVisible();
      });
    } else {
      ensureFocusedFieldVisible();
    }
  };

  const onViewportResize = () => {
    // At once, so that the room is there before the scroll bounds are measured.
    syncKeyboardRoom();
    schedule();
  };

  const onFocusIn = () => {
    if (!isKeyboardEditableElement(document.activeElement)) return;
    if (visualKeyboardInset(window) > 0) {
      syncKeyboardRoom();
      schedule();
    }
  };

  const onFocusOut = () => {
    window.setTimeout(syncKeyboardRoom, 0);
  };

  window.addEventListener("resize", onViewportResize);
  window.addEventListener("orientationchange", onViewportResize);
  window.visualViewport?.addEventListener("resize", onViewportResize);
  // Moved by the user's finger: only the room below follows, the field is not pulled back.
  window.visualViewport?.addEventListener("scroll", syncKeyboardRoom);
  document.addEventListener("focusin", onFocusIn, true);
  document.addEventListener("focusout", onFocusOut, true);
  window.addEventListener("pointerdown", () => { fingerDown = true; }, true);
  const onFingerUp = () => {
    fingerDown = false;
    if (room) window.setTimeout(syncKeyboardRoom, 0);
  };
  window.addEventListener("pointerup", onFingerUp, true);
  window.addEventListener("pointercancel", onFingerUp, true);
}
