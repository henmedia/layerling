import { isNonTextControl } from "@/lib/editorKeyTargets";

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
 * A press anywhere in the 3D view takes the keys back from a list, slider or tick used just before. The handles prevent
 * the press's default, and with it the browser's own change of focus: Delete did nothing after a handle was dragged and
 * the arrow keys went on through the list. A text field is left to `blurActiveTextField`: its draft is taken over there.
 */
export function releaseControlForView(view: Element, pressed: EventTarget | null): boolean {
  const active = view.ownerDocument.activeElement;
  if (!isNonTextControl(active) || view.contains(active) || !(pressed instanceof Node) || !view.contains(pressed)) return false;
  (active as HTMLElement).blur();
  return true;
}
