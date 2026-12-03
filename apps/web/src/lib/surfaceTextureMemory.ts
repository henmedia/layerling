import { normalizeSurfaceTexture, type SurfaceTextureSettings } from "@/lib/surfaceTexture";

/**
 * The surface texture made last (Discussion #2281): its pattern and all its settings, so that the card of the next body
 * starts with them instead of the defaults and the same texture goes onto another body with one click. It is kept for as
 * long as the editor is open, not saved; a reload starts again from the defaults.
 */
let remembered: SurfaceTextureSettings | null = null;

/**
 * Remembers the settings of a texture just made. What belongs to the body it was made on stays behind: the faces picked,
 * the region drawn and the helper bodies are of no use on another body, so the next one starts on all its faces.
 */
export function rememberSurfaceTexture(settings: SurfaceTextureSettings): void {
  remembered = normalizeSurfaceTexture({ ...settings, faces: [], exceptFaces: [], region: null, exceptRegions: [], masks: [] });
}

/** The settings a body without a texture starts with: the texture made last, else the defaults. */
export function surfaceTextureStart(): SurfaceTextureSettings {
  return normalizeSurfaceTexture(remembered ?? {});
}

/** Forgets the texture made last, as a reload does (for tests). */
export function forgetSurfaceTexture(): void {
  remembered = null;
}
