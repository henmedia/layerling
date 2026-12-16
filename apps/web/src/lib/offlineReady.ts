/**
 * "layerling now also works offline" (Discussion #139): the offline copy is stored in the background after
 * the first visit, about 100 MB, and until that is finished the program cannot start without a connection.
 * Someone who disconnects after a few seconds finds a browser page asking for the internet instead. So the
 * first time the copy is complete, the page says so.
 */

/** The part of navigator.serviceWorker used here, so a test can stand in for it. */
export type OfflineContainer = {
  getRegistration(scope?: string): Promise<{ active: unknown } | undefined>;
  register(url: string, options?: { scope?: string }): Promise<unknown>;
  ready: Promise<unknown>;
};

/**
 * Registers the service worker and calls onReady once its first offline copy is complete. A browser that
 * already had an active one (every later visit, and every update) keeps quiet: the copy was there before.
 * `ready` resolves only once a worker is active, which happens after its install stored every file; an
 * install that fails never gets there, so the message never promises a copy that is not there.
 */
export async function registerAndWatchOfflineReady(container: OfflineContainer, onReady: () => void): Promise<void> {
  let hadCopy = false;
  try {
    hadCopy = Boolean((await container.getRegistration("/"))?.active);
  } catch {
    hadCopy = false;
  }
  try {
    await container.register("/sw.js", { scope: "/" });
  } catch {
    // Without it layerling works exactly as before, just not offline.
    return;
  }
  if (hadCopy) return;
  try {
    await container.ready;
    onReady();
  } catch {
    // Offline copy did not activate; stay quiet and leave the app running.
  }
}
