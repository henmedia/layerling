import * as THREE from "three";
import { hiddenCompanions } from "@/lib/hiddenSelection";
import { quaternionForShape, rotatedGeometryShapePatch, rotationPatchFromQuaternion } from "@/lib/geometryRotation";
import { cleanNearZero } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";
import { shapeCenter } from "./ViewportOverlays";
import { MAX_ELEVATION, MIN_ELEVATION, type TransformDragItem, type TransformDragState } from "./viewportResize";
import { clamp } from "./viewportShapeObjects";

/**
 * What a drag of an arrow or a typed turn makes of the bodies: `items` are the visible ones the handles stand on,
 * `companions` the hidden ones of the selection, which go along but have no say in it.
 */
type Moving = Pick<TransformDragState, "items" | "companions">;
type Change = { id: string; patch: Partial<WorkplaneShape> };

export function transformDragItem(entry: WorkplaneShape): TransformDragItem {
  return { id: entry.id, startShape: { ...entry }, startCenter: shapeCenter(entry), startQuaternion: quaternionForShape(entry) };
}

/** As if they were seen: a size is worked out with the frame of the body, and a hidden one has none. */
export function companionItems(shapes: readonly WorkplaneShape[], selectedIds: readonly string[]): TransformDragItem[] {
  return hiddenCompanions(shapes, selectedIds).map((shape) => transformDragItem({ ...shape, hidden: false }));
}

/** Every body a drag moves, hidden ones last. */
export function movingItems(transform: Moving): TransformDragItem[] {
  return [...transform.items, ...(transform.companions ?? [])];
}

/** The lift arrow. `clamped`: a visible body stopped at the limit of the heights. */
export function liftedPatches(transform: Moving, axis: THREE.Vector3, delta: number) {
  let clamped = false;
  const changes = movingItems(transform).map((item, index) => {
    const nextCenter = item.startCenter.clone().addScaledVector(axis, delta);
    const rawElevation = nextCenter.y - item.startShape.height / 2;
    const clampedElevation = clamp(rawElevation, MIN_ELEVATION, MAX_ELEVATION);
    if (index < transform.items.length && Math.abs(clampedElevation - rawElevation) > 1e-6) clamped = true;
    return {
      id: item.id,
      patch: {
        x: cleanNearZero(nextCenter.x, 0.0005),
        z: cleanNearZero(nextCenter.z, 0.0005),
        elevation: cleanNearZero(clampedElevation, 0.0005),
      },
    };
  });
  return { changes, clamped };
}

/** The arrows that slide sideways. On a flat workplane the height is not touched, so it does not pick up a rounding rest. */
export function slidPatches(transform: Moving, axis: THREE.Vector3, delta: number) {
  const rises = Math.abs(axis.y) > 1e-9;
  return movingItems(transform).map((item) => {
    const nextCenter = item.startCenter.clone().addScaledVector(axis, delta);
    const place: { x: number; z: number; elevation?: number } = { x: cleanNearZero(nextCenter.x, 0.0005), z: cleanNearZero(nextCenter.z, 0.0005) };
    if (rises) place.elevation = cleanNearZero(clamp(nextCenter.y - item.startShape.height / 2, MIN_ELEVATION, MAX_ELEVATION), 0.0005);
    return { id: item.id, patch: place };
  });
}

/** The turn arrows and the wheel. A lone visible body turns in place, and the hidden ones go round its middle. */
export function turnedPatches(
  transform: Moving & Pick<TransformDragState, "customPivot">,
  rotationDelta: THREE.Quaternion,
  pivot: THREE.Vector3,
): Change[] {
  const together = Boolean(transform.customPivot) || transform.items.length > 1;
  const middle = together ? pivot : transform.items[0]?.startCenter ?? pivot;
  const pinLonePivot = Boolean(transform.customPivot) && transform.items.length === 1;
  return movingItems(transform).map((item, index) => {
    const patch: Partial<WorkplaneShape> = rotationPatchFromQuaternion(rotationDelta.clone().multiply(item.startQuaternion));
    if (together || index >= transform.items.length) {
      // For a lone body turning about a chosen pivot, orbit its centre by the stored rotation so Euler rounding never drifts the pivot.
      const centerDelta = pinLonePivot && index === 0
        ? quaternionForShape(patch as Pick<WorkplaneShape, "rotation" | "rotationX" | "rotationZ">).multiply(item.startQuaternion.clone().invert())
        : rotationDelta;
      const nextCenter = middle.clone().add(item.startCenter.clone().sub(middle).applyQuaternion(centerDelta));
      const elevation = nextCenter.y - item.startShape.height / 2;
      patch.x = nextCenter.x;
      patch.z = nextCenter.z;
      // Around a chosen pivot the point is precision: snapping the centre to the grid would pull the pipe end off the
      // axis it was set on. A group turns rigidly (#763): no grid snap and no workplane limit on the centres, or the
      // bodies near the edge stop while the rest keep going.
      patch.elevation = transform.customPivot ? elevation : clamp(elevation, MIN_ELEVATION, MAX_ELEVATION);
    }
    return { id: item.id, patch };
  });
}

/**
 * The hidden bodies at a typed turn of `turned`, the visible ones: the same turn about the same point. `centre` is the
 * pivot or the middle of several; without one a lone body turns in place, and they go round its middle.
 */
export function typedTurnCompanions(
  shapes: readonly WorkplaneShape[],
  selectedIds: readonly string[],
  turned: readonly string[],
  delta: THREE.Quaternion,
  centre: THREE.Vector3 | null,
): Change[] {
  const lone = turned.length === 1 ? shapes.find((shape) => shape.id === turned[0]) : undefined;
  const about = centre ?? (lone ? shapeCenter(lone) : null);
  if (!about) return [];
  return hiddenCompanions(shapes, selectedIds).map((shape) => ({ id: shape.id, patch: rotatedGeometryShapePatch(shape, delta, about) }));
}
