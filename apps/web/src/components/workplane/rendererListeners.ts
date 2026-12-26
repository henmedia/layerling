import * as THREE from "three";

/*
 * Every WebGLRenderer hangs a "dispose" listener of its own on each material, texture and geometry it draws, and its
 * dispose() leaves them there. What outlives a view - the shared materials, the cached geometries - so kept the whole
 * renderer of every view that ever drew it, one more for each visit to the sketcher and each design opened. The listeners
 * are private to the renderer, so they are noted while it draws. Only those are taken off again: a view still open draws
 * with the same materials and hangs its own on them.
 */

type Dispatcher = THREE.EventDispatcher<{ dispose: unknown }>;
type Listener = Parameters<Dispatcher["addEventListener"]>[1];
/** What one listener hangs on. `known` spares asking the list; both let go of what is gone. */
type Hung = { on: WeakRef<Dispatcher>[]; known: WeakSet<Dispatcher>; pruneAt: number };

const PRUNE_FROM = 1024;

const hungBy = new WeakMap<object, Map<Listener, Hung>>();
/** The listeners of the renderer that is drawing right now; drawing is synchronous. */
let drawing: Map<Listener, Hung> | null = null;
let watching = false;

/** Put in once and left there: swapped for every frame it would throw away what the browser compiled for it. */
function watchDispatchers() {
  if (watching) return;
  watching = true;
  const prototype = THREE.EventDispatcher.prototype as unknown as { addEventListener: (this: Dispatcher, type: string, listener: Listener) => void };
  const add = prototype.addEventListener;
  prototype.addEventListener = function addEventListener(type, listener) {
    if (drawing && type === "dispose") note(drawing, this, listener);
    add.call(this, type, listener);
  };
}

function note(hung: Map<Listener, Hung>, target: Dispatcher, listener: Listener) {
  let entry = hung.get(listener);
  if (!entry) hung.set(listener, (entry = { on: [], known: new WeakSet(), pruneAt: PRUNE_FROM }));
  if (entry.known.has(target)) return;
  if (entry.on.length >= entry.pruneAt) {
    const { known } = entry;
    entry.on = entry.on.filter((ref) => {
      const held = ref.deref();
      if (held?.hasEventListener("dispose", listener)) return true;
      if (held) known.delete(held);
      return false;
    });
    entry.pruneAt = Math.max(PRUNE_FROM, entry.on.length * 2);
  }
  entry.known.add(target);
  entry.on.push(new WeakRef(target));
}

/** For a renderer that draws what outlives it: call it before the first frame. */
export function trackDisposeListeners(renderer: Pick<THREE.WebGLRenderer, "render">) {
  watchDispatchers();
  const hung = new Map<Listener, Hung>();
  hungBy.set(renderer, hung);
  const render = renderer.render;
  renderer.render = function trackedRender(...args) {
    const before = drawing;
    drawing = hung;
    try {
      render.apply(this, args);
    } finally {
      drawing = before;
    }
  };
}

/** Takes a renderer's listeners off everything it drew, once it is disposed of. Nothing for one that was not tracked. */
export function releaseDisposeListeners(renderer: object) {
  hungBy.get(renderer)?.forEach(({ on }, listener) => on.forEach((ref) => ref.deref()?.removeEventListener("dispose", listener)));
  hungBy.delete(renderer);
}
