export type KeyboardDrawPoint = { x: number; z: number };

const ROUND_SCALE = 1_000_000;

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

function roundCoord(value: number) {
  const rounded = Math.round(value * ROUND_SCALE) / ROUND_SCALE;
  return Object.is(rounded, -0) ? 0 : rounded;
}

/**
 * Returns the origin of the in-progress drawing segment when a drawing tool has
 * a pending next point (line, polyline, curve, arc, or measurement), or null
 * when no drawing is in progress or another interaction holds the pointer/keys.
 */
export function drawingOriginForKeyboard(args: {
  tool: string;
  activePoint: KeyboardDrawPoint | null;
  arcPicks: readonly KeyboardDrawPoint[];
  pendingMeasurementStart: KeyboardDrawPoint | null;
  hasPointerAction: boolean;
  hasTypedLine: boolean;
  hasCruisePrimitive: boolean;
}): KeyboardDrawPoint | null {
  if (args.hasPointerAction || args.hasTypedLine || args.hasCruisePrimitive) return null;
  if ((args.tool === "line" || args.tool === "bezier" || args.tool === "smooth") && args.activePoint) {
    return { x: args.activePoint.x, z: args.activePoint.z };
  }
  if (args.tool === "arc" && args.arcPicks.length > 0) {
    const last = args.arcPicks[args.arcPicks.length - 1];
    return { x: last.x, z: last.z };
  }
  if (args.tool === "measure" && args.pendingMeasurementStart) {
    return { x: args.pendingMeasurementStart.x, z: args.pendingMeasurementStart.z };
  }
  return null;
}

/**
 * Moves the keyboard drawing cursor by one arrow-key step, starting from the
 * current cursor (or the drawing origin when no cursor is visible yet), and
 * keeps it within the sketch plate reach.
 */
export function stepDrawingCursor(
  current: KeyboardDrawPoint | null,
  origin: KeyboardDrawPoint,
  key: string,
  step: number,
  halfWidth: number,
  halfDepth: number,
): KeyboardDrawPoint | null {
  const dx = key === "ArrowLeft" ? -step : key === "ArrowRight" ? step : 0;
  const dz = key === "ArrowUp" ? -step : key === "ArrowDown" ? step : 0;
  if (dx === 0 && dz === 0) return null;
  const from = current ?? origin;
  return {
    x: roundCoord(clamp(from.x + dx, -halfWidth, halfWidth)),
    z: roundCoord(clamp(from.z + dz, -halfDepth, halfDepth)),
  };
}

/**
 * True when the keyboard drawing cursor is away from the current origin so
 * pressing Enter places a real next point rather than a zero-length duplicate.
 */
export function canPlaceKeyboardCursor(cursor: KeyboardDrawPoint | null, origin: KeyboardDrawPoint | null): cursor is KeyboardDrawPoint {
  if (!cursor || !origin) return false;
  return Math.hypot(cursor.x - origin.x, cursor.z - origin.z) > 1e-6;
}
