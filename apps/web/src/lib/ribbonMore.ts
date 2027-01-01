"use client";

import { useSyncExternalStore } from "react";

/**
 * The small arrow under a group of the 3D ribbon that has buttons taken out (Discussion #3319): it opens a box with just
 * those buttons, so what is used seldom is out of the way and still at hand. On unless switched off in the settings; kept
 * in this browser, like the buttons taken out themselves (`ribbonHidden.ts`).
 */
export const RIBBON_MORE_STORAGE_KEY = "layerling.ribbonMore";

/** On for everything but a stored "false". */
export const normalizeRibbonMore = (value: unknown): boolean => value !== "false" && value !== false;

let cache: boolean | null = null;
const listeners = new Set<() => void>();

export function readRibbonMore(): boolean {
  if (cache !== null) return cache;
  try {
    cache = typeof window === "undefined" ? true : normalizeRibbonMore(window.localStorage.getItem(RIBBON_MORE_STORAGE_KEY));
  } catch {
    cache = true;
  }
  return cache;
}

export function writeRibbonMore(on: boolean) {
  cache = on;
  try {
    if (on) window.localStorage.removeItem(RIBBON_MORE_STORAGE_KEY);
    else window.localStorage.setItem(RIBBON_MORE_STORAGE_KEY, "false");
  } catch {
    // Without storage the choice lasts as long as the page.
  }
  listeners.forEach((listener) => listener());
}

export function subscribeRibbonMore(listener: () => void): () => void {
  listeners.add(listener);
  const fromOtherTab = (event: StorageEvent) => {
    if (event.key !== RIBBON_MORE_STORAGE_KEY && event.key !== null) return;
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
export function forgetRibbonMoreCache() {
  cache = null;
}

export function useRibbonMore(): boolean {
  return useSyncExternalStore(subscribeRibbonMore, readRibbonMore, () => true);
}
