import { normalizePresentationBackground } from "@/lib/presentationBackground";
import type { ResolvedAppTheme } from "@/lib/appTheme";

/**
 * The framing square's own colour: its arms, ticks and handles. It belongs to this browser and holds for every design;
 * "" leaves the square in the theme's colours. Kept beside React like the presentation's background, so the view and the
 * settings follow it by themselves.
 */
export const CORNER_RULER_COLOR_STORAGE_KEY = "layerling.cornerRulerColor";

/** The arms without a colour of their own: dark brown on the light grid, the tape measure's orange on the dark one (Discussion #1686). */
export const CORNER_RULER_THEME_COLOR: Record<ResolvedAppTheme, string> = { light: "#5a3917", dark: "#f2a65a" };

/** The colours offered after the theme's own. No green: the measures of the selection are green. */
export const CORNER_RULER_COLOR_PRESETS = ["#e5342b", "#f2800d", "#f5c400", "#00a6c8", "#1f6fe5", "#d6249f"] as const;

/** A colour as #rrggbb in small letters, "" for the theme's own, null for anything else. */
export const normalizeCornerRulerColor = normalizePresentationBackground;

function readStored(): string {
  try {
    return normalizeCornerRulerColor(window.localStorage.getItem(CORNER_RULER_COLOR_STORAGE_KEY)) ?? "";
  } catch {
    return "";
  }
}

const listeners = new Set<() => void>();
let current: string | null = null;

// Another tab's choice counts here too.
if (typeof window !== "undefined") {
  window.addEventListener("storage", (event) => {
    if (event.key !== CORNER_RULER_COLOR_STORAGE_KEY && event.key !== null) return;
    const next = readStored();
    if (next === current) return;
    current = next;
    listeners.forEach((listener) => listener());
  });
}

/** The chosen colour, or "" while the square takes the theme's. */
export function getCornerRulerColor(): string {
  if (typeof window === "undefined") return "";
  current ??= readStored();
  return current;
}

/** Sets the colour ("" for the theme's own); anything that is no colour changes nothing. */
export function setCornerRulerColor(value: string) {
  const next = normalizeCornerRulerColor(value);
  if (next === null || next === getCornerRulerColor()) return;
  current = next;
  try {
    if (next) window.localStorage.setItem(CORNER_RULER_COLOR_STORAGE_KEY, next);
    else window.localStorage.removeItem(CORNER_RULER_COLOR_STORAGE_KEY);
  } catch {
    // The choice still holds for this session when storage is unavailable.
  }
  listeners.forEach((listener) => listener());
}

export function subscribeToCornerRulerColor(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
