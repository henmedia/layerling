import type { ManifoldSolid } from "@/lib/editorMeshCore";

/** What fills the length a stretch adds (Discussions #2493, #2494). */
export type StretchFill = "cut" | "pattern" | "replace";

/**
 * How a stretch fills its length: the cut at the plane drawn out (as always), the pattern behind the plane repeated
 * (Discussion #2493), or, keeping the length, the stretch of body after the plane replaced by the cut drawn out, so a
 * texture there goes (Discussion #2494). `period` sets the pattern's spacing by hand; without it the spacing is found.
 */
export type StretchOptions = { fill?: StretchFill; period?: number };

/** The shortest and longest spacing a repeating pattern is looked for at, in mm. */
export const PATTERN_PERIOD_MIN = 0.5;
export const PATTERN_PERIOD_MAX = 100;
/** The step the spacing is first looked for at, in mm, before it is found to a hundredth of that. */
const PATTERN_GRID = 0.2;
/** Where the cuts compared lie behind the plane, in grid steps: a few, unevenly spaced, so no one place decides. */
const PATTERN_SAMPLES = [0, 3, 8, 14];
/** The part of the cut's area that may differ where the pattern repeats; a little more for curves made of facets. */
const PATTERN_MATCH = 0.02;
/** Under this much difference anywhere, the body has no pattern along the normal to repeat (a plain wall). */
const PATTERN_PLAIN = 0.002;

type Section = ReturnType<ManifoldSolid["slice"]>;

/**
 * The spacing at which the body repeats along +z behind `plane` (it lies in a frame turned so the stretch's normal is
 * +z), or null when it does not repeat there: the cuts of the body a spacing apart are compared by the area in one and
 * not the other, which tells a honeycomb's staggered rows apart (one row up, the cut has the same area, turned by half a
 * cell, and the pattern repeats only every second row). Looked for between `PATTERN_PERIOD_MIN` and the room behind
 * the plane, the shortest spacing that matches wins, so whole multiples of it are never taken for it.
 */
export function findPatternPeriod(turned: ManifoldSolid, plane: number, bottom: number): number | null {
  const sections = new Map<number, Section>();
  const extra: Section[] = [];
  const at = (z: number) => turned.slice(z);
  const onGrid = (step: number) => {
    let section = sections.get(step);
    if (!section) {
      section = at(plane - 1e-3 - step * PATTERN_GRID);
      sections.set(step, section);
    }
    return section;
  };
  const differ = (a: Section, b: Section) => {
    const one = a.subtract(b);
    const other = b.subtract(a);
    try {
      return one.area() + other.area();
    } finally {
      one.delete();
      other.delete();
    }
  };
  try {
    const lastSample = PATTERN_SAMPLES[PATTERN_SAMPLES.length - 1];
    const room = plane - bottom - 2e-3 - lastSample * PATTERN_GRID;
    const steps = Math.floor(Math.min(PATTERN_PERIOD_MAX, room) / PATTERN_GRID);
    const firstStep = Math.ceil(PATTERN_PERIOD_MIN / PATTERN_GRID);
    if (steps < firstStep) return null;
    const total = PATTERN_SAMPLES.reduce((sum, sample) => sum + onGrid(sample).area(), 0);
    if (total <= 1e-9) return null;
    const areaOf = (step: number) => onGrid(step).area();
    // The areas first, cheaply: where they differ, the shapes do as well, and those spacings are not compared further.
    const areaGap = (step: number) => PATTERN_SAMPLES.reduce((sum, sample) => sum + Math.abs(areaOf(sample) - areaOf(sample + step)), 0) / total;
    const mismatch: number[] = [];
    for (let step = 1; step <= steps; step += 1) {
      mismatch[step] = areaGap(step) > PATTERN_MATCH
        ? 1
        : PATTERN_SAMPLES.reduce((sum, sample) => sum + differ(onGrid(sample), onGrid(sample + step)), 0) / total;
    }
    let highest = 0;
    let found = -1;
    for (let step = 1; step <= steps; step += 1) {
      const value = mismatch[step];
      if (step >= firstStep && highest >= PATTERN_PLAIN * 5 && value <= PATTERN_MATCH && value <= highest * 0.2) {
        // Down to the bottom of this dip: the grid seldom lands on the spacing itself.
        found = step;
        while (found + 1 <= steps && mismatch[found + 1] < mismatch[found]) found += 1;
        break;
      }
      highest = Math.max(highest, value);
    }
    if (found < 0) return null;
    // Then to a hundredth of the grid round it, with cuts taken where they are needed.
    const differAt = (period: number) => PATTERN_SAMPLES.reduce((sum, sample) => {
      const near = onGrid(sample);
      const far = at(plane - 1e-3 - sample * PATTERN_GRID - period);
      extra.push(far);
      return sum + differ(near, far);
    }, 0) / total;
    let best = found * PATTERN_GRID;
    let bestValue = mismatch[found];
    for (let tenth = -10; tenth <= 10; tenth += 1) {
      const period = (found + tenth / 10) * PATTERN_GRID;
      if (tenth === 0 || period < PATTERN_PERIOD_MIN || period > room) continue;
      const value = differAt(period);
      if (value < bestValue) {
        best = period;
        bestValue = value;
      }
    }
    const coarse = best;
    for (let hundredth = -10; hundredth <= 10; hundredth += 1) {
      const period = coarse + hundredth * PATTERN_GRID / 100;
      if (hundredth === 0 || period < PATTERN_PERIOD_MIN || period > room) continue;
      const value = differAt(period);
      if (value < bestValue) {
        best = period;
        bestValue = value;
      }
    }
    return bestValue <= PATTERN_MATCH ? Math.round(best * 1000) / 1000 : null;
  } finally {
    sections.forEach((section) => section.delete());
    extra.forEach((section) => section.delete());
  }
}

/**
 * How many copies of a pattern `period` mm long fill `length`, and how much each is stretched along the normal to fill
 * it exactly (Discussion #2493): as many as come nearest, at least one, so a cell is never more than half a cell out.
 */
export function patternCopies(length: number, period: number) {
  const copies = Math.max(1, Math.round(length / period));
  return { copies, scale: length / (copies * period) };
}
