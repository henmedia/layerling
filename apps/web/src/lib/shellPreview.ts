/**
 * The Hollow panel's preview (Discussion #1811): the body is shown hollowed while the panel is open, and follows the
 * wall, the open sides and the rest a moment after they change.
 *
 * The CAD worker hollows one body after another and cannot be called off, so the panel keeps at most one hollowing at
 * work. What is asked for meanwhile waits, and only the newest of it is ever built - the same idea as the edge tool's
 * queue (lib/cadPreviewQueue.ts), here for whole jobs that prepare a body and then hollow it. Apply asks through the
 * same runner: settings the preview has built already are laid in at once, and a hollowing still at work for them is
 * waited for instead of started a second time.
 *
 * On the grid (lib/meshHollow.ts) a hollowing can be called off, and for a large body that takes over a minute: each job
 * gets a signal that says nobody waits for it any more. What the kernel makes meanwhile still counts.
 */

import { hollowCalledOff } from "@/lib/hollowCallOff";
import { normalizeShellGridMagnet } from "@/lib/shellGridLimits";

/** The settings of the Hollow panel that decide what the hollowed body looks like. */
export type ShellPreviewSettings = {
  thickness: number;
  openings: unknown;
  edges: string;
  /** The wall grown outward instead of inward (Discussion #2753). */
  outward?: boolean;
  /** With `outward`: the room between the body and the wall (Discussion #3125). */
  clearance?: number;
  stack?: number;
  stackFoot?: unknown;
  gridCells?: number;
  gridFit?: boolean;
  gridMagnets?: boolean;
  /** The magnet of the floor's holes (Discussion #2987); missing for a 6 x 2. */
  gridMagnet?: unknown;
  gridScrews?: boolean;
  gridColumns?: number;
  gridRows?: number;
  dividers?: unknown;
  shelf?: number;
  shelfHeight?: number;
  shelfSlope?: boolean;
  shelfCount?: number;
  shelfSpacing?: number;
  /** A floor of its own (#2466); null or left out for one as thick as the wall. */
  floor?: number | null;
  /** Voronoi cells cut through the wall (Discussion #1880); null or left out for a closed wall. */
  openWall?: unknown;
};

/**
 * One text for a body (its fingerprint) hollowed with these settings: the same text means the same result. What the
 * panel only shows about itself (busy, an error) is not part of it.
 */
export function shellPreviewKey(fingerprint: string, settings: ShellPreviewSettings): string {
  return JSON.stringify([
    fingerprint,
    settings.thickness,
    settings.openings,
    settings.edges,
    settings.outward === true,
    settings.clearance ?? 0,
    settings.stack ?? 0,
    settings.stackFoot ?? null,
    settings.gridCells ?? 0,
    settings.gridFit === true,
    settings.gridMagnets === true,
    settings.gridMagnets === true ? normalizeShellGridMagnet(settings.gridMagnet) ?? null : null,
    settings.gridScrews === true,
    settings.gridColumns ?? 0,
    settings.gridRows ?? 0,
    settings.dividers ?? null,
    settings.shelf ?? 0,
    settings.shelfHeight ?? null,
    settings.shelfSlope === true,
    settings.shelfCount ?? 1,
    settings.shelfSpacing ?? null,
    settings.openWall ?? null,
    settings.floor ?? null,
  ]);
}

/** The same for all settings that share one hollowed body: the cells of an open wall are cut into it afterwards. */
export function shellPreviewGroup(fingerprint: string, settings: ShellPreviewSettings): string {
  return shellPreviewKey(fingerprint, { ...settings, openWall: null });
}

export type LatestJobRunner<T> = {
  /** Whether a job is at work right now. */
  readonly working: boolean;
  /**
   * The result for `key`: the one built last if it was built for this key, the job at work if it builds this key, or a
   * new job - started at once, or when the job at work has come back. A request that a newer one overtakes while it
   * waits gives null. A job that failed fails again for the same key without being run again, unless `retryFailed`; one
   * that was called off, or whose body changed meanwhile, is run again. The job at work is called off for a new one of
   * another `group` (the key, unless given): jobs of one group share what takes long.
   */
  request: (key: string, make: (signal: AbortSignal) => Promise<T>, options?: { retryFailed?: boolean; group?: string }) => Promise<T | null>;
  /**
   * Lets the job at work for `group` go on whatever comes after it, `reset` too; its result, when it builds `key`, else null.
   */
  hold: (key: string, group?: string) => Promise<T> | null;
  /** Drops what waits and comes back when the job at work has come back, however it ended. */
  settled: () => Promise<void>;
  /** Forgets the last result and what waits; a job still at work is called off, and its result is not kept. */
  reset: () => void;
};

export function createLatestJobRunner<T>(): LatestJobRunner<T> {
  let generation = 0;
  let running: { key: string; group: string; promise: Promise<T>; abort: AbortController; held: boolean } | null = null;
  let last: { key: string; ok: true; value: T } | { key: string; ok: false; error: unknown } | null = null;
  let waiting: { start: () => void; drop: () => void } | null = null;

  const dropWaiting = () => {
    const dropped = waiting;
    waiting = null;
    dropped?.drop();
  };

  const callOff = () => {
    if (running && !running.held) running.abort.abort();
  };

  const start = (key: string, group: string, make: (signal: AbortSignal) => Promise<T>): Promise<T> => {
    const startedIn = generation;
    const abort = new AbortController();
    let promise: Promise<T>;
    try {
      promise = make(abort.signal);
    } catch (error) {
      promise = Promise.reject(error);
    }
    const job = { key, group, promise, abort, held: false };
    running = job;
    const done = (result: { ok: true; value: T } | { ok: false; error: unknown }) => {
      if (startedIn === generation && (result.ok || !hollowCalledOff(result.error))) last = { key, ...result };
      if (running === job) running = null;
      const next = waiting;
      waiting = null;
      next?.start();
    };
    promise.then((value) => done({ ok: true, value }), (error: unknown) => done({ ok: false, error }));
    return promise;
  };

  return {
    get working() {
      return running !== null;
    },
    request(key, make, options) {
      dropWaiting();
      const group = options?.group ?? key;
      if (running?.key === key && !running.abort.signal.aborted) return running.promise;
      const known = () => {
        if (last?.key !== key) return null;
        if (last.ok) return Promise.resolve(last.value);
        return options?.retryFailed ? null : Promise.reject(last.error);
      };
      const built = known();
      if (built) return built;
      if (!running) return start(key, group, make);
      if (running.group !== group) callOff();
      return new Promise<T | null>((resolve, reject) => {
        waiting = {
          // Called off and asked for again, the job before may have come to its end all the same.
          start: () => (known() ?? start(key, group, make)).then(resolve, reject),
          drop: () => resolve(null),
        };
      });
    },
    hold(key, group = key) {
      if (!running || running.group !== group || running.abort.signal.aborted) return null;
      running.held = true;
      return running.key === key ? running.promise : null;
    },
    settled() {
      dropWaiting();
      return running ? running.promise.then(() => undefined, () => undefined) : Promise.resolve();
    },
    reset() {
      generation += 1;
      last = null;
      dropWaiting();
      callOff();
    },
  };
}
