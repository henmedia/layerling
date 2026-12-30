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
 * For a press that begins a drag of its own in a panel (a slider, the name of a value): a field of another row still being
 * typed in is left first, and drawn. Its number is then a step to undo by itself and the drag the next one. The browser
 * moves the focus only after the press, which ended the drag's hold instead, and every step of the drag became a step to
 * undo; Safari and a finger on a slider do not move it at all. `row`: the drag's own row, whose field goes on.
 */
export function leaveFieldForDrag(row: Element | null) {
  const active = row?.ownerDocument.activeElement;
  if (!row || !active || row.contains(active)) return;
  flushSync(() => { blurActiveTextField(); });
}

/** What belongs to a field in the view: a press there goes on with the typing, or the browser moves the focus itself. */
const FIELD_SURROUNDINGS = [".tape-length-field", ".note-card", "label"];

/**
 * The same for the 3D view, where a text field gives the keys back too, in the properties as in the view itself (a
 * note, a ruler's number): what was typed is taken over, and drawn, before the handle under the pointer reads the
 * shapes, or the drag would begin at the old size and the field would keep its old number.
 */
export function releaseControlForView(view: Element, pressed: EventTarget | null): boolean {
  if (releaseNonTextControl(view, pressed)) return true;
  const active = view.ownerDocument.activeElement;
  if (!(active instanceof HTMLElement) || isNonTextControl(active) || !isTypingTarget(active)) return false;
  if (!(pressed instanceof Element) || !view.contains(pressed)) return false;
  // Another field pressed (the corner's second number) takes the focus over, and the first one hears which it is.
  if (view.contains(active) && (isTypingTarget(pressed) || active.contains(pressed) || FIELD_SURROUNDINGS.some((around) => active.closest(around)?.contains(pressed)))) return false;
  // A tick of the turn wheel is clicked for the angle field it stands open with (Discussion #3070).
  if (active.closest(".rotation-edit") && pressed.closest(".rotation-tick-target")) return false;
  flushSync(() => active.blur());
  return true;
}

/**
 * On mousedown, for what lies around a field in the view (the tape's lengths, a note's or point's card, the angle): a
 * press on the bare card goes on with the typing. The browser moves the focus to the page with it otherwise, which
 * applies the number and gives the next letters to the editor's shortcuts. What takes a press itself, and text to be
 * marked, keep it.
 */
export function keepTypingOnPress(event: { currentTarget: Element; target: EventTarget; button: number; preventDefault: () => void }) {
  const { currentTarget: around, target: pressed } = event;
  const active = around.ownerDocument.activeElement;
  if (!isTypingTarget(active) || isNonTextControl(active) || !around.contains(active)) return;
  // React also hands on a press in a window that is drawn elsewhere on the page.
  if (!(pressed instanceof Element) || !around.contains(pressed)) return;
  if (pressed.closest("a, button, input, select, textarea, .note-reply")) return;
  // A label passes a click on to its field only while no text is marked, and a kept field has its text marked still: a
  // tick's label keeps its press, and the number of a label takes the focus here.
  const field = pressed.closest("label")?.control ?? null;
  if (isNonTextControl(field)) return;
  event.preventDefault();
  if (event.button === 0 && field && field !== active && around.contains(field)) field.focus();
}

/**
 * For a press in a view that opens a field with the cursor in it, a new note: the field may be there before the browser
 * hears of the press's mousedown, whose own change of focus would take the cursor away again. Only that one mousedown is
 * held; a press without one, as on a touch screen, ends it with the next press.
 */
export function keepFocusFromPress() {
  const done = () => {
    window.removeEventListener("mousedown", hold, true);
    window.removeEventListener("pointerdown", done, true);
  };
  const hold = (event: MouseEvent) => {
    event.preventDefault();
    done();
  };
  window.addEventListener("mousedown", hold, true);
  window.addEventListener("pointerdown", done, true);
}

/**
 * Dispatched synchronously right before an exit/hide save flush so focused inputs commit any valid
 * edited draft without stealing focus if the tab merely went to the background and comes back.
 */
export const FLUSH_INPUT_DRAFTS_EVENT = "layerling:flush-input-drafts";

export function flushInputDrafts() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(FLUSH_INPUT_DRAFTS_EVENT));
}

/**
 * For a number typed at a mark in the view: a press anywhere but on `field` applies it, ahead of everything else that
 * hears of the press, and draws it at once. Returns what ends the listening.
 */
export function applyOnPressOutside(field: string, apply: () => void): () => void {
  const onPress = (event: PointerEvent) => {
    if (event.target instanceof Element && event.target.closest(field)) return;
    flushSync(apply);
  };
  window.addEventListener("pointerdown", onPress, true);
  return () => window.removeEventListener("pointerdown", onPress, true);
}
