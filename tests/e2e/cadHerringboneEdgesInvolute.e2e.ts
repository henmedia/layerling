import { describe, expect, it } from "vitest";
import type { WorkplaneShape } from "@/types/layerling";
import { ask, meshVolume, prepareHerringboneGear } from "./helpers/herringboneEdgesHarness";

/*
 * The involute herringbone gear through the edge tool's worker (#1007).
 * Kept in its own file so it runs in parallel with cadHerringboneEdges.e2e.ts.
 */

describe("the herringbone gear in the edge tool's worker: involute teeth (#1007)", () => {
  const involuteShape = { id: "g", name: "Gear", kind: "gear", color: "#888888", x: 0, z: 0, elevation: 0, rotation: 0, width: 28, depth: 28, size: 28, height: 6, teeth: 12, centerHoleSize: 5, gearType: "herringbone", gearProfile: "involute", gearPressureAngle: 20, gearBacklash: 0.2, helixAngle: 22.5, helixQuality: 16 } as WorkplaneShape;

  it("rounds the ends of one with involute teeth on their own", async () => {
    const { ready, offered, drawn } = await prepareHerringboneGear("involute", involuteShape);
    const at = (y: number) => ready.edges.filter((edge) => offered.has(edge.id) && edge.points.every((value, index) => index % 3 !== 1 || Math.abs(value - y) < 1e-6)).map((edge) => edge.id);
    const edgeIds = [...at(0), ...at(6)];
    expect(edgeIds.length).toBeGreaterThan(0);
    const treated = await ask({ type: "preview", kind: "fillet", edgeIds, amount: 0.2, quality: "standard", chamferAngle: 45 });
    if (treated.type !== "preview") throw new Error("no preview");
    expect(Math.abs(meshVolume(treated.positions, treated.indices) - drawn) / drawn).toBeLessThan(0.01);
  }, 300_000);

  it("rounds the middle edges of one with involute teeth on their own", async () => {
    const { ready, offered, drawn } = await prepareHerringboneGear("involute", involuteShape);
    const at = (y: number) => ready.edges.filter((edge) => offered.has(edge.id) && edge.points.every((value, index) => index % 3 !== 1 || Math.abs(value - y) < 1e-6)).map((edge) => edge.id);
    const edgeIds = at(3);
    expect(edgeIds.length).toBeGreaterThan(0);
    const treated = await ask({ type: "preview", kind: "fillet", edgeIds, amount: 0.2, quality: "standard", chamferAngle: 45 });
    if (treated.type !== "preview") throw new Error("no preview");
    expect(Math.abs(meshVolume(treated.positions, treated.indices) - drawn) / drawn).toBeLessThan(0.01);
  }, 300_000);

  it("refuses rounding all offered edges of one with involute teeth at once", async () => {
    const { offered } = await prepareHerringboneGear("involute", involuteShape);
    await expect(ask({ type: "preview", kind: "fillet", edgeIds: [...offered], amount: 0.2, quality: "standard", chamferAngle: 45 })).rejects.toThrow();
  }, 300_000);
});
