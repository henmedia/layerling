/**
 * Favorite designs on the start page (Discussion #2810).
 *
 * Kept only in this browser (`localStorage`), never sent to the server:
 * - Browser designs are referenced by `DashboardProject.id`.
 * - Server designs are listed one folder at a time, so a favorite in a subfolder is not in the
 *   top-level listing. Each server favorite therefore keeps its own card data (folder path,
 *   file name, display name, revision, size, timestamp, thumbnail URL, description) so the
 *   Favorites section can show and open it directly.
 *
 * Pure state transitions live here so unit tests can pin down every identity change (rename,
 * move, folder rename/move, delete, folder delete, browser <-> server transfer, listing sync).
 */

export const DESIGN_FAVORITES_STORAGE_KEY = "layerling.designFavorites";

export type ServerFavoriteDesign = {
  /** Folder inside the server store, "" at the top level. */
  path: string;
  fileName: string;
  name: string;
  updatedAt: number;
  size: number;
  revision: string;
  thumbnailUrl?: string;
  description?: string;
};

export type DesignFavorites = {
  browser: string[];
  server: ServerFavoriteDesign[];
};

export function emptyDesignFavorites(): DesignFavorites {
  return { browser: [], server: [] };
}

/** Unique identity of a design on the server: its folder path and file name. */
export function serverFavoriteKey(entry: { path?: string; fileName: string }): string {
  return `${entry.path ?? ""}/${entry.fileName}`;
}

function normalizeServerFavorite(raw: unknown): ServerFavoriteDesign | null {
  if (!raw || typeof raw !== "object") return null;
  const candidate = raw as Partial<ServerFavoriteDesign>;
  if (typeof candidate.fileName !== "string" || !candidate.fileName.trim()) return null;
  const fileName = candidate.fileName;
  const path = typeof candidate.path === "string" ? candidate.path : "";
  const fallbackName = fileName.replace(/\.(lyl|skf)$/i, "") || fileName;
  const name = typeof candidate.name === "string" && candidate.name.trim() ? candidate.name : fallbackName;
  const updatedAt = typeof candidate.updatedAt === "number" && Number.isFinite(candidate.updatedAt) ? candidate.updatedAt : 0;
  const size = typeof candidate.size === "number" && Number.isFinite(candidate.size) && candidate.size >= 0 ? candidate.size : 0;
  const revision = typeof candidate.revision === "string" ? candidate.revision : "";
  const entry: ServerFavoriteDesign = { path, fileName, name, updatedAt, size, revision };
  if (typeof candidate.thumbnailUrl === "string" && candidate.thumbnailUrl) entry.thumbnailUrl = candidate.thumbnailUrl;
  if (typeof candidate.description === "string" && candidate.description) entry.description = candidate.description;
  return entry;
}

/**
 * Validates and deduplicates stored favorites from localStorage. Unknown or damaged entries are
 * skipped rather than dropping the rest of the list.
 */
export function normalizeDesignFavorites(raw: unknown): DesignFavorites {
  if (!raw || typeof raw !== "object") return emptyDesignFavorites();
  const candidate = raw as { browser?: unknown; server?: unknown };
  const browser: string[] = [];
  const seenBrowser = new Set<string>();
  if (Array.isArray(candidate.browser)) {
    for (const entry of candidate.browser) {
      if (typeof entry !== "string" || !entry || seenBrowser.has(entry)) continue;
      seenBrowser.add(entry);
      browser.push(entry);
    }
  }
  const server: ServerFavoriteDesign[] = [];
  const seenServer = new Set<string>();
  if (Array.isArray(candidate.server)) {
    for (const entry of candidate.server) {
      const normalized = normalizeServerFavorite(entry);
      if (!normalized) continue;
      const key = serverFavoriteKey(normalized);
      if (seenServer.has(key)) continue;
      seenServer.add(key);
      server.push(normalized);
    }
  }
  return { browser, server };
}

function safeBrowserStorage(): Storage | null {
  try {
    return typeof window !== "undefined" ? window.localStorage : null;
  } catch {
    return null;
  }
}

export function parseDesignFavorites(raw: string | null | undefined): DesignFavorites | null {
  if (typeof raw !== "string" || !raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
    return normalizeDesignFavorites(parsed);
  } catch {
    return null;
  }
}

export function readDesignFavorites(storage?: Pick<Storage, "getItem"> | null): DesignFavorites {
  const store = storage === undefined ? safeBrowserStorage() : storage;
  if (!store) return emptyDesignFavorites();
  try {
    return parseDesignFavorites(store.getItem(DESIGN_FAVORITES_STORAGE_KEY)) ?? emptyDesignFavorites();
  } catch {
    return emptyDesignFavorites();
  }
}

export function writeDesignFavorites(favorites: DesignFavorites, storage?: Pick<Storage, "setItem"> | null): boolean {
  const store = storage === undefined ? safeBrowserStorage() : storage;
  if (!store) return false;
  try {
    store.setItem(DESIGN_FAVORITES_STORAGE_KEY, JSON.stringify(favorites));
    return true;
  } catch {
    // Storage may be full or disabled; the in-memory state still works for this session.
    return false;
  }
}

/**
 * Reapplies this tab's unsaved favourite changes (`current` relative to `lastStored`) on top of
 * a newer `stored` list written by another tab, so stars made while storage was full survive sync.
 */
export function mergeUnsavedFavorites(
  stored: DesignFavorites,
  lastStored: DesignFavorites,
  current: DesignFavorites,
): DesignFavorites {
  const lastBrowser = new Set(lastStored.browser);
  const currentBrowser = new Set(current.browser);
  const removedBrowser = new Set(lastStored.browser.filter((id) => !currentBrowser.has(id)));
  const addedBrowser = current.browser.filter((id) => !lastBrowser.has(id));
  const browser: string[] = [];
  const seenBrowser = new Set<string>();
  for (const id of stored.browser) {
    if (removedBrowser.has(id) || seenBrowser.has(id)) continue;
    seenBrowser.add(id);
    browser.push(id);
  }
  for (const id of addedBrowser) {
    if (seenBrowser.has(id)) continue;
    seenBrowser.add(id);
    browser.push(id);
  }

  const lastServerByKey = new Map(lastStored.server.map((entry) => [serverFavoriteKey(entry), entry]));
  const currentServerByKey = new Map(current.server.map((entry) => [serverFavoriteKey(entry), entry]));
  const removedServer = new Set([...lastServerByKey.keys()].filter((key) => !currentServerByKey.has(key)));
  const addedServer = current.server.filter((entry) => !lastServerByKey.has(serverFavoriteKey(entry)));
  const server: ServerFavoriteDesign[] = [];
  const seenServer = new Set<string>();
  for (const entry of stored.server) {
    const key = serverFavoriteKey(entry);
    if (removedServer.has(key) || seenServer.has(key)) continue;
    seenServer.add(key);
    const localEntry = currentServerByKey.get(key);
    const prevEntry = lastServerByKey.get(key);
    const changedLocally = localEntry && prevEntry && JSON.stringify(localEntry) !== JSON.stringify(prevEntry);
    const changedRemotely = prevEntry && JSON.stringify(entry) !== JSON.stringify(prevEntry);
    server.push(changedLocally && !changedRemotely ? localEntry : entry);
  }
  for (const entry of addedServer) {
    const key = serverFavoriteKey(entry);
    if (seenServer.has(key)) continue;
    seenServer.add(key);
    server.push(entry);
  }

  return { browser, server };
}

export function isBrowserFavorite(favorites: DesignFavorites, projectId: string): boolean {
  return favorites.browser.includes(projectId);
}

export function isServerFavorite(favorites: DesignFavorites, target: { path?: string; fileName: string }): boolean {
  const key = serverFavoriteKey(target);
  return favorites.server.some((entry) => serverFavoriteKey(entry) === key);
}

export function toggleBrowserFavorite(favorites: DesignFavorites, projectId: string): DesignFavorites {
  if (!projectId) return favorites;
  if (favorites.browser.includes(projectId)) {
    return { ...favorites, browser: favorites.browser.filter((id) => id !== projectId) };
  }
  return { ...favorites, browser: [...favorites.browser, projectId] };
}

export function toggleServerFavorite(favorites: DesignFavorites, design: ServerFavoriteDesign): DesignFavorites {
  const normalized = normalizeServerFavorite(design);
  if (!normalized) return favorites;
  const key = serverFavoriteKey(normalized);
  if (favorites.server.some((entry) => serverFavoriteKey(entry) === key)) {
    return { ...favorites, server: favorites.server.filter((entry) => serverFavoriteKey(entry) !== key) };
  }
  return { ...favorites, server: [...favorites.server, normalized] };
}

export function removeBrowserFavorites(favorites: DesignFavorites, projectIds: Iterable<string>): DesignFavorites {
  const gone = new Set(projectIds);
  if (gone.size === 0) return favorites;
  const next = favorites.browser.filter((id) => !gone.has(id));
  return next.length === favorites.browser.length ? favorites : { ...favorites, browser: next };
}

export function removeServerFavorite(favorites: DesignFavorites, target: { path?: string; fileName: string }): DesignFavorites {
  const key = serverFavoriteKey(target);
  const next = favorites.server.filter((entry) => serverFavoriteKey(entry) !== key);
  return next.length === favorites.server.length ? favorites : { ...favorites, server: next };
}

function isInOrUnderFolder(path: string, folderPath: string): boolean {
  return Boolean(folderPath) && (path === folderPath || path.startsWith(`${folderPath}/`));
}

/** Removes all server favorites inside a deleted folder (including nested subfolders). */
export function removeServerFavoritesUnderFolder(favorites: DesignFavorites, folderPath: string): DesignFavorites {
  if (!folderPath) return favorites;
  const next = favorites.server.filter((entry) => !isInOrUnderFolder(entry.path, folderPath));
  return next.length === favorites.server.length ? favorites : { ...favorites, server: next };
}

/**
 * Updates a server favorite after rename, move, save or description change.
 * Does nothing when `from` is not a favorite.
 */
export function updateServerFavorite(
  favorites: DesignFavorites,
  from: { path?: string; fileName: string },
  nextDesign: ServerFavoriteDesign,
): DesignFavorites {
  const fromKey = serverFavoriteKey(from);
  if (!favorites.server.some((entry) => serverFavoriteKey(entry) === fromKey)) return favorites;
  const normalized = normalizeServerFavorite(nextDesign);
  if (!normalized) return favorites;
  const nextKey = serverFavoriteKey(normalized);
  const nextServer: ServerFavoriteDesign[] = [];
  let replaced = false;
  for (const entry of favorites.server) {
    const key = serverFavoriteKey(entry);
    if (key === fromKey) {
      nextServer.push(normalized);
      replaced = true;
    } else if (key !== nextKey) {
      nextServer.push(entry);
    }
  }
  return replaced ? { ...favorites, server: nextServer } : favorites;
}

/**
 * Follows a server folder rename or move for every favorited design inside it.
 * When `thumbnailUrlFor` is supplied, the thumbnail URL is rebuilt for the new path.
 */
export function rewriteServerFavoritesFolder(
  favorites: DesignFavorites,
  fromFolder: string,
  toFolder: string,
  thumbnailUrlFor?: (design: { fileName: string; path: string; revision: string }) => string,
): DesignFavorites {
  if (!fromFolder || fromFolder === toFolder) return favorites;
  let changed = false;
  const nextServer = favorites.server.map((entry) => {
    if (!isInOrUnderFolder(entry.path, fromFolder)) return entry;
    changed = true;
    const nextPath = toFolder + entry.path.slice(fromFolder.length);
    const updated: ServerFavoriteDesign = { ...entry, path: nextPath };
    if (thumbnailUrlFor && entry.revision) {
      updated.thumbnailUrl = thumbnailUrlFor({ fileName: entry.fileName, path: nextPath, revision: entry.revision });
    }
    return updated;
  });
  return changed ? { ...favorites, server: nextServer } : favorites;
}

/**
 * Refreshes metadata (name, timestamp, size, revision, thumbnail, description) of server favorites
 * that appear in a folder listing or search response. Never removes favorites that are absent from
 * `listed`, because listings only cover one folder at a time and may be incomplete or offline.
 */
export function syncServerFavoritesFromListing(
  favorites: DesignFavorites,
  listed: readonly ServerFavoriteDesign[],
): DesignFavorites {
  if (favorites.server.length === 0 || listed.length === 0) return favorites;
  const byKey = new Map<string, ServerFavoriteDesign>();
  for (const item of listed) {
    const normalized = normalizeServerFavorite(item);
    if (normalized) byKey.set(serverFavoriteKey(normalized), normalized);
  }
  let changed = false;
  const nextServer = favorites.server.map((entry) => {
    const fresh = byKey.get(serverFavoriteKey(entry));
    if (!fresh) return entry;
    if (
      fresh.name === entry.name &&
      fresh.updatedAt === entry.updatedAt &&
      fresh.size === entry.size &&
      fresh.revision === entry.revision &&
      fresh.thumbnailUrl === entry.thumbnailUrl &&
      fresh.description === entry.description
    ) {
      return entry;
    }
    changed = true;
    return fresh;
  });
  return changed ? { ...favorites, server: nextServer } : favorites;
}

/** Moves a browser favorite onto the server when the design is sent there. */
export function migrateBrowserFavoriteToServer(
  favorites: DesignFavorites,
  projectId: string,
  serverDesign: ServerFavoriteDesign,
): DesignFavorites {
  if (!favorites.browser.includes(projectId)) return favorites;
  const normalized = normalizeServerFavorite(serverDesign);
  if (!normalized) return favorites;
  const key = serverFavoriteKey(normalized);
  const nextBrowser = favorites.browser.filter((id) => id !== projectId);
  const nextServer = favorites.server.some((entry) => serverFavoriteKey(entry) === key)
    ? favorites.server.map((entry) => (serverFavoriteKey(entry) === key ? normalized : entry))
    : [...favorites.server, normalized];
  return { browser: nextBrowser, server: nextServer };
}

/**
 * Moves a server favorite into this browser when the design is taken into the browser.
 * When `keepServer` is true (e.g. the server delete failed so the design now exists in both
 * places), the server favorite is kept alongside the new browser favorite.
 */
export function migrateServerFavoriteToBrowser(
  favorites: DesignFavorites,
  serverTarget: { path?: string; fileName: string },
  projectId: string,
  keepServer = false,
): DesignFavorites {
  const key = serverFavoriteKey(serverTarget);
  if (!favorites.server.some((entry) => serverFavoriteKey(entry) === key)) return favorites;
  if (!projectId) return favorites;
  const nextBrowser = favorites.browser.includes(projectId) ? favorites.browser : [...favorites.browser, projectId];
  const nextServer = keepServer ? favorites.server : favorites.server.filter((entry) => serverFavoriteKey(entry) !== key);
  return { browser: nextBrowser, server: nextServer };
}

/**
 * The Favorites section is shown at the top level of each tab when there is at least one favorite,
 * and hidden inside folders, during search, and in select mode.
 */
export function shouldShowFavoritesSection(input: {
  count: number;
  inFolder: boolean;
  searching: boolean;
  selecting: boolean;
}): boolean {
  return input.count > 0 && !input.inFolder && !input.searching && !input.selecting;
}
