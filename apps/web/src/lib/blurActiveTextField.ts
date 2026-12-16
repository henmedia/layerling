/**
 * Blurs a focused text/number field before a pointer action changes the selection or prevents default focus movement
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
    || active.isContentEditable
    || active.classList.contains("note-text")
    || Boolean(active.closest(".tape-length-field"));
  if (!isField) return false;
  active.blur();
  return true;
}
