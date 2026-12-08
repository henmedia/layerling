import { describe, expect, it } from "vitest";
import Module from "manifold-3d";
import { lidForSolid, normalizeLidOptions } from "@/lib/lidTool";

/*
 * What the lid tool leaves alive in the kernel: after a lid, the body and the solids handed back and nothing else;
 * after a failure inside, the body alone. Every Manifold and CrossSection the kernel hands out is counted here until
 * it is deleted, and one deleted twice is counted too.
 */

type Deletable = { delete: () => void };

async function countingKernel() {
  const kernel = await Module();
  kernel.setup();
  const live = new Set<object>();
  const state = { deletedTwice: 0, calls: 0, failAt: 0 };
  // The prototypes the kernel gives its instances, and the one both share, which holds `delete`.
  const samples = [kernel.Manifold.cube([1, 1, 1]), kernel.CrossSection.square([1, 1])];
  const prototypes = samples.map((sample) => Object.getPrototypeOf(sample) as Record<string, unknown>);
  const base = Object.getPrototypeOf(prototypes[0]) as Record<string, unknown>;
  expect(Object.getPrototypeOf(prototypes[1])).toBe(base);
  samples.forEach((sample) => sample.delete());
  const counted = (value: unknown): value is Deletable => Boolean(value) && typeof value === "object" && prototypes.includes(Object.getPrototypeOf(value));
  const note = (value: unknown) => {
    if (counted(value)) live.add(value);
    else if (Array.isArray(value)) value.forEach(note);
    return value;
  };
  const wrap = (owner: Record<string, unknown>, name: string, failing: boolean) => {
    const original = owner[name];
    if (typeof original !== "function" || name === "constructor" || name === "prototype") return;
    owner[name] = function (this: unknown, ...args: unknown[]) {
      if (failing) {
        state.calls += 1;
        if (state.calls === state.failAt) throw new Error("forced failure");
      }
      return note((original as (...inner: unknown[]) => unknown).apply(this, args));
    };
  };
  const deleteOriginal = base.delete as () => void;
  base.delete = function (this: object) {
    if (counted(this)) {
      if (!live.has(this)) {
        state.deletedTwice += 1;
        return undefined;
      }
      live.delete(this);
    }
    return deleteOriginal.call(this);
  };
  // The calls that fail on demand: turning a solid into another frame and measuring it, all through the tool.
  prototypes.forEach((prototype, index) => Object.getOwnPropertyNames(prototype).forEach((name) => wrap(prototype, name, index === 0 && (name === "transform" || name === "boundingBox"))));
  const construct = (target: object, args: unknown[]) => note(Reflect.construct(target as new (...inner: unknown[]) => object, args)) as object;
  for (const type of [kernel.Manifold, kernel.CrossSection] as unknown as Record<string, unknown>[]) {
    for (const name of Object.getOwnPropertyNames(type)) {
      const descriptor = Object.getOwnPropertyDescriptor(type, name);
      if (descriptor && typeof descriptor.value === "function" && descriptor.writable) wrap(type, name, false);
    }
  }
  const runtime = Object.create(kernel, {
    Manifold: { value: new Proxy(kernel.Manifold, { construct }) },
    CrossSection: { value: new Proxy(kernel.CrossSection, { construct }) },
  }) as typeof kernel;
  return { runtime, live, state };
}

/** Every solid in a lid's result, wherever it sits. */
function solidsOf(value: unknown, found = new Set<object>()) {
  if (value && typeof value === "object") {
    if (typeof (value as { getMesh?: unknown }).getMesh === "function") found.add(value);
    else Object.values(value).forEach((entry) => solidsOf(entry, found));
  }
  return found;
}

const LIDS: Record<string, Record<string, unknown>> = {
  "a plug lid": { type: "plug" },
  // The slider's arrow is cut from an outline made on the spot.
  "a lid with a slide latch": { type: "plug", latches: 1, latchStyle: "slider" },
  "a hinged lid with printed pin and end plugs": { type: "plug", hinge: true, hingeStyle: "flush", hingePrintPin: true, hingeEndPlugs: true },
  "a slide-in lid with a notch": { type: "slide", handle: "notch" },
  "a lid with clips printed in place": { type: "plug", latches: 2, latchStyle: "clip", latchInPlace: true },
};

describe("what the lid tool leaves alive in the kernel", () => {
  for (const [name, given] of Object.entries(LIDS)) {
    it(`${name}: the body and what is handed back, and after a failure the body alone`, { timeout: 60_000 }, async () => {
      const { runtime, live, state } = await countingKernel();
      const outer = runtime.Manifold.cube([60, 30, 40], true).translate([0, 15, 0]);
      const inner = runtime.Manifold.cube([56, 30, 36], true).translate([0, 17, 0]);
      const body = outer.subtract(inner);
      [...live].filter((value) => value !== body).forEach((value) => (value as Deletable).delete());
      expect(live.size).toBe(1);
      const options = normalizeLidOptions(given as never);

      state.calls = 0;
      const result = lidForSolid(runtime, body, options);
      if ("error" in result) throw new Error(JSON.stringify(result.error));
      const calls = state.calls;
      const handed = solidsOf(result);
      expect(handed.size).toBeGreaterThan(0);
      expect(handed.has(body)).toBe(false);
      expect(new Set(live)).toEqual(new Set([body, ...handed]));
      for (const solid of handed) expect((solid as { isEmpty: () => boolean }).isEmpty()).toBe(false);
      handed.forEach((solid) => (solid as Deletable).delete());
      expect(live.size).toBe(1);

      // The last calls are the ones that turn the finished solids into the scene's frame, one after the other.
      expect(calls).toBeGreaterThan(4);
      for (let failAt = 1; failAt <= calls; failAt += 1) {
        state.calls = 0;
        state.failAt = failAt;
        // Measuring how a box stands turned comes before the lid and lets its failure through.
        let failed: unknown;
        try {
          failed = lidForSolid(runtime, body, options);
        } catch (error) {
          failed = { error: { code: "kernel", message: (error as Error).message } };
        }
        state.failAt = 0;
        expect(failed, `call ${failAt} of ${calls}`).toEqual({ error: { code: "kernel", message: "forced failure" } });
        expect(live.size, `call ${failAt} of ${calls}`).toBe(1);
      }
      expect(state.deletedTwice).toBe(0);
      expect(body.isEmpty()).toBe(false);

      // And the same lid again afterwards.
      const again = lidForSolid(runtime, body, options);
      if ("error" in again) throw new Error(JSON.stringify(again.error));
      expect((again.lid as { volume: () => number }).volume()).toBeGreaterThan(0);
      expect(solidsOf(again).size).toBe(handed.size);
    });
  }
});
