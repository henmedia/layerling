import path from "node:path";
import { pathToFileURL } from "node:url";
import { afterEach, describe, expect, it } from "vitest";
import Module from "manifold-3d";
import { separateParts } from "@/lib/clearanceCheck";
import { getManifoldRuntime, setManifoldAssetBase } from "@/lib/editorMeshCore";
import { checkLayers, checkLayersOfSolid, type LayerCheckOptions, type LayerCheckResult } from "@/lib/layerCheck";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Many parts on one plate: the layer check and the separate parts of a mesh ask the kernel only for what a layer or a
 * part changes, and say the same as before. Kernel calls are counted, as times are not steady on a busy machine.
 */

const kernelPromise = (async () => {
  const kernel = await Module();
  kernel.setup();
  return kernel;
})();
type Kernel = Awaited<typeof kernelPromise>;
type Body = ReturnType<Kernel["Manifold"]["cube"]>;
type Handle = { delete: () => void };

const undo: Array<() => void> = [];
afterEach(() => {
  while (undo.length) undo.pop()!();
});

/** Calls `seen` on every call of a method the kernel's own objects carry; put back after the test. */
function watch(prototype: object, name: string, seen: (self: unknown, args: unknown[]) => void) {
  const owner = Object.getPrototypeOf(prototype) as Record<string, (...args: unknown[]) => unknown>;
  const real = owner[name];
  owner[name] = function (this: unknown, ...args: unknown[]) {
    seen(this, args);
    return real.apply(this, args);
  };
  undo.push(() => {
    owner[name] = real;
  });
}

/** Every kernel object a method hands out until the test ends, less those freed since. */
function watchHandles(kernel: Kernel, failAt = Infinity) {
  const live = new Set<unknown>();
  let calls = 0;
  let inside = false;
  const note = (value: unknown) => {
    for (const one of Array.isArray(value) ? value : [value]) if (one && typeof (one as Handle).delete === "function") live.add(one);
  };
  for (const [Class, names, statics] of [
    [kernel.Manifold, ["transform", "decompose", "slice"], ["union", "compose"]],
    [kernel.CrossSection, ["offset", "subtract", "intersect", "decompose", "simplify"], ["ofPolygons", "compose"]],
  ] as const) {
    for (const [owner, list] of [[Object.getPrototypeOf(Class.prototype), names], [Class, statics]] as Array<[Record<string, (...args: unknown[]) => unknown>, readonly string[]]>) {
      for (const name of list) {
        const real = owner[name];
        owner[name] = function (this: unknown, ...args: unknown[]) {
          if (inside) return real.apply(this, args);
          calls += 1;
          if (calls === failAt) throw new Error("planned");
          inside = true;
          try {
            const made = real.apply(this, args);
            note(made);
            return made;
          } finally {
            inside = false;
          }
        };
        undo.push(() => {
          owner[name] = real;
        });
      }
    }
  }
  let base = Object.getPrototypeOf(kernel.Manifold.prototype);
  while (!Object.hasOwn(base, "delete")) base = Object.getPrototypeOf(base);
  const free = base.delete;
  base.delete = function (this: unknown) {
    live.delete(this);
    return free.apply(this);
  };
  undo.push(() => {
    base.delete = free;
  });
  return { live, calls: () => calls };
}

/** Bodies in the scene's frame (y up), 14 mm apart: the kinds one after the other. */
function plate(kernel: Kernel, count: number, kinds: Array<"box" | "pin" | "ball" | "cup" | "arm">): Body[] {
  const { Manifold } = kernel;
  const side = Math.ceil(Math.sqrt(count));
  return Array.from({ length: count }, (_, index) => {
    const kind = kinds[index % kinds.length];
    const upright = kind === "box" ? Manifold.cube([8, 7, 5], true).translate([0, 0, 2.5])
      : kind === "pin" ? Manifold.cylinder(6, 0.7, 0.7, 24)
        : kind === "ball" ? Manifold.sphere(4, 24).translate([0, 0, 4])
          : kind === "cup" ? Manifold.cylinder(5, 4, 4, 32).subtract(Manifold.cylinder(5, 3.7, 3.7, 32).translate([0, 0, 1]))
            : Manifold.cube([2, 6, 5], true).translate([0, 0, 2.5]).add(Manifold.cube([10, 6, 1], true).translate([0, 0, 5]));
    return upright.rotate([-90, 0, 0]).rotate([0, index * 7, 0]).translate([(index % side) * 14, 0, Math.floor(index / side) * 14]);
  });
}

function check(kernel: Kernel, bodies: Body[], inGroups: boolean, options: Partial<LayerCheckOptions> = {}, stopped?: () => boolean): LayerCheckResult {
  const whole = kernel.Manifold.union(bodies);
  try {
    return checkLayersOfSolid(kernel, whole, options, [], { stopped }, [], inGroups ? bodies : []);
  } finally {
    whole.delete();
  }
}

describe("layer check with many parts (gp33-13)", () => {
  it("asks for no offset in the layers of a plate where every wall stands upright", async () => {
    const kernel = await kernelPromise;
    const bodies = plate(kernel, 9, ["box"]);
    let offsets = 0;
    watch(kernel.CrossSection.prototype, "offset", () => (offsets += 1));
    const result = check(kernel, bodies, true);
    expect(result.findings).toEqual([]);
    expect(result.layers).toHaveLength(25);
    // Two for the walls of the first layer; it was three in every layer, 74 in all.
    expect(offsets).toBeLessThanOrEqual(4);
  });

  it("looks only at the part whose outline changes, and finds the same", async () => {
    const kernel = await kernelPromise;
    const bodies = plate(kernel, 9, ["box", "box", "box", "box", "ball", "box", "box", "box", "box"]);
    let most = 0;
    let layers = 0;
    watch(kernel.CrossSection.prototype, "offset", (self, args) => {
      if ((args[0] as number) >= 0 || (layers += 1) === 1) return;
      most = Math.max(most, (self as { numContour: () => number }).numContour());
    });
    const result = check(kernel, bodies, true);
    // None at all now: the ball's outline is thick and convex, and needs no offset to be known as such.
    expect(most).toBeLessThanOrEqual(1);
    expect(result.findings.map((finding) => finding.kind)).toContain("overhang");
  });

  it("holds each part against those near it, not against the whole plate", async () => {
    const kernel = await kernelPromise;
    const bodies = plate(kernel, 25, ["pin", "ball"]);
    let most = 0;
    watch(kernel.CrossSection.prototype, "intersect", (_, args) => (most = Math.max(most, (args[0] as { numContour: () => number }).numContour())));
    const result = check(kernel, bodies, true);
    expect(result.findings.filter((finding) => finding.kind === "adhesion")).toHaveLength(25);
    expect(result.findings.filter((finding) => finding.kind === "overhang").length).toBeGreaterThan(10);
    expect(most).toBeLessThan(5);
  });

  it("says the same whether the bodies are handed over one by one or as a whole", async () => {
    const kernel = await kernelPromise;
    const bodies = plate(kernel, 20, ["arm", "cup", "pin", "ball", "box"]);
    const { millis: _a, ...whole } = check(kernel, bodies, false);
    const { millis: _b, ...groups } = check(kernel, bodies, true);
    expect(groups).toEqual(whole);
    const kinds = new Set(whole.findings.map((finding) => finding.kind));
    for (const kind of ["unsupported", "thinWall", "smallIsland", "overhang", "adhesion"] as const) expect(kinds).toContain(kind);
  });

  it("does not take a part for loose that stands at the edge of the box round two others", async () => {
    const kernel = await kernelPromise;
    const { Manifold } = kernel;
    // Two bars in an L, close to each other, one with a ledge at 4 mm. The pin widens by a hair on its way up, too
    // little to be looked at itself, and right at that height it reaches the edge of the box round both bars, x = 30.
    const bars = [
      Manifold.cube([30, 2, 6]).add(Manifold.cube([30, 8, 2]).translate([0, -6, 4])),
      Manifold.cube([2, 30, 6]).translate([0, 2.3, 0]),
    ];
    const pin = Manifold.cylinder(6, 2, 2.0005, 48).translate([32 + 0.0005 * 4 / 6, 20, 0]);
    const bodies = [...bars, pin].map((body) => body.rotate([-90, 0, 0]));
    const { millis: _a, ...groups } = check(kernel, bodies, true);
    expect(groups.findings.map((finding) => finding.kind)).toEqual(["unsupported"]);
    expect(groups.findings[0].box.max[0]).toBeLessThan(30.001);
    const { millis: _b, ...whole } = check(kernel, bodies, false);
    expect(groups).toEqual(whole);
  });

  it("frees every kernel object, also when it is stopped or the kernel fails on the way", async () => {
    const kernel = await kernelPromise;
    const bodies = plate(kernel, 10, ["arm", "cup", "pin", "ball", "box"]);
    const run = (failAt?: number, stopped?: () => boolean) => {
      const { live, calls } = watchHandles(kernel, failAt);
      let failed = "";
      try {
        check(kernel, bodies, true, { layerHeight: 0.5 }, stopped);
      } catch (error) {
        failed = (error as Error).message;
      }
      const left = live.size;
      const made = calls();
      while (undo.length) undo.pop()!();
      return { left, failed, made };
    };
    const full = run();
    expect(full).toMatchObject({ left: 0, failed: "" });
    let asked = 0;
    expect(run(undefined, () => (asked += 1) > 1)).toMatchObject({ left: 0, failed: "stopped" });
    // The first call joins the plate here, outside the check.
    for (let step = 1; step <= 15; step += 1) {
      expect(run(1 + Math.floor((full.made * step) / 16))).toMatchObject({ left: 0, failed: "planned" });
    }
  }, 10_000);
});

describe("the separate parts of one mesh (gp33-13)", () => {
  it("reads the box of each body once, however many cavities there are, and gives each its own", async () => {
    const kernel = await kernelPromise;
    const { Manifold } = kernel;
    const hollow = Array.from({ length: 12 }, (_, index) => Manifold.cube([10, 10, 10], true).subtract(Manifold.sphere(3 + index * 0.1, 12)).translate([index * 12, 0, 0]));
    const whole = Manifold.union(hollow);
    let boxes = 0;
    watch(Manifold.prototype, "boundingBox", () => (boxes += 1));
    const created: Body[] = [];
    const parts = separateParts(kernel, whole, created as never);
    expect(parts).toHaveLength(12);
    // One for each body and each cavity; every cavity asked all bodies again, 156 in all.
    expect(boxes).toBeLessThanOrEqual(24);
    parts.forEach((part) => {
      const index = Math.round(((part.boundingBox().min[0] + part.boundingBox().max[0]) / 2) / 12);
      expect(part.volume()).toBeCloseTo(hollow[index].volume(), 3);
    });
  });
});

describe("stopping the layer check outside its layers (gp33-13, second round)", () => {
  const box = (id: string, x: number) => ({
    id, name: id, kind: "box", color: "#888888", x, z: 0, elevation: 0, rotation: 0, size: 10, width: 10, depth: 10, height: 10, locked: false, hidden: false,
  }) as unknown as WorkplaneShape;
  // Two pairs of overlapping boxes: the whole is joined, and each pair again.
  const design = [box("a", 0), box("b", 5), box("c", 40), box("d", 45)];
  const kernelOfTheApp = async () => {
    setManifoldAssetBase(pathToFileURL(path.resolve("node_modules/manifold-3d") + path.sep).href);
    return await getManifoldRuntime() as unknown as Kernel;
  };

  it("builds and joins nothing when it is stopped before it begins", async () => {
    const { live, calls } = watchHandles(await kernelOfTheApp());
    await expect(checkLayers(design, {}, { stopped: () => true })).rejects.toThrow("stopped");
    expect(calls()).toBe(0);
    expect(live.size).toBe(0);
  });

  it("stops between joining the whole and its groups", async () => {
    const kernel = await kernelOfTheApp();
    const { live } = watchHandles(kernel);
    let joined = 0;
    const real = kernel.Manifold.union;
    (kernel.Manifold as unknown as { union: unknown }).union = (...args: unknown[]) => {
      joined += 1;
      return (real as (...list: unknown[]) => unknown).apply(kernel.Manifold, args);
    };
    undo.push(() => {
      kernel.Manifold.union = real;
    });
    await expect(checkLayers(design, {}, { stopped: () => joined > 0 })).rejects.toThrow("stopped");
    expect(joined).toBe(1);
    expect(live.size).toBe(0);
  });

  it("stops in the contact with the plate, after the last layer", async () => {
    const { live } = watchHandles(await kernelOfTheApp());
    let done = false;
    await expect(checkLayers(design, {}, { progress: (share) => { done = share >= 1; }, stopped: () => done })).rejects.toThrow("stopped");
    expect(live.size).toBe(0);
  });

  it("goes on with the whole when a group cannot be joined on its own", async () => {
    const kernel = await kernelOfTheApp();
    const { millis: _a, ...expected } = await checkLayers(design);
    const real = kernel.Manifold.union;
    let joined = 0;
    (kernel.Manifold as unknown as { union: unknown }).union = (...args: unknown[]) => {
      joined += 1;
      return joined === 2 ? kernel.Manifold.cube([Number.NaN, 1, 1]) : (real as (...list: unknown[]) => unknown).apply(kernel.Manifold, args);
    };
    undo.push(() => {
      kernel.Manifold.union = real;
    });
    const { millis: _b, ...found } = await checkLayers(design);
    expect(joined).toBeGreaterThanOrEqual(2);
    expect(found).toEqual(expected);
  });
});
