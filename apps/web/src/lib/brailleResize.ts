import {
  BRAILLE_LIMITS,
  BRAILLE_PLATE_MAX_SIZE,
  brailleLayout,
  normalizeBrailleNumber,
  normalizeBraillePlateSize,
  type BrailleFields,
} from "@/lib/braille";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Braille size rules:
 * The dots follow ISO 17049 and are never stretched by size handles.
 * - With plate ON: dragging or typing width changes only the plate width (braillePlateWidth >= gridWidth),
 *   depth changes only the plate depth (braillePlateDepth >= gridDepth), keeping the dots centred;
 *   height changes only the plate thickness (braillePlateThickness).
 * - With plate OFF (dots only): width, depth and height are fixed by the text and dot settings
 *   (hasFixedSize hides the handles, and any programmatic resize snaps back to the natural box).
 */

type BrailleBox = { width: number; depth: number; height: number };

function differs(a: number, b: number) {
  return Math.abs(a - b) > 1e-6;
}

/** Maps a requested bounding box to independent plate width/depth and plate thickness (dots untouched). */
export function brailleFromSize(fields: BrailleFields, wanted: Partial<BrailleBox>): BrailleFields {
  const layout = brailleLayout(fields);
  if (!layout.settings.braillePlate) return {};

  const out: BrailleFields = {};
  const wChanged = typeof wanted.width === "number" && Number.isFinite(wanted.width) && wanted.width > 0 && differs(wanted.width, layout.width);
  const dChanged = typeof wanted.depth === "number" && Number.isFinite(wanted.depth) && wanted.depth > 0 && differs(wanted.depth, layout.depth);
  const hChanged = typeof wanted.height === "number" && Number.isFinite(wanted.height) && wanted.height > 0 && differs(wanted.height, layout.height);

  if (wChanged) {
    out.braillePlateWidth = normalizeBraillePlateSize(
      Math.min(BRAILLE_PLATE_MAX_SIZE, Math.max(layout.gridWidth, wanted.width as number)),
    );
  }

  if (dChanged) {
    out.braillePlateDepth = normalizeBraillePlateSize(
      Math.min(BRAILLE_PLATE_MAX_SIZE, Math.max(layout.gridDepth, wanted.depth as number)),
    );
  }

  if (hChanged) {
    const rawThickness = (wanted.height as number) - (layout.dots.length > 0 ? layout.settings.brailleDotHeight : 0);
    out.braillePlateThickness = normalizeBrailleNumber(
      "braillePlateThickness",
      Math.min(BRAILLE_LIMITS.braillePlateThickness.max, Math.max(BRAILLE_LIMITS.braillePlateThickness.min, rawThickness)),
    );
  }

  return out;
}

/** Converts a resize patch on a braille shape into independent plate width/depth/thickness updates so the dots never distort. */
export function brailleSizedPatch(shape: WorkplaneShape, patch: Partial<WorkplaneShape>): Partial<WorkplaneShape> {
  if (shape.kind !== "braille" || shape.importedMesh || shape.cadBrep || shape.groupedShapes?.length) return patch;
  if (patch.width === undefined && patch.depth === undefined && patch.height === undefined) return patch;
  const merged = { ...shape, ...patch };
  const derived = brailleFromSize(merged, { width: patch.width, depth: patch.depth, height: patch.height });
  const box = brailleLayout({ ...merged, ...derived });
  return {
    ...patch,
    ...derived,
    width: box.width,
    depth: box.depth,
    height: box.height,
    size: Math.max(box.width, box.depth),
  };
}

/** Size along one axis for a requested value, used by viewport height/side drag anchoring. */
export function brailleSizeAlong(shape: WorkplaneShape, axis: "width" | "depth" | "height", value: number): number {
  const derived = brailleFromSize(shape, { [axis]: value });
  return brailleLayout({ ...shape, ...derived })[axis];
}
