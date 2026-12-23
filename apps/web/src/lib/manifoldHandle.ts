import type { ManifoldToplevel } from "manifold-3d";

/**
 * The Manifold runtime once the editor has loaded it, for code that has to run without
 * awaiting - a text's display geometry is built on the spot (#215). Until then the text draws
 * plain, asks for the runtime, and is drawn again when it arrives (onManifoldReady).
 */
let loaded: ManifoldToplevel | null = null;
let loader: (() => Promise<ManifoldToplevel>) | null = null;
let requested = false;
let loads = 0;
const listeners = new Set<() => void>();

export function rememberManifoldRuntime(runtime: ManifoldToplevel) {
  if (loaded === runtime) return;
  loaded = runtime;
  loads += 1;
  listeners.forEach((listener) => listener());
}

/** The editor says how the runtime is loaded; the request below goes through it. */
export function setManifoldLoader(load: () => Promise<ManifoldToplevel>) {
  loader = load;
}

/** Whether the editor has said how the runtime is loaded; without it nothing can be asked for. */
export function manifoldLoaderKnown() {
  return loader !== null;
}

export function loadedManifoldRuntime(): ManifoldToplevel | null {
  return loaded;
}

/** Its memory is not to be trusted any more (kernelFault.ts): nobody gets it again, the next one loaded takes its place. */
export function forgetManifoldRuntime() {
  loaded = null;
  requested = false;
}

/** Starts loading the runtime once; the listeners hear when it is there. */
export function requestManifoldRuntime() {
  if (loaded || requested || !loader) return;
  requested = true;
  void loader().then(rememberManifoldRuntime).catch(() => {
    requested = false;
  });
}

export function onManifoldReady(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * For cache keys: 0 before the runtime is there, 1 after - a text with a fill is drawn again then. One loaded in place of a lost
 * one has a number of its own, so what was drawn without a kernel in between is drawn again too.
 */
export function manifoldRevision() {
  return loaded ? loads : 0;
}
