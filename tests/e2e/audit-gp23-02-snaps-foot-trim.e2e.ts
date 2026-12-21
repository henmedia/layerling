import { beforeAll, describe, expect, it } from "vitest";
import manifoldModule, { type ManifoldToplevel } from "manifold-3d";
import { applySplitConnectors, planSplitConnectors, type ManifoldSolid } from "@/lib/manifoldSplit";
import { normalizeSplitConnectorOptions, SPLIT_CONNECTOR_DEFAULTS, type SplitConnectorOptions } from "@/lib/splitConnectors";

/*
 * Grip fins extend CONNECTOR_OVERLAP (0.5 mm) into the minus half to join cleanly without a coplanar skin.
 * When the minus half is thinner than that overlap, or holds an internal cavity right behind the cut face,
 * that foot must stay inside the minus half instead of protruding out its back wall or into the cavity.
 */

let runtime: ManifoldToplevel;

beforeAll(async () => {
  runtime = await manifoldModule();
  runtime.setup();
});

const dispose = (values: { delete?: () => void }[]) => Array.from(new Set(values)).forEach((value) => value.delete?.());
const snaps: SplitConnectorOptions = normalizeSplitConnectorOptions({ ...SPLIT_CONNECTOR_DEFAULTS, kind: "snaps" });

describe("audit gp23-02: grip fins root foot stays inside the minus half", () => {
  it("does not poke out the back of a thin minus half (< 0.5 mm)", () => {
    const created: ManifoldSolid[] = [];
    try {
      const pos = runtime.Manifold.cube([30, 40, 30]).translate([0, 0, -15]);
      const neg = runtime.Manifold.cube([0.3, 40, 30]).translate([-0.3, 0, -15]);
      created.push(pos, neg);
      const plan = planSplitConnectors(runtime, pos, neg, [1, 0, 0], 0, snaps, created);
      expect(plan.points.length).toBeGreaterThan(0);
      const applied = applySplitConnectors(runtime, pos, neg, plan, snaps, { min: [-0.3, 0, -15], max: [30, 40, 15] }, created);
      expect(applied.negative.status()).toBe("NoError");
      expect(applied.negative.decompose()).toHaveLength(1);
      // Nothing on the minus side may protrude past the original back face at x = -0.3.
      expect(applied.negative.boundingBox().min[0]).toBeGreaterThanOrEqual(-0.3 - 1e-4);
      // Fins still stand out on the plus side to their full 8 mm depth.
      expect(applied.negative.boundingBox().max[0]).toBeCloseTo(8, 2);
    } finally {
      dispose(created);
    }
  });

  it("does not poke into an internal cavity 0.2 mm behind the cut face on the minus half", () => {
    const created: ManifoldSolid[] = [];
    try {
      const pos = runtime.Manifold.cube([30, 40, 30]).translate([0, 0, -15]);
      const negOuter = runtime.Manifold.cube([30, 40, 30]).translate([-30, 0, -15]);
      const cavity = runtime.Manifold.cube([10, 36, 26]).translate([-10.2, 2, -13]);
      const neg = negOuter.subtract(cavity);
      created.push(pos, negOuter, cavity, neg);
      const plan = planSplitConnectors(runtime, pos, neg, [1, 0, 0], 0, snaps, created);
      expect(plan.points.length).toBeGreaterThan(0);
      const applied = applySplitConnectors(runtime, pos, neg, plan, snaps, { min: [-30, 0, -15], max: [30, 40, 15] }, created);
      const cavityInset = runtime.Manifold.cube([9.99, 35.99, 25.99]).translate([-10.195, 2.005, -12.995]);
      const insideCavity = applied.negative.intersect(cavityInset);
      created.push(cavityInset, insideCavity);
      expect(applied.negative.status()).toBe("NoError");
      // Before the fix, 44.88 mm³ of fin root protruded 0.3 mm into the cavity.
      expect(insideCavity.volume()).toBeLessThan(1e-6);
      // Still one outer solid shell and one inner cavity shell, and fins reach full depth.
      const shells = applied.negative.decompose();
      created.push(...shells);
      expect(shells.filter((shell) => shell.volume() > 0)).toHaveLength(1);
      expect(shells.filter((shell) => shell.volume() < 0)).toHaveLength(1);
      expect(applied.negative.boundingBox().max[0]).toBeCloseTo(8, 2);
    } finally {
      dispose(created);
    }
  });

  it("keeps a normal thick minus half unchanged and watertight", () => {
    const created: ManifoldSolid[] = [];
    try {
      const pos = runtime.Manifold.cube([30, 40, 30]).translate([0, 0, -15]);
      const neg = runtime.Manifold.cube([30, 40, 30]).translate([-30, 0, -15]);
      created.push(pos, neg);
      const plan = planSplitConnectors(runtime, pos, neg, [1, 0, 0], 0, snaps, created);
      expect(plan.points).toHaveLength(2);
      const applied = applySplitConnectors(runtime, pos, neg, plan, snaps, { min: [-30, 0, -15], max: [30, 40, 15] }, created);
      expect(applied.negative.status()).toBe("NoError");
      expect(applied.negative.decompose()).toHaveLength(1);
      expect(applied.negative.boundingBox().min[0]).toBeCloseTo(-30, 4);
      expect(applied.negative.boundingBox().max[0]).toBeCloseTo(8, 2);
    } finally {
      dispose(created);
    }
  });
});
