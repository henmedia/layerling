import { beforeAll, describe, expect, it } from "vitest";
import manifoldModule, { type ManifoldToplevel } from "manifold-3d";
import { applySplitConnectors, planSplitConnectors, type ManifoldSolid } from "@/lib/manifoldSplit";
import { MAX_SNAP_DEPTH, normalizeSplitConnectorOptions, snapFinMeasures, SPLIT_CONNECTOR_DEFAULTS } from "@/lib/splitConnectors";

/*
 * Because snapSlotProbe narrows to a 2 mm tip at the floor of a deep slot, its top 0.6 mm + slot tip represent
 * under 1 % of the wide probe's volume (1 - PROBE_INSIDE). A narrow cavity/channel behind the slot tip (outside
 * snapDimpleProbe's side boxes) therefore passed fits() and was breached by snapSlotCutter. Checking the actual
 * slot cavity itself against the half refuses spots that would breach while leaving every sound half unchanged.
 */

let runtime: ManifoldToplevel;

beforeAll(async () => {
  runtime = await manifoldModule();
  runtime.setup();
});

const dispose = (values: { delete?: () => void }[]) => Array.from(new Set(values)).forEach((value) => value.delete?.());

describe("audit gp23-02: grip-fin slot never breaches an internal channel or stepped wall behind its tip", () => {
  it("refuses a spot where a narrow channel enters the tip of a deep slot (snapDepth 12 and 14)", () => {
    for (const snapDepth of [12, MAX_SNAP_DEPTH]) {
      const options = normalizeSplitConnectorOptions({ ...SPLIT_CONNECTOR_DEFAULTS, kind: "snaps", snapDepth, count: 1, spots: [[0, 22, 0]] });
      const measures = snapFinMeasures(options);
      const created: ManifoldSolid[] = [];
      try {
        const posBase = runtime.Manifold.cube([30, 44, 30]).translate([0, 0, -15]);
        // A 2 mm wide channel centered at t = 0 (clear of the side dimples) reaching 0.5 mm inside the slot floor.
        const channel = runtime.Manifold.cube([20, 4, 2]).translate([measures.slotDepth - 0.5, 20, -1]);
        const pos = posBase.subtract(channel);
        const neg = runtime.Manifold.cube([30, 44, 30]).translate([-30, 0, -15]);
        created.push(posBase, channel, pos, neg);

        const plan = planSplitConnectors(runtime, pos, neg, [1, 0, 0], 0, options, created);
        expect(plan.points).toEqual([]);
        expect(plan.tally.tooThin).toBe(1);
      } finally {
        dispose(created);
      }
    }
  });

  it("still places a deep slot when the channel stays safely behind the slot floor and skin", () => {
    for (const snapDepth of [8, 12, MAX_SNAP_DEPTH]) {
      const options = normalizeSplitConnectorOptions({ ...SPLIT_CONNECTOR_DEFAULTS, kind: "snaps", snapDepth, count: 1, spots: [[0, 22, 0]] });
      const measures = snapFinMeasures(options);
      const created: ManifoldSolid[] = [];
      try {
        const posBase = runtime.Manifold.cube([30, 44, 30]).translate([0, 0, -15]);
        // Rear bore starts 1.0 mm past slotDepth (beyond the 0.6 mm floor skin) and opens out the back face: completely sound.
        const channel = runtime.Manifold.cube([25, 4, 2]).translate([measures.slotDepth + 1.0, 20, -1]);
        const pos = posBase.subtract(channel);
        const neg = runtime.Manifold.cube([30, 44, 30]).translate([-30, 0, -15]);
        created.push(posBase, channel, pos, neg);

        const plan = planSplitConnectors(runtime, pos, neg, [1, 0, 0], 0, options, created);
        expect(plan.points).toHaveLength(1);
        const applied = applySplitConnectors(runtime, pos, neg, plan, options, { min: [-30, 0, -15], max: [30, 44, 15] }, created);
        expect(applied.positive.status()).toBe("NoError");
        expect(applied.positive.decompose()).toHaveLength(1);
      } finally {
        dispose(created);
      }
    }
  });
});
