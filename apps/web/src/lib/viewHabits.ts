/*
 * How someone likes to work, not part of a model (Discussion #2902): how flush faces are drawn, whether a side
 * of the view cube locks the view and whether the view centres on the part the properties panel leaves open. Chosen once, they hold for every design in this browser, old ones included,
 * and a design or file does not change them.
 */
import { unknownStoredObjectKeys } from "@/lib/storedObjectExtras";
import type { FlushFacesMode } from "@/types/layerling";

export const VIEW_HABITS_STORAGE_KEY = "layerling.viewHabits";
/** Fired on window when this browser's view habits changed in this tab. */
export const VIEW_HABITS_CHANGED_EVENT = "layerling:view-habits-changed";
/** The saved default workplane (workplaneSettings.ts), read for what was chosen there before this store existed. */
const SAVED_DEFAULT_KEY = "layerling.workspaceDefault.global";

export type ViewHabits = { flushFaces?: FlushFacesMode; viewCubeSideLock?: boolean; viewCentredOnOpenArea?: boolean };

const DEFAULT_VIEW_HABITS: Required<ViewHabits> = {
  flushFaces: "hatch",
  viewCubeSideLock: false,
  viewCentredOnOpenArea: true,
};

/**
 * The view-habit keys to apply to an open workspace when stored view habits change from `previous` to `next`:
 * every key in `next` takes its new value, and any key that `previous` had set but `next` no longer sets
 * (storage cleared, key removed, or saved default reset to app defaults) returns to its app default. Keys in
 * neither stay untouched so a design's own values survive until the browser chooses them.
 */
export function viewHabitPatch(previous: ViewHabits, next: ViewHabits): ViewHabits {
  const patch: ViewHabits = { ...next };
  if (patch.flushFaces === undefined && previous.flushFaces !== undefined) patch.flushFaces = DEFAULT_VIEW_HABITS.flushFaces;
  if (patch.viewCubeSideLock === undefined && previous.viewCubeSideLock !== undefined) patch.viewCubeSideLock = DEFAULT_VIEW_HABITS.viewCubeSideLock;
  if (patch.viewCentredOnOpenArea === undefined && previous.viewCentredOnOpenArea !== undefined) patch.viewCentredOnOpenArea = DEFAULT_VIEW_HABITS.viewCentredOnOpenArea;
  return patch;
}

type Store = Pick<Storage, "getItem" | "setItem">;

function browserStorage(): Store | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

/** The values as a settings object states them (including legacy flushHatch/flushFlicker); anything else is left out. */
export function viewHabitsIn(value: unknown): ViewHabits {
  const source = value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  const habits: ViewHabits = {};
  const flush = source.flushFaces;
  if (flush === "calm" || flush === "flicker" || flush === "hatch") habits.flushFaces = flush;
  else if (source.flushHatch === true) habits.flushFaces = "hatch";
  else if (source.flushFlicker === true) habits.flushFaces = "flicker";
  if (typeof source.viewCubeSideLock === "boolean") habits.viewCubeSideLock = source.viewCubeSideLock;
  if (typeof source.viewCentredOnOpenArea === "boolean") habits.viewCentredOnOpenArea = source.viewCentredOnOpenArea;
  return habits;
}

function parsed(text: string | null): unknown {
  try {
    return JSON.parse(text ?? "null");
  } catch {
    return null;
  }
}

let memo: { own: string | null; saved: string | null; habits: ViewHabits } | null = null;
/** What could not be written (storage full, read-only or blocked): it holds for as long as the page is open. */
let unsaved: ViewHabits = {};
/** The stored value of VIEW_HABITS_STORAGE_KEY at the failed write, or "unreadable" when storage could not be read. */
let unsavedBaseOwn: string | null | "unreadable" | undefined = undefined;

/** What this browser has chosen; empty until it has, and then each design shows its own values. */
export function readViewHabits(storage: Store | null = browserStorage()): ViewHabits {
  if (!storage) return typeof window === "undefined" ? {} : { ...unsaved };
  try {
    const own = storage.getItem(VIEW_HABITS_STORAGE_KEY);
    if (unsavedBaseOwn !== undefined && (unsavedBaseOwn === "unreadable" || own !== unsavedBaseOwn)) {
      unsaved = {};
      unsavedBaseOwn = undefined;
    }
    const saved = storage.getItem(SAVED_DEFAULT_KEY);
    if (memo && memo.own === own && memo.saved === saved) return { ...memo.habits, ...unsaved };
    // A saved default holds these values whether or not anyone chose them, so only one that differs from how the
    // app starts counts as chosen.
    const before = viewHabitsIn((parsed(saved) as { workspace?: unknown } | null)?.workspace);
    if (before.flushFaces === DEFAULT_VIEW_HABITS.flushFaces) delete before.flushFaces;
    if (before.viewCubeSideLock === DEFAULT_VIEW_HABITS.viewCubeSideLock) delete before.viewCubeSideLock;
    if (before.viewCentredOnOpenArea === DEFAULT_VIEW_HABITS.viewCentredOnOpenArea) delete before.viewCentredOnOpenArea;
    const habits = { ...before, ...viewHabitsIn(parsed(own)) };
    memo = { own, saved, habits };
    return { ...habits, ...unsaved };
  } catch {
    return { ...unsaved };
  }
}

const KNOWN_VIEW_HABIT_KEYS = new Set(["flushFaces", "viewCubeSideLock", "viewCentredOnOpenArea", "flushHatch", "flushFlicker"]);

/** Keeps whichever of these values the patch names; a patch without them changes nothing. */
export function storeViewHabits(patch: unknown, storage: Store | null = browserStorage()) {
  const chosen = viewHabitsIn(patch);
  if (Object.keys(chosen).length === 0) return;
  if (!storage) {
    if (typeof window === "undefined") return;
    unsaved = { ...unsaved, ...chosen };
    unsavedBaseOwn = "unreadable";
    window.dispatchEvent(new Event(VIEW_HABITS_CHANGED_EVENT));
    return;
  }
  let existingOwn: string | null | "unreadable" = "unreadable";
  try {
    existingOwn = storage.getItem(VIEW_HABITS_STORAGE_KEY);
    if (unsavedBaseOwn !== undefined && (unsavedBaseOwn === "unreadable" || existingOwn !== unsavedBaseOwn)) {
      unsaved = {};
      unsavedBaseOwn = undefined;
    }
    const existingParsed = parsed(existingOwn);
    const extras = unknownStoredObjectKeys(existingParsed, KNOWN_VIEW_HABIT_KEYS);
    storage.setItem(VIEW_HABITS_STORAGE_KEY, JSON.stringify({ ...extras, ...viewHabitsIn(existingParsed), ...unsaved, ...chosen }));
    unsaved = {};
    unsavedBaseOwn = undefined;
  } catch {
    unsaved = { ...unsaved, ...chosen };
    unsavedBaseOwn = existingOwn;
  }
  if (typeof window !== "undefined") window.dispatchEvent(new Event(VIEW_HABITS_CHANGED_EVENT));
}
