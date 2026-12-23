"use client";

import { useEffect, useRef, type RefObject } from "react";
import { modalDialogsInFront } from "@/lib/editorKeyTargets";
import { escapeWasHandled, markEscapeHandled } from "@/lib/escapeHandled";

/**
 * What a dialog marked aria-modal owes the keyboard: Tab and Shift+Tab go round inside it and never reach the page
 * behind (from there Escape no longer closed it), the focus goes back where it was when the dialog closes (it fell
 * to the page's body), and Escape answers it as its X does: where the focus is inside a dialog that closes on Escape
 * itself, its own handling runs and stops the key, so `onEscape` only answers what reaches the document.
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
    const rawTabIndex = element.getAttribute("tabindex");
    if (rawTabIndex !== null && Number(rawTabIndex) < 0) return false;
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
  options: {
    onEscape?: () => void;
    focusOnOpen?: RefObject<HTMLElement | null>;
    /** The dialog closes on Escape itself where the focus is inside it: `onEscape` then answers only a key from outside. */
    ownEscapeInside?: boolean;
  } = {},
) {
  const onEscapeRef = useRef(options.onEscape);
  onEscapeRef.current = options.onEscape;
  const focusOnOpen = options.focusOnOpen;
  const ownEscapeInside = options.ownEscapeInside === true;
  // Capture the opener during render, before React's commit phase runs `autoFocus` inside the dialog
  // (otherwise `document.activeElement` in useEffect is already the auto-focused child, which disconnects on close).
  const beforeRef = useRef<HTMLElement | null | undefined>(undefined);
  if (beforeRef.current === undefined && typeof document !== "undefined") {
    const active = document.activeElement;
    beforeRef.current = active instanceof HTMLElement && active !== document.body ? active : null;
  }

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const active = document.activeElement instanceof HTMLElement && document.activeElement !== document.body && !dialog.contains(document.activeElement)
      ? document.activeElement
      : null;
    const before = beforeRef.current && !dialog.contains(beforeRef.current) ? beforeRef.current : active;
    // A question that does not take the focus itself gets it, so its keys reach it.
    if (focusOnOpen && !dialog.contains(document.activeElement)) focusOnOpen.current?.focus({ preventScroll: true });
    // On the document, not the dialog: after a click on the dimmed page round it the focus is on the body, and a key
    // there never reached the dialog (Antigravity, round 20). Only the dialog on top answers: one opened over this one
    // keeps its own keys.
    const onTop = () => {
      const open = modalDialogsInFront();
      return open[open.length - 1] === dialog;
    };
    // Tab in the capture phase: the dialogs that handle their own keys stop them from going on to the document.
    // A popup of the dialog that sits outside it (portaled to the body, marked `data-modal-popover`: the colour picker
    // in the settings) keeps Tab inside itself while it holds the focus; it was pulled back to the dialog's first
    // stop, with the popup still open (Antigravity, round 21, seen in Edge).
    const onTab = (event: KeyboardEvent) => {
      if (event.key !== "Tab" || !onTop()) return;
      const active = document.activeElement;
      const popover = active instanceof Element && !dialog.contains(active) ? active.closest<HTMLElement>("[data-modal-popover]") : null;
      keepTabInDialog(popover ?? dialog, event);
    };
    // Escape in the bubble phase: a dialog's own Escape, where the focus is inside it, comes first and stops it there;
    // from the page's body (Antigravity, round 20, review round 2) it reaches only this one.
    // React may listen on the document too (the App Router hydrates the whole document), so a control inside that only
    // stopped the key still reached here: with `ownEscapeInside` a key from inside is left to the dialog altogether
    // (Antigravity, round 20, review round 3). Stopped here, so a listener on the window does not answer it as well.
    const onEscapeKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || !onEscapeRef.current || event.defaultPrevented || event.isComposing || escapeWasHandled(event) || !onTop()) return;
      if (ownEscapeInside && event.target instanceof Node && dialog.contains(event.target)) return;
      event.preventDefault();
      event.stopPropagation();
      markEscapeHandled(event);
      onEscapeRef.current();
    };
    document.addEventListener("keydown", onTab, true);
    document.addEventListener("keydown", onEscapeKey);
    return () => {
      document.removeEventListener("keydown", onTab, true);
      document.removeEventListener("keydown", onEscapeKey);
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
