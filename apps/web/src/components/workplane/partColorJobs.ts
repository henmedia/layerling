import { geometryWorkerUsable, partColorFacesOffThread } from "@/lib/geometryWorker";
import type { PartColorFaces, PartColorInput } from "@/lib/partColorFaces";

/**
 * The colours of cut groups being found in the geometry worker (partColorFaces), each once however often it is asked
 * for: the view asks while it draws and shows the group without them until they are there, a step that needs them waits.
 */

/** `mesh` and `key` say whose colours: the group's mesh and its parts. `waiting` counts the steps that need them. */
export type PartColorJob = { mesh: object; key: number | string; done: Promise<void>; waiting: number };

const jobs = new Map<PartColorJob, () => void>();

/** Colours the worker failed at: they are found on the page then. */
const failed = new WeakMap<object, Set<number | string>>();

/** Whether the colours can be had without holding the page. */
export const partColorsCanWait = (mesh: object, key: number | string) => geometryWorkerUsable() && !failed.get(mesh)?.has(key);

export const partColorJobOf = (mesh: object, key: number | string) => [...jobs.keys()].find((job) => job.mesh === mesh && job.key === key) ?? null;

/** Starts finding them; `keep` takes them, before `done`, or null where they could not be found, unless they were called off. */
export function startPartColorJob(mesh: object, key: number | string, input: PartColorInput, keep: (faces: PartColorFaces | null) => void): PartColorJob {
  const abort = new AbortController();
  // Called off, the worker never answers: who waits goes on all the same.
  const calledOff = new Promise<void>((resolve) => abort.signal.addEventListener("abort", () => resolve(), { once: true }));
  const found = partColorFacesOffThread(input, abort.signal).catch(() => null).then((faces) => {
    if (abort.signal.aborted) return;
    jobs.delete(job);
    if (!faces) failed.set(mesh, (failed.get(mesh) ?? new Set()).add(key));
    keep(faces);
  });
  const job: PartColorJob = { mesh, key, waiting: 0, done: Promise.race([found, calledOff]) };
  jobs.set(job, () => abort.abort());
  return job;
}

/** Done when none that runs now does any more, found or called off; null when none does. */
export const partColorJobsDone = (): Promise<unknown> | null => (jobs.size ? Promise.all([...jobs.keys()].map((job) => job.done)) : null);

/** Calls off one, which who waits for it can have already; whether there was one. */
export function callOffPartColorJob(mesh: object, key: number | string): boolean {
  const job = partColorJobOf(mesh, key);
  if (!job) return false;
  const callOff = jobs.get(job)!;
  jobs.delete(job);
  callOff();
  return true;
}

/** Calls off all but those `wanted` and those a step waits for; gives the meshes that have none left. */
export function callOffPartColorJobs(wanted: (job: PartColorJob) => boolean): Set<object> {
  const without = new Set<object>();
  for (const [job, callOff] of [...jobs]) {
    if (job.waiting > 0 || wanted(job)) continue;
    jobs.delete(job);
    callOff();
    without.add(job.mesh);
  }
  for (const job of jobs.keys()) without.delete(job.mesh);
  return without;
}
