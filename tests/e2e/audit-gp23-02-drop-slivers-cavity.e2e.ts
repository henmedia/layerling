import { beforeAll, describe, expect, it, vi } from "vitest";
import manifoldModule, { type ManifoldToplevel } from "manifold-3d";
import { applySplitConnectors, dropSplitSlivers, planSplitConnectors, type ManifoldSolid } from "@/lib/manifoldSplit";
import { normalizeSplitConnectorOptions, SPLIT_CONNECTOR_DEFAULTS } from "@/lib/splitConnectors";

/*
 * Dropping zero-thickness slivers or loose tooth splinters must keep internal closed cavities (and solids nested
 * inside them): Manifold.compose discards negative-volume shells, which silently filled hollowed halves solid
 * whenever any sliver or splinter was removed alongside the cavity.
 */

let runtime: ManifoldToplevel;

beforeAll(async () => {
  runtime = await manifoldModule();
  runtime.setup();
});

const dispose = (values: { delete?: () => void }[]) => Array.from(new Set(values)).forEach((value) => value.delete?.());

describe("audit gp23-02: dropSplitSlivers and dropToothSplinters preserve internal cavities", () => {
  it("keeps a hollowed half's cavity and nested core when dropSplitSlivers removes a thin sliver", () => {
    const created: ManifoldSolid[] = [];
    try {
      const outer = runtime.Manifold.cube([30, 40, 30]).translate([-30, 0, -15]);
      const cavity = runtime.Manifold.cube([10, 36, 26]).translate([-20, 2, -13]);
      const core = runtime.Manifold.cube([4, 4, 4]).translate([-17, 18, -2]);
      // A paper-thin detached sheet beside the hollowed body, as a cut along a coplanar face leaves behind.
      const sliver = runtime.Manifold.cube([1e-6, 10, 10]).translate([5, 10, -5]);
      const hollowWithSliver = outer.subtract(cavity).add(core).add(sliver);
      created.push(outer, cavity, core, sliver, hollowWithSliver);

      const cleaned = dropSplitSlivers(runtime, hollowWithSliver);
      created.push(...cleaned.created);
      expect(cleaned.solid).not.toBeNull();
      expect(cleaned.solid!.status()).toBe("NoError");
      // Expected volume: 36000 - 9360 + 64 = 26704 (without the cavity it jumped to 36064).
      expect(cleaned.solid!.volume()).toBeCloseTo(26704, 1);
      const shells = cleaned.solid!.decompose();
      created.push(...shells);
      expect(shells.filter((shell) => shell.volume() < 0)).toHaveLength(1);
    } finally {
      dispose(created);
    }
  });

  it("keeps a solid without cavities unchanged when dropSplitSlivers removes a sliver", () => {
    const created: ManifoldSolid[] = [];
    try {
      const body = runtime.Manifold.cube([30, 40, 30]);
      const sliver = runtime.Manifold.cube([1e-6, 10, 10]).translate([40, 10, 10]);
      const withSliver = body.add(sliver);
      created.push(body, sliver, withSliver);
      const cleaned = dropSplitSlivers(runtime, withSliver);
      created.push(...cleaned.created);
      expect(cleaned.solid).not.toBeNull();
      expect(cleaned.solid!.volume()).toBeCloseTo(36000, 2);
      expect(cleaned.solid!.decompose()).toHaveLength(1);
    } finally {
      dispose(created);
    }
  });

  it("keeps an internal cavity intact when interlocking teeth drop a tooth splinter", () => {
    const created: ManifoldSolid[] = [];
    const ofMesh = vi.spyOn(runtime.Manifold, "ofMesh");
    try {
      // A hollowed box with a 1 mm thin side rib (behind a back-relief and narrow slot) connected to the minus half
      // only at y in [0, 4]: triangle teeth slice the rib into disconnected splinters inside the tooth band, forcing
      // dropToothSplinters to rebuild the minus half through composePreservingCavities.
      const outer = runtime.Manifold.cube([60, 40, 30]).translate([-30, 0, -15]);
      const cavity = runtime.Manifold.cube([10, 30, 16]).translate([-25, 5, -10]);
      const backRelief = runtime.Manifold.cube([29, 40, 3]).translate([-30, 0, 12]);
      const slot = runtime.Manifold.cube([2, 36, 1]).translate([-1.5, 4, 11]);
      const body = outer.subtract(cavity).subtract(backRelief).subtract(slot);
      const [pos, neg] = body.splitByPlane([1, 0, 0], 0);
      created.push(outer, cavity, backRelief, slot, body, pos, neg);
      const teeth = normalizeSplitConnectorOptions({ ...SPLIT_CONNECTOR_DEFAULTS, kind: "teeth", teethShape: "triangle", teethDepth: 4 });
      const plan = planSplitConnectors(runtime, pos, neg, [1, 0, 0], 0, teeth, created);
      const applied = applySplitConnectors(runtime, pos, neg, plan, teeth, body.boundingBox(), created, body);
      const filled = applied.negative.intersect(cavity);
      const shells = applied.negative.decompose();
      created.push(filled, ...shells);
      expect(applied.negative.status()).toBe("NoError");
      expect(filled.volume()).toBeLessThan(1e-3);
      expect(shells.filter((shell) => shell.volume() < 0)).toHaveLength(1);
      expect(ofMesh).toHaveBeenCalledTimes(1);
    } finally {
      ofMesh.mockRestore();
      dispose(created);
    }
  });
});
