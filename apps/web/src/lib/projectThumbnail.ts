export const PROJECT_THUMBNAIL_IDLE_MS = 2_500;
export const PROJECT_THUMBNAIL_MAX_WIDTH = 512;
export const PROJECT_THUMBNAIL_MAX_HEIGHT = 320;

export type ProjectThumbnailSceneKey = {
  projectId: string;
  fingerprint: string;
};

export function projectThumbnailDimensions(
  sourceWidth: number,
  sourceHeight: number,
  maxWidth = PROJECT_THUMBNAIL_MAX_WIDTH,
  maxHeight = PROJECT_THUMBNAIL_MAX_HEIGHT,
) {
  const width = Math.max(1, Math.round(Number.isFinite(sourceWidth) ? sourceWidth : 1));
  const height = Math.max(1, Math.round(Number.isFinite(sourceHeight) ? sourceHeight : 1));
  const scale = Math.min(1, maxWidth / width, maxHeight / height);
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

/** The smallest view, on screen and in pixels, worth a picture of the design. */
export const PROJECT_THUMBNAIL_MIN_VIEW = 32;

/**
 * Whether the view can be pictured for a card: it is on screen (a hidden editor has no layout size) and its drawing
 * buffer is more than the one pixel it shrinks to while hidden (Discussion #2264).
 */
export function viewCanBePictured(clientWidth: number, clientHeight: number, bufferWidth: number, bufferHeight: number) {
  return [clientWidth, clientHeight, bufferWidth, bufferHeight].every((size) => Number.isFinite(size) && size >= PROJECT_THUMBNAIL_MIN_VIEW);
}

export function projectThumbnailSceneChanged(
  previous: ProjectThumbnailSceneKey | null,
  current: ProjectThumbnailSceneKey,
) {
  return previous?.projectId === current.projectId && previous.fingerprint !== current.fingerprint;
}
