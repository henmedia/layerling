import { isLetterPressed } from "@/lib/keyPressed";
import { normalizeSurfaceTexture, surfaceTextureShowsImage, surfaceTextureToChange, SURFACE_TEXTURE_PATTERNS, type SurfaceTextureSettings } from "@/lib/surfaceTexture";
import {
  SURFACE_TEXTURE_DEFAULT_EVENT,
  SURFACE_TEXTURE_DEFAULT_STORAGE_KEY,
} from "@/lib/surfaceTextureDefaultStorage";

/**
 * The surface texture made last (Discussion #2281): its pattern and all its settings, so that the card of the next body
 * starts with them instead of the defaults and the same texture goes onto another body with one click. It is kept for as
 * long as the editor is open, not saved; a reload starts again from the defaults.
 */
let remembered: SurfaceTextureSettings | null = null;
/** Who wants to know when another texture is remembered: the texture card's Paste button, copied from a key or the menu. */
const listeners = new Set<() => void>();

/** Calls `listener` whenever another texture is remembered or it is forgotten; the function returned stops that. */
export function onSurfaceTextureRemembered(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * A surface texture stripped of what belongs only to one body or one render: picked faces, drawn regions, helper
 * masks, computed glyph outlines (always rebuilt on apply) and a custom height image when the pattern does not use it.
 */
export function portableSurfaceTexture(settings: Partial<SurfaceTextureSettings>, keepUnusedImage = false): SurfaceTextureSettings {
  const normalized = surfaceTextureToChange({
    ...settings,
    faces: [],
    exceptFaces: [],
    region: null,
    exceptRegions: [],
    masks: [],
    textOutline: [],
  });
  // Normalized again without the picture, so a pattern left on "own" falls back as it does on reload and a second
  // pass gives the same result (GP25-09 review). The remembered texture of this tab keeps the picture, as before.
  return keepUnusedImage || (surfaceTextureShowsImage(normalized) && normalized.image === "own")
    ? normalized
    : normalizeSurfaceTexture({ ...normalized, imageOwn: null });
}

/**
 * Remembers the settings of a texture just made. What belongs to the body it was made on stays behind: the faces picked,
 * the region drawn and the helper bodies are of no use on another body, so the next one starts on all its faces.
 */
export function rememberSurfaceTexture(settings: SurfaceTextureSettings): void {
  remembered = portableSurfaceTexture(settings, true);
  for (const listener of listeners) listener();
}

/**
 * The texture remembered last, made or copied from a body (Discussion #2333), to paste onto a body that has a texture of its
 * own already; null while there is none.
 */
export function copiedSurfaceTexture(): SurfaceTextureSettings | null {
  return remembered ? normalizeSurfaceTexture(remembered) : null;
}

/**
 * The settings `copied` gives a body whose first layer is `current` (Discussion #2333): the copied pattern with all its
 * settings, in the place the body's own texture had - the faces picked, the region drawn, the faces and regions its other
 * layers take, and its helper bodies stay, as they belong to this body and not to the one copied from.
 */
export function pastedSurfaceTexture(current: SurfaceTextureSettings, copied: SurfaceTextureSettings): SurfaceTextureSettings {
  return normalizeSurfaceTexture({
    ...copied,
    faces: current.faces,
    exceptFaces: current.exceptFaces,
    region: current.region,
    exceptRegions: current.exceptRegions,
    masks: current.masks,
  });
}

/**
 * The layers a body is textured with when the copied texture is pasted onto it from a key or the menu (Discussion #2333):
 * a body with a texture of its own keeps its faces, region and further layers (see pastedSurfaceTexture); a body without
 * one gets the copied texture on all its faces, as the card would make it with one click on Apply.
 */
export function surfaceTexturePasteLayers(body: { surfaceTexture?: SurfaceTextureSettings; surfaceTextureLayers?: SurfaceTextureSettings[] }, copied: SurfaceTextureSettings): SurfaceTextureSettings[] {
  if (!body.surfaceTexture) return [normalizeSurfaceTexture({ ...copied, faces: [], exceptFaces: [], region: null, exceptRegions: [], masks: [] })];
  return [pastedSurfaceTexture(normalizeSurfaceTexture(body.surfaceTexture), copied), ...(body.surfaceTextureLayers ?? []).map(surfaceTextureToChange)];
}

/**
 * The texture saved as the user's own default with "Save as default" on the texture card (Discussion #2676), in this
 * browser: unlike the texture made last it outlasts a reload, so every new design starts with the same bricks.
 */
const DEFAULT_STORAGE_KEY = SURFACE_TEXTURE_DEFAULT_STORAGE_KEY;
/** Who wants to know when the saved default texture changes in this tab (settings import, another card) or another tab. */
const defaultListeners = new Set<() => void>();
/** Last normalized JSON observed in storage, so a cross-tab `localStorage.clear()` (`oldValue === null`) still knows what was replaced. */
let lastSavedDefaultJson: string | null = null;

function parseSavedSurfaceTextureDefault(raw: string | null): SurfaceTextureSettings | null {
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
    const pattern = (parsed as { pattern?: unknown }).pattern;
    if (typeof pattern !== "string" || !(SURFACE_TEXTURE_PATTERNS as readonly string[]).includes(pattern)) return null;
    // The default is for new textures: saved before roofPerCourse was there, it lays a cone's roof as a new one.
    return portableSurfaceTexture({ roofPerCourse: true, ...(parsed as Partial<SurfaceTextureSettings>) });
  } catch {
    return null;
  }
}

function notifyDefaultListeners(): void {
  for (const listener of defaultListeners) listener();
}

function syncDefaultFromExternal(previousRaw: string | null): void {
  const prevParsed = parseSavedSurfaceTextureDefault(previousRaw);
  const prevJson = prevParsed ? JSON.stringify(prevParsed) : lastSavedDefaultJson;
  const next = savedSurfaceTextureDefault();
  const nextJson = next ? JSON.stringify(next) : null;
  if (nextJson !== prevJson && remembered && prevJson !== null && JSON.stringify(remembered) === prevJson) {
    forgetSurfaceTexture();
  }
  notifyDefaultListeners();
}

if (typeof window !== "undefined" && typeof window.addEventListener === "function") {
  window.addEventListener("storage", (event: StorageEvent) => {
    if (event.key === DEFAULT_STORAGE_KEY || event.key === null) {
      syncDefaultFromExternal(event.oldValue);
    }
  });
  window.addEventListener(SURFACE_TEXTURE_DEFAULT_EVENT, (event: Event) => {
    const detail = (event as CustomEvent<{ previousRaw?: string | null }>).detail;
    syncDefaultFromExternal(detail?.previousRaw ?? null);
  });
}

/** Calls `listener` whenever the saved default texture is saved, reset, imported or changed in another tab. */
export function onSurfaceTextureDefaultChanged(listener: () => void): () => void {
  defaultListeners.add(listener);
  return () => {
    defaultListeners.delete(listener);
  };
}

/** The texture saved as the user's own default, or null when none is saved or it cannot be read. */
export function savedSurfaceTextureDefault(): SurfaceTextureSettings | null {
  try {
    const parsed = parseSavedSurfaceTextureDefault(window.localStorage.getItem(DEFAULT_STORAGE_KEY));
    lastSavedDefaultJson = parsed ? JSON.stringify(parsed) : null;
    return parsed;
  } catch {
    return null;
  }
}

/**
 * Saves `settings` as the texture every body without one starts with, from now on and after a reload. As with the texture
 * made last, the faces picked, the region drawn and the helper bodies stay behind. It is remembered at once as well, so
 * the next body starts with it in this session too. Returns false when the browser would not keep it (storage full or
 * blocked); the texture is then still remembered until the editor is closed.
 */
export function saveSurfaceTextureDefault(settings: SurfaceTextureSettings): boolean {
  const kept = portableSurfaceTexture(settings);
  rememberSurfaceTexture(kept);
  const json = JSON.stringify(kept);
  try {
    window.localStorage.setItem(DEFAULT_STORAGE_KEY, json);
    lastSavedDefaultJson = json;
    notifyDefaultListeners();
    return true;
  } catch {
    return false;
  }
}

/**
 * Forgets the saved default (the card's "Reset default"): a body without a texture starts with the usual settings again.
 * When the texture remembered in this session is the saved one, it goes too, as it would otherwise still bring the
 * default back until a reload; a texture made or copied since stays, ready to paste.
 */
export function resetSurfaceTextureDefault(): void {
  const saved = savedSurfaceTextureDefault();
  try {
    window.localStorage.removeItem(DEFAULT_STORAGE_KEY);
  } catch {
    // Nothing kept that could be removed.
  }
  lastSavedDefaultJson = null;
  if (remembered && saved && JSON.stringify(remembered) === JSON.stringify(saved)) forgetSurfaceTexture();
  notifyDefaultListeners();
}

/** The settings a body without a texture starts with: the texture made last, else the saved default, else the defaults. */
export function surfaceTextureStart(): SurfaceTextureSettings {
  return normalizeSurfaceTexture(remembered ?? savedSurfaceTextureDefault() ?? {});
}

/** Forgets the texture made last, as a reload does (for tests). */
export function forgetSurfaceTexture(): void {
  remembered = null;
  for (const listener of listeners) listener();
}

/**
 * What a key press does to a texture (Discussion #2333): Alt+C copies the selected body's, Alt+V pastes it onto the
 * selected bodies, Alt+X takes the texture off them; null for any other press. The key's place counts too, as Option turns the letter into another
 * character on a Mac (isLetterPressed). Ctrl and Shift stay out: Ctrl+Alt is AltGr on many keyboards.
 */
export function surfaceTextureClipboardKey(event: Pick<KeyboardEvent, "key" | "code" | "ctrlKey" | "metaKey" | "altKey" | "shiftKey">): "copy" | "paste" | "remove" | null {
  if (!event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return null;
  if (isLetterPressed(event, "c")) return "copy";
  if (isLetterPressed(event, "v")) return "paste";
  if (isLetterPressed(event, "x")) return "remove";
  return null;
}
