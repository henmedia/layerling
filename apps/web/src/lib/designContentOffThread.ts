import { BUILD_ID, buildsDiffer, isBuildMessage, reportWorkerBuild } from "@/lib/buildStamp";
import { designContentOf } from "@/lib/fileBackupRules";

/**
 * designContentOf in a worker of its own, so a backup of a large design does not hold up the page while its package is
 * unpacked (about 180 ms for a 7.7 MB package, Antigravity round 21). The same function on the same bytes: the hash
 * of a backup stays what it was. Where no worker can be made, or it fails or is of another build, it runs here as before.
 */
export function designContentOffThread(bytes: Uint8Array): Promise<Uint8Array> {
  if (typeof Worker === "undefined") return Promise.resolve(designContentOf(bytes));
  return new Promise((resolve) => {
    let worker: Worker;
    try {
      worker = new Worker(new URL("../workers/designContent.worker.ts", import.meta.url), { type: "module" });
    } catch {
      resolve(designContentOf(bytes));
      return;
    }
    let done = false;
    const finish = (content: Uint8Array | null) => {
      if (done) return;
      done = true;
      worker.terminate();
      resolve(content ?? designContentOf(bytes));
    };
    worker.onmessage = (event: MessageEvent<unknown>) => {
      const message = event.data;
      if (isBuildMessage(message)) {
        reportWorkerBuild(message);
        // A worker of another build might read the package otherwise: the page does it.
        if (buildsDiffer(BUILD_ID, message.build)) finish(null);
        return;
      }
      const content = (message as { content?: unknown }).content;
      finish(content instanceof Uint8Array ? content : null);
    };
    worker.onerror = () => finish(null);
    // A copy, handed over rather than copied again: the caller keeps its bytes to store them.
    const copy = bytes.slice();
    worker.postMessage({ bytes: copy }, [copy.buffer]);
  });
}
