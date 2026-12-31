import { describe, expect, it } from "vitest";
import { mcpPulleySizePatch } from "@/lib/mcpShapeSettings";
import { pulleyFootprint } from "@/lib/pulleyGeometry";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

// update_object's width, depth, size and height on a GT2 pulley were dropped without a word: canonicalizeShape sets
// the box back from the teeth and belt width. Now they set those, as a dragged handle does.
function pulley(): WorkplaneShape {
  return canonicalizeShape({ ...makeShapeFromAsset(toolbarShapeAssets.find((entry) => entry.kind === "pulley")!), id: "p", x: 0, z: 0, elevation: 0 } as WorkplaneShape);
}

function updated(shape: WorkplaneShape, patch: Partial<WorkplaneShape>) {
  return canonicalizeShape({ ...shape, ...patch, ...mcpPulleySizePatch(shape, patch) } as WorkplaneShape);
}

describe("update_object sizes a GT2 pulley", () => {
  it("turns a doubled width into about twice the teeth, and the box follows", () => {
    const start = pulley();
    const next = updated(start, { width: start.width * 2 });
    expect(next.teeth).toBeGreaterThan((start.teeth ?? 20) * 1.8);
    expect(next.width).toBeCloseTo(pulleyFootprint(next).width, 6);
    expect(Math.abs(next.width - start.width * 2)).toBeLessThan(2);
  });

  it("takes depth and size alike, and height as the belt width", () => {
    const start = pulley();
    expect(updated(start, { depth: start.width * 2 }).teeth).toBe(updated(start, { width: start.width * 2 }).teeth);
    expect(updated(start, { size: start.width * 2, width: start.width * 2, depth: start.width * 2 }).teeth).toBe(updated(start, { width: start.width * 2 }).teeth);
    const taller = updated(start, { height: start.height + 4 });
    expect(taller.pulleyBeltWidth).toBeCloseTo((start.pulleyBeltWidth ?? 7) + 4, 6);
    expect(taller.teeth).toBe(start.teeth);
  });

  it("lets teeth or a belt width in the same call win", () => {
    const start = pulley();
    const next = updated(start, { width: start.width * 3, teeth: 30, height: 50, pulleyBeltWidth: 9 });
    expect(next.teeth).toBe(30);
    expect(next.pulleyBeltWidth).toBe(9);
  });

  it("leaves other shapes and a pulley without a size alone", () => {
    expect(mcpPulleySizePatch({ ...pulley(), kind: "box" } as WorkplaneShape, { width: 50 })).toEqual({});
    expect(mcpPulleySizePatch(pulley(), { color: "#ff0000" })).toEqual({});
  });

  it("sizes the box again when only the bore's form or slot changes", () => {
    const start = canonicalizeShape({ ...pulley(), pulleyFlange: 0, pulleyHubHeight: 0, pulleyBeltWidth: 7, pulleyThrustRing: true, centerHoleSize: 6.8 } as WorkplaneShape);
    for (const patch of [{ boreForm: "keyway" as const }, { boreForm: "keyway" as const, boreFlat: 0.3, boreKeyWidth: 1 }]) {
      const next = { ...start, ...patch } as WorkplaneShape;
      const sized = mcpPulleySizePatch(start, patch);
      expect(sized.height).toBeCloseTo(pulleyFootprint(next).height, 6);
      expect(sized.width).toBeCloseTo(pulleyFootprint(next).width, 6);
    }
  });
});
