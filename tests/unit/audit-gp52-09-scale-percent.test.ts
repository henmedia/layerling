import { describe, expect, it } from "vitest";
import { scaleShapesByPercent, worldBoxOfShapes } from "@/lib/scaleByPercent";
import { canonicalizeShape, shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

function makeFlatLithophane(overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return canonicalizeShape({
    id: "litho-1",
    kind: "lithophane",
    name: "Lithophane",
    x: 0,
    z: 0,
    elevation: 0,
    size: 120,
    width: 120,
    depth: 3,
    height: 90,
    rotation: 0,
    color: "#f5f5f5",
    lithophane: { form: "flat", detail: 0.5 },
    ...overrides,
  });
}

function makeBarStand(overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return canonicalizeShape({
    id: "stand-1",
    kind: "lithophaneStand",
    name: "Stand",
    x: 0,
    z: 0,
    elevation: 0,
    size: 60,
    width: 60,
    depth: 30,
    height: 14,
    rotation: 0,
    color: "#8a6f55",
    lithophaneStand: { form: "bar", grip: 8, wall: 3 },
    ...overrides,
  });
}

describe("Audit GP52-09: scaleShapesByPercent keeps lithophane and stand anchored on the plate", () => {
  it("keeps a flat lithophane lying on its back on y = 0 when scaled up or down by percent", () => {
    const lying = makeFlatLithophane({ rotationX: 90, elevation: (3 - 90) / 2 });
    expect(worldBoxOfShapes([lying]).min.y).toBeCloseTo(0, 6);

    for (const percent of [200, 50]) {
      const scaled = scaleShapesByPercent([lying], percent, "each", () => 1000);
      expect(scaled.ok).toBe(true);
      if (!scaled.ok) continue;
      const after = canonicalizeShape({ ...lying, ...scaled.patches[0].patch });
      expect(shapeDepth(after)).toBeCloseTo(3, 6);
      expect(worldBoxOfShapes([after]).min.y).toBeCloseTo(0, 3);
    }
  });

  it("keeps a lying lithophane stand anchored on y = 0 when scaling hits its slot minimum", () => {
    const stand = makeBarStand({ rotationX: 90 });
    const startMinY = worldBoxOfShapes([stand]).min.y;
    const grounded = { ...stand, elevation: (stand.elevation ?? 0) - startMinY };
    expect(worldBoxOfShapes([grounded]).min.y).toBeCloseTo(0, 6);

    const scaled = scaleShapesByPercent([grounded], 25, "each", () => 1000);
    expect(scaled.ok).toBe(true);
    if (!scaled.ok) return;
    const after = canonicalizeShape({ ...grounded, ...scaled.patches[0].patch });
    expect(shapeWidth(after)).toBeGreaterThan(0);
    expect(worldBoxOfShapes([after]).min.y).toBeCloseTo(0, 3);
  });
});
