/** A field that takes typed text keeps its keys from the editor's shortcuts. */
export function isTypingTarget(target: EventTarget | null) {
  return target instanceof HTMLElement && (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName));
}

/**
 * A slider, checkbox or list keeps the focus after it was used but has no text to undo, so
 * Ctrl+Z there is meant for the project (#243). A slider holds the current action while it has
 * the focus: leave it first (that closes the history step), then run the key as if nothing had it.
 */
export function isNonTextControl(target: EventTarget | null) {
  return target instanceof HTMLSelectElement ||
    (target instanceof HTMLInputElement && ["range", "checkbox", "radio", "color", "button"].includes(target.type));
}

/**
 * An open dialog that holds the keys (any marked aria-modal: the settings, a question that waits for its answer):
 * the editor and the view, which listen on the window, leave every key alone then. A dialog stops the keys pressed
 * inside it itself; this is for the ones pressed with the focus elsewhere, after a click beside the dialog or on its
 * text, when Delete took the selection away behind the question.
 */
export function modalHoldsKeys() {
  return typeof document !== "undefined" && document.querySelector('[aria-modal="true"]') !== null;
}

/**
 * Alt on its own belongs to the editor: it copies while dragging and lets a drag go free of snapping. Firefox
 * opens its menu bar when Alt is let go, and Chrome on Windows moves the focus to its menu, so the editor lost the
 * keys in the middle of the work (#2302). Typing fields keep the key as the browser has it; F10 still opens the menu.
 */
export function keepAltFromBrowser(event: KeyboardEvent) {
  if (event.key !== "Alt" || isTypingTarget(event.target)) return;
  event.preventDefault();
}
