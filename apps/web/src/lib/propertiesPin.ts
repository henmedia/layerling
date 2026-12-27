/**
 * Storage and deselection rule for the properties panel pin (Discussion #3114).
 *
 * When pinned, a plain click or tap on empty space keeps the selection so the
 * properties panel stays open while the user inspects the model and edits values.
 * Deliberate clears (Escape, an empty selection frame, touch multi-select off,
 * tape move) and tools that close when selection empties still clear as before.
 */

export const PROPERTIES_PINNED_STORAGE_KEY = "layerling.editor.propertiesPinned";

export type EmptySpaceGesture =
  | "click"
  | "touchTap"
  | "slicerClick"
  | "groupGapClick"
  | "emptyMarquee"
  | "escape"
  | "touchMultiOff"
  | "tapeMove";

export type EmptySpaceSelectionRuleInput = {
  /** Whether the properties panel pin is switched on. */
  pinned: boolean;
  /** Whether a properties panel (ShapeInspector or SelectionInspector) is currently shown. */
  inspectorShown: boolean;
  /** Whether a selection-bound tool or pick mode that closes on empty selection is currently open. */
  toolOpen: boolean;
  /** Kind of gesture that would normally clear the selection. */
  gesture: EmptySpaceGesture;
};

export type EmptySpaceSelectionAction = "keep" | "clear";

const PIN_KEEPS_GESTURES: ReadonlySet<EmptySpaceGesture> = new Set([
  "click",
  "touchTap",
  "slicerClick",
  "groupGapClick",
]);

/**
 * Decides whether a gesture on empty space keeps or clears the current selection.
 */
export function emptySpaceSelectionAction(input: EmptySpaceSelectionRuleInput): EmptySpaceSelectionAction {
  if (!input.pinned || !input.inspectorShown || input.toolOpen) return "clear";
  return PIN_KEEPS_GESTURES.has(input.gesture) ? "keep" : "clear";
}

function defaultStorage(): Storage | null {
  try {
    return typeof window !== "undefined" ? window.localStorage : null;
  } catch {
    return null;
  }
}

export function readPropertiesPinned(storage: Pick<Storage, "getItem"> | null | undefined = undefined): boolean {
  const target = storage === undefined ? defaultStorage() : storage;
  if (!target) return false;
  try {
    return target.getItem(PROPERTIES_PINNED_STORAGE_KEY) === "true";
  } catch {
    return false;
  }
}

export function writePropertiesPinned(pinned: boolean, storage: Pick<Storage, "setItem"> | null | undefined = undefined): void {
  const target = storage === undefined ? defaultStorage() : storage;
  if (!target) return;
  try {
    target.setItem(PROPERTIES_PINNED_STORAGE_KEY, String(pinned));
  } catch {
    // Blocked storage: the pin still works for this visit.
  }
}
