import { describe, expect, it } from "vitest";
import type { WorkplaneShape } from "@/types/layerling";
import { ask, prepareHerringboneGear } from "./helpers/herringboneEdgesHarness";

/*
 * The involute herringbone gear through the edge tool's worker (#1007): all edges refused.
 * Kept in its own file so it runs in parallel with cadHerringboneEdges.e2e.ts,
 * cadHerringboneEdgesInvolute.e2e.ts and cadHerringboneEdgesInvoluteMiddle.e2e.ts.
 */

describe("the herringbone gear in the edge tool's worker: involute teeth all (#1007)", () => {
  const involuteShape = { id: "g", name: "Gear", kind: "gear", color: "#888888", x: 0, z: 0, elevation: 0, rotation: 0, width: 28, depth: 28, size: 28, height: 6, teeth: 12, centerHoleSize: 5, gearType: "herringbone", gearProfile: "involute", gearPressureAngle: 20, gearBacklash: 0.2, helixAngle: 22.5, helixQuality: 16 } as WorkplaneShape;

  it("refuses rounding all offered edges of one with involute teeth at once", async () => {
    const { offered } = await prepareHerringboneGear("involute", involuteShape);
    await expect(ask({ type: "preview", kind: "fillet", edgeIds: [...offered], amount: 0.2, quality: "standard", chamferAngle: 45 })).rejects.toThrow();
  }, 300_000);
});
