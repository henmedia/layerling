import { describe, expect, it } from "vitest";
import Module from "manifold-3d";
import { MOLD_DEFAULTS, moldForSolid, normalizeMoldOptions, type MoldOptions, type MoldRatingMemo } from "@/lib/moldTool";

/*
 * Two things of the mold tool that must not show in what it makes. The kernel frees nothing by itself (its handles have
 * no finalizer), so every cross-section and solid made on the way has to be deleted: `CrossSection.square(..).translate(..)`
 * left the square behind at every check, and a mold that came to nothing left its placed parts. And what is free of the
 * master along a direction is kept beside the ratings: a rating for another parting or draft limit casts no ray again,
 * and says what a check without anything kept says.
 */

type Handle = { delete: () => void };
const kernelPromise = (async () => {
  const manifold = await Module();
  manifold.setup();
  return manifold;
})();
type Kernel = Awaited<typeof kernelPromise>;

/** The live handles of a kernel: every Manifold and CrossSection a call gave back and nobody deleted yet. */
const livePromise = kernelPromise.then((kernel) => {
  const live = new Set<Handle>();
  const classes = [kernel.Manifold, kernel.CrossSection] as unknown as Record<string, unknown>[];
  // The class of a handle is not the one the kernel names (setup wraps it): its prototype is read off a handle.
  const first = [kernel.Manifold.cube([1, 1, 1]), kernel.CrossSection.square([1, 1])];
  const protos = first.map((handle) => Object.getPrototypeOf(handle) as Record<string, unknown>);
  first.forEach((handle) => handle.delete());
  const note = (value: unknown): unknown => {
    if (Array.isArray(value)) value.forEach(note);
    else if (value && typeof value === "object" && protos.includes(Object.getPrototypeOf(value))) live.add(value as Handle);
    return value;
  };
  const counts = { getMesh: 0 };
  for (const target of [...protos, ...classes]) {
    for (const name of Object.getOwnPropertyNames(target)) {
      const descriptor = Object.getOwnPropertyDescriptor(target, name);
      if (name === "constructor" || !descriptor || typeof descriptor.value !== "function" || !descriptor.writable) continue;
      const original = descriptor.value as (...args: unknown[]) => unknown;
      target[name] = function (this: unknown, ...args: unknown[]) {
        if (name === "getMesh") counts.getMesh += 1;
        return note(original.apply(this, args));
      };
    }
  }
  for (const proto of protos) {
    const inherited = (proto as unknown as Handle).delete;
    (proto as unknown as Handle).delete = function (this: Handle) {
      live.delete(this);
      return inherited.call(this);
    };
  }
  return { live, counts, protos };
});

/** A block 30 x 20 x 10 with a dome and a smaller bump on it (two high points), in the scene's frame (y up). */
function figure(kernel: Kernel) {
  const { Manifold } = kernel;
  const made: Handle[] = [];
  const k = <T extends Handle>(value: T) => (made.push(value), value);
  const base = k(Manifold.cube([30, 20, 10], true).translate([0, 0, 5]));
  const ball = k(k(k(Manifold.sphere(9, 32)).trimByPlane([0, 0, 1], 0)).translate([0, 0, 10]));
  const bump = k(k(k(Manifold.sphere(4, 24)).trimByPlane([0, 0, 1], 0)).translate([-11, 0, 10]));
  const body = k(k(base.add(ball)).add(bump)).rotate([-90, 0, 0]);
  return body;
}

async function withBody<T>(run: (kernel: Kernel, body: ReturnType<typeof figure>, watch: Awaited<typeof livePromise>) => T) {
  const kernel = await kernelPromise;
  const watch = await livePromise;
  const body = figure(kernel);
  // What the body was made of goes; from here on only the mold's own handles are new.
  watch.live.forEach((handle) => { if (handle !== body) handle.delete(); });
  try {
    return run(kernel, body, watch);
  } finally {
    Array.from(watch.live).forEach((handle) => handle.delete());
  }
}

const settings = (options: Partial<MoldOptions>) => normalizeMoldOptions({ ...MOLD_DEFAULTS, ...options });

describe("the handles a mold leaves in the kernel", () => {
  const kinds: Array<[string, Partial<MoldOptions>]> = [
    ["a two-part block", { kind: "twoPart" }],
    ["a two-part shell", { kind: "twoPart", outer: "shell" }],
    ["a skin mold", { kind: "skin" }],
    ["a die with pins", { kind: "die" }],
  ];
  for (const [name, options] of kinds) {
    it(`are none after ${name}, made and only checked`, async () => {
      await withBody((kernel, body, { live }) => {
        for (const layout of [true, false]) {
          const result = moldForSolid(kernel, body as never, settings({ ...options, output: layout ? "print" : "assembled" }), layout);
          if ("error" in result) throw new Error(`${result.error} ${result.message ?? ""}`);
          // The parts are the caller's; everything else is the mold tool's to free.
          result.parts.forEach((part) => part.solid.delete());
          expect(live.size, layout ? "made" : "checked").toBe(1);
        }
      });
    });
  }

  it("are none after a mold that came to nothing", async () => {
    await withBody((kernel, body, { live, protos }) => {
      // The master is asked first and is sound; every part asked after it is not.
      const status = protos[0].status as () => string;
      let asked = 0;
      protos[0].status = function (this: unknown) {
        asked += 1;
        return asked === 1 ? status.call(this) : "NotManifold";
      };
      try {
        for (const layout of [true, false]) {
          asked = 0;
          expect(moldForSolid(kernel, body as never, settings({ kind: "tray" }), layout)).toEqual({ error: "empty" });
          expect(live.size).toBe(1);
        }
      } finally {
        protos[0].status = status;
      }
    });
  });
});

describe("what is free of a master along a direction, kept beside its ratings", () => {
  const check = (kernel: Kernel, body: unknown, options: Partial<MoldOptions>, memo?: MoldRatingMemo) => {
    const result = moldForSolid(kernel, body as never, settings({ kind: "twoPart", ...options, output: "assembled" }), false, memo);
    if ("error" in result) throw new Error(`${result.error} ${result.message ?? ""}`);
    result.parts.forEach((part) => part.solid.delete());
    return { ...result, parts: result.parts.length };
  };

  it("serves a rating for another parting or draft limit without reading the master's faces again", async () => {
    await withBody((kernel, body, { counts }) => {
      const memo: MoldRatingMemo = new Map();
      const reads = (options: Partial<MoldOptions>, kept?: MoldRatingMemo) => {
        const before = counts.getMesh;
        const result = check(kernel, body, options, kept);
        return { result, reads: counts.getMesh - before };
      };
      const first = reads({ autoParting: false, parting: 50 }, memo);
      for (const options of [{ autoParting: false, parting: 20 }, { autoParting: false, parting: 20, draftLimit: 5 }, { autoParting: true, draftLimit: 0 }] as Partial<MoldOptions>[]) {
        const again = reads(options, memo);
        // One reading of the faces less for each of the three directions.
        expect(first.reads - again.reads).toBe(3);
        expect(again.result).toEqual(check(kernel, body, options));
      }
      // A free direction is another direction with a table of its own.
      const freeWay: Partial<MoldOptions> = { direction: "free", openTilt: 30, openTurn: 40, autoParting: false, parting: 20 };
      check(kernel, body, freeWay, memo);
      expect(check(kernel, body, { ...freeWay, draftLimit: 4 }, memo)).toEqual(check(kernel, body, { ...freeWay, draftLimit: 4 }));
      expect(check(kernel, body, { ...freeWay, parting: 60 }, memo)).toEqual(check(kernel, body, { ...freeWay, parting: 60 }));
    });
  });

  it("goes with the ratings when their holder empties them for another master", async () => {
    await withBody((kernel, body) => {
      const memo: MoldRatingMemo = new Map();
      check(kernel, body, { autoParting: false, parting: 50 }, memo);
      const other = body.scale([1, 0.6, 1.3]);
      memo.clear();
      const options: Partial<MoldOptions> = { autoParting: false, parting: 30, draftLimit: 3 };
      expect(check(kernel, other, options, memo)).toEqual(check(kernel, other, options));
      // And many free directions after one another say what a check of each alone says (the least lately used tables go).
      for (let turn = 0; turn < 8; turn += 1) check(kernel, other, { direction: "free", openTilt: 30, openTurn: turn * 20 }, memo);
      const late: Partial<MoldOptions> = { direction: "free", openTilt: 30, openTurn: 0, autoParting: false, parting: 40 };
      expect(check(kernel, other, late, memo)).toEqual(check(kernel, other, late));
    });
  });
});
