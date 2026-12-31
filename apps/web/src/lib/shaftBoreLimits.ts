/** What shaftBore.ts allows and starts with, in a file of its own: the start page checks saved settings with it (workplaneSettings.ts) and needs nothing else of shaftBore.ts. */

export const MAX_BORE_CLEARANCE = 1;

export const MIN_BORE_TEETH = 4;
export const MAX_BORE_TEETH = 60;

/** Normalise the bore's rotation in degrees into (-180, 180]; missing or invalid is 0. */
export function normalizeBoreRotation(value: unknown): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return 0;
  let deg = ((value % 360) + 360) % 360;
  if (deg > 180) deg -= 360;
  deg = Math.round(deg * 10000) / 10000;
  if (deg === 0 || Object.is(deg, -0)) return 0;
  if (deg === -180) return 180;
  return deg;
}
