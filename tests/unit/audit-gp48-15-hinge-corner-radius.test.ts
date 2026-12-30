import { describe, expect, it } from "vitest";
import { hingeLocalParts, hingePlan } from "@/lib/hingeGeometry";
import { hingeWorldParts } from "@/lib/hingeParts";
import type { WorkplaneShape } from "@/types/layerling";

function hingeShape(overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return {
    id: "hinge-corner-test",
    name: "Hinge",
    kind: "hinge",
    color: "#3b82f6",
    x: 0,
    z: 0,
    elevation: 0,
    size: 40,
    width: 40,
    depth: 30,
    height: 6,
    rotation: 0,
    ...overrides,
  };
}

describe("hinge large corner radius exact parts (gp48-15)", () => {
  it("keeps full corner cylinders unchanged when 2*r <= half - start", () => {
    const shape = hingeShape({ width: 40, depth: 30, height: 6, hingeCornerRadius: 2 });
    const parts = hingeLocalParts(shape);
    const corners = parts.filter((p) => p.kind === "cylinder" && p.rotationZ !== 90);
    expect(corners).toHaveLength(4);
    for (const c of corners) {
      expect(c.cylinderAngle).toBeUndefined();
      expect(c.rotation).toBeUndefined();
    }
  });

  it("uses 90-degree quarter-cylinders when 2*r > half - start so corners never cross the leaf inner edge", () => {
    const shape = hingeShape({ width: 22.96, depth: 24.85, height: 6.78, hingeCornerRadius: 6.51 });
    const plan = hingePlan(shape);
    expect(2 * plan.cornerRadius).toBeGreaterThan(plan.depth / 2 - plan.leafStart);

    const parts = hingeLocalParts(shape);
    const corners = parts.filter((p) => p.kind === "cylinder" && p.rotationZ !== 90);
    expect(corners).toHaveLength(4);
    for (const c of corners) {
      expect(c.cylinderAngle).toBe(90);
      expect([0, 90, -90, 180]).toContain(c.rotation);
    }

    const world = hingeWorldParts({ ...shape, mirrorX: true, rotation: 37, hingeAngle: 45 });
    const worldCorners = world.filter((p) => p.kind === "cylinder" && p.cylinderAngle === 90);
    expect(worldCorners).toHaveLength(4);
    for (const wc of worldCorners) {
      expect(wc.mirrorX).toBe(true);
    }
  });
});
