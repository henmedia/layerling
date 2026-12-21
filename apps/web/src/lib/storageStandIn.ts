type StorageHost = { localStorage?: Storage | null; sessionStorage?: Storage | null };

/**
 * A browser set to keep no data for the site throws on the mere mention of `localStorage` or `sessionStorage`, and
 * the editor, which reads its settings there in many places, ended in the error page. Such a page gets a stand-in that
 * remembers settings until it is closed. Designs are not kept by it: they go to IndexedDB, which such a browser refuses
 * as well, and the editor says that it could not save. A browser that allows its storage is left untouched.
 *
 * It is self-contained, so it can run as an inline script before anything else on the page.
 */
export function installStorageStandIn(host: StorageHost) {
  for (const name of ["localStorage", "sessionStorage"] as const) {
    try {
      if (host[name]) continue;
    } catch {
      // Refused: it gets the stand-in.
    }
    const values = new Map<string, string>();
    const standIn = {
      get length() {
        return values.size;
      },
      key: (index: number) => Array.from(values.keys())[index] ?? null,
      getItem: (key: string) => values.get(String(key)) ?? null,
      setItem: (key: string, value: string) => void values.set(String(key), String(value)),
      removeItem: (key: string) => void values.delete(String(key)),
      clear: () => values.clear(),
    };
    try {
      Object.defineProperty(host, name, { configurable: true, value: standIn });
    } catch {
      // The browser does not let it be replaced: the page goes on without.
    }
  }
}

/** The stand-in as an inline script for the page's head. */
export const STORAGE_STAND_IN_SCRIPT = `(${installStorageStandIn.toString()})(window);`;
