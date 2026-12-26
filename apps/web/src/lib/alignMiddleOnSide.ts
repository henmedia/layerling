import { alignNaturalCenter, type AlignPoint } from "@/lib/alignCenter";
import { shiftAlongAxis, type AlignAxes } from "@/lib/alignFrame";
import { roundedAlignedValue } from "@/lib/alignRounding";
import { alignBounds } from "@/lib/alignSize";
import { boundsForCuboids, type Cuboid } from "@/lib/editorMeshCore";
import { measuredOf } from "@/lib/hiddenSelection";
import { cleanNearZero } from "@/lib/workplaneShapes";
import type { AlignAxis, AlignTarget, WorkplaneShape } from "@/types/layerling";

/**
 * Align "middle onto a side" (Discussion #2659).
 * Ctrl + click on a side dot (min or max of x, y, z) puts the middle of each moving part
 * (using the same natural middle as the centre dot in alignCenter.ts) onto that side of the
 * reference (the fixed part, the build plate, or the selection's box).
 * Ctrl + click on the centre dot behaves like a normal click (middle to middle).
 */

export const ALIGN_EPSILON = 0.0005;

export function alignCoordinate(
  bounds: Cuboid,
  axis: AlignAxis,
  target: AlignTarget,
  natural: AlignPoint | null = null,
  axes: AlignAxes | null = null,
): number {
  const min = axis === "x" ? bounds.minX : axis === "z" ? bounds.minZ : bounds.minY;
  const max = axis === "x" ? bounds.maxX : axis === "z" ? bounds.maxZ : bounds.maxY;
  if (target === "min") return min;
  if (target === "max") return max;
  // The middle of a pentagon, triangle, teardrop or star is not the middle of its box (#268).
  if (natural) {
    if (!axes) return natural[axis];
    const direction = axes[axis];
    return natural.x * direction.x + natural.y * direction.y + natural.z * direction.z;
  }
  return (min + max) / 2;
}

/** The box of the selection its parts line up with: that of the visible ones, a hidden one only follows. */
export function alignReferenceBounds(selection: readonly WorkplaneShape[], boundsById: ReadonlyMap<string, Cuboid>): Cuboid {
  return boundsForCuboids(measuredOf(selection).flatMap((shape) => boundsById.get(shape.id) ?? []));
}

export function middleOnSideAlignmentState(
  selection: WorkplaneShape[],
  anchorId: string | null,
  axis: AlignAxis,
  target: AlignTarget,
  axes: AlignAxes | null = null,
): { aligned: boolean; wouldMove: boolean } {
  const boundsById = new Map(selection.map((shape) => [shape.id, alignBounds(shape, axes)]));
  const naturalById = new Map(selection.map((shape) => [shape.id, alignNaturalCenter(shape)]));
  const anchorBounds = anchorId ? boundsById.get(anchorId) ?? null : null;
  const referenceBounds = anchorBounds ?? alignReferenceBounds(selection, boundsById);
  const referenceNatural = anchorBounds && anchorId ? naturalById.get(anchorId) ?? null : null;
  const targetValue = alignCoordinate(referenceBounds, axis, target, referenceNatural, axes);

  const movers = selection.filter((shape) => shape.id !== anchorId);
  const aligned = movers.every((shape) => {
    const bounds = boundsById.get(shape.id);
    return bounds
      ? Math.abs(alignCoordinate(bounds, axis, "center", naturalById.get(shape.id) ?? null, axes) - targetValue) <= ALIGN_EPSILON
      : true;
  });
  const wouldMove = selection.some((shape) => {
    if (shape.locked || shape.id === anchorId) return false;
    const bounds = boundsById.get(shape.id);
    return bounds
      ? Math.abs(alignCoordinate(bounds, axis, "center", naturalById.get(shape.id) ?? null, axes) - targetValue) > ALIGN_EPSILON
      : false;
  });
  return { aligned, wouldMove };
}

export function alignedShapesForSelection(
  shapes: WorkplaneShape[],
  selectedIds: string[],
  selectedShapes: WorkplaneShape[],
  anchorId: string | null,
  axis: AlignAxis,
  target: AlignTarget,
  axes: AlignAxes | null = null,
  middleOnSide = false,
): { nextShapes: WorkplaneShape[]; moved: number } {
  const selected = new Set(selectedIds);
  const boundsById = new Map(selectedShapes.map((shape) => [shape.id, alignBounds(shape, axes)]));
  const naturalById = new Map(selectedShapes.map((shape) => [shape.id, alignNaturalCenter(shape)]));
  const anchorBounds = anchorId ? boundsById.get(anchorId) ?? null : null;
  const referenceBounds = anchorBounds ?? alignReferenceBounds(selectedShapes, boundsById);
  const referenceNatural = anchorBounds && anchorId ? naturalById.get(anchorId) ?? null : null;
  const targetValue = alignCoordinate(referenceBounds, axis, target, referenceNatural, axes);
  const partTarget: AlignTarget = middleOnSide ? "center" : target;
  let moved = 0;

  const nextShapes = shapes.map((shape) => {
    if (!selected.has(shape.id) || shape.locked || shape.id === anchorId) {
      return shape;
    }
    const bounds = boundsById.get(shape.id);
    if (!bounds) {
      return shape;
    }
    const delta = targetValue - alignCoordinate(bounds, axis, partTarget, naturalById.get(shape.id) ?? null, axes);
    if (Math.abs(delta) <= ALIGN_EPSILON) {
      return shape;
    }
    moved += 1;
    if (axes) {
      // Along a workplane's axes the part moves along that axis of the world (#232).
      const shift = shiftAlongAxis(axes, axis, delta);
      return {
        ...shape,
        x: cleanNearZero(roundedAlignedValue(shape.x + shift.x), ALIGN_EPSILON),
        z: cleanNearZero(roundedAlignedValue(shape.z + shift.z), ALIGN_EPSILON),
        elevation: cleanNearZero(roundedAlignedValue((shape.elevation ?? 0) + shift.y), ALIGN_EPSILON),
      };
    }
    if (axis === "x") {
      return { ...shape, x: cleanNearZero(roundedAlignedValue(shape.x + delta), ALIGN_EPSILON) };
    }
    if (axis === "z") {
      return { ...shape, z: cleanNearZero(roundedAlignedValue(shape.z + delta), ALIGN_EPSILON) };
    }
    return { ...shape, elevation: cleanNearZero(roundedAlignedValue((shape.elevation ?? 0) + delta), ALIGN_EPSILON) };
  });

  return { nextShapes, moved };
}
