"use client";

import { useSyncExternalStore } from "react";
import { readRawStoredObject, unknownStoredObjectKeys } from "@/lib/storedObjectExtras";

/**
 * Favourites (Discussion #2327): tools from any group of the 3D ribbon, gathered in one bar of their own. A right click
 * on a button of the ribbon (or the star beside it in Settings > Ribbon) puts it there. The bar stands in the ribbon
 * beside File, or floats over the view like the measure bar, where it folds, moves and takes as many columns as it is
 * pulled wide. Kept in this browser like the rest of the ribbon's settings, and in the settings file.
 *
 * A favourite is the id of its command, the same id the command search and your own keys use ("fillet", "export",
 * "shape-box"). An id the editor does not know at the moment (a tool the simple mode keeps away, a custom shape that is
 * gone) is kept but not shown, so it comes back with its tool.
 */
export const FAVORITE_TOOLS_STORAGE_KEY = "layerling.favoriteTools";
/** The floating bar's spot, kept by the movable panel. */
export const FAVORITES_BAR_POSITION_KEY = "layerling.editor.favoritesBarPosition";
export const MAX_FAVORITES = 40;
export const MAX_FAVORITE_COLUMNS = MAX_FAVORITES;

export type FavoriteTools = {
  ids: string[];
  /** Over the view instead of in the ribbon. */
  floating: boolean;
  /** How many buttons the floating bar has side by side: 1 stands it upright; 0 lays them all in one row. */
  columns: number;
  /** The floating bar is folded to its handle. */
  collapsed: boolean;
};

export const DEFAULT_FAVORITE_TOOLS: FavoriteTools = { ids: [], floating: false, columns: 0, collapsed: false };

/** Library cards that were merged into another: what a stored favourite or key of the old card now means. */
export const MERGED_LIBRARY_IDS: Record<string, string> = { vesaPlate100: "vesaPlate75" };

export function mergedLibraryId(id: string) {
  const bare = id.startsWith("shape-") ? id.slice(6) : id;
  const merged = Object.prototype.hasOwnProperty.call(MERGED_LIBRARY_IDS, bare) ? MERGED_LIBRARY_IDS[bare] : undefined;
  return merged ? (id.startsWith("shape-") ? `shape-${merged}` : merged) : id;
}

export function normalizeFavoriteIds(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const ids: string[] = [];
  for (const entry of value) {
    if (typeof entry !== "string") continue;
    const id = mergedLibraryId(entry.trim());
    if (id.length === 0 || id.length > 120 || ids.includes(id)) continue;
    ids.push(id);
    if (ids.length >= MAX_FAVORITES) break;
  }
  return ids;
}

export function normalizeFavoriteTools(value: unknown): FavoriteTools {
  // A plain list is read as the ids alone.
  if (Array.isArray(value)) return { ...DEFAULT_FAVORITE_TOOLS, ids: normalizeFavoriteIds(value) };
  if (!value || typeof value !== "object") return { ...DEFAULT_FAVORITE_TOOLS };
  const raw = value as Record<string, unknown>;
  const columns = typeof raw.columns === "number" && Number.isFinite(raw.columns) ? Math.round(raw.columns) : 0;
  return {
    ids: normalizeFavoriteIds(raw.ids),
    floating: raw.floating === true,
    columns: Math.max(0, Math.min(MAX_FAVORITE_COLUMNS, columns)),
    collapsed: raw.collapsed === true,
  };
}

/** How many buttons stand side by side in the floating bar, for `count` buttons. */
export function favoriteColumns(columns: number, count: number) {
  const total = Math.max(1, count);
  return columns <= 0 ? total : Math.max(1, Math.min(total, columns));
}

/** The ids with `id` moved `step` places (-1 one to the front); one at an end stays. */
export function moveFavoriteId(ids: readonly string[], id: string, step: number): string[] {
  const from = ids.indexOf(id);
  if (from < 0) return [...ids];
  return moveFavoriteIdTo(ids, id, from + step);
}

/** The ids with `id` put at place `to` of the list without it. */
export function moveFavoriteIdTo(ids: readonly string[], id: string, to: number): string[] {
  const from = ids.indexOf(id);
  if (from < 0) return [...ids];
  const next = ids.filter((entry) => entry !== id);
  next.splice(Math.max(0, Math.min(next.length, Math.round(to))), 0, id);
  return next;
}

// The store: read once, kept in memory, written through. Another tab's change comes in with the storage event.
let cache: FavoriteTools | null = null;
const listeners = new Set<() => void>();

function storage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

export function readFavoriteTools(): FavoriteTools {
  if (cache) return cache;
  let parsed: unknown = null;
  try {
    parsed = JSON.parse(storage()?.getItem(FAVORITE_TOOLS_STORAGE_KEY) ?? "null");
  } catch {
    parsed = null;
  }
  cache = normalizeFavoriteTools(parsed);
  return cache;
}

const KNOWN_FAVORITE_TOOL_KEYS = new Set(["ids", "floating", "columns", "collapsed"]);

export function writeFavoriteTools(next: FavoriteTools) {
  const value = normalizeFavoriteTools(next);
  cache = value;
  try {
    const store = storage();
    const extras = unknownStoredObjectKeys(readRawStoredObject(store, FAVORITE_TOOLS_STORAGE_KEY), KNOWN_FAVORITE_TOOL_KEYS);
    const isDefault = value.ids.length === 0 && !value.floating && value.columns === 0 && !value.collapsed;
    if (isDefault && Object.keys(extras).length === 0) store?.removeItem(FAVORITE_TOOLS_STORAGE_KEY);
    else store?.setItem(FAVORITE_TOOLS_STORAGE_KEY, JSON.stringify({ ...extras, ...value }));
  } catch {
    // Without storage the favourites last as long as the page.
  }
  listeners.forEach((listener) => listener());
}

const update = (change: (current: FavoriteTools) => Partial<FavoriteTools>) => {
  const current = readFavoriteTools();
  writeFavoriteTools({ ...current, ...change(current) });
};

/** Puts a tool at the end of the favourites, or takes it out. */
export function setFavoriteTool(id: string, favorite: boolean) {
  update((current) => ({
    ids: favorite ? (current.ids.includes(id) ? current.ids : [...current.ids, id]) : current.ids.filter((entry) => entry !== id),
  }));
}

export function moveFavoriteTool(id: string, step: number) {
  update((current) => ({ ids: moveFavoriteId(current.ids, id, step) }));
}

export function moveFavoriteToolTo(id: string, to: number) {
  update((current) => ({ ids: moveFavoriteIdTo(current.ids, id, to) }));
}

export function setFavoritesFloating(floating: boolean) {
  update(() => ({ floating, collapsed: false }));
}

export function setFavoritesColumns(columns: number) {
  update(() => ({ columns }));
}

export function setFavoritesCollapsed(collapsed: boolean) {
  update(() => ({ collapsed }));
}

export function clearFavoriteTools() {
  update(() => ({ ids: [] }));
}

export function subscribeFavoriteTools(listener: () => void): () => void {
  listeners.add(listener);
  const fromOtherTab = (event: StorageEvent) => {
    if (event.key !== FAVORITE_TOOLS_STORAGE_KEY && event.key !== null) return;
    cache = null;
    listener();
  };
  if (typeof window !== "undefined") window.addEventListener("storage", fromOtherTab);
  return () => {
    listeners.delete(listener);
    if (typeof window !== "undefined") window.removeEventListener("storage", fromOtherTab);
  };
}

/** Forgets what was read, so the next read asks the storage again (tests). */
export function forgetFavoriteToolsCache() {
  cache = null;
}

export function useFavoriteTools(): FavoriteTools {
  return useSyncExternalStore(subscribeFavoriteTools, readFavoriteTools, () => DEFAULT_FAVORITE_TOOLS);
}

/**
 * The names of the commands that can be favourites, as the ribbon last drew them, for the list in the settings window:
 * the ribbon's own tools and the shapes of the library, so a favourite is listed by the name on its button.
 */
let favoriteLabels: Record<string, string> = {};
export function setFavoriteToolLabels(next: Record<string, string>) {
  favoriteLabels = next;
}
export function favoriteToolLabel(id: string): string | undefined {
  return favoriteLabels[id];
}
