const UNSAFE_OBJECT_KEYS = new Set(["__proto__", "constructor", "prototype"]);

/**
 * Returns own keys from a previously stored JSON object that are not in `knownKeys` (or unsafe prototype keys),
 * so saving known settings does not discard keys written by a newer version.
 */
export function unknownStoredObjectKeys(
  raw: unknown,
  knownKeys: ReadonlySet<string>,
): Record<string, unknown> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const extras: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (UNSAFE_OBJECT_KEYS.has(key) || knownKeys.has(key)) continue;
    extras[key] = value;
  }
  return extras;
}

/** Reads a plain JSON object from storage, or null when missing, unreadable, broken, or not a plain object. */
export function readRawStoredObject(
  storage: Pick<Storage, "getItem"> | null | undefined,
  key: string,
): Record<string, unknown> | null {
  if (!storage) return null;
  try {
    const parsed: unknown = JSON.parse(storage.getItem(key) ?? "null");
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}
