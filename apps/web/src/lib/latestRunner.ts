/**
 * Runs `run` for the newest wanted value, one round at a time, and never throws a round away because a newer value
 * arrived: the next round starts with the newest one, those in between are skipped. A delay that every new value
 * restarts (a debounce) cannot do this - a value that changes faster than the delay keeps it from running at all,
 * and the result only shows when the changes stop (#516: the filled cut face of the section view lagged behind the
 * plane for as long as it was moved).
 */
export type LatestRunner<T> = {
  /** Asks for a round with `value`; the newest request wins. */
  request: (value: T) => void;
  /** Forgets what is wanted: no round starts any more, and a round in flight can see that through `wanted()`. */
  clear: () => void;
  /** What is wanted now, or null - for a round in flight to check that its result is still wanted. */
  wanted: () => T | null;
  /**
   * For what has to have the result: null when the last round was for `value`, else asks for one and resolves once it is
   * over, whatever came of it - or once it is pointless to wait, because something newer is wanted or nothing any more.
   */
  settle: (value: T) => Promise<void> | null;
};

export function createLatestRunner<T>(
  run: (value: T) => Promise<void>,
  same: (a: T, b: T) => boolean,
  /** Starts `fn` later and returns what cancels it; a timeout of 0 by default. */
  schedule: (fn: () => void) => () => void = (fn) => {
    const id = setTimeout(fn, 0);
    return () => clearTimeout(id);
  },
): LatestRunner<T> {
  let wanted: T | null = null;
  let busy = false;
  /** What the round under way is for, and whether it is for nobody any more: something else was wanted meanwhile, or nothing. */
  let running: T | null = null;
  let overtaken = false;
  let cancelStart: (() => void) | null = null;
  /** What the last round was for, while nothing else has been wanted since: what else is wanted may undo what it left. */
  let settled: T | null = null;
  let waiting: { value: T; resolve: () => void }[] = [];

  const letGo = (over: (value: T) => boolean) => {
    const free = waiting.filter(({ value }) => over(value));
    waiting = waiting.filter(({ value }) => !over(value));
    free.forEach(({ resolve }) => resolve());
  };

  const planStart = () => {
    if (cancelStart !== null || busy || wanted === null) return;
    cancelStart = schedule(() => {
      cancelStart = null;
      void start();
    });
  };

  const start = async () => {
    if (busy || wanted === null) return;
    const mine = wanted;
    running = mine;
    overtaken = false;
    busy = true;
    try {
      await run(mine);
    } catch {
      // A failed round is not retried by itself; the next request starts a new one.
    } finally {
      busy = false;
      running = null;
      if (overtaken) {
        // Also where the same value is wanted again by now: this round may have given up before.
        planStart();
      } else {
        settled = mine;
        letGo(() => true);
      }
    }
  };

  const request = (value: T) => {
    wanted = value;
    settled = null;
    if (running !== null && !same(running, value)) overtaken = true;
    letGo((other) => !same(other, value));
    planStart();
  };

  return {
    request,
    clear() {
      wanted = null;
      settled = null;
      overtaken = true;
      letGo(() => true);
      if (cancelStart !== null) {
        cancelStart();
        cancelStart = null;
      }
    },
    wanted: () => wanted,
    settle(value) {
      if (settled !== null && same(settled, value)) return null;
      request(value);
      return new Promise((resolve) => waiting.push({ value, resolve }));
    },
  };
}
