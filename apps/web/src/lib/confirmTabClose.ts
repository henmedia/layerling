/**
 * "Ask before closing the tab" for the whole browser (Discussion #2450). It used to be a setting of each design, so a
 * design in which it was never switched on closed without the question, and a person who had switched it on in one
 * design thought the question had gone. Stored as "on" or "off"; a browser that never chose follows the design's own
 * old value, so whoever had it on in a design keeps the question there until they choose here.
 */
export const CONFIRM_TAB_CLOSE_STORAGE_KEY = "layerling.confirmTabClose";

export function normalizeConfirmTabClose(value: unknown): boolean | null {
  return value === "on" ? true : value === "off" ? false : null;
}

function readStoredConfirmTabClose(): boolean | null {
  try {
    return normalizeConfirmTabClose(window.localStorage.getItem(CONFIRM_TAB_CLOSE_STORAGE_KEY));
  } catch {
    return null;
  }
}

const listeners = new Set<() => void>();
let current: boolean | null = typeof window !== "undefined" ? readStoredConfirmTabClose() : null;

export function setConfirmTabClose(on: boolean) {
  current = on;
  try {
    window.localStorage.setItem(CONFIRM_TAB_CLOSE_STORAGE_KEY, on ? "on" : "off");
  } catch {
    // The choice still holds for this session when storage is unavailable.
  }
  listeners.forEach((listener) => listener());
}

/** The browser's choice, or null when it never chose. */
export function getConfirmTabClose(): boolean | null {
  return current;
}

/** Whether the question comes: the browser's choice, else the open design's old setting. */
export function confirmTabCloseOn(stored: boolean | null, designValue: boolean | undefined) {
  return stored ?? Boolean(designValue);
}

export function subscribeToConfirmTabClose(listener: () => void) {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key !== CONFIRM_TAB_CLOSE_STORAGE_KEY && event.key !== null) return;
    current = event.key === null ? readStoredConfirmTabClose() : normalizeConfirmTabClose(event.newValue);
    listener();
  };
  if (typeof window !== "undefined") window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    if (typeof window !== "undefined") window.removeEventListener("storage", onStorage);
  };
}
