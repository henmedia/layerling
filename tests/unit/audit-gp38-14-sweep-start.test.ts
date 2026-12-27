import { describe, expect, it } from "vitest";
import { sweepPlan } from "@/lib/cadSketchSweep";
import { sweepSketchProfile } from "@/lib/sweepSketch";

function makeIds() {
  let counter = 0;
  return (prefix: string) => `${prefix}-${++counter}`;
}

describe("Audit gp38-14: sweepSketchProfile keeps path start at path[0]", () => {
  it("does not reverse open paths heading toward -z when shorter than section height", () => {
    for (const section of [
      { kind: "rectangle" as const, width: 10, height: 15 },
      { kind: "rectangle" as const, width: 13, height: 29, wall: 4.1 },
      { kind: "circle" as const, width: 20 },
      { kind: "circle" as const, width: 20, wall: 3 },
    ]) {
      const profile = sweepSketchProfile(
        {
          path: [{ x: 0, z: 0 }, { x: 0, z: -10 }],
          section,
          anchor: "left",
          endSize: 50,
        },
        makeIds(),
      );
      const planned = sweepPlan(profile);
      expect("plan" in planned).toBe(true);
      if (!("plan" in planned)) continue;
      expect(planned.plan.path.steps[0].from.x).toBeCloseTo(0, 6);
      expect(planned.plan.path.steps[0].from.z).toBeCloseTo(0, 6);
    }
  });

  it("does not reverse U-shaped paths returning near -z above the first point", () => {
    const profile = sweepSketchProfile(
      {
        path: [{ x: 0, z: 0 }, { x: 40, z: 0 }, { x: 40, z: -10 }, { x: 0, z: -10 }],
        section: { kind: "rectangle", width: 10, height: 16 },
        endSize: 60,
      },
      makeIds(),
    );
    const planned = sweepPlan(profile);
    expect("plan" in planned).toBe(true);
    if ("plan" in planned) {
      expect(planned.plan.path.steps[0].from.x).toBeCloseTo(0, 6);
      expect(planned.plan.path.steps[0].from.z).toBeCloseTo(0, 6);
    }
  });
});
