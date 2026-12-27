/**
 * The background of the presentation (Discussion #3092): a colour of its own, so white parts stand out there while the
 * editor keeps the background it has. It belongs to this browser and holds until it is changed; "" is the editor's own.
 * Kept beside React: the view and the colour window follow it by themselves, and dragging in the colour field does not
 * draw the whole editor again for every step.
 */
export const PRESENTATION_BACKGROUND_STORAGE_KEY = "layerling.presentationBackground";

/** The colours offered first: greys from white to black, then a calm blue and a calm green. */
export const PRESENTATION_BACKGROUND_PRESETS = ["#ffffff", "#c4cad0", "#8a949c", "#3a3f44", "#000000", "#9db7cf", "#b9c8b5"] as const;

/** A colour as #rrggbb in small letters (#rgb is written out), "" for the editor's own, null for anything else. */
export function normalizePresentationBackground(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const text = value.trim().toLowerCase();
  if (text === "") return "";
  if (/^#[0-9a-f]{6}$/.test(text)) return text;
  return /^#[0-9a-f]{3}$/.test(text) ? `#${[...text.slice(1)].map((digit) => digit + digit).join("")}` : null;
}

function readStored(): string | null {
  try {
    return normalizePresentationBackground(window.localStorage.getItem(PRESENTATION_BACKGROUND_STORAGE_KEY)) ?? "";
  } catch {
    return null;
  }
}

const listeners = new Set<() => void>();
let current: string | null = null;

// Another tab's choice counts here too, also while no presentation is on and nobody listens.
if (typeof window !== "undefined") {
  window.addEventListener("storage", (event) => {
    if (event.key !== PRESENTATION_BACKGROUND_STORAGE_KEY && event.key !== null) return;
    try {
      if (event.storageArea && event.storageArea !== window.localStorage) return;
    } catch {
      return;
    }
    const next = readStored();
    if (next === null || next === current) return;
    current = next;
    listeners.forEach((listener) => listener());
  });
}

/** The chosen colour, or "" while the presentation takes the editor's. */
export function getPresentationBackground(): string {
  if (typeof window === "undefined") return "";
  current ??= readStored() ?? "";
  return current;
}

/** Sets the colour ("" for the editor's own); anything that is no colour changes nothing. */
export function setPresentationBackground(value: string) {
  const next = normalizePresentationBackground(value);
  if (next === null || next === getPresentationBackground()) return;
  current = next;
  try {
    if (next) window.localStorage.setItem(PRESENTATION_BACKGROUND_STORAGE_KEY, next);
    else window.localStorage.removeItem(PRESENTATION_BACKGROUND_STORAGE_KEY);
  } catch {
    // The choice still holds for this session when storage is unavailable.
  }
  listeners.forEach((listener) => listener());
}

export function subscribeToPresentationBackground(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
