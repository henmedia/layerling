import { readRawStoredObject, unknownStoredObjectKeys } from "@/lib/storedObjectExtras";

/**
 * The size the corner tools of a sketch start with (Discussion #2505): the radius or chamfer distance last applied, kept
 * in this browser and apart for the two, so the same chamfer goes on the next corner with a click and Enter.
 */
export const SKETCH_CORNER_STORAGE_KEY = "layerling.sketchCornerSizes";

/** What the field starts with before anything has been applied, in millimetres. */
export const SKETCH_CORNER_DEFAULT_MM = 2;

type Kind = "fillet" | "chamfer";
type Memory = Partial<Record<Kind, number>>;

function browserStorage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

function usable(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value > 0;
}

function readMemory(storage: Pick<Storage, "getItem">): Memory {
  try {
    const parsed: unknown = JSON.parse(storage.getItem(SKETCH_CORNER_STORAGE_KEY) ?? "null");
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    const { fillet, chamfer } = parsed as Record<string, unknown>;
    return { ...(usable(fillet) ? { fillet } : {}), ...(usable(chamfer) ? { chamfer } : {}) };
  } catch {
    return {};
  }
}

const KNOWN_SKETCH_CORNER_KEYS = new Set(["fillet", "chamfer"]);

/** The size last applied with this tool, in millimetres. */
export function readSketchCornerSize(kind: Kind, storage: Pick<Storage, "getItem"> | null = browserStorage()): number {
  return (storage ? readMemory(storage)[kind] : undefined) ?? SKETCH_CORNER_DEFAULT_MM;
}

export function rememberSketchCornerSize(kind: Kind, mm: number, storage: Pick<Storage, "getItem" | "setItem"> | null = browserStorage()) {
  if (!storage || !usable(mm)) return;
  try {
    const extras = unknownStoredObjectKeys(readRawStoredObject(storage, SKETCH_CORNER_STORAGE_KEY), KNOWN_SKETCH_CORNER_KEYS);
    storage.setItem(SKETCH_CORNER_STORAGE_KEY, JSON.stringify({ ...extras, ...readMemory(storage), [kind]: mm }));
  } catch {
    // A full or blocked storage only means nothing is remembered.
  }
}
