import { describe, expect, it } from "vitest";
import { formatClearanceLength, formatPrintCheckArea } from "@/components/workplane/checkResultPlaces";
import type { WorkplaneWorkspaceSettings } from "@/types/layerling";

const ws = (units: WorkplaneWorkspaceSettings["units"], scale: WorkplaneWorkspaceSettings["scale"]) => ({ units, scale });

describe("Audit gp45-03: formatClearanceLength and formatPrintCheckArea keep tiny positive measures non-zero", () => {
  it("formats tiny positive gaps above CLEARANCE_TOUCH_MM without rounding to 0 in mm, cm, in and m", () => {
    expect(formatClearanceLength(0.002, ws("Metric (Default)", "1:1 (millimeters)"))).toBe("0.002 mm");
    expect(formatClearanceLength(0.002, ws("Metric (Default)", "1:10 (centimeters)"))).toBe("0.0002 cm");
    expect(formatClearanceLength(0.01, ws("Imperial", "1:1 (inches)"))).toBe("0.0004 in");
    expect(formatClearanceLength(0.002, ws("Imperial", "1:1 (inches)"))).toBe("0.00008 in");
    expect(formatClearanceLength(0.002, ws("Metric (Default)", "1:1000 (meters)"))).toBe("0.000002 m");
  });

  it("keeps exact zero and normal lengths formatted identically", () => {
    expect(formatClearanceLength(0, ws("Metric (Default)", "1:1 (millimeters)"))).toBe("0.00 mm");
    expect(formatClearanceLength(0.2, ws("Metric (Default)", "1:1 (millimeters)"))).toBe("0.20 mm");
    expect(formatClearanceLength(0.2, ws("Imperial", "1:1 (inches)"))).toBe("0.008 in");
    expect(formatClearanceLength(0.2, ws("Metric (Default)", "1:1000 (meters)"))).toBe("0.00020 m");
  });

  it("formats tiny positive areas below 0.005 mm² without rounding to 0.00 mm²", () => {
    expect(formatPrintCheckArea(0.002)).toBe("0.002 mm²");
    expect(formatPrintCheckArea(0.0004)).toBe("0.0004 mm²");
    expect(formatPrintCheckArea(0)).toBe("0.00 mm²");
    expect(formatPrintCheckArea(0.5)).toBe("0.50 mm²");
    expect(formatPrintCheckArea(120)).toBe("1.20 cm²");
  });
});
