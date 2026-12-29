import { pressedKey } from "@/lib/keyPressed";
import { escapeWasHandled } from "@/lib/escapeHandled";

/** What the editor does for each key in sketch mode; the key handling itself lives here. */
export type SketchEditorKeyActions = {
  /** Esc: end the line being drawn (#3190), put the tool down, then clear the selection (#664). */
  escape: () => void;
  deleteSelection: () => void;
  undo: () => void;
  redo: () => void;
  copy: () => void;
  cut: () => void;
  paste: () => void;
  duplicate: () => void;
  selectAll: () => void;
  /** Ctrl+L: lock or unlock the selected outline or the template image, as Ctrl+L locks bodies in 3D. */
  toggleLock: () => void;
  addImage: () => void;
  rotate45: () => void;
  toggleNotes: () => void;
  toggleNoteTool: () => void;
};

/**
 * The 3D editor's Ctrl keys that have nothing to act on in a sketch: hide (H), group (G) and export (E).
 * They do nothing here, but they are kept from the browser, which would open its history, its search
 * or its address bar instead.
 */
const SKETCH_SWALLOWED_CTRL_KEYS = new Set(["h", "g", "e"]);

/** The editor's keys in sketch mode, as in the 3D editor where the two share a meaning. */
export function handleSketchEditorKey(event: KeyboardEvent, actions: SketchEditorKeyActions) {
  const key = pressedKey(event);
  const shortcut = event.ctrlKey || event.metaKey;
  const run = (action: () => void) => {
    event.preventDefault();
    action();
  };
  /** Once per press, as in 3D (heldKeys.ts): held, the key would add a copy or switch back with every repeat. */
  const runOnce = (action: () => void) => run(event.repeat ? () => undefined : action);

  if (event.key === "Escape") {
    // A crop, a calibration or the mirror panel that closes with this key is all it does.
    if (!escapeWasHandled(event)) run(actions.escape);
  } else if (event.key === "Delete" || event.key === "Backspace") {
    run(actions.deleteSelection);
  } else if (shortcut && !event.altKey) {
    // Ctrl keys go by the letter typed, as everywhere in the editor, so they follow the keyboard layout.
    if (key === "z") run(event.shiftKey ? actions.redo : actions.undo);
    // Without Shift, as in 3D: Ctrl+Shift+C stays the browser's inspector, Ctrl+Shift+V its plain paste.
    else if (key === "y" && !event.shiftKey) run(actions.redo);
    else if (key === "c" && !event.shiftKey) run(actions.copy);
    else if (key === "x" && !event.shiftKey) run(actions.cut);
    else if (key === "v" && !event.shiftKey) runOnce(actions.paste);
    else if (key === "d" && !event.shiftKey) runOnce(actions.duplicate);
    else if (key === "a" && !event.shiftKey) run(actions.selectAll);
    else if (key === "l" && !event.shiftKey) runOnce(actions.toggleLock);
    else if (key === "i" && !event.shiftKey) runOnce(actions.addImage);
    else if (SKETCH_SWALLOWED_CTRL_KEYS.has(key)) event.preventDefault();
  } else if (!shortcut && !event.altKey) {
    // By the letter, as every other key (a layout in another script is already read by the key's place).
    if (key === "r") run(actions.rotate45);
    // Shift+N shows or hides the notes, as in 3D; N alone places one.
    else if (key === "n") runOnce(event.shiftKey ? actions.toggleNotes : actions.toggleNoteTool);
  }
}
