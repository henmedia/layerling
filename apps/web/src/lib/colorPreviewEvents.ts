/*
 * Hovering a swatch in the properties panel's colour card previews that colour on the selected body (or
 * bodies) in the 3D view without touching the design: no undo step, no change to shapes, no save, and
 * excluded from exports, MCP captures and project thumbnails (Discussion #2917).
 */

import { canToggleGroupColors, colorForParts } from "@/lib/groupColors";
import { holdsShapeLock } from "@/lib/shapeLock";
import { isNonSolidShape, withHoleMode } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

export type ColorPreview = {
  /** Selected shape ids the colour card is open for. */
  ids: readonly string[];
  /** Hex colour under the pointer. */
  color: string;
};

const listeners = new Set<(preview: ColorPreview | null) => void>();

/** Tells the 3D view which colour to preview on the selected shapes for now; null ends the preview. */
export function previewShapeColor(preview: ColorPreview | null) {
  listeners.forEach((listener) => listener(preview));
}

export function onShapeColorPreview(listener: (preview: ColorPreview | null) => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * Hover preview only runs for pointers that hover without a button pressed (mouse and hovering pen),
 * leaving touch interactions untouched.
 */
export function isColorHoverPointer(event: { pointerType?: string; buttons?: number }): boolean {
  return (event.pointerType === "mouse" || event.pointerType === "pen") && (event.buttons ?? 0) === 0;
}

/**
 * Whether hovering a swatch may preview a colour on `targetIds` in `shapes`: false when nothing matches
 * or when any targeted shape is locked or holds a shape lock (matching what clicking the swatch refuses).
 */
export function canPreviewColorOnShapes(shapes: readonly WorkplaneShape[], targetIds: readonly string[]): boolean {
  if (targetIds.length === 0) return false;
  const wanted = new Set(targetIds);
  let matched = false;
  for (const shape of shapes) {
    if (!wanted.has(shape.id)) continue;
    matched = true;
    if (shape.locked || holdsShapeLock(shape)) return false;
  }
  return matched;
}

/**
 * The shape as it would appear right after clicking a swatch of `color` in the colour card.
 * Keeps painted faces on a painted solid, switches off Multicolor on groups and bundles (`singleColorPatch`),
 * and leaves holes or non-solid shapes untouched.
 */
export function shapeWithPreviewColor(shape: WorkplaneShape, color: string): WorkplaneShape {
  if (shape.hole || (shape.groupOperation !== "bundle" && isNonSolidShape(shape))) return shape;
  const solid = withHoleMode(shape, false, colorForParts(shape, color));
  return { ...solid, color, ...(canToggleGroupColors(solid) ? { multicolor: false } : {}) };
}
