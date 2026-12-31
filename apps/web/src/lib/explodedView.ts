/**
 * The exploded view of the presentation (Discussion #3129): how far the parts are pulled apart and which way. Only the
 * picture knows of it. It is not kept: every presentation starts with the parts together. Beside React, as the
 * presentation's background: the view and the slider follow it by themselves, and a drag does not draw the whole editor
 * again for every step.
 */
export const EXPLODED_DIRECTIONS = ["all", "x", "y", "z"] as const;
/** Away from the middle, or along one axis as the editor names them: z is up. */
export type ExplodedDirection = (typeof EXPLODED_DIRECTIONS)[number];

/** At 100 % every part is just clear of the others. */
export const EXPLODED_MOST = 200;

export type ExplodedView = {
  percent: number;
  direction: ExplodedDirection;
  /** The parts were asked to go apart and none of them moves this way. */
  still: boolean;
};

/** Upwards from the lowest part is how most things are put together. */
export const TOGETHER: ExplodedView = Object.freeze({ percent: 0, direction: "z", still: false });

let current = TOGETHER;
const listeners = new Set<() => void>();

export function getExplodedView(): ExplodedView {
  return current;
}

export function setExplodedView(patch: Partial<ExplodedView>) {
  const next = { ...current, ...patch };
  next.percent = Number.isFinite(next.percent) ? Math.min(EXPLODED_MOST, Math.max(0, next.percent)) : current.percent;
  if (next.percent === 0) next.still = false;
  if (next.percent === current.percent && next.direction === current.direction && next.still === current.still) return;
  current = next;
  listeners.forEach((listener) => listener());
}

export function subscribeToExplodedView(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
