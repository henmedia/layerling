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

/**
 * Whether a finished picture is nothing but black. Unless the user chose a black background, such a picture comes from a
 * graphics card that drew nothing (memory tight, the context about to be lost), copied onto an opaque canvas
 * (Discussion #2622). The card keeps the picture it had instead.
 */
export function pictureIsBlack(pixels: ArrayLike<number>) {
  for (let index = 0; index < pixels.length; index += 4) {
    if (pixels[index] || pixels[index + 1] || pixels[index + 2]) return false;
  }
  return true;
}

export type PicturedBox = { min: readonly [number, number, number]; max: readonly [number, number, number] };

/** Bodies with less empty space than this between them belong together (mm), as do parts on plates with empty ones between. */
export const PICTURE_STRAY_GAP = 1500;
/** Strays are only left out when the rest would be smaller than this share of the picture with them in it. */
export const PICTURE_STRAY_SHARE = 0.1;

const boxOf = (boxes: readonly PicturedBox[], members: readonly number[]): PicturedBox => {
  const min: [number, number, number] = [Infinity, Infinity, Infinity];
  const max: [number, number, number] = [-Infinity, -Infinity, -Infinity];
  members.forEach((member) => {
    for (let axis = 0; axis < 3; axis += 1) {
      min[axis] = Math.min(min[axis], boxes[member].min[axis]);
      max[axis] = Math.max(max[axis], boxes[member].max[axis]);
    }
  });
  return { min, max };
};
const diagonalOf = (box: PicturedBox) => Math.hypot(box.max[0] - box.min[0], box.max[1] - box.min[1], box.max[2] - box.min[2]);

/**
 * Which bodies the picture of a design is framed on: all of them, unless a few lie so far from the rest that the design
 * would be a speck. A part that ended up metres beside the plate made the card look like an empty workplane
 * (Discussion #2622). Returns the indexes to frame; boxes without finite corners are never framed.
 *
 * The bodies are split wherever an axis shows a wide empty gap, sorted once per axis, so many bodies cost little.
 */
export function picturedBoxes(boxes: readonly PicturedBox[]): number[] {
  const all = boxes.flatMap((box, index) => ([...box.min, ...box.max].every(Number.isFinite) ? [index] : []));
  if (all.length < 2) return all;
  const total = diagonalOf(boxOf(boxes, all));
  const gap = Math.max(PICTURE_STRAY_GAP, total / 4);
  if (total <= gap) return all;

  const clusters: number[][] = [];
  const open = [all];
  while (open.length) {
    const members = open.pop()!;
    let parts: number[][] = [members];
    for (let axis = 0; axis < 3 && parts.length === 1; axis += 1) {
      const sorted = [...members].sort((a, b) => boxes[a].min[axis] - boxes[b].min[axis]);
      parts = [[sorted[0]]];
      let end = boxes[sorted[0]].max[axis];
      for (const member of sorted.slice(1)) {
        if (boxes[member].min[axis] - end > gap) parts.push([]);
        parts[parts.length - 1].push(member);
        end = Math.max(end, boxes[member].max[axis]);
      }
    }
    if (parts.length === 1) clusters.push(members);
    else open.push(...parts);
  }
  if (clusters.length < 2) return all;

  // The most bodies; with as many on both sides, the ones nearer the middle of the plate.
  const fromPlate = (members: readonly number[]) => {
    const box = boxOf(boxes, members);
    return Math.hypot(...box.min.map((low, axis) => Math.max(low, 0, -box.max[axis])));
  };
  const kept = clusters.reduce((best, next) => (
    next.length > best.length || (next.length === best.length && fromPlate(next) < fromPlate(best)) ? next : best
  ));
  if (kept.length * 2 < all.length || diagonalOf(boxOf(boxes, kept)) >= total * PICTURE_STRAY_SHARE) return all;
  return [...kept].sort((a, b) => a - b);
}

export function projectThumbnailSceneChanged(
  previous: ProjectThumbnailSceneKey | null,
  current: ProjectThumbnailSceneKey,
) {
  return previous?.projectId === current.projectId && previous.fingerprint !== current.fingerprint;
}
