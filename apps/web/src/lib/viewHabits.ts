/*
 * How someone likes to work, not part of a model (Discussion #2902): how flush faces are drawn and whether a side
 * of the view cube locks the view. Chosen once, they hold for every design in this browser, old ones included,
 * and a design or file does not change them.
 */
import type { FlushFacesMode } from "@/types/layerling";

export const VIEW_HABITS_STORAGE_KEY = "layerling.viewHabits";
/** The saved default workplane (workplaneSettings.ts), read for what was chosen there before this store existed. */
const SAVED_DEFAULT_KEY = "layerling.workspaceDefault.global";

export type ViewHabits = { flushFaces?: FlushFacesMode; viewCubeLocksSideView?: boolean };

type Store = Pick<Storage, "getItem" | "setItem">;

function browserStorage(): Store | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

/** The two values as a settings object states them (including legacy flushHatch/flushFlicker); anything else is left out. */
export function viewHabitsIn(value: unknown): ViewHabits {
  const source = value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  const habits: ViewHabits = {};
  const flush = source.flushFaces;
  if (flush === "calm" || flush === "flicker" || flush === "hatch") habits.flushFaces = flush;
  else if (source.flushHatch === true) habits.flushFaces = "hatch";
  else if (source.flushFlicker === true) habits.flushFaces = "flicker";
  if (typeof source.viewCubeLocksSideView === "boolean") habits.viewCubeLocksSideView = source.viewCubeLocksSideView;
  return habits;
}

function parsed(text: string | null): unknown {
  try {
    return JSON.parse(text ?? "null");
  } catch {
    return null;
  }
}

let memo: { key: string; habits: ViewHabits } | null = null;
/** What could not be written (storage full or read-only): it holds for as long as the page is open. */
let unsaved: ViewHabits = {};

/** What this browser has chosen; empty until it has, and then each design shows its own values. */
export function readViewHabits(storage: Store | null = browserStorage()): ViewHabits {
  if (!storage) return {};
  try {
    const own = storage.getItem(VIEW_HABITS_STORAGE_KEY);
    const saved = storage.getItem(SAVED_DEFAULT_KEY);
    const key = `${own}\n${saved}`;
    if (memo?.key === key) return { ...memo.habits, ...unsaved };
    // A saved default holds both values whether or not anyone chose them, so only one that differs from how the
    // app starts counts as chosen.
    const before = viewHabitsIn((parsed(saved) as { workspace?: unknown } | null)?.workspace);
    if (before.flushFaces === "hatch") delete before.flushFaces;
    if (before.viewCubeLocksSideView === true) delete before.viewCubeLocksSideView;
    const habits = { ...before, ...viewHabitsIn(parsed(own)) };
    memo = { key, habits };
    return { ...habits, ...unsaved };
  } catch {
    return { ...unsaved };
  }
}

/** Keeps whichever of the two values the patch names; a patch without them changes nothing. */
export function storeViewHabits(patch: unknown, storage: Store | null = browserStorage()) {
  const chosen = viewHabitsIn(patch);
  if (!storage || Object.keys(chosen).length === 0) return;
  try {
    storage.setItem(VIEW_HABITS_STORAGE_KEY, JSON.stringify({ ...viewHabitsIn(parsed(storage.getItem(VIEW_HABITS_STORAGE_KEY))), ...unsaved, ...chosen }));
    unsaved = {};
  } catch {
    unsaved = { ...unsaved, ...chosen };
  }
}
