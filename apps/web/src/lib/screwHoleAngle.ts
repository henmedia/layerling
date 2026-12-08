/*
 * The cone angle of a countersink and how deep its cone is: plain numbers, apart from screwHoleGeometry.ts, so that the
 * screw sizes can be read without three.js (the start page loads them through the shapes' settings).
 */

export const DEFAULT_SCREW_HOLE_ANGLE = 90;
export const MIN_SCREW_HOLE_ANGLE = 30;
export const MAX_SCREW_HOLE_ANGLE = 150;

export function normalizeScrewHoleAngle(value: number | undefined) {
  return Math.min(MAX_SCREW_HOLE_ANGLE, Math.max(MIN_SCREW_HOLE_ANGLE, Number.isFinite(value) ? (value as number) : DEFAULT_SCREW_HOLE_ANGLE));
}

/** Depth of the cone that opens from the shaft to the head diameter at this angle. */
export function countersinkDepth(headWidth: number, shaft: number, angle: number) {
  return Math.max(0, (headWidth - shaft) / 2 / Math.tan((normalizeScrewHoleAngle(angle) * Math.PI) / 360));
}
