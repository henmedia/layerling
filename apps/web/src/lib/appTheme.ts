export const APP_THEME_STORAGE_KEY = "layerling.theme";

export const APP_THEME_OPTIONS = [
  { value: "system", label: "System" },
  { value: "light", label: "Light" },
  { value: "silver", label: "Silver" },
  { value: "dark", label: "Dark" },
  { value: "graphite", label: "Graphite" },
] as const;

export type AppThemePreference = (typeof APP_THEME_OPTIONS)[number]["value"];
/**
 * Graphite is the dark theme with neutral grey surfaces instead of the warm
 * brown ones; Silver is the matching neutral light theme. Both resolve to
 * "dark" or "light", so everything that only asks light or dark keeps working;
 * the palette on top only swaps colours.
 */
export type ResolvedAppTheme = "light" | "dark";
export type AppThemePalette = "default" | "graphite" | "silver";

export function appThemePalette(preference: AppThemePreference): AppThemePalette {
  if (preference === "graphite") return "graphite";
  if (preference === "silver") return "silver";
  return "default";
}

export function normalizeAppThemePreference(value: unknown): AppThemePreference {
  return value === "light" || value === "silver" || value === "dark" || value === "graphite" || value === "system" ? value : "system";
}

export function resolveAppTheme(preference: AppThemePreference, prefersDark: boolean): ResolvedAppTheme {
  if (preference === "system") return prefersDark ? "dark" : "light";
  if (preference === "graphite") return "dark";
  if (preference === "silver") return "light";
  return preference;
}

export function readStoredAppTheme(storage: Pick<Storage, "getItem"> | null | undefined): AppThemePreference {
  if (!storage) return "system";
  try {
    return normalizeAppThemePreference(storage.getItem(APP_THEME_STORAGE_KEY));
  } catch {
    return "system";
  }
}

/** Whether this browser has a theme on record, even "system": someone chose it, or it has been applied before. */
export function hasStoredAppTheme(storage: Pick<Storage, "getItem"> | null | undefined): boolean {
  if (!storage) return false;
  try {
    return storage.getItem(APP_THEME_STORAGE_KEY) !== null;
  } catch {
    return true;
  }
}

export function storeAppTheme(
  storage: Pick<Storage, "setItem"> | null | undefined,
  preference: AppThemePreference,
) {
  if (!storage) return;
  try {
    storage.setItem(APP_THEME_STORAGE_KEY, preference);
  } catch {
    // The selected theme still applies for this session when storage is unavailable.
  }
}

export function applyAppTheme(preference: AppThemePreference, prefersDark?: boolean) {
  if (typeof document === "undefined") return;
  const systemPrefersDark = prefersDark ?? (
    typeof window !== "undefined" && typeof window.matchMedia === "function"
      ? window.matchMedia("(prefers-color-scheme: dark)").matches
      : false
  );
  const resolved = resolveAppTheme(preference, systemPrefersDark);
  document.documentElement.dataset.theme = resolved;
  const palette = appThemePalette(preference);
  if (palette === "default") delete document.documentElement.dataset.palette;
  else document.documentElement.dataset.palette = palette;
  document.documentElement.style.colorScheme = resolved;
  if (palette === "graphite") ensurePaletteStylesheet(GRAPHITE_STYLESHEET_ID, GRAPHITE_STYLESHEET_HREF);
  else if (palette === "silver") ensurePaletteStylesheet(SILVER_STYLESHEET_ID, SILVER_STYLESHEET_HREF);
}

export const GRAPHITE_STYLESHEET_ID = "layerling-graphite-theme";
export const SILVER_STYLESHEET_ID = "layerling-silver-theme";
// Root-relative like every other asset: a relative path resolved against the
// current URL and missed on any page not at the root (the 404 page, say). The
// version query keeps a cached stylesheet from an older release out, since
// the file is regenerated from globals.css under the same name every build.
const appVersion = process.env.NEXT_PUBLIC_APP_VERSION;
export const GRAPHITE_STYLESHEET_HREF = `/assets/theme/graphite-theme.css${appVersion ? `?v=${appVersion}` : ""}`;
export const SILVER_STYLESHEET_HREF = `/assets/theme/silver-theme.css${appVersion ? `?v=${appVersion}` : ""}`;

/**
 * Graphite's and Silver's colours live in generated stylesheets that are only
 * fetched once someone picks the theme. They go last in <head> so they follow
 * globals.css; their rules only match while the matching data-palette is set,
 * so they can stay when the theme is switched away again.
 */
function ensurePaletteStylesheet(id: string, href: string) {
  if (document.getElementById(id)) return;
  const link = document.createElement("link");
  link.id = id;
  link.rel = "stylesheet";
  link.href = href;
  document.head.appendChild(link);
}

function browserLocalStorage(): Storage | null {
  try {
    return typeof window !== "undefined" ? window.localStorage : null;
  } catch {
    return null;
  }
}

const themeListeners = new Set<() => void>();
let currentThemePreference: AppThemePreference =
  readStoredAppTheme(browserLocalStorage());

if (typeof window !== "undefined" && typeof window.matchMedia === "function") {
  const media = window.matchMedia("(prefers-color-scheme: dark)");
  const handleMediaChange = () => {
    if (currentThemePreference === "system") {
      applyAppTheme("system", media.matches);
      themeListeners.forEach((listener) => listener());
    }
  };
  if (typeof media.addEventListener === "function") {
    media.addEventListener("change", handleMediaChange);
  } else if (typeof (media as unknown as { addListener?: (cb: () => void) => void }).addListener === "function") {
    (media as unknown as { addListener: (cb: () => void) => void }).addListener(handleMediaChange);
  }
}

export function subscribeToAppTheme(listener: () => void) {
  themeListeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key !== APP_THEME_STORAGE_KEY && event.key !== null) return;
    currentThemePreference = readStoredAppTheme(browserLocalStorage());
    applyAppTheme(currentThemePreference);
    listener();
  };
  if (typeof window !== "undefined") window.addEventListener("storage", onStorage);
  return () => {
    themeListeners.delete(listener);
    if (typeof window !== "undefined") window.removeEventListener("storage", onStorage);
  };
}

export function getAppThemePreference(): AppThemePreference {
  return currentThemePreference;
}

export function setAppTheme(preference: AppThemePreference, persist = true) {
  currentThemePreference = preference;
  if (persist && typeof window !== "undefined") {
    storeAppTheme(browserLocalStorage(), preference);
  }
  applyAppTheme(preference);
  themeListeners.forEach((listener) => listener());
}

