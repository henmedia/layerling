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

/** The settings a body without a texture starts with: the texture made last, else the defaults. */
export function surfaceTextureStart(): SurfaceTextureSettings {
  return normalizeSurfaceTexture(remembered ?? {});
}

/** Forgets the texture made last, as a reload does (for tests). */
export function forgetSurfaceTexture(): void {
  remembered = null;
}
