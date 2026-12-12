"use client";

import { useSyncExternalStore } from "react";

/**
 * Buttons of the view bar a person has taken out of it (Discussion #2645), the way the ribbon allows it
 * (`ribbonHidden.ts`): kept in this browser, only the bar leaves them out; the keys and the command search still run them.
 * A button is stored by its id in `VIEW_BAR_BUTTONS`.
 */
export const VIEW_BAR_HIDDEN_STORAGE_KEY = "layerling.viewBarHidden";

/**
 * The event the command search sends to run a view bar button that has no key of its own (Antigravity round 39, point 29),
 * with the button's id from `VIEW_BAR_BUTTONS` in `detail.id`: so a button taken out of the bar is still at hand.
 */
export const VIEW_BAR_COMMAND_EVENT = "layerling:view-bar";

/** The view bar's buttons that only the bar ran, by id, with the label the command search shows for each. */
export const VIEW_BAR_COMMANDS = [
  { id: "secondView", label: "camera.secondView" },
  { id: "scrollbars", label: "camera.showScrollbars" },
  { id: "faceSketch", label: "camera.sketchFromFace" },
  { id: "outlineSketch", label: "camera.sketchFromOutline" },
  { id: "workplaneVisible", label: "camera.hideFaceWorkplane" },
  { id: "section", label: "camera.sectionView" },
  { id: "tape", label: "camera.tapeTools" },
  { id: "cornerRuler", label: "camera.cornerRulerTool" },
  { id: "protractor", label: "camera.protractor" },
] as const;

/** The buttons of the view bar in the order it shows them, with the text of the label each has in the bar. */
export const VIEW_BAR_BUTTONS = [
  { id: "home", label: "camera.home" },
  { id: "focus", label: "camera.focusSelection" },
  { id: "zoomIn", label: "camera.zoomIn" },
  { id: "zoomOut", label: "camera.zoomOut" },
  { id: "projection", label: "camera.orthographic" },
  { id: "secondView", label: "camera.secondView" },
  { id: "scrollbars", label: "camera.showScrollbars" },
  { id: "plates", label: "camera.hideWorkplane" },
  { id: "detail", label: "detail.title" },
  { id: "workplane", label: "camera.placeWorkplane" },
  { id: "faceSketch", label: "camera.sketchFromFace" },
  { id: "outlineSketch", label: "camera.sketchFromOutline" },
  { id: "lookOntoWorkplane", label: "camera.lookOntoWorkplane" },
  { id: "workplaneVisible", label: "camera.hideFaceWorkplane" },
  { id: "workplaneReset", label: "camera.resetWorkplane" },
  { id: "section", label: "camera.sectionView" },
  { id: "tape", label: "camera.tapeTools" },
  { id: "cornerRuler", label: "camera.cornerRulerTool" },
  { id: "protractor", label: "camera.protractor" },
  { id: "note", label: "editor.tool.note" },
  { id: "noteVisible", label: "visibility.notes" },
] as const;

export type ViewBarButtonId = (typeof VIEW_BAR_BUTTONS)[number]["id"];

const KNOWN_IDS: ReadonlySet<string> = new Set(VIEW_BAR_BUTTONS.map((button) => button.id));

export function normalizeViewBarHidden(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const ids = new Set<string>();
  for (const entry of value) if (typeof entry === "string" && KNOWN_IDS.has(entry)) ids.add(entry);
  return [...ids].sort();
}

// The store: read once, kept in memory, written through. Another tab's change comes in with the storage event.
const EMPTY: ReadonlySet<string> = new Set();
let cache: ReadonlySet<string> | null = null;
const listeners = new Set<() => void>();

function storage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

export function readViewBarHidden(): ReadonlySet<string> {
  if (cache) return cache;
  let parsed: unknown = [];
  try {
    parsed = JSON.parse(storage()?.getItem(VIEW_BAR_HIDDEN_STORAGE_KEY) ?? "[]");
  } catch {
    parsed = [];
  }
  const ids = normalizeViewBarHidden(parsed);
  cache = ids.length ? new Set(ids) : EMPTY;
  return cache;
}

export function writeViewBarHidden(next: Iterable<string>) {
  const ids = normalizeViewBarHidden([...next]);
  cache = ids.length ? new Set(ids) : EMPTY;
  try {
    if (ids.length === 0) storage()?.removeItem(VIEW_BAR_HIDDEN_STORAGE_KEY);
    else storage()?.setItem(VIEW_BAR_HIDDEN_STORAGE_KEY, JSON.stringify(ids));
  } catch {
    // Without storage the choice lasts as long as the page.
  }
  listeners.forEach((listener) => listener());
}

/** Shows (`shown` true) or takes out one button. */
export function setViewBarButtonShown(id: string, shown: boolean) {
  const next = new Set(readViewBarHidden());
  if (shown) next.delete(id);
  else next.add(id);
  writeViewBarHidden(next);
}

export function subscribeViewBarHidden(listener: () => void): () => void {
  listeners.add(listener);
  const fromOtherTab = (event: StorageEvent) => {
    if (event.key !== VIEW_BAR_HIDDEN_STORAGE_KEY && event.key !== null) return;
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
export function forgetViewBarHiddenCache() {
  cache = null;
}

export function useViewBarHidden(): ReadonlySet<string> {
  return useSyncExternalStore(subscribeViewBarHidden, readViewBarHidden, () => EMPTY);
}
