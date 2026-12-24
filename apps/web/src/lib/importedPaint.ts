import { FALLBACK_PART_COLORS } from "@/lib/coloredImport";
import type { PaintStroke, PaintVec3 } from "@/lib/paint";
import { PAINT_MAX_FACE_COUNT, PAINT_MAX_STROKES, paintFaceRuns } from "@/lib/slicerPaint";
import { shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/**
 * A body with the paint the slicer gave its faces (`paints`, one key per face of its mesh, "" where none is) as strokes
 * of faces (paint.ts), one per colour in the order the colours come. A filament whose colour the file does not give
 * takes one of the colours of parts by its number. Such a body carries its mesh itself: rebuilt from the kept file, as
 * a design does with a single body, it would not be split where the paint needs it.
 */
export function withSlicerPaint(shape: WorkplaneShape, paints: readonly string[] | null, colors: ReadonlyMap<string, { color?: string }>): WorkplaneShape {
  if (!paints?.some(Boolean) || paints.length !== shape.importedMesh?.triangleCount || paints.length > PAINT_MAX_FACE_COUNT) return shape;
  // Group by resolved colour (not raw filament key) so unpaletted filaments collapse to their fallback colour and cap
  // the stroke count at PAINT_MAX_STROKES so saved .lyl files always pass reload validation.
  const facesOf = new Map<string, number[]>();
  paints.forEach((key, face) => {
    if (!key) return;
    let color = colors.get(key)?.color;
    if (!color) {
      const rawFilament = key.startsWith("filament:") ? Number(key.slice("filament:".length)) : 1;
      const filament = Number.isFinite(rawFilament) && rawFilament >= 1 ? Math.floor(rawFilament) : 1;
      color = FALLBACK_PART_COLORS[(filament - 1) % FALLBACK_PART_COLORS.length];
    }
    const normalized = color.toLowerCase();
    let faces = facesOf.get(normalized);
    if (!faces) {
      if (facesOf.size >= PAINT_MAX_STROKES) return;
      facesOf.set(normalized, (faces = []));
    }
    faces.push(face);
  });
  if (!facesOf.size) return shape;
  // Made here as normalizePaintStroke keeps them (the same fields in the same order, the size to 4 places), not through
  // it: paint.ts would load the editor's meshes with it, which an import has no need of.
  const size = [shapeWidth(shape), shape.height, shapeDepth(shape)].map((entry) => Number(Math.max(1e-4, entry).toFixed(4))) as PaintVec3;
  const strokes = [...facesOf].map(([color, faces]): PaintStroke => ({
    mode: "faces", color, size: [...size], faces: paintFaceRuns(faces), faceCount: paints.length,
  }));
  return { ...shape, paint: strokes, importedMesh: { ...shape.importedMesh, sourceFormat: "json" } };
}
