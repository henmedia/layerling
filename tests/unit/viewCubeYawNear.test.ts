import { describe, expect, it } from "vitest";
import { viewCubeYawNear } from "@/lib/viewCubeDrag";

describe("the view cube turns the short way past the back (Discussion #2325)", () => {
  it("keeps going past 180 instead of jumping to -180", () => {
    expect(viewCubeYawNear(-175, 175)).toBe(185);
    expect(viewCubeYawNear(175, -175)).toBe(175 - 360);
  });

  it("carries on over more than one turn, and leaves small steps alone", () => {
    let shown = 0;
    // A view turned round twice in steps of 15: the yaw as atan2 gives it wraps, the drawn one never jumps.
    for (let step = 1; step <= 48; step += 1) {
      const turned = step * 15;
      const yaw = ((turned + 180) % 360) - 180;
      const next = viewCubeYawNear(yaw, shown);
      expect(Math.abs(next - shown)).toBeCloseTo(15, 9);
      shown = next;
    }
    expect(shown).toBe(720);
    expect(viewCubeYawNear(30, 20)).toBe(30);
  });

  it("takes the yaw as it is without one drawn before", () => {
    expect(viewCubeYawNear(-170, undefined)).toBe(-170);
    expect(viewCubeYawNear(-170, Number.NaN)).toBe(-170);
  });
});
