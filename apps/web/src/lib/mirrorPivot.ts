import { madeToKeep } from "@/lib/manifoldHandle";
import * as THREE from "three";
import { alignNaturalCenter } from "@/lib/alignCenter";
import { ALIGN_EPSILON } from "@/lib/alignMiddleOnSide";
import { roundedAlignedValue } from "@/lib/alignRounding";
import { alignBounds } from "@/lib/alignSize";
import { rotationFromQuaternion } from "@/lib/editorBooleans";
import { boundsForShapes } from "@/lib/editorMeshCore";
import { quaternionForShape, withReadableAngles } from "@/lib/geometryRotation";
import { mirrorHidesReferenceImage } from "@/lib/referenceImage";
import { bodyLocked } from "@/lib/shapeLock";
import { cleanNearZero } from "@/lib/workplaneShapes";
import type { AlignAxis, WorkplaneShape } from "@/types/layerling";

/**
 * Mirror across the middle of a reference part (Discussion #2660).
 * When a reference part is chosen (or locked) in a multi-part selection, it stays in place
 * and is not mirrored; the other selected parts are mirrored across the plane through its
 * middle (alignNaturalCenter when present, otherwise the middle of its box).
 * Without a reference (or with only one part selected), the whole selection mirrors across
 * its own bounding-box middle, as before.
 */

export function effectiveMirrorAnchorId(selection: WorkplaneShape[], requestedAnchorId: string | null): string | null {
  const visible = selection.filter((shape) => !shape.hidden);
  if (visible.length < 2) return null;
  return visible.find((shape) => shape.locked)?.id
    ?? (requestedAnchorId && visible.some((shape) => shape.id === requestedAnchorId) ? requestedAnchorId : null);
}

export function mirrorPivotCoordinate(
  selectedShapes: WorkplaneShape[],
  axis: AlignAxis,
  anchorId: string | null = null,
): number {
  const visible = selectedShapes.filter((shape) => !shape.hidden);
  if (visible.length === 0) return 0;
  const anchor = anchorId ? visible.find((shape) => shape.id === anchorId) ?? null : null;
  if (anchor) {
    const natural = alignNaturalCenter(anchor);
    if (natural) return natural[axis];
    const bounds = alignBounds(anchor, null);
    return axis === "x"
      ? (bounds.minX + bounds.maxX) / 2
      : axis === "z"
        ? (bounds.minZ + bounds.maxZ) / 2
        : (bounds.minY + bounds.maxY) / 2;
  }
  const selectionBounds = madeToKeep(() => boundsForShapes(visible));
  return axis === "x"
    ? (selectionBounds.minX + selectionBounds.maxX) / 2
    : axis === "z"
      ? (selectionBounds.minZ + selectionBounds.maxZ) / 2
      : (selectionBounds.minY + selectionBounds.maxY) / 2;
}

function mirrorFlagPatch(shape: WorkplaneShape, axis: AlignAxis) {
  if (axis === "x") {
    return { mirrorX: !shape.mirrorX };
  }
  if (axis === "z") {
    return { mirrorZ: !shape.mirrorZ };
  }
  return { mirrorY: !shape.mirrorY };
}

function reflectionMatrixForAxis(axis: AlignAxis) {
  return new THREE.Matrix4().makeScale(axis === "x" ? -1 : 1, axis === "y" ? -1 : 1, axis === "z" ? -1 : 1);
}

export function mirroredShapePatch(shape: WorkplaneShape, axis: AlignAxis, pivot: number): Partial<WorkplaneShape> {
  const centerY = (shape.elevation ?? 0) + shape.height / 2;
  const nextCenter = axis === "x" ? 2 * pivot - shape.x : axis === "z" ? 2 * pivot - shape.z : 2 * pivot - centerY;
  const worldReflection = reflectionMatrixForAxis(axis);
  const localReflection = reflectionMatrixForAxis(axis);
  const currentRotation = new THREE.Matrix4().makeRotationFromQuaternion(quaternionForShape(shape));
  const nextRotationMatrix = worldReflection.multiply(currentRotation).multiply(localReflection);
  const nextQuaternion = new THREE.Quaternion().setFromRotationMatrix(nextRotationMatrix);
  const rotationPatch = rotationFromQuaternion(nextQuaternion);
  const positionPatch =
    axis === "x"
      ? { x: cleanNearZero(roundedAlignedValue(nextCenter), ALIGN_EPSILON) }
      : axis === "z"
        ? { z: cleanNearZero(roundedAlignedValue(nextCenter), ALIGN_EPSILON) }
        : { elevation: cleanNearZero(roundedAlignedValue(nextCenter - shape.height / 2), ALIGN_EPSILON) };

  return withReadableAngles({
    ...shape,
    ...positionPatch,
    ...rotationPatch,
    ...mirrorFlagPatch(shape, axis),
  });
}

export function mirroredShapesForSelection(
  shapes: WorkplaneShape[],
  selectedIds: string[],
  selectedShapes: WorkplaneShape[],
  axis: AlignAxis,
  anchorId: string | null = null,
): { nextShapes: WorkplaneShape[]; moved: number } {
  const visible = selectedShapes.filter((shape) => !shape.hidden);
  if (visible.length === 0) {
    return { nextShapes: shapes, moved: 0 };
  }

  const selected = new Set(selectedIds);
  const effectiveAnchor = anchorId && visible.length >= 2 && selected.has(anchorId) && visible.some((shape) => shape.id === anchorId) ? anchorId : null;
  const pivot = mirrorPivotCoordinate(visible, axis, effectiveAnchor);
  let moved = 0;
  const nextShapes = shapes.map((shape) => {
    // A reference image keeps its picture facing up (or out of its face): not mirrored across that axis.
    if (!selected.has(shape.id) || shape.hidden || shape.id === effectiveAnchor || bodyLocked(shape) || mirrorHidesReferenceImage(shape, axis)) {
      return shape;
    }
    moved += 1;
    return {
      ...shape,
      ...mirroredShapePatch(shape, axis, pivot),
    };
  });

  return { nextShapes, moved };
}
