/**
 * Shared byte-budgeted LRU helper and editor-close cleanup registry for in-memory caches.
 * Modules loaded on demand register their own clear callback when first imported so closing
 * the editor releases their caches without statically pulling lazy modules into the editor bundle.
 */

const sessionCacheCleanups = new Set<() => void>();

/** Registers a module cache cleanup to run when an editor closes. */
export function registerSessionCacheCleanup(cleanup: () => void) {
  sessionCacheCleanups.add(cleanup);
}

/** Releases all registered module caches (called when the editor unmounts). */
export function clearRegisteredSessionCaches() {
  for (const cleanup of sessionCacheCleanups) cleanup();
}

/**
 * Evicts the oldest entries from an insertion-ordered LRU map until both entry count and total
 * byte budget are within limits. Always keeps at least the newest entry so immediate follow-up
 * reads (view, bounds, export) still hit the cache once even for a single very large geometry.
 */
export function trimByteLru<K, V>(
  map: Map<K, V>,
  maxCount: number,
  maxBytes: number,
  bytesOf: (value: V) => number,
) {
  let total = 0;
  for (const value of map.values()) total += bytesOf(value);
  while (map.size > maxCount || (map.size > 1 && total > maxBytes)) {
    const oldest = map.entries().next().value;
    if (!oldest) break;
    map.delete(oldest[0]);
    total -= bytesOf(oldest[1]);
  }
}
