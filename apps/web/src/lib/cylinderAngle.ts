import type { WorkplaneShape } from "@/types/layerling";

/**
 * A cylinder can run only part of the way round, as the sector does: from twelve o'clock clockwise seen from above.
 * At 360 degrees it is the whole cylinder it always was.
 */
export const MIN_CYLINDER_ANGLE = 1;
export const MAX_CYLINDER_ANGLE = 360;

export function normalizeCylinderAngle(value?: number) {
  const angle = typeof value === "number" && Number.isFinite(value) ? value : MAX_CYLINDER_ANGLE;
  return Math.min(MAX_CYLINDER_ANGLE, Math.max(MIN_CYLINDER_ANGLE, angle));
}

/** The angle a cylinder is cut to, or undefined while it is whole. */
export function shapeCylinderSlice(shape: Pick<WorkplaneShape, "kind" | "cylinderAngle">) {
  if (shape.kind !== "cylinder") return undefined;
  const angle = normalizeCylinderAngle(shape.cylinderAngle);
  return angle < MAX_CYLINDER_ANGLE ? angle : undefined;
}
