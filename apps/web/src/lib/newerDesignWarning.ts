/*
 * Designs saved by a newer layerling that were opened here. What this version does not know of them is left out when it
 * saves, and the file then carries this version's number, so nothing warns the next time: the window over the page
 * (NewerDesignDialog) therefore stays until it is closed. A notice on the start page was gone as soon as the editor opened.
 */
export type NewerDesign = { name: string; saved: string };

const NONE: readonly NewerDesign[] = [];
let open: readonly NewerDesign[] = NONE;
const listeners = new Set<() => void>();

function set(next: readonly NewerDesign[]) {
  open = next;
  listeners.forEach((listener) => listener());
}

/** Warns of a design when it came from a newer version; several (a restored backup) share the one window. */
export function warnOfNewerDesign(name: string, saved: string | undefined) {
  if (!saved || open.some((design) => design.name === name && design.saved === saved)) return;
  set([...open, { name, saved }]);
}

export function closeNewerDesignWarning() {
  if (open.length) set(NONE);
}

export function newerDesignWarnings() {
  return open;
}

export function subscribeToNewerDesigns(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
