import { describe, expect, it } from "vitest";
import { scaleShapesByPercent, worldBoxOfShapes } from "@/lib/scaleByPercent";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import type { WorkplaneShape } from "@/types/layerling";

function makePulley(overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const asset = toolbarShapeAssets.find((a) => a.kind === "pulley")!;
  return { ...makeShapeFromAsset(asset), id: "pulley-1", ...overrides };
}

describe("Audit gp10-02: scaleShapesByPercent keeps pulley bottom aligned after pulleySizedPatch", () => {
  it("has zero elevation drift on a tilted pulley after 100 rounds of 200% then 50%", () => {
    const orig = makePulley({ x: 5, z: -3, elevation: 23.55, rotation: 17.3, rotationX: 37.5, rotationZ: -90 });
    const origBottom = worldBoxOfShapes([orig]).min.y;
    let cur = { ...orig };
    for (let r = 0; r < 100; r += 1) {
      const up = scaleShapesByPercent([cur], 200, "each", () => 10000);
      expect(up.ok).toBe(true);
      if (!up.ok) return;
      const mid = { ...cur, ...up.patches[0].patch };
      expect(worldBoxOfShapes([mid]).min.y).toBeCloseTo(origBottom, 5);
      const down = scaleShapesByPercent([mid], 50, "each", () => 10000);
      expect(down.ok).toBe(true);
      if (!down.ok) return;
      cur = { ...mid, ...down.patches[0].patch };
    }
    expect(cur.elevation).toBeCloseTo(orig.elevation!, 4);
    expect(worldBoxOfShapes([cur]).min.y).toBeCloseTo(origBottom, 4);
  });

  it("keeps an upright pulley on the plate (minY = 0) when scaling clamps belt width", () => {
    const orig = makePulley({ x: 0, z: 0, elevation: 0, pulleyBeltWidth: 10 });
    // Scaling 500% asks for a height above MAX_PULLEY_BELT_WIDTH, so pulleySizedPatch clamps height.
    const res = scaleShapesByPercent([orig], 500, "each", () => 10000);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    const scaled = { ...orig, ...res.patches[0].patch };
    expect(worldBoxOfShapes([scaled]).min.y).toBeCloseTo(0, 5);
  });

  it("keeps upright pulleys within normal limits unchanged", () => {
    const orig = makePulley({ x: 10, z: -4, elevation: 0 });
    const res = scaleShapesByPercent([orig], 150, "each", () => 10000);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    const scaled = { ...orig, ...res.patches[0].patch };
    expect(scaled.elevation).toBe(0);
    expect(scaled.x).toBeCloseTo(10, 6);
    expect(scaled.z).toBeCloseTo(-4, 6);
  });
});
