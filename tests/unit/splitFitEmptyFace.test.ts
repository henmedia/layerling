import { describe, expect, it } from "vitest";
import Module from "manifold-3d";
import { planSplitConnectors } from "@/lib/manifoldSplit";
import { normalizeSplitConnectorOptions, SPLIT_CONNECTOR_DEFAULTS } from "@/lib/splitConnectors";

/*
 * Fit printer's divider strips (splitFit.ts) on a cut face that is empty: where the two halves do not meet at the plane,
 * no strip is laid, nothing is placed, and nothing is measured from the empty face's endless bounds.
 */
describe("Split to fit: a cut face with no material", () => {
  it("plans no connectors and no strips where the halves do not meet at the plane", { timeout: 120_000 }, async () => {
    const runtime = await Module();
    runtime.setup();
    const above = runtime.Manifold.cube([10, 10, 10]);
    const below = runtime.Manifold.cube([10, 10, 10]).translate([50, -10, 0]);
    const created: { delete?: () => void }[] = [];
    const options = normalizeSplitConnectorOptions({ kind: "plugs", count: 2 }, SPLIT_CONNECTOR_DEFAULTS);
    const plan = planSplitConnectors(runtime, above, below, [0, 1, 0], 0, options, created, undefined, [{ normal: [1, 0, 0], position: 5, clear: 3 }]);
    expect(plan.tally.placed).toBe(0);
    expect(plan.points?.length ?? 0).toBe(0);
    created.forEach((item) => item.delete?.());
    above.delete();
    below.delete();
  });
});
