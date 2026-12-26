import { roundedAlignedValue } from "@/lib/alignRounding";
import { shapePlacementOf } from "@/lib/editorMeshCore";
import { measuredOf } from "@/lib/hiddenSelection";
import { textBaselineZ } from "@/lib/nameTag";
import { cleanNearZero, shapeWithParametricSource } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/**
 * Texts lined up on their baseline (drucktipps3d forum 632966): single letters made as texts of their own cannot be
 * lined up by their boxes, because the box of a "g" reaches below the line, the one of a "b" above the small letters
 * and the one of an "a" does neither.
 */

const ALIGN_EPSILON = 0.0005;
/** How exactly two texts must point the same way up to have a common baseline: about 0.8 degrees, as align by size. */
const ALONG = 1 - 1e-4;

type Vec = readonly [number, number, number];

/**
 * A straight line of letters has a baseline; curved, stacked, two-line and wrapped text, an empty one and a group have
 * none. Nor has a text from a design saved before 1.16.3 whose turn is baked into its mesh: its box no longer says where
 * the letters stand.
 */
export function textHasBaseline(shape: WorkplaneShape): boolean {
  const baked = shape.parametricSource;
  return shapeWithParametricSource(shape).kind === "text"
    && !(baked && (baked.rotation || baked.rotationX || baked.rotationZ))
    && !shape.groupedShapes?.length
    && !shape.textCurved && !shape.textPath && !shape.textVertical && !shape.textTwoLines && !shape.cylinderWrap
    && Boolean((shape.text ?? "").trim());
}

/** Whether the button for it makes sense: two texts with a baseline, one of them free to move. */
export function selectionTakesBaseline(shapes: readonly WorkplaneShape[]): boolean {
  const texts = shapes.filter(textHasBaseline);
  const reference = referenceText(texts);
  return texts.some((shape) => shape !== reference && !shape.locked);
}

/** The text the others are lined up on: a locked one, else the first. A hidden one only where all are: nobody sees its line. */
function referenceText(texts: readonly WorkplaneShape[]): WorkplaneShape | undefined {
  const shown = measuredOf(texts);
  return shown.find((shape) => shape.locked) ?? shown[0];
}

/** A point on the text's baseline in the world, and the direction from the feet of its letters to their heads. */
function baselineOf(shape: WorkplaneShape): { point: Vec; up: Vec } | null {
  const built = shapeWithParametricSource(shape);
  // A body made from a text (its edges rounded) may have been resized since: its letters went along with its box.
  const stretch = built.depth && shape.depth ? shape.depth / built.depth : 1;
  const z = textBaselineZ(built) * stretch;
  if (!Number.isFinite(z)) return null;
  const { place } = shapePlacementOf(shape);
  const point = place([0, shape.height / 2, z]);
  const above = place([0, shape.height / 2, z - 1]);
  return { point, up: [above[0] - point[0], above[1] - point[1], above[2] - point[2]] };
}

const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** The shape moved by `distance` along `direction`. */
function moved(shape: WorkplaneShape, direction: Vec, distance: number): Pick<WorkplaneShape, "x" | "z" | "elevation"> {
  const at = (value: number, along: number) => (Math.abs(along) < 1e-9 ? value : cleanNearZero(roundedAlignedValue(value + along * distance), ALIGN_EPSILON));
  return { x: at(shape.x, direction[0]), z: at(shape.z, direction[2]), elevation: at(shape.elevation ?? 0, direction[1]) };
}

export type BaselineAlignResult = {
  nextShapes: WorkplaneShape[];
  moved: number;
  /** Texts turned or mirrored another way than the reference: they have no baseline in common with it and stay. */
  skipped: number;
  /** The text that stayed, the others were lined up on it. */
  referenceId: string | null;
};

/**
 * Puts the selected texts on the baseline of one of them: `anchorId`, else a locked one that is not hidden, else the
 * first such in `selectedIds`. Each moves only across its line, never along it. Everything else in the selection stays.
 */
export function textsOnOneBaseline(shapes: WorkplaneShape[], selectedIds: readonly string[], anchorId: string | null = null): BaselineAlignResult {
  const byId = new Map(shapes.map((shape) => [shape.id, shape]));
  const texts = selectedIds.map((id) => byId.get(id)).filter((shape): shape is WorkplaneShape => Boolean(shape && textHasBaseline(shape)));
  const reference = texts.find((shape) => shape.id === anchorId) ?? referenceText(texts);
  const base = reference && texts.length > 1 ? baselineOf(reference) : null;
  if (!reference || !base) return { nextShapes: shapes, moved: 0, skipped: 0, referenceId: null };
  const places = new Map<string, Pick<WorkplaneShape, "x" | "z" | "elevation">>();
  let skipped = 0;
  for (const shape of texts) {
    if (shape === reference || shape.locked) continue;
    const own = baselineOf(shape);
    if (!own || dot(own.up, base.up) < ALONG) {
      skipped += 1;
      continue;
    }
    const distance = dot(base.point, base.up) - dot(own.point, base.up);
    if (Math.abs(distance) > ALIGN_EPSILON) places.set(shape.id, moved(shape, base.up, distance));
  }
  return {
    nextShapes: places.size ? shapes.map((shape) => (places.has(shape.id) ? { ...shape, ...places.get(shape.id) } : shape)) : shapes,
    moved: places.size,
    skipped,
    referenceId: reference.id,
  };
}

/** Whether all of these stand on one baseline without having their middles on one line too, as a row of the same words has. */
function shareBaseline(shapes: readonly WorkplaneShape[]): boolean {
  if (shapes.length < 2 || !shapes.every(textHasBaseline)) return false;
  const base = baselineOf(shapes[0]);
  if (!base) return false;
  const middle = (shape: WorkplaneShape) => dot([shape.x, (shape.elevation ?? 0) + shape.height / 2, shape.z], base.up);
  return shapes.some((shape) => Math.abs(middle(shape) - middle(shapes[0])) > 0.01) && shapes.every((shape) => {
    const own = baselineOf(shape);
    return own !== null && dot(own.up, base.up) >= ALONG && Math.abs(dot(own.point, base.up) - dot(base.point, base.up)) <= 0.01;
  });
}

/**
 * New sizes for several texts at once keep each text's middle, which takes letters standing on one baseline off it.
 * A row that stands on one line stays on it: each patch gets the way back to the line.
 */
export function sizesKeepingBaseline<T extends { id: string; patch: Partial<WorkplaneShape> }>(shapes: readonly WorkplaneShape[], changes: readonly T[]): T[] {
  if (!changes.some(({ patch }) => "depth" in patch || "width" in patch) || !shareBaseline(shapes)) return [...changes];
  const byId = new Map(shapes.map((shape) => [shape.id, shape]));
  return changes.map((change) => {
    const before = byId.get(change.id);
    const was = before && baselineOf(before);
    // A tilted body's new size comes with a lift that keeps its lowest point where it was. That lift differs from letter
    // to letter and would take them out of their common plane, so the row is measured without it.
    const sized = before && { ...before, ...change.patch, elevation: before.elevation ?? 0 };
    const now = sized && baselineOf(sized);
    if (!sized || !was || !now) return change;
    const distance = dot(was.point, was.up) - dot(now.point, was.up);
    const lifted = "elevation" in change.patch;
    if (Math.abs(distance) <= 1e-9 && !lifted) return change;
    const { x, z, elevation } = moved(sized, was.up, distance);
    // The height only where the line of an upright or tilted text needs it: a flat one keeps its patch free of it.
    return { ...change, patch: { ...change.patch, x, z, ...(Math.abs(was.up[1]) < 1e-9 && !lifted ? {} : { elevation }) } };
  });
}
