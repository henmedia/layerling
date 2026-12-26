import { describe, expect, it } from "vitest";
import { rulerTicks } from "@/lib/rulerDimensions";

describe("Audit gp35-74: rulerTicks keeps final tick on exact inch and metric boundaries", () => {
  it("includes the final whole-inch tick and label for every whole inch 1..50 (including 3, 6, 12, 24, 29, 48)", () => {
    for (let inches = 1; inches <= 50; inches += 1) {
      const ticks = rulerTicks(inches * 25.4, true);
      expect(ticks.length, `${inches} in tick count`).toBe(inches * 16 + 1);
      expect(ticks[ticks.length - 1]?.label, `${inches} in final label`).toBe(String(inches));
    }
  });

  it("includes the final millimetre tick when floating-point arithmetic is 1e-12 below an integer", () => {
    const ticks = rulerTicks(30 - 1e-12, false);
    expect(ticks.length).toBe(31);
    expect(ticks[ticks.length - 1]?.label).toBe("30");
  });
});
