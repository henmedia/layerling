"use client";

import { useEffect, useRef, type RefObject } from "react";

/**
 * What a dialog marked aria-modal owes the keyboard: Tab and Shift+Tab go round inside it and never reach the page
 * behind (from there Escape no longer closed it), the focus goes back where it was when the dialog closes (it fell
 * to the page's body), and, for a dialog that has no Escape of its own, Escape answers it as its X does. A dialog
 * that already closes on Escape keeps its own handling: pass no `onEscape` then, so nothing runs twice.
 */

const FOCUSABLE = [
  "a[href]",
  "button:not([disabled])",
  "input:not([disabled]):not([type=\"hidden\"])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  "[tabindex]:not([tabindex=\"-1\"])",
  "[contenteditable=\"true\"]",
].join(",");

/** The elements Tab stops at inside a dialog, in order; hidden ones are left out where the browser can tell. */
export function dialogFocusables(container: HTMLElement): HTMLElement[] {
  return Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((element) => {
    if (element.closest("[hidden], [inert]")) return false;
    const check = (element as HTMLElement & { checkVisibility?: (options?: object) => boolean }).checkVisibility;
    return typeof check === "function" ? check.call(element, { visibilityProperty: true }) : true;
  });
}

/**
 * Keeps a Tab inside the dialog: from the last stop to the first, with Shift from the first (or from the dialog's
 * own card, which holds the focus when it opens) to the last. Returns whether it moved the focus itself.
 */
export function keepTabInDialog(container: HTMLElement, event: { key: string; shiftKey: boolean; preventDefault: () => void }) {
  if (event.key !== "Tab") return false;
  const stops = dialogFocusables(container);
  const active = container.ownerDocument.activeElement as HTMLElement | null;
  if (stops.length === 0) {
    event.preventDefault();
    container.focus();
    return true;
  }
  const at = active ? stops.indexOf(active) : -1;
  const inside = Boolean(active && container.contains(active));
  let next: HTMLElement | null = null;
  if (!inside) next = event.shiftKey ? stops[stops.length - 1] : stops[0];
  else if (event.shiftKey && at <= 0) next = stops[stops.length - 1];
  else if (!event.shiftKey && at === stops.length - 1) next = stops[0];
  if (!next) return false;
  event.preventDefault();
  next.focus();
  return true;
}

export function useModalDialog(
  dialogRef: RefObject<HTMLElement | null>,
  options: { onEscape?: () => void; focusOnOpen?: RefObject<HTMLElement | null> } = {},
) {
  const onEscapeRef = useRef(options.onEscape);
  onEscapeRef.current = options.onEscape;
  const focusOnOpen = options.focusOnOpen;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const before = document.activeElement instanceof HTMLElement && document.activeElement !== document.body ? document.activeElement : null;
    // A question that does not take the focus itself gets it, so its keys reach it.
    if (focusOnOpen && !dialog.contains(document.activeElement)) focusOnOpen.current?.focus({ preventScroll: true });
    // On the document, not the dialog: after a click on the dimmed page round it the focus is on the body, and a key
    // there never reached the dialog (Antigravity, round 20). Only the dialog on top answers: one opened over this one
    // keeps its own keys.
    const onKeyDown = (event: KeyboardEvent) => {
      const open = document.querySelectorAll("[aria-modal=\"true\"]");
      if (open[open.length - 1] !== dialog) return;
      if (event.key === "Tab") {
        keepTabInDialog(dialog, event);
        return;
      }
      if (event.key === "Escape" && onEscapeRef.current && !event.defaultPrevented && !event.isComposing) {
        event.preventDefault();
        onEscapeRef.current();
      }
    };
    // In the capture phase: the dialogs that handle their own keys stop them from going on to the document.
    document.addEventListener("keydown", onKeyDown, true);
    return () => {
      document.removeEventListener("keydown", onKeyDown, true);
      // Back where the focus was, if that is still on the page and nothing else took it meanwhile.
      const now = document.activeElement;
      if (before && before.isConnected && (!now || now === document.body || dialog.contains(now))) {
        before.focus({ preventScroll: true });
      }
    };
    // Once per dialog: the ref holds the same element while it is open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}
