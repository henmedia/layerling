import type { ManifoldToplevel } from "manifold-3d";
import { isKernelMemoryFault } from "@/lib/kernelFault";

/**
 * The Manifold runtime once the editor has loaded it, for code that has to run without
 * awaiting - a text's display geometry is built on the spot (#215). Until then the text draws
 * plain, asks for the runtime, and is drawn again when it arrives (onManifoldReady).
 */
let loaded: ManifoldToplevel | null = null;
let loader: (() => Promise<ManifoldToplevel>) | null = null;
let forgetLoad: (() => void) | null = null;
let requested = false;
/** How often the runtime was asked for while none was there: who asks draws a stand-in until it comes. */
let asked = 0;
let loads = 0;
const listeners = new Set<() => void>();

export function rememberManifoldRuntime(runtime: ManifoldToplevel) {
  if (loaded === runtime) return;
  loaded = runtime;
  loads += 1;
  listeners.forEach((listener) => listener());
}

/** The editor says how the runtime is loaded; the request below goes through it. `forget` lets go of the load it keeps, or a lost runtime came back with the next request. */
export function setManifoldLoader(load: () => Promise<ManifoldToplevel>, forget: (() => void) | null = null) {
  loader = load;
  forgetLoad = forget;
}

/** Whether the editor has said how the runtime is loaded; without it nothing can be asked for. */
export function manifoldLoaderKnown() {
  return loader !== null;
}

/** Set while something is drawn without the kernel though it is there (withoutManifold). */
let setAside = false;

export function loadedManifoldRuntime(): ManifoldToplevel | null {
  return setAside ? null : loaded;
}

/** Its memory is not to be trusted any more (kernelFault.ts): nobody gets it again, the next one loaded takes its place. */
export function forgetManifoldRuntime() {
  loaded = null;
  requested = false;
  forgetLoad?.();
}

/**
 * Manifold's memory gave out or a call trapped. Its errors keep their name, so it is asked for: a load that was "aborted"
 * leaves the kernel sound. A stack that ran out comes as a RangeError (Firefox: InternalError).
 */
function isManifoldFault(error: unknown) {
  if (!(error instanceof Error) || !isKernelMemoryFault(error)) return false;
  return /^(?:WebAssembly\.)?RuntimeError$|^RangeError$|^InternalError$/.test(error.name);
}

/** The errors that were Manifold's own, for wasManifoldFault. */
const manifoldErrors = new WeakSet<Error>();

let faults = 0;
/** How often something was told to do without the kernel (manifoldGaveUpOn). */
let gaveUps = 0;
/** What the kernel broke on, how often, and at which loss last: a cache's key, or the object that is drawn. */
type BrokenBy = { times: number; at: number };
const brokenByKey = new Map<string, BrokenBy>();
const brokenByObject = new WeakMap<object, BrokenBy>();
const MAX_BROKEN_KEYS = 64;

function loseManifoldRuntime() {
  if (!loaded) return;
  faults += 1;
  forgetManifoldRuntime();
  // The page draws with it: a fresh one takes its place, and what listens is drawn again. The geometry worker is
  // replaced as a whole instead (geometry.worker.ts).
  if (typeof window !== "undefined") requestManifoldRuntime();
}

/**
 * For every `catch` round Manifold calls: after such a fault each further call on the instance throws as well, also
 * `delete()`, so it is let go of and the next one asked for is fresh. True when the error was such a fault. `what` names
 * the drawing it happened in, for manifoldGaveUpOn.
 */
export function noteManifoldFault(error: unknown, what?: string | object): boolean {
  if (!isManifoldFault(error)) return false;
  manifoldErrors.add(error as Error);
  loseManifoldRuntime();
  if (what !== undefined) manifoldBrokeOn(what);
  return true;
}

/** Whether a memory fault was noted as Manifold's: the CAD kernel, whose traps look the same, is sound then (stepExport.ts). */
export function wasManifoldFault(error: unknown) {
  return error instanceof Error && manifoldErrors.has(error);
}

/** Drawing `what` broke the kernel, for manifoldGaveUpOn; more errors of the same broken kernel count once. */
export function manifoldBrokeOn(what: string | object) {
  const before = typeof what === "string" ? brokenByKey.get(what) : brokenByObject.get(what);
  if (before?.at === faults) return;
  const now = { times: (before?.times ?? 0) + 1, at: faults };
  if (typeof what !== "string") {
    brokenByObject.set(what, now);
    return;
  }
  brokenByKey.delete(what);
  brokenByKey.set(what, now);
  if (brokenByKey.size > MAX_BROKEN_KEYS) brokenByKey.delete(brokenByKey.keys().next().value!);
}

/**
 * Whether drawing `what` broke the kernel twice, the second time a fresh one: it is then drawn without. Else a body too
 * large for the kernel would break each new one, which draws it again as soon as it is there, for ever.
 */
export function manifoldGaveUpOn(what: string | object) {
  // What is kept is not made without: a fresh kernel is asked each time, and where it breaks that is an error.
  if (use === "keep" || (use === null && pageTasks > 0)) return false;
  const gaveUp = ((typeof what === "string" ? brokenByKey.get(what) : brokenByObject.get(what))?.times ?? 0) >= 2;
  if (gaveUp) gaveUps += 1;
  return gaveUp;
}

/** How many runtimes were lost so far: the geometry worker compares it before and after a task. */
export function manifoldFaults() {
  return faults;
}

/**
 * Lets go of the loaded runtime when it is broken though nobody said so: many shapes are drawn without the kernel after
 * any error of it. The smallest thing it can make throws at once then (0.005 ms, and it takes no mesh number).
 */
export function dropBrokenManifoldRuntime() {
  if (!loaded) return;
  try {
    loaded.CrossSection.square(1).delete();
  } catch (error) {
    noteManifoldFault(error);
  }
}

/**
 * Frees something the kernel made. On a broken kernel that throws too, and from a `finally` it hid the first error, the
 * one that says what happened, or threw away a result that was whole. What it was made by may be long gone, so the
 * loaded kernel is looked at rather than let go of.
 */
export function freeManifold(value: unknown) {
  try {
    (value as { delete?: () => void } | null | undefined)?.delete?.();
  } catch (error) {
    if (!isManifoldFault(error)) throw error;
    dropBrokenManifoldRuntime();
  }
}

/** Starts loading the runtime once; the listeners hear when it is there. */
export function requestManifoldRuntime() {
  if (loaded) return;
  asked += 1;
  if (requested || !loader) return;
  requested = true;
  const load = loader;
  // Without a page address (a script, a test) the loader throws at once instead of failing later: it can be asked again as well.
  void (async () => load())().then(rememberManifoldRuntime).catch(() => {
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
  return loaded && !setAside ? loads : 0;
}

/** Draws as before the kernel was loaded; on the spot, nothing in it may wait. */
function withoutManifold<T>(draw: () => T): T {
  const before = setAside;
  setAside = true;
  try {
    return draw();
  } finally {
    setAside = before;
  }
}

/**
 * What a body's mesh is asked for: to show it, or to store something by it. Neither is said by most callers, which take
 * what the body's own code gives: an error for the fill of a back text, a stand-in for many others.
 */
let use: "view" | "keep" | null = null;

/**
 * What the page measures while it draws: handles, a panel, a sketch's references. A body the kernel breaks on would take
 * the page down there, or break each new kernel for ever where it is measured again as soon as one is loaded: that body
 * is measured as it is drawn then (drawnWithManifold), a filled text by its plain letters, the others as they are. Not
 * for what is made or stored (madeToKeep); a cache both read asks measuresStandIns.
 */
export function measuredForView<T>(measure: () => T): T {
  const before = use;
  use = "view";
  try {
    return measure();
  } finally {
    use = before;
  }
}

/** Whether a body measured now may be its stand-in: only for the view, and once a kernel broke. */
export function measuresStandIns() {
  return use === "view" && faults > 0;
}

export function measuringForView() {
  return use === "view";
}

/**
 * What is stored, or measured to store something by it: a body that would be a stand-in is an error in here, told as the
 * memory fault it comes from. On the spot, nothing in it may wait. Within measuredForView it is a preview, for the view.
 */
export function madeToKeep<T>(make: () => T): T {
  if (use === "view" || setAside) return make();
  const before = use;
  use = "keep";
  try {
    return make();
  } finally {
    use = before;
  }
}

/** Whether what is made now is to be kept (madeToKeep): who goes on without after an error tells a kernel's fault then. */
export function makingToKeep() {
  return use === "keep";
}

/**
 * Whether what is made now is to be kept while the view's own drawings can hold stand-ins: with no kernel there after a
 * fault, and for good of a body that is drawn without. What is kept is not taken from the view's caches then.
 */
export function makingPastTheView() {
  return use === "keep" && faults > 0 && (!loaded || gaveUps > 0);
}

/** The geometry worker makes nothing but what is kept. */
export function makeOnlyToKeep() {
  use = "keep";
}

/** madeToKeep while the page draws, where an error would take it down: null for `of` when the kernel breaks on it, asked twice at most. */
export function madeToKeepOrNull<T>(of: object, make: () => T): T | null {
  if (manifoldGaveUpOn(of)) return null;
  try {
    return madeToKeep(make);
  } catch (error) {
    if (!isKernelMemoryFault(error)) throw error;
    noteManifoldFault(error);
    manifoldBrokeOn(of);
    return null;
  }
}

/** Counts what was told to do without the kernel: a mesh made in between may be a stand-in. */
export function manifoldGiveUps() {
  return gaveUps;
}

/** Tasks of the geometry worker that run on the page now (runFallback): what they make is kept, though they wait in between. */
let pageTasks = 0;

export async function asPageTask<T>(run: () => Promise<T>): Promise<T> {
  pageTasks += 1;
  try {
    return await run();
  } finally {
    pageTasks -= 1;
  }
}

let standIns = 0;

/** How many bodies were made as a stand-in where nobody said what for: a task on the page compares it before and after. */
export function standInsMade() {
  return standIns;
}

/**
 * Builds one body's mesh. Many are a stand-in once the kernel broke on them, and until the fresh one is there: a double
 * pipe clamp its first ring, a text its plain letters. In madeToKeep that is an error, elsewhere it is counted. Before
 * any kernel broke everything is as it always was.
 */
export function madeWhole<T>(make: () => T): T {
  if (setAside) return make();
  dropBrokenManifoldRuntime();
  const before = [faults, asked, gaveUps];
  const made = make();
  dropBrokenManifoldRuntime();
  if (faults === before[0] && gaveUps === before[2] && !(faults > 0 && !loaded && asked !== before[1])) return made;
  if (use === "keep") throw kernelBroke();
  standIns += 1;
  return made;
}

/** The error of a kernel that broke, for whoever only finds out that it did. */
export function kernelBroke() {
  const error = new WebAssembly.RuntimeError("memory access out of bounds");
  manifoldErrors.add(error);
  return error;
}

/**
 * Draws `what` with the kernel, for shapes whose own code draws them plain after any error and says nothing. When the
 * kernel broke on it, a fresh one is asked for and the listeners have it drawn again; the second time it is drawn
 * without. A break also throws out of a `finally` that frees what was made: the plain drawing comes instead. `what` as a
 * function is only asked once a kernel broke.
 */
export function drawnWithManifold<T>(what: string | (() => string), draw: () => T): T {
  const name = () => (typeof what === "string" ? what : what());
  // One that broke before is not this drawing's fault.
  dropBrokenManifoldRuntime();
  if (setAside) return draw();
  if (!loaded) return withoutManifold(draw);
  if (faults > 0 && manifoldGaveUpOn(name())) return withoutManifold(draw);
  const before = faults;
  let drawn: { value: T } | null = null;
  try {
    drawn = { value: draw() };
  } catch (error) {
    if (!noteManifoldFault(error) && faults === before) throw error;
  }
  dropBrokenManifoldRuntime();
  if (faults !== before) manifoldBrokeOn(name());
  // What was drawn with a broken kernel may be what stands for nothing: a text whose fill failed is a dot.
  return drawn && faults === before ? drawn.value : withoutManifold(draw);
}
