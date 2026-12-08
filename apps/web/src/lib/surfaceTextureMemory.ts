import { pressedKey } from "@/lib/keyPressed";
import { normalizeSurfaceTexture, type SurfaceTextureSettings } from "@/lib/surfaceTexture";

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
 * Remembers the settings of a texture just made. What belongs to the body it was made on stays behind: the faces picked,
 * the region drawn and the helper bodies are of no use on another body, so the next one starts on all its faces.
 */
export function rememberSurfaceTexture(settings: SurfaceTextureSettings): void {
  remembered = normalizeSurfaceTexture({ ...settings, faces: [], exceptFaces: [], region: null, exceptRegions: [], masks: [] });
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
  return [pastedSurfaceTexture(normalizeSurfaceTexture(body.surfaceTexture), copied), ...(body.surfaceTextureLayers ?? []).map((layer) => normalizeSurfaceTexture(layer))];
}

/** The settings a body without a texture starts with: the texture made last, else the defaults. */
export function surfaceTextureStart(): SurfaceTextureSettings {
  return normalizeSurfaceTexture(remembered ?? {});
}

/** Forgets the texture made last, as a reload does (for tests). */
export function forgetSurfaceTexture(): void {
  remembered = null;
  for (const listener of listeners) listener();
}

/**
 * What a key press does to a texture (Discussion #2333): Alt+C copies the selected body's, Alt+V pastes it onto the
 * selected bodies, Alt+X takes the texture off them; null for any other press. The key's place counts too, as Option turns the letter into another
 * character on a Mac. Ctrl and Shift stay out: Ctrl+Alt is AltGr on many keyboards.
 */
export function surfaceTextureClipboardKey(event: Pick<KeyboardEvent, "key" | "code" | "ctrlKey" | "metaKey" | "altKey" | "shiftKey">): "copy" | "paste" | "remove" | null {
  if (!event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return null;
  const key = pressedKey(event);
  if (key === "c" || event.code === "KeyC") return "copy";
  if (key === "v" || event.code === "KeyV") return "paste";
  if (key === "x" || event.code === "KeyX") return "remove";
  return null;
}
