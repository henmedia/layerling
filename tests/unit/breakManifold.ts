import type { ManifoldToplevel } from "manifold-3d";

/*
 * What Manifold 3.5.5 does once its memory gives out, measured with a real one filled up (25.12.2026): the call that ran
 * out throws "memory access out of bounds", and from then on every call on the instance throws at once, `delete()` too,
 * mostly "table index is out of bounds". Filling one takes seconds, so an instance is made to break at its n-th call.
 */
export const FIRST_FAULT = "memory access out of bounds";
export const LATER_FAULT = "table index is out of bounds";

export function breakManifold(runtime: ManifoldToplevel, atCall: number) {
  /** `after`: calls made on it once it was broken, other than those that free or look. */
  const state = { calls: 0, broken: false, after: 0 };
  const wrap = (holder: Record<string, unknown>, name: string) => {
    const real = holder[name] as (...args: unknown[]) => unknown;
    Object.defineProperty(holder, name, {
      configurable: true,
      writable: true,
      value(this: unknown, ...args: unknown[]) {
        // `square` is the editor's own look whether the kernel lives (dropBrokenManifoldRuntime).
        const work = name !== "delete" && name !== "square";
        if (state.broken) {
          if (work) state.after += 1;
          throw new WebAssembly.RuntimeError(LATER_FAULT);
        }
        if (work && (state.calls += 1) >= atCall) {
          state.broken = true;
          throw new WebAssembly.RuntimeError(FIRST_FAULT);
        }
        return real.apply(this, args);
      },
    });
  };
  const samples = [runtime.Manifold.cube(1), runtime.CrossSection.square(1)];
  [runtime.Manifold, runtime.CrossSection].forEach((kind, index) => {
    // The classes of the instances themselves: `prototype` of the exported ones is empty.
    const prototype = Object.getPrototypeOf(samples[index]) as Record<string, unknown>;
    samples[index].delete();
    const names = Object.getOwnPropertyNames(prototype).filter((name) => name !== "constructor" && typeof prototype[name] === "function");
    for (const name of new Set([...names, "delete"])) wrap(prototype, name);
    const statics = kind as unknown as Record<string, unknown>;
    for (const name of Object.keys(statics)) if (typeof statics[name] === "function") wrap(statics, name);
  });
  return state;
}
