import { describe, expect, it } from "vitest";
import Module from "manifold-3d";
import { articulateSolid } from "@/lib/flexiJoints";
import { lidForSolid, normalizeLidOptions } from "@/lib/lidTool";
import {
  applySplitConnectors,
  dropSplitSlivers,
  lipOutlines,
  planSplitConnectors,
  splitByPlaneClearOfFaces,
  unionSplitManifoldComponents,
} from "@/lib/manifoldSplit";
import { normalizeSplitConnectorOptions, SPLIT_CONNECTOR_DEFAULTS, type SplitConnectorOptions } from "@/lib/splitConnectors";

/*
 * What the flexi joints, a lid for a box standing turned, and Split leave alive in the kernel when a step inside fails
 * or a link comes out empty: nothing but what they were given. Every Manifold and CrossSection the kernel hands out is
 * counted until it is deleted (one deleted twice is counted too), and every call into the kernel can be made to fail,
 * one after the other.
 */

type Deletable = { delete: () => void };
type Kernel = Awaited<ReturnType<typeof Module>>;
type Solid = ReturnType<Kernel["Manifold"]["cube"]>;

async function countingKernel(fails: (name: string) => boolean = () => true) {
  const kernel = await Module();
  kernel.setup();
  const live = new Set<object>();
  // Only a call from outside the kernel's own wrappers counts and can fail: one of them calling another is one step.
  const state = { deletedTwice: 0, calls: 0, failAt: 0, depth: 0 };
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
  const mayFail = (name: string) => {
    if (!fails(name)) return;
    state.calls += 1;
    if (state.calls === state.failAt) throw new Error("forced failure");
  };
  const wrap = (owner: Record<string, unknown>, name: string) => {
    const original = owner[name];
    if (typeof original !== "function" || name === "constructor" || name === "prototype") return;
    owner[name] = function (this: unknown, ...args: unknown[]) {
      if (state.depth === 0) mayFail(name);
      state.depth += 1;
      try {
        return note((original as (...inner: unknown[]) => unknown).apply(this, args));
      } finally {
        state.depth -= 1;
      }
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
  prototypes.forEach((prototype) => Object.getOwnPropertyNames(prototype).forEach((name) => wrap(prototype, name)));
  const construct = (target: object, args: unknown[]) => {
    mayFail("new");
    return note(Reflect.construct(target as new (...inner: unknown[]) => object, args)) as object;
  };
  for (const type of [kernel.Manifold, kernel.CrossSection] as unknown as Record<string, unknown>[]) {
    for (const name of Object.getOwnPropertyNames(type)) {
      const descriptor = Object.getOwnPropertyDescriptor(type, name);
      if (descriptor && typeof descriptor.value === "function" && descriptor.writable) wrap(type, name);
    }
  }
  const runtime = Object.create(kernel, {
    Manifold: { value: new Proxy(kernel.Manifold, { construct }) },
    CrossSection: { value: new Proxy(kernel.CrossSection, { construct }) },
  }) as Kernel;
  /** Everything alive but `kept` freed, so a test starts from its own bodies alone. */
  const only = (...kept: object[]) => {
    [...live].filter((value) => !kept.includes(value)).forEach((value) => (value as Deletable).delete());
    expect(live.size).toBe(kept.length);
  };
  /**
   * `run` once without a failure (it returns how many calls it made), then once for every call failing in turn; after
   * each, `after` frees what the caller of the real code would free, and only `kept` may be alive.
   */
  const failEveryCall = (kept: object[], run: () => void, after: () => void = () => undefined) => {
    state.failAt = 0;
    state.calls = 0;
    run();
    after();
    const calls = state.calls;
    expect(calls).toBeGreaterThan(0);
    expect(new Set(live)).toEqual(new Set(kept));
    let failed = 0;
    for (let failAt = 1; failAt <= calls; failAt += 1) {
      state.calls = 0;
      state.failAt = failAt;
      try {
        run();
      } catch (error) {
        expect((error as Error).message).toBe("forced failure");
        failed += 1;
      } finally {
        state.failAt = 0;
        after();
      }
      expect([...live].filter((value) => !kept.includes(value)).length, `left alive after call ${failAt} of ${calls} failed`).toBe(0);
      expect(live.size).toBe(kept.length);
    }
    expect(state.deletedTwice).toBe(0);
    return { calls, failed };
  };
  return { runtime, live, state, only, failEveryCall };
}

const free = (values: { delete?: () => void }[]) => {
  Array.from(new Set(values)).forEach((value) => value.delete?.());
  values.length = 0;
};

describe("flexi joints: what a failure or an empty link leaves alive", () => {
  it("frees the links already made when a later one comes out empty", { timeout: 60_000 }, async () => {
    const { runtime, live, state, only } = await countingKernel();
    const body = runtime.Manifold.cube([100, 8, 20]);
    only(body);
    // The checks before the cut keep a body from getting there (a Z far apart across is refused as too close), so the
    // third link is made to report itself broken: the two before it are made by then.
    const prototype = Object.getPrototypeOf(body) as { status: () => string };
    const status = prototype.status;
    let asked = 0;
    prototype.status = function (this: unknown) {
      asked += 1;
      return asked === 3 ? "NotManifold" : status.call(this);
    };
    let result: ReturnType<typeof articulateSolid>;
    try {
      result = articulateSolid(runtime, body, { axis: "x", joints: 2, clearance: 0.4, swing: 30 });
    } finally {
      prototype.status = status;
    }
    expect(result).toEqual({ error: { code: "empty", joint: 3 } });
    expect(asked).toBe(3);
    expect(live.size).toBe(1);
    expect(state.deletedTwice).toBe(0);
    expect(body.isEmpty()).toBe(false);
  });

  for (const bend of ["swing", "fold"] as const) {
    it(`${bend}: the body and its links after it worked, the body alone after any call failed`, { timeout: 120_000 }, async () => {
      const { runtime, live, state, only } = await countingKernel();
      const body = runtime.Manifold.cube([100, 8, 20]);
      only(body);
      const options = { axis: "x" as const, bend: bend === "fold" ? ("fold" as const) : undefined, joints: 2, clearance: 0.4, swing: 30 };
      state.calls = 0;
      const result = articulateSolid(runtime, body, options);
      if ("error" in result) throw new Error(JSON.stringify(result.error));
      const calls = state.calls;
      expect(result.links).toHaveLength(3);
      expect(new Set(live)).toEqual(new Set([body, ...result.links]));
      result.links.forEach((link) => link.delete());
      for (let failAt = 1; failAt <= calls; failAt += 1) {
        state.calls = 0;
        state.failAt = failAt;
        const failed = articulateSolid(runtime, body, options);
        state.failAt = 0;
        expect(failed, `call ${failAt} of ${calls}`).toEqual({ error: { code: "kernel", message: "forced failure" } });
        expect(live.size, `left alive after call ${failAt} of ${calls} failed`).toBe(1);
      }
      expect(state.deletedTwice).toBe(0);
      const again = articulateSolid(runtime, body, options);
      if ("error" in again) throw new Error(JSON.stringify(again.error));
      expect(again.links.map((link) => link.volume())).toEqual(result.links.map(() => expect.any(Number)));
      expect(again.links.reduce((sum, link) => sum + link.volume(), 0)).toBeGreaterThan(0.8 * 100 * 8 * 20);
    });
  }
});

/** Every solid in a lid's result, wherever it sits. */
function solidsOf(value: unknown, found = new Set<object>()) {
  if (value && typeof value === "object") {
    if (typeof (value as { getMesh?: unknown }).getMesh === "function") found.add(value);
    else Object.values(value).forEach((entry) => solidsOf(entry, found));
  }
  return found;
}

describe("a lid for a box standing turned: what a failed turn leaves alive", () => {
  it("frees the solids already turned and those still to turn", { timeout: 120_000 }, async () => {
    // Only turning about the up axis fails here: that is what brings the finished lid round to the box.
    const { runtime, live, state, only } = await countingKernel((name) => name === "rotate");
    const outer = runtime.Manifold.cube([60, 30, 40], true).translate([0, 15, 0]);
    const inner = runtime.Manifold.cube([56, 30, 36], true).translate([0, 17, 0]);
    const body = outer.subtract(inner).rotate([0, 20, 0]);
    only(body);
    const options = normalizeLidOptions({ type: "plug", hinge: true, hingeStyle: "flush", hingePrintPin: true, hingeEndPlugs: true } as never);

    state.calls = 0;
    const result = lidForSolid(runtime, body, options);
    if ("error" in result) throw new Error(JSON.stringify(result.error));
    const calls = state.calls;
    const handed = solidsOf(result);
    expect(handed.size).toBeGreaterThan(2);
    expect(new Set(live)).toEqual(new Set([body, ...handed]));
    const volumes = [...handed].map((solid) => (solid as Solid).volume());
    handed.forEach((solid) => (solid as Deletable).delete());
    expect(live.size).toBe(1);

    // The last turns are the finished solids', one after the other.
    expect(calls).toBeGreaterThan(handed.size);
    for (let failAt = calls - handed.size + 1; failAt <= calls; failAt += 1) {
      state.calls = 0;
      state.failAt = failAt;
      expect(() => lidForSolid(runtime, body, options), `turn ${failAt} of ${calls}`).toThrow("forced failure");
      state.failAt = 0;
      expect(live.size, `left alive after turn ${failAt} of ${calls} failed`).toBe(1);
    }
    expect(state.deletedTwice).toBe(0);

    // And the same lid again afterwards, solid for solid.
    const again = lidForSolid(runtime, body, options);
    if ("error" in again) throw new Error(JSON.stringify(again.error));
    expect([...solidsOf(again)].map((solid) => (solid as Solid).volume())).toEqual(volumes);
  });
});

const connectors = (patch: Partial<SplitConnectorOptions>) => normalizeSplitConnectorOptions({ ...SPLIT_CONNECTOR_DEFAULTS, ...patch });

describe("Split: what a failed step leaves alive", () => {
  it("joining the shells of a pile with a hollow in it", { timeout: 60_000 }, async () => {
    const { runtime, only, failEveryCall } = await countingKernel();
    const hollow = runtime.Manifold.cube([30, 30, 30], true).subtract(runtime.Manifold.cube([20, 20, 20], true));
    const pile = runtime.Manifold.compose([hollow, runtime.Manifold.cube([30, 10, 10]).translate([10, 0, 0])]);
    only(pile);
    let made: { delete?: () => void }[] = [];
    let volume = 0;
    const { failed } = failEveryCall([pile], () => {
      made = [];
      const joined = unionSplitManifoldComponents(runtime, pile);
      made = joined.created;
      volume = joined.solid?.volume() ?? 0;
    }, () => free(made));
    expect(failed).toBeGreaterThan(3);
    // The outer block and the bar's end standing out of it, less the hollow.
    expect(volume).toBeCloseTo(27000 - 8000 + 10 * 10 * 10 * 2.5 - 0, 0);
  });

  it("a cut along a face lying on the plane", { timeout: 60_000 }, async () => {
    const { runtime, only, failEveryCall } = await countingKernel();
    // A step: its tread lies on the plane.
    const step = runtime.Manifold.union([runtime.Manifold.cube([20, 10, 20]), runtime.Manifold.cube([10, 20, 20])]);
    only(step);
    let halves: Solid[] = [];
    let volumes: number[] = [];
    const { failed } = failEveryCall([step], () => {
      halves = [];
      halves = splitByPlaneClearOfFaces(step, [0, 1, 0], 10);
      volumes = halves.map((half) => half.volume());
    }, () => free(halves));
    expect(failed).toBeGreaterThan(3);
    expect(volumes[0]).toBeCloseTo(2000, 1);
    expect(volumes[1]).toBeCloseTo(4000, 1);
  });

  it("dropping a skin without thickness", { timeout: 60_000 }, async () => {
    const { runtime, only, failEveryCall } = await countingKernel();
    const half = runtime.Manifold.compose([runtime.Manifold.cube([10, 10, 10]), runtime.Manifold.cube([10, 10, 1e-6]).translate([20, 0, 0])]);
    only(half);
    expect(half.decompose().length).toBe(2);
    only(half);
    let made: { delete?: () => void }[] = [];
    let volume = 0;
    const { failed } = failEveryCall([half], () => {
      made = [];
      const dropped = dropSplitSlivers(runtime, half);
      made = dropped.created;
      expect(dropped.solid).not.toBe(half);
      volume = dropped.solid?.volume() ?? 0;
    }, () => free(made));
    expect(failed).toBeGreaterThan(2);
    expect(volume).toBeCloseTo(1000, 6);
  });

  // Two legs under one top, the right one set back: a tongue on each, and each groove through its own leg only.
  const legs = (runtime: Kernel) => runtime.Manifold.union([
    runtime.Manifold.cube([60, 30, 24], true).translate([-40, 15, 0]),
    runtime.Manifold.cube([60, 30, 24], true).translate([40, 15, 10]),
    runtime.Manifold.cube([140, 10, 44], true).translate([0, 35, 5]),
  ]);
  const tube = (runtime: Kernel) => runtime.Manifold.cube([40, 40, 40], true).subtract(runtime.Manifold.cube([30, 60, 30], true));
  const block = (runtime: Kernel) => runtime.Manifold.cube([60, 40, 40], true);
  const CASES: Record<string, { body: (runtime: Kernel) => Solid; position: number; options: SplitConnectorOptions; placed: number }> = {
    "dowels with a breakaway base": { body: block, position: 0, options: connectors({ kind: "dowels", count: 2, dowelBase: true }), placed: 2 },
    plugs: { body: block, position: 0, options: connectors({ kind: "plugs", count: 2 }), placed: 2 },
    magnets: { body: block, position: 0, options: connectors({ kind: "magnets", count: 2 }), placed: 2 },
    "a dovetail through two legs": { body: legs, position: 10, options: connectors({ kind: "dovetail" }), placed: 2 },
    "a lip round a tube's bore": { body: tube, position: 0, options: connectors({ kind: "lip" }), placed: 1 },
  };
  for (const [name, given] of Object.entries(CASES)) {
    it(`${name}: planned, outlined and made`, { timeout: 240_000 }, async () => {
      const { runtime, only, failEveryCall } = await countingKernel();
      const body = given.body(runtime);
      const [positive, negative] = body.splitByPlane([0, 1, 0], given.position);
      only(body, positive, negative);
      const created: { delete?: () => void }[] = [];
      let placed = -1;
      let volumes: number[] = [];
      const { failed, calls } = failEveryCall([body, positive, negative], () => {
        const plan = planSplitConnectors(runtime, positive, negative, [0, 1, 0], given.position, given.options, created);
        lipOutlines(runtime, plan, created);
        const made = applySplitConnectors(runtime, positive, negative, plan, given.options, body.boundingBox(), created);
        placed = plan.tally.placed;
        volumes = [made.positive.volume(), made.negative.volume(), made.pins?.volume() ?? 0];
      }, () => free(created));
      expect(placed).toBe(given.placed);
      expect(failed).toBe(calls);
      // The halves are changed, and nothing of the body is lost but the play.
      expect(volumes[0]).not.toBeCloseTo(positive.volume(), 3);
      expect(volumes[0] + volumes[1]).toBeGreaterThan(0.97 * body.volume());
    });
  }
});
