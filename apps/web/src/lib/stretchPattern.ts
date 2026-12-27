import type { ManifoldSolid } from "@/lib/editorMeshCore";

/** What fills the length a stretch adds (Discussions #2493, #2494). */
export type StretchFill = "cut" | "pattern" | "replace";

/**
 * How a stretch fills its length: the cut at the plane drawn out (as always), the pattern behind the plane repeated
 * (Discussion #2493), or, keeping the length, the stretch of body after the plane replaced by the cut drawn out, so a
 * texture there goes (Discussion #2494). `period` sets the pattern's spacing by hand; without it the spacing is found.
 */
export type StretchOptions = {
  fill?: StretchFill;
  period?: number;
  /**
   * A body with no pattern found has its cut drawn out instead of failing, as a plain part or a hole among patterned ones
   * in a group (Antigravity, round 1): whether any pattern was found at all is then asked of the whole stretch.
   */
  orCut?: boolean;
};

/** The shortest and longest spacing a repeating pattern is looked for at, in mm. */
export const PATTERN_PERIOD_MIN = 0.5;
export const PATTERN_PERIOD_MAX = 100;
/** The step the spacing is first looked for at, in mm, before it is found to a hundredth of that. */
const PATTERN_GRID = 0.1;
/** How many cuts a spacing is first tried with, spread over the stretch behind the plane it is compared across. */
const PATTERN_PROBES = 6;
/**
 * How far behind the plane the cuts a spacing is checked with reach, at least, in mm: past a gap between narrow ribs,
 * so a spacing that only lands in gaps is not taken for the pattern's (Antigravity, round 1).
 */
const PATTERN_CHECK_SPAN = 6;
/** The part of the cut's area that may differ where the pattern repeats, at most; a little more for curves made of facets. */
const PATTERN_MATCH = 0.02;
/**
 * The same while spacings are tried a tenth of a millimetre apart: a pattern whose spacing lies between two of them, as a
 * honeycomb's (cell plus wall times the root of 3), differs more there, and only the spacing found finer must match
 * within `PATTERN_MATCH` (Antigravity, round 4).
 */
const PATTERN_COARSE_MATCH = 0.08;
/** Where the pattern repeats, the difference falls to at most this part of the highest seen at shorter spacings. */
const PATTERN_DIP = 0.2;
/** Under this much difference anywhere, the body has no pattern along the normal to repeat (a plain wall). */
const PATTERN_PLAIN = 2e-4;

type Section = ReturnType<ManifoldSolid["slice"]>;

/**
 * The spacing at which the body repeats along +z behind `plane` (it lies in a frame turned so the stretch's normal is
 * +z), or null when it does not repeat there: the cuts of the body a spacing apart are compared by the area in one and
 * not the other, which tells a honeycomb's staggered rows apart (one row up, the cut has the same area, turned by half a
 * cell, and the pattern repeats only every second row). The spacings are tried from `PATTERN_PERIOD_MIN` up, each with a
 * few cuts across the stretch it is compared over, and the first where the difference dips to next to nothing after
 * rising is checked with a cut every tenth of a millimetre over at least `PATTERN_CHECK_SPAN`; the search stops there, so
 * whole multiples of the spacing are never taken for it and a large body is not cut more often than it must be.
 */
export function findPatternPeriod(turned: ManifoldSolid, plane: number, bottom: number): number | null {
  const sections = new Map<number, Section>();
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
    // The room behind the plane in grid steps: a spacing is compared across what is left behind it.
    const room = Math.floor((plane - bottom - 2e-3) / PATTERN_GRID);
    // At most half the room: the cuts then cover a whole spacing with nothing between them left unchecked, so one
    // notch in the middle of a plain body is not taken for a pattern between its two plain ends (Antigravity, round 3).
    const steps = Math.min(Math.floor(PATTERN_PERIOD_MAX / PATTERN_GRID), Math.floor(room / 2));
    const firstStep = Math.ceil(PATTERN_PERIOD_MIN / PATTERN_GRID);
    if (steps < firstStep) return null;
    // The cuts a spacing is compared at, in grid steps behind the plane: over the spacing itself, at least
    // `PATTERN_CHECK_SPAN` for the dense check, never further than the room behind the spacing.
    const reach = (step: number, span: number) => Math.max(1, Math.min(room - step, Math.max(step, Math.round(span / PATTERN_GRID))));
    const probes = (step: number) => {
      const over = reach(step, 0);
      return Array.from(new Set(Array.from({ length: PATTERN_PROBES }, (_, index) => Math.floor(index * over / PATTERN_PROBES))));
    };
    const dense = (step: number) => Array.from({ length: reach(step, PATTERN_CHECK_SPAN) }, (_, index) => index);
    const mismatchAt = (samples: readonly number[], other: (sample: number) => Section, exact = false) => {
      const total = samples.reduce((sum, sample) => sum + onGrid(sample).area(), 0);
      if (total <= 1e-9) return 1;
      // Each other cut taken once (Antigravity, round 2).
      const others = samples.map(other);
      // The areas first, cheaply: they differ by no more than the shapes do, so where they already differ too much the
      // shapes are not compared, and the areas' difference stands for theirs (Antigravity, round 1).
      const gap = samples.reduce((sum, sample, index) => sum + Math.abs(onGrid(sample).area() - others[index].area()), 0) / total;
      if (gap > PATTERN_COARSE_MATCH && !exact) return gap;
      return samples.reduce((sum, sample, index) => sum + differ(onGrid(sample), others[index]), 0) / total;
    };
    const onGridAt = (step: number) => (sample: number) => onGrid(sample + step);
    const matches = (value: number, highest: number) => highest >= PATTERN_PLAIN && value <= PATTERN_COARSE_MATCH && value <= highest * PATTERN_DIP;
    /**
     * The spacing near grid step `found`, to a thousandth, with the dense cuts `checked` it was found with, or null when
     * even there the cuts differ by more than `PATTERN_MATCH`.
     */
    const refine = (found: number, checked: readonly number[]): number | null => {
      // Then finer round it, with cuts taken where they are needed: the difference between sharp edges stays the same over
      // a little range of spacings, so the middle of the range where it is least is taken.
      // At most 120 cuts, spread over the stretch the dense check took, so a long spacing is not cut thousands of times.
      const stride = Math.ceil(checked.length / 120);
      const refining = checked.filter((_, index) => index % stride === 0);
      const differAt = (period: number) => {
        const far: Section[] = [];
        try {
          return mismatchAt(refining, (sample) => {
            const section = at(plane - 1e-3 - sample * PATTERN_GRID - period);
            far.push(section);
            return section;
          });
        } finally {
          far.forEach((section) => section.delete());
        }
      };
      const roomMm = (room - checked[checked.length - 1]) * PATTERN_GRID;
      // Coarse and then fine round the grid's spacing; the middle of the range where the difference is least.
      const scan = (centre: number, fine: number, count: number) => {
        const tried: Array<{ period: number; value: number }> = [];
        for (let index = -count; index <= count; index += 1) {
          const period = centre + index * fine;
          if (period < PATTERN_PERIOD_MIN || period > roomMm) continue;
          tried.push({ period, value: differAt(period) });
        }
        if (!tried.length) return { middle: centre, least: Number.POSITIVE_INFINITY };
        const least = Math.min(...tried.map((entry) => entry.value));
        const lowest = tried.findIndex((entry) => entry.value === least);
        let first = lowest;
        while (first > 0 && tried[first - 1].value <= least + 1e-9) first -= 1;
        let last = lowest;
        while (last + 1 < tried.length && tried[last + 1].value <= least + 1e-9) last += 1;
        return { middle: (tried[first].period + tried[last].period) / 2, least };
      };
      const rough = scan(found * PATTERN_GRID, PATTERN_GRID / 4, 6);
      const { middle, least } = scan(rough.middle, PATTERN_GRID / 20, 5);
      // The corners' spacing only where the cuts agree with it as well as with the middle, so a stray pair of heights
      // does not move a spacing the cuts found.
      const levelled = byLevels(turned, plane, refining[refining.length - 1] * PATTERN_GRID, middle);
      const levelledValue = levelled !== null && levelled >= PATTERN_PERIOD_MIN && levelled <= roomMm ? differAt(levelled) : Number.POSITIVE_INFINITY;
      const useLevelled = levelled !== null && levelledValue <= least + 1e-6;
      const best = useLevelled ? levelled : middle;
      const bestValue = useLevelled ? levelledValue : least;
      return bestValue <= PATTERN_MATCH ? Math.round(best * 1000) / 1000 : null;
    };
    let highest = 0;
    for (let step = 1; step <= steps; step += 1) {
      const value = mismatchAt(probes(step), onGridAt(step));
      if (step >= firstStep && matches(value, highest)) {
        // Down to the bottom of this dip with the same dense cuts all the way, so the values compare: a sharp-edged
        // pattern differs only where an edge lies between the cuts, and a few cuts may all miss it (Antigravity, round 1).
        const samples = dense(step);
        let bottomStep = step;
        let bottomValue = mismatchAt(samples, onGridAt(step));
        while (bottomStep + 1 <= steps && samples[samples.length - 1] + bottomStep + 1 <= room) {
          const next = mismatchAt(samples, onGridAt(bottomStep + 1));
          if (next >= bottomValue) break;
          bottomStep += 1;
          bottomValue = next;
        }
        // Measured with the same cuts at half the spacing, the difference must be far greater: a narrow rib shifted
        // into a plain gap differs over only a few of many cuts, at any spacing that is not the pattern's (Antigravity, round 2).
        // Compared shape by shape: the areas' difference is only a lower bound, too low where staggered rows have
        // nearly the same area half a spacing on (Antigravity, round 3).
        const baseline = mismatchAt(samples, onGridAt(Math.max(1, Math.floor(bottomStep / 2))), true);
        if (matches(bottomValue, highest) && baseline >= PATTERN_PLAIN && bottomValue <= baseline * PATTERN_DIP) {
          // A dip that does not hold when found finer is passed over, and the search goes on (Antigravity, round 4).
          const period = refine(bottomStep, samples);
          if (period !== null) return period;
        }
        step = bottomStep;
        // Past the rising side of a dip that did not hold, so it is not checked again a step further on each time
        // (Antigravity, round 5).
        let previous = mismatchAt(probes(step), onGridAt(step));
        while (step < steps) {
          const next = mismatchAt(probes(step + 1), onGridAt(step + 1));
          // Only while it truly rises: on a flat stretch where the few cuts all miss narrow ribs, the next spacing may
          // be the pattern's (Antigravity, round 6).
          if (next <= previous || !matches(next, highest)) break;
          previous = next;
          step += 1;
        }
      }
      highest = Math.max(highest, value);
    }
    return null;
  } finally {
    sections.forEach((section) => section.delete());
  }
}

/**
 * The spacing near `guess` at which the heights of the body's corners behind the plane repeat, or null when too few do:
 * a pattern's edges lie exactly a spacing apart, where cuts a tenth of a millimetre apart only tell it to within that
 * (Antigravity, round 1). Each height over `span` behind the plane is set against the heights near it a spacing on, and
 * the spacing most of them agree on to a few thousandths is taken; a smooth curve's many heights spread and agree on none.
 */
function byLevels(turned: ManifoldSolid, plane: number, span: number, guess: number): number | null {
  // Over a whole spacing at least, so each edge of the pattern is among the heights set against those a spacing on
  // (Antigravity, round 6: ribs 12 mm apart, cut over 11.4 mm, showed only one edge).
  span = Math.max(span, guess + 0.15);
  const mesh = turned.getMesh();
  const reach = 0.15;
  let levels: number[];
  try {
    const seen = new Set<number>();
    const { vertProperties, numProp } = mesh;
    const lowest = plane - span - guess - reach;
    for (let index = 2; index < vertProperties.length; index += numProp) {
      const z = vertProperties[index];
      if (z >= lowest && z <= plane) seen.add(Math.round(z * 1e4) / 1e4);
    }
    levels = [...seen].sort((a, b) => a - b);
  } finally {
    (mesh as { delete?: () => void }).delete?.();
  }
  // A tilted or rounded body has heights everywhere and no edges to go by (Antigravity, round 2).
  if (levels.length > 2_000) return null;
  const candidates: number[] = [];
  let from = 0;
  for (const level of levels) {
    if (level < plane - span) continue;
    const wanted = level - guess;
    while (from < levels.length && levels[from] < wanted - reach) from += 1;
    for (let other = from; other < levels.length && levels[other] <= wanted + reach; other += 1) candidates.push(level - levels[other]);
    if (candidates.length > 50_000) return null;
  }
  if (candidates.length < 2) return null;
  candidates.sort((a, b) => a - b);
  // The densest stretch 0.004 wide: the spacing the most edges agree on.
  const width = 0.004;
  let bestStart = 0;
  let bestCount = 0;
  let end = 0;
  for (let start = 0; start < candidates.length; start += 1) {
    while (end < candidates.length && candidates[end] <= candidates[start] + width) end += 1;
    if (end - start > bestCount) {
      bestCount = end - start;
      bestStart = start;
    }
  }
  if (bestCount < 2) return null;
  const agreed = candidates.slice(bestStart, bestStart + bestCount);
  return agreed.reduce((sum, value) => sum + value, 0) / agreed.length;
}

/**
 * How many copies of a pattern `period` mm long fill `length`, and how much each is stretched along the normal to fill
 * it exactly (Discussion #2493): as many as come nearest, at least one, so a cell is never more than half a cell out.
 */
export function patternCopies(length: number, period: number) {
  const copies = Math.max(1, Math.round(length / period));
  return { copies, scale: length / (copies * period) };
}
