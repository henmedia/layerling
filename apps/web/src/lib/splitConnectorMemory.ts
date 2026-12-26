import { normalizeSplitConnectorOptions, SPLIT_CONNECTOR_DEFAULTS, type SplitConnectorOptions } from "@/lib/splitConnectors";
import { readRawStoredObject, unknownStoredObjectKeys } from "@/lib/storedObjectExtras";

/**
 * The connector settings the Split tool remembers (Discussion #2428): what was last changed in the panel, kept in this
 * browser. Only a setting that was changed is kept, so the others still start from the built-in value, and the clearance
 * still from the printer's play until it is changed by hand.
 */
export const SPLIT_CONNECTORS_STORAGE_KEY = "layerling.splitConnectors";

type Memory = Partial<SplitConnectorOptions>;

function browserStorage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

/** The remembered settings, only those the built-in options know, or nothing when there are none or they cannot be read. */
export function readSplitConnectorMemory(storage: Pick<Storage, "getItem"> | null = browserStorage()): Memory {
  if (!storage) return {};
  try {
    const parsed: unknown = JSON.parse(storage.getItem(SPLIT_CONNECTORS_STORAGE_KEY) ?? "null");
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    const known: Record<string, unknown> = {};
    for (const key of Object.keys(SPLIT_CONNECTOR_DEFAULTS)) {
      // Spots set by hand belong to the body they were set on, not to the next split (Discussion #2695).
      if (key === "spots") continue;
      const value = (parsed as Record<string, unknown>)[key];
      if (typeof value === typeof (SPLIT_CONNECTOR_DEFAULTS as unknown as Record<string, unknown>)[key]) known[key] = value;
    }
    return known as Memory;
  } catch {
    return {};
  }
}

const KNOWN_SPLIT_CONNECTOR_KEYS = new Set(Object.keys(SPLIT_CONNECTOR_DEFAULTS));

/** Keeps what a change in the panel set, next to what was kept before. */
export function rememberSplitConnectors(patch: Memory, storage: Pick<Storage, "getItem" | "setItem"> | null = browserStorage()) {
  if (!storage) return;
  const { spots: _spots, ...kept } = patch;
  if (!Object.keys(kept).length) return;
  try {
    const extras = unknownStoredObjectKeys(readRawStoredObject(storage, SPLIT_CONNECTORS_STORAGE_KEY), KNOWN_SPLIT_CONNECTOR_KEYS);
    storage.setItem(SPLIT_CONNECTORS_STORAGE_KEY, JSON.stringify({ ...extras, ...readSplitConnectorMemory(storage), ...kept }));
  } catch {
    // A full or blocked storage only means nothing is remembered.
  }
}

/** What the Split tool opens with: the start options (built-in, the clearance from the printer's play) with the remembered settings over them. */
export function splitConnectorStart(start: SplitConnectorOptions, storage: Pick<Storage, "getItem"> | null = browserStorage()): SplitConnectorOptions {
  return normalizeSplitConnectorOptions(readSplitConnectorMemory(storage), start);
}
