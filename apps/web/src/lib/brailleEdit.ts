import { transformMesh } from "@/lib/editorMeshCore";
import {
  BRAILLE_KEYS,
  brailleNaturalSize,
  brailleSettings,
  normalizeBrailleGrade,
  normalizeBrailleNumber,
  normalizeBrailleText,
  translateGrade2SyncIfLoaded,
  type BrailleFields,
} from "@/lib/braille";
import { brailleFromSize } from "@/lib/brailleResize";
import { resizedShapeSize, shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

function placedPoint(shape: WorkplaneShape, point: [number, number, number]) {
  return transformMesh({ name: "point", vertices: [point], faces: [] }, shape).vertices[0];
}

function marginResetPatch(shape: BrailleFields, change: BrailleFields): BrailleFields {
  if (!("brailleMargin" in change)) return {};
  if (Math.abs(normalizeBrailleNumber("brailleMargin", change.brailleMargin) - brailleSettings(shape).brailleMargin) <= 1e-6) return {};
  return {
    ...("braillePlateWidth" in change ? {} : { braillePlateWidth: undefined }),
    ...("braillePlateDepth" in change ? {} : { braillePlateDepth: undefined }),
  };
}

function grade2CellsPatch(shape: BrailleFields, change: BrailleFields): BrailleFields {
  const nextGrade = normalizeBrailleGrade("brailleGrade" in change ? change.brailleGrade : shape.brailleGrade);
  if (nextGrade !== "grade2") return { brailleCells: undefined };
  if (change.brailleCells !== undefined) return {};
  const nextText = normalizeBrailleText("brailleText" in change ? change.brailleText : shape.brailleText);
  if (
    shape.brailleGrade === "grade2" &&
    normalizeBrailleText(shape.brailleText) === nextText &&
    shape.brailleCells !== undefined
  ) {
    return {};
  }
  const live = translateGrade2SyncIfLoaded(nextText);
  return live ? { brailleCells: live.cells } : { brailleCells: undefined };
}

/**
 * Applies a change to a braille shape's settings and updates its box to the exact layout size,
 * keeping the centre of the underside (0, 0, 0) in place in world space even when tilted or turned.
 * Changing `brailleMargin` resets explicit plate width/depth overrides to automatic unless given alongside it;
 * changing the text or dot spacing keeps explicit plate sizes (growing to fit if the grid exceeds them).
 */
export function brailleSettingsPatch(shape: WorkplaneShape, change: BrailleFields): Partial<WorkplaneShape> {
  const settings = brailleSettings({ ...shape, ...marginResetPatch(shape, change), ...change, ...grade2CellsPatch(shape, change) });
  const after = brailleNaturalSize(settings);
  const sized = {
    ...shape,
    ...settings,
    width: after.width,
    depth: after.depth,
    height: after.height,
    size: resizedShapeSize(after.width, after.depth),
  };
  const was = placedPoint(shape, [0, 0, 0]);
  const now = placedPoint(sized, [0, 0, 0]);
  return {
    ...settings,
    width: after.width,
    depth: after.depth,
    height: after.height,
    size: sized.size,
    x: shape.x + was[0] - now[0],
    z: shape.z + was[2] - now[2],
    elevation: (shape.elevation ?? 0) + was[1] - now[1],
  };
}

/** MCP `update_object` patch for a braille shape: normalizes settings, maps optional size requests to independent plate width/depth/thickness, keeps explicit placement. */
export function brailleUpdatePatch(shape: WorkplaneShape, patch: Partial<WorkplaneShape>): Partial<WorkplaneShape> {
  if (shape.kind !== "braille" || shape.importedMesh || shape.cadBrep || shape.groupedShapes?.length) return patch;
  const change = Object.fromEntries(BRAILLE_KEYS.filter((key) => key in patch).map((key) => [key, patch[key]])) as BrailleFields;
  const reset = marginResetPatch(shape, change);
  const cellsPatch = grade2CellsPatch(shape, change);
  const baseFields: BrailleFields = { ...shape, ...reset, ...change, ...cellsPatch };
  const footprint = patch.size !== undefined && patch.width === undefined && patch.depth === undefined && Number.isFinite(patch.size) && (patch.size as number) > 0
    ? (patch.size as number) / Math.max(shapeWidth(shape), shapeDepth(shape))
    : null;
  const wanted = {
    width: "braillePlateWidth" in change ? undefined : (patch.width ?? (footprint ? shapeWidth(shape) * footprint : undefined)),
    depth: "braillePlateDepth" in change ? undefined : (patch.depth ?? (footprint ? shapeDepth(shape) * footprint : undefined)),
    height: "braillePlateThickness" in change ? undefined : patch.height,
  };
  const fromSize = brailleFromSize(baseFields, wanted);
  const own = brailleNaturalSize(shape);
  const fitted = brailleSettingsPatch(
    { ...shape, width: own.width, depth: own.depth, height: own.height, size: Math.max(own.width, own.depth) },
    { ...reset, ...change, ...cellsPatch, ...fromSize },
  );
  const out: Partial<WorkplaneShape> = { ...patch, ...fitted };
  for (const key of ["x", "z", "elevation"] as const) if (key in patch) Object.assign(out, { [key]: patch[key] });
  return out;
}

/** MCP `create_shape` patch for a braille shape: applies settings and maps optional size requests to independent plate width/depth/thickness. */
export function brailleCreatePatch(shape: WorkplaneShape, wanted: { width?: number; depth?: number; height?: number }): Partial<WorkplaneShape> {
  const effectiveWanted = {
    width: shape.braillePlateWidth !== undefined ? undefined : wanted.width,
    depth: shape.braillePlateDepth !== undefined ? undefined : wanted.depth,
    height: wanted.height,
  };
  const cellsPatch = grade2CellsPatch({}, shape);
  const withCells = { ...shape, ...cellsPatch };
  const settings = brailleSettings({ ...withCells, ...brailleFromSize(withCells, effectiveWanted) });
  const box = brailleNaturalSize(settings);
  return { ...settings, width: box.width, depth: box.depth, height: box.height, size: Math.max(box.width, box.depth) };
}

function isMissingGrade2Braille(shape: WorkplaneShape): boolean {
  return (
    shape.kind === "braille" &&
    shape.brailleGrade === "grade2" &&
    shape.brailleCells === undefined &&
    !shape.importedMesh &&
    !shape.cadBrep &&
    !shape.groupedShapes?.length
  );
}

/** True when any top-level or nested grouped parametric Grade 2 Braille shape has no stored cells yet. */
export function hasMissingGrade2BrailleCells(shapes: readonly WorkplaneShape[]): boolean {
  for (const shape of shapes) {
    if (isMissingGrade2Braille(shape)) return true;
    if (shape.groupedShapes?.length && hasMissingGrade2BrailleCells(shape.groupedShapes)) return true;
  }
  return false;
}

/** Stable key listing every top-level and nested parametric Grade 2 Braille shape still missing stored cells. */
export function missingGrade2BrailleKey(shapes: readonly WorkplaneShape[]): string {
  const parts: string[] = [];
  const walk = (list: readonly WorkplaneShape[]) => {
    for (const shape of list) {
      if (isMissingGrade2Braille(shape)) parts.push(`${shape.id}:${shape.brailleText ?? ""}`);
      if (shape.groupedShapes?.length) walk(shape.groupedShapes);
    }
  };
  walk(shapes);
  return parts.join("\0");
}

/**
 * Fills missing Grade 2 `brailleCells` synchronously (using the loaded liblouis translator) on top-level
 * and nested grouped shapes, returning the original array reference unchanged when nothing needed updating.
 */
export function fillMissingGrade2BrailleCells(
  shapes: WorkplaneShape[],
  finalize?: (shape: WorkplaneShape) => WorkplaneShape,
): WorkplaneShape[] {
  let changed = false;
  const next = shapes.map((shape) => {
    if (isMissingGrade2Braille(shape)) {
      const translated = translateGrade2SyncIfLoaded(shape.brailleText ?? "Braille");
      if (!translated) return shape;
      changed = true;
      const patched = { ...shape, ...brailleSettingsPatch(shape, { brailleCells: translated.cells }) };
      return finalize ? finalize(patched) : patched;
    }
    if (shape.groupedShapes?.length) {
      const nextChildren = fillMissingGrade2BrailleCells(shape.groupedShapes, finalize);
      if (nextChildren !== shape.groupedShapes) {
        changed = true;
        return { ...shape, groupedShapes: nextChildren };
      }
    }
    return shape;
  });
  return changed ? next : shapes;
}
