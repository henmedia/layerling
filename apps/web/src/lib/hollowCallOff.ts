/**
 * Hollowing on the mesh, called off once nobody wants it: it went on for up to three minutes after its panel was closed or
 * the body was changed, and every other task of the geometry worker waited behind it.
 */

/** The words the editor has for a body or a design that is another by now (cadModifierUserErrorMessage). */
const CHANGED_MESSAGE = "The object or project changed while it was being hollowed; try again";

/** Called off by whoever asked for it: nothing to tell anybody. */
export class HollowCalledOff extends Error {
  constructor() {
    super(CHANGED_MESSAGE);
  }
}

/** Whether an error says nothing about the body: the hollowing was called off, or what it was for changed meanwhile. */
export function hollowCalledOff(error: unknown) {
  return error instanceof HollowCalledOff || (error instanceof Error && error.message.includes("changed while it was being hollowed"));
}

/** Joins up to two AbortSignals into one, cleaning up listeners when `dispose` is called. */
export function combineAbortSignals(first?: AbortSignal, second?: AbortSignal): { signal?: AbortSignal; dispose: () => void } {
  if (!first) return { signal: second, dispose: () => {} };
  if (!second || first === second) return { signal: first, dispose: () => {} };
  const combined = new AbortController();
  if (first.aborted || second.aborted) {
    combined.abort();
    return { signal: combined.signal, dispose: () => {} };
  }
  const onAbort = () => {
    dispose();
    combined.abort();
  };
  const dispose = () => {
    first.removeEventListener("abort", onAbort);
    second.removeEventListener("abort", onAbort);
  };
  first.addEventListener("abort", onAbort, { once: true });
  second.addEventListener("abort", onAbort, { once: true });
  return { signal: combined.signal, dispose };
}

type AtWork = { unchanged: () => boolean; stop: (reason: Error, closing: boolean) => void };

/** `callOff` aborts a task of the geometry worker (callOffGeometryTask). */
export function createHollowWatch(callOff: (abort: AbortController, closing: boolean) => void) {
  const atWork = new Set<AtWork>();
  return {
    /**
     * Runs `work` for as long as `unchanged` holds and `wanted` is not aborted, and fails as soon as either ends: a task
     * of the worker that is called off never answers. Not begun at all where it has ended already.
     */
    run<T>(work: (signal: AbortSignal) => Promise<T>, unchanged: () => boolean, wanted?: AbortSignal): Promise<T> {
      if (wanted?.aborted) return Promise.reject(new HollowCalledOff());
      if (!unchanged()) return Promise.reject(new Error(CHANGED_MESSAGE));
      const abort = new AbortController();
      return new Promise<T>((resolve, reject) => {
        const entry: AtWork = {
          unchanged,
          stop: (reason, closing) => {
            if (!atWork.delete(entry)) return;
            wanted?.removeEventListener("abort", onUnwanted);
            reject(reason);
            callOff(abort, closing);
          },
        };
        const onUnwanted = () => entry.stop(new HollowCalledOff(), false);
        const ended = () => {
          wanted?.removeEventListener("abort", onUnwanted);
          return atWork.delete(entry);
        };
        atWork.add(entry);
        wanted?.addEventListener("abort", onUnwanted, { once: true });
        work(abort.signal).then((value) => { if (ended()) resolve(value); }, (error: unknown) => { if (ended()) reject(error); });
      });
    },
    /** The design changed: what was for a body as it stood before is called off. */
    designChanged() {
      for (const entry of [...atWork]) if (!entry.unchanged()) entry.stop(new Error(CHANGED_MESSAGE), false);
    },
    /** The design is left: all of it is called off. */
    left() {
      for (const entry of [...atWork]) entry.stop(new Error(CHANGED_MESSAGE), true);
    },
  };
}
