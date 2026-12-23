import { flushSync } from "react-dom";
import { isNonTextControl, isTypingTarget } from "@/lib/editorKeyTargets";

/**
 * Blurs a focused field, slider or list before a pointer action changes the selection or prevents default focus movement
 * (for example, clicking another body on the 3D canvas or Shift/Ctrl-clicking a row in the object list). Without this,
 * `selectedIds` changes before blur and inspector fields discard the typed draft instead of committing it to the
 * previously selected body.
 */
export function blurActiveTextField(outside?: Element | null): boolean {
  const active = typeof document !== "undefined" ? document.activeElement : null;
  if (!(active instanceof HTMLElement)) return false;
  if (outside && outside.contains(active)) return false;
  const isField =
    active instanceof HTMLInputElement
    || active instanceof HTMLTextAreaElement
    // A list keeps the arrow keys and Delete after its choice: they are for the design again once one works in the view.
    || active instanceof HTMLSelectElement
    || active.isContentEditable
    || active.classList.contains("note-text")
    || Boolean(active.closest(".tape-length-field"));
  if (!isField) return false;
  active.blur();
  return true;
}

/**
 * A press in a view takes the keys back from a list, slider or tick used just before. The handles prevent the press's
 * default, and with it the browser's own change of focus: Delete did nothing after a handle was dragged and the arrow
 * keys went on through the list. The same for a control in the view itself (the plate bar, a note's tick), unless the
 * press is on it or its label.
 */
export function releaseNonTextControl(view: Element, pressed: EventTarget | null): boolean {
  const active = view.ownerDocument.activeElement;
  if (!isNonTextControl(active) || !(pressed instanceof Node) || !view.contains(pressed)) return false;
  const control = active as HTMLInputElement | HTMLSelectElement;
  if (control.contains(pressed) || Array.from(control.labels ?? []).some((label) => label.contains(pressed))) return false;
  control.blur();
  return true;
}

/**
 * The same for the 3D view, where a text field outside it gives the keys back too: what was typed is taken over, and
 * drawn, before the handle under the pointer reads the shapes, or the drag would begin at the old size and the field
 * would keep its old number. A field in the view (a note, a size) keeps the keys; the view's own handlers see to it.
 */
export function releaseControlForView(view: Element, pressed: EventTarget | null): boolean {
  if (releaseNonTextControl(view, pressed)) return true;
  const active = view.ownerDocument.activeElement;
  if (!(active instanceof HTMLElement) || isNonTextControl(active) || !isTypingTarget(active)) return false;
  if (view.contains(active) || !(pressed instanceof Node) || !view.contains(pressed)) return false;
  flushSync(() => active.blur());
  return true;
}
