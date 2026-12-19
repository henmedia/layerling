import { BUILD_ID, buildsDiffer, isBuildMessage, reportWorkerBuild } from "@/lib/buildStamp";

/**
 * The same on the page, where no worker does it: its ZIP code is loaded then. Should that fail, the package counts as
 * it is, as one that cannot be unpacked does: the backup is kept all the same, at worst one that holds nothing new.
 */
const designContentOnPage = (bytes: Uint8Array) => import("@/lib/designContent").then(({ designContentOf }) => designContentOf(bytes), () => bytes);

/** How long the worker may take before the page reads the package itself. */
export const DESIGN_CONTENT_WORKER_TIMEOUT_MS = 60_000;

/**
 * designContentOf in a worker of its own, so a backup of a large design does not hold up the page while its package is
 * unpacked (about 180 ms for a 7.7 MB package, Antigravity round 21). The same function on the same bytes: the hash
 * of a backup stays what it was. Where no worker can be made, or it fails or is of another build, it runs here as before.
 */
export function designContentOffThread(bytes: Uint8Array): Promise<Uint8Array> {
  if (typeof Worker === "undefined") return designContentOnPage(bytes);
  return new Promise((resolve) => {
    let worker: Worker;
    try {
      worker = new Worker(new URL("../workers/designContent.worker.ts", import.meta.url), { type: "module" });
    } catch {
      resolve(designContentOnPage(bytes));
      return;
    }
    let done = false;
    // A worker that dies without a word (out of memory) would keep the backup waiting for ever: after this long the
    // page does it. Far above the few seconds the largest package takes (Antigravity round 31).
    const watchdog = setTimeout(() => finish(null), DESIGN_CONTENT_WORKER_TIMEOUT_MS);
    const finish = (content: Uint8Array | null) => {
      if (done) return;
      done = true;
      clearTimeout(watchdog);
      worker.terminate();
      resolve(content ?? designContentOnPage(bytes));
    };
    worker.onmessage = (event: MessageEvent<unknown>) => {
      const message = event.data;
      if (isBuildMessage(message)) {
        reportWorkerBuild(message);
        // A worker of another build might read the package otherwise: the page does it.
        if (buildsDiffer(BUILD_ID, message.build)) finish(null);
        return;
      }
      const content = message && typeof message === "object" ? (message as { content?: unknown }).content : null;
      finish(content instanceof Uint8Array ? content : null);
    };
    worker.onerror = () => finish(null);
    // An answer that cannot be read back is no answer either.
    worker.onmessageerror = () => finish(null);
    // A copy, handed over rather than copied again: the caller keeps its bytes to store them.
    try {
      const copy = bytes.slice();
      worker.postMessage({ bytes: copy }, [copy.buffer]);
    } catch {
      finish(null);
    }
  });
}
