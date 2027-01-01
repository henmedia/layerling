import { describe, expect, it } from "vitest";
import { linearCarriageShape } from "@/lib/editorLinearRail";
import { hollowedAlreadyRefusal } from "@/lib/hollowRoom";
import { CANNOT_HOLLOW_MESSAGE, TOO_THICK_MESSAGE } from "@/lib/shellLimits";

describe("gp48-31: fast-fail hollowing refusal for linear carriages", () => {
  it("refuses default MGN12 carriages immediately with CANNOT_HOLLOW_MESSAGE (or TOO_THICK_MESSAGE past box)", () => {
    for (const type of ["c", "h"] as const) {
      const carriage = linearCarriageShape({ size: "mgn12", type, clearance: 0 });
      const t0 = performance.now();
      expect(hollowedAlreadyRefusal(carriage, 2, "top")).toBe(CANNOT_HOLLOW_MESSAGE);
      expect(hollowedAlreadyRefusal(carriage, 0.5, "top")).toBe(CANNOT_HOLLOW_MESSAGE);
      expect(hollowedAlreadyRefusal(carriage, 0.2, "none")).toBe(CANNOT_HOLLOW_MESSAGE);
      expect(hollowedAlreadyRefusal(carriage, 2, ["front"])).toBe(CANNOT_HOLLOW_MESSAGE);
      expect(hollowedAlreadyRefusal(carriage, 10, "top")).toBe(TOO_THICK_MESSAGE);
      expect(hollowedAlreadyRefusal(carriage, 5, "none")).toBe(TOO_THICK_MESSAGE);
      // Preparing the body first took 5 to 8 seconds; a busy CI computer needs just over 100 ms for the quick way.
      expect(performance.now() - t0).toBeLessThan(1000);
    }
  });

  it("refuses carriages with screw-hole extensions or slot-overlapping cap screws immediately", () => {
    const withReach = linearCarriageShape({ size: "mgn9", type: "h", clearance: 0, holeReach: 6 });
    expect(hollowedAlreadyRefusal(withReach, 0.2, "top")).toBe(CANNOT_HOLLOW_MESSAGE);
    expect(hollowedAlreadyRefusal(withReach, 2, "top")).toBe(CANNOT_HOLLOW_MESSAGE);

    const mgn9WideGap = linearCarriageShape({ size: "mgn9", type: "h", clearance: 0, slotGap: 0.5 });
    expect(hollowedAlreadyRefusal(mgn9WideGap, 0.2, "top")).toBe(CANNOT_HOLLOW_MESSAGE);
    expect(hollowedAlreadyRefusal(mgn9WideGap, 2, "none")).toBe(CANNOT_HOLLOW_MESSAGE);
  });

  it("keeps working thin-wall cases open while refusing walls >= 0.5 mm with TOO_THICK_MESSAGE", () => {
    for (const settings of [
      { size: "mgn9" as const, type: "h" as const, clearance: 0 },
      { size: "mgn9" as const, type: "c" as const, clearance: 0 },
      { size: "mgn12" as const, type: "h" as const, clearance: 0, slotGap: 0.05 },
      { size: "mgn12" as const, type: "c" as const, clearance: 0, slotGap: 0.05 },
      { size: "mgn12" as const, type: "h" as const, clearance: 0, slotGap: 0.1 },
    ]) {
      const carriage = linearCarriageShape(settings);
      expect(hollowedAlreadyRefusal(carriage, 0.2, "top")).toBeNull();
      expect(hollowedAlreadyRefusal(carriage, 0.4, "top")).toBeNull();
      expect(hollowedAlreadyRefusal(carriage, 0.5, "top")).toBe(TOO_THICK_MESSAGE);
      expect(hollowedAlreadyRefusal(carriage, 2, "top")).toBe(TOO_THICK_MESSAGE);
    }
  });

  it("does not refuse cut carriages, scaled/edited carriages, or non-axis-aligned open sides", () => {
    const cut = linearCarriageShape({ size: "mgn12", type: "h", clearance: 0, cut: true });
    expect(hollowedAlreadyRefusal(cut, 2, "top")).toBeNull();

    const scaled = { ...linearCarriageShape({ size: "mgn12", type: "h", clearance: 0 }), width: 200, height: 50, depth: 100 };
    expect(hollowedAlreadyRefusal(scaled, 2, "top")).toBeNull();

    const rotatedSide = { ...linearCarriageShape({ size: "mgn12", type: "h", clearance: 0 }), rotation: 30 };
    // Top is still flat under a Y rotation, front is not.
    expect(hollowedAlreadyRefusal(rotatedSide, 2, "top")).toBe(CANNOT_HOLLOW_MESSAGE);
    expect(hollowedAlreadyRefusal(rotatedSide, 2, ["front"])).toBeNull();

    const tilted = { ...linearCarriageShape({ size: "mgn12", type: "h", clearance: 0 }), rotationX: 30 };
    expect(hollowedAlreadyRefusal(tilted, 2, "top")).toBeNull();
    expect(hollowedAlreadyRefusal(tilted, 2, "none")).toBe(CANNOT_HOLLOW_MESSAGE);
  });
});
