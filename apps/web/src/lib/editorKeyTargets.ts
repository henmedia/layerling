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

/** The newest open dialog that holds the keys (the last one marked aria-modal), or null. */
export function topModalDialog(): Element | null {
  if (typeof document === "undefined") return null;
  const open = document.querySelectorAll('[aria-modal="true"]');
  return open.length ? open[open.length - 1] : null;
}

/**
 * For a list or menu outside every dialog: whether a dialog opened after it holds Escape. `below` is the dialog that
 * was on top when the list opened. In the editor the settings cover the work area only, and the theme and language
 * lists in the title row open over them: Escape then closes the list, not the settings behind it.
 */
export function newerModalHoldsKeys(below: Element | null) {
  const top = topModalDialog();
  return top !== null && top !== below;
}

/**
 * Whether the editor is the page in front. It stays mounted behind the start page (`.editor-stage` without `active`),
 * and its listeners sit on the window: without this, Delete, Ctrl+Z or a tool's letter pressed on the start page went
 * to the design hidden behind it and changed it (Antigravity, round 20). Outside the app's page, where there is no
 * stage (tests, a lone editor), the editor is in front.
 */
export function editorStageActive() {
  if (typeof document === "undefined") return true;
  const stage = document.querySelector(".editor-stage");
  return !stage || stage.classList.contains("active");
}

/** The editor's keys are not its own now: a dialog holds them, or the start page is in front of the editor. */
export function editorKeysHeld() {
  return modalHoldsKeys() || !editorStageActive();
}

/**
 * Whether the 3D mouse must leave the view alone: on the start page, or behind a blocking dialog.
 * The editor's workspace settings (`data-allow-spacemouse="true"`) stay open over the 3D view on
 * purpose so direction checkboxes and the 3D mouse speed slider can be tried out live (#2257).
 */
export function spaceMouseHeld() {
  if (!editorStageActive()) return true;
  return typeof document !== "undefined" && document.querySelector('[aria-modal="true"]:not([data-allow-spacemouse="true"])') !== null;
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
