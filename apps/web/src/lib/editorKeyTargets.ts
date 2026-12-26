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
 * Whether an Enter keypress belongs to the focused control instead of confirming an active tool (Fillet, Chamfer, Split).
 * A range slider has no native Enter action, so Enter confirms the tool right after dragging its slider.
 */
export function blocksToolEnter(target: EventTarget | null) {
  const element = target instanceof HTMLElement ? target : null;
  if (!element) return false;
  if (element instanceof HTMLInputElement && element.type === "range") return false;
  // A link (the panel's question mark) and the head of a folded section are opened with Enter as well.
  return Boolean(element.closest("input, select, textarea, button, a[href], summary, [contenteditable='true']"));
}

/**
 * An open dialog that holds the keys (any marked aria-modal: the settings, a question that waits for its answer):
 * the editor and the view, which listen on the window, leave every key alone then. A dialog stops the keys pressed
 * inside it itself; this is for the ones pressed with the focus elsewhere, after a click beside the dialog or on its
 * text, when Delete took the selection away behind the question.
 */
export function modalHoldsKeys() {
  return modalDialogsInFront().length > 0;
}

/**
 * The open dialogs that hold the keys, in the page's order. One left open in the editor (its settings) is none of them
 * while the start page is in front: the editor stays mounted behind it, and nobody sees the dialog there.
 */
export function modalDialogsInFront(): Element[] {
  if (typeof document === "undefined") return [];
  return Array.from(document.querySelectorAll('[aria-modal="true"]')).filter((dialog) => !dialog.closest(".editor-stage:not(.active)"));
}

/** All open dialogs that hold the keys (every element marked aria-modal). */
export function openModalDialogs(): Set<Element> {
  if (typeof document === "undefined") return new Set();
  return new Set(document.querySelectorAll('[aria-modal="true"]'));
}

/**
 * For a list or menu outside every dialog: whether a dialog opened after it holds Escape. `below` is the set of
 * dialogs that were already open when the list opened (checking against all of them avoids DOM-order surprises when a
 * non-portaled dialog mounts before a portaled one, or when the topmost of two earlier dialogs closes). In the editor
 * the settings cover the work area only, and the theme and language lists in the title row open over them: Escape then
 * closes the list, not the settings behind it.
 */
export function newerModalHoldsKeys(below: ReadonlySet<Element>) {
  if (typeof document === "undefined") return false;
  for (const dialog of document.querySelectorAll('[aria-modal="true"]')) {
    if (!below.has(dialog)) return true;
  }
  return false;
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

/**
 * Where a window of the editor is drawn that has to lie over all of it: at the end of the editor's stage, not of the
 * page. So it goes out of sight with the editor when the start page comes, lets go of the keys (`modalDialogsInFront`)
 * and is back as it was left, with what was typed in it. The stage has no place or layer of its own, so nothing about
 * where the window stands changes. Without a stage (tests, a lone editor) it is the page.
 */
export function editorWindowHome(): Element {
  return document.querySelector(".editor-stage") ?? document.body;
}

/**
 * The editor's keys are not its own now: a dialog holds them, or the start page is in front of the editor. Its menus and
 * panels that listen on the page ask it too: one left open there would take the start page's Escape.
 */
export function editorKeysHeld() {
  return modalHoldsKeys() || !editorStageActive();
}

/**
 * The keys that change the design are held as well while the presentation is on (Discussion #2858): it keeps the
 * selection and an open tool for afterwards but does not show them, so nothing may delete, move or apply them unseen
 * (audit gp17-08). The view's own keys (Esc, its shortcuts, T, the camera's) stay free.
 */
export function editorEditKeysHeld() {
  return editorKeysHeld() || (typeof document !== "undefined" && document.documentElement.getAttribute("data-view-mode") === "presentation");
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

function goesAPageBackOrForward(event: KeyboardEvent) {
  return event.altKey && !event.ctrlKey && !event.metaKey && (event.key === "ArrowLeft" || event.key === "ArrowRight");
}

/** What stops its keys without being a dialog: the interactive help's window, the pattern and font lists, a grip in the object list, the drawing board, the cards of what is new. */
const KEEPS_ITS_KEYS = "[data-help-window], .pattern-picker, .font-picker-button, .font-picker-list, .outliner-drag-handle, .vase-drawing-window, .whats-new-window";

/** Those of them that stop letters, digits and function keys as well (the grips in the object list keep their arrows only). */
const KEEPS_LETTER_KEYS = "[data-help-window], .font-picker-button, .font-picker-list, .vase-drawing-window, .whats-new-window";

/**
 * Whether the part with the focus keeps this key from the editor. Its own listener comes too late for a key of your own,
 * which is taken before anything else sees it: a letter typed to jump in the list of fonts ran a command.
 */
export function keepsLetterKeys(event: Pick<KeyboardEvent, "target" | "ctrlKey" | "metaKey">) {
  if (typeof Element === "undefined" || !(event.target instanceof Element)) return false;
  // The pattern list lets the shortcuts with Ctrl or Cmd through.
  return Boolean(event.target.closest(KEEPS_LETTER_KEYS) || (!event.ctrlKey && !event.metaKey && event.target.closest(".pattern-picker")));
}

/**
 * Alt with the left or right arrow in a part that keeps its keys from the page: a dialog, or one of `KEEPS_ITS_KEYS`.
 * They stop the key before `keepAltFromBrowser` on the window sees it, so this one listens before them
 * (capture). Everywhere else it leaves the key alone: the view's and the tools' own Alt+arrow asks whether it was taken.
 */
export function keepAltArrowInWindows(event: KeyboardEvent) {
  if (!goesAPageBackOrForward(event)) return;
  if (modalHoldsKeys() || (event.target instanceof Element && event.target.closest(KEEPS_ITS_KEYS))) keepAltFromBrowser(event);
}

/**
 * Alt on its own belongs to the editor: it copies while dragging and lets a drag go free of snapping. Firefox
 * opens its menu bar when Alt is let go, and Chrome on Windows moves the focus to its menu, so the editor lost the
 * keys in the middle of the work (#2302). Typing fields keep the key as the browser has it; F10 still opens the menu.
 */
export function keepAltFromBrowser(event: KeyboardEvent) {
  // Alt with the left or right arrow goes a page back or forward in the browser. In the editor it turns the view or
  // moves finely, and where there is nothing to turn or move it must not leave the design either (after #2996) - nor
  // while a slider or a tick still has the focus from the last click, or a window of the editor is open. On the start
  // page the key stays the browser's.
  if (goesAPageBackOrForward(event)) {
    if (editorStageActive() && (!isTypingTarget(event.target) || isNonTextControl(event.target))) event.preventDefault();
    return;
  }
  if (event.key !== "Alt" || isTypingTarget(event.target)) return;
  event.preventDefault();
}
