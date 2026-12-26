import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import * as printEstimateMod from "@/lib/printEstimate";

describe("Audit gp35-76: volume, weight, and filament of tiny bodies are not shown as 0", () => {
  const formatNum = (value: number, digits: number) => value.toFixed(digits);

  it("formats tiny volumes in mm³, tiny weights in mg (and non-zero g), and tiny filament in mm while keeping normal bodies unchanged", () => {
    const tiny = printEstimateMod.printEstimate(0.05 ** 3, "pla"); // 0.000125 mm³
    const oneMm = printEstimateMod.printEstimate(1, "pla"); // 1 mm³
    const normal = printEstimateMod.printEstimate(8000, "pla"); // 8 cm³

    const formatVolume = (printEstimateMod as Record<string, unknown>).formatPrintEstimateVolume as
      | ((volumeMm3: number, formatNumber: (v: number, d: number) => string) => string)
      | undefined;
    const formatWeight = (printEstimateMod as Record<string, unknown>).formatPrintEstimateWeight as
      | ((grams: number, formatNumber: (v: number, d: number) => string) => string)
      | undefined;
    const formatGrams = (printEstimateMod as Record<string, unknown>).formatPrintEstimateGrams as
      | ((grams: number, formatNumber: (v: number, d: number) => string) => string)
      | undefined;
    const formatFilament = (printEstimateMod as Record<string, unknown>).formatPrintEstimateFilament as
      | ((meters: number, formatNumber: (v: number, d: number) => string) => string)
      | undefined;
    const roundVal = (printEstimateMod as Record<string, unknown>).roundPrintEstimateValue as
      | ((value: number, fixedDigits: number) => number)
      | undefined;

    expect(formatVolume).toBeTypeOf("function");
    expect(formatWeight).toBeTypeOf("function");
    expect(formatGrams).toBeTypeOf("function");
    expect(formatFilament).toBeTypeOf("function");
    expect(roundVal).toBeTypeOf("function");

    // 0.05 mm cube: non-zero volume (mm³), weight (mg and g), filament (mm), and MCP numbers.
    expect(formatVolume!(tiny.volumeMm3, formatNum)).toBe("0.00013 mm³");
    expect(formatWeight!(tiny.grams, formatNum)).toBe("0.00016 mg");
    expect(Number(formatGrams!(tiny.grams, formatNum))).toBeGreaterThan(0);
    expect(formatFilament!(tiny.filamentMeters, formatNum)).toBe("0.000052 mm");
    expect(roundVal!(tiny.volumeMm3, 1)).toBeCloseTo(0.000125, 9);
    expect(roundVal!(tiny.volumeCm3, 3)).toBeCloseTo(1.25e-7, 12);
    expect(roundVal!(tiny.grams, 2)).toBeCloseTo(1.55e-7, 12);
    expect(roundVal!(tiny.filamentMeters, 3)).toBeGreaterThan(0);

    // 1 mm cube: clean mm³, mg, mm.
    expect(formatVolume!(oneMm.volumeMm3, formatNum)).toBe("1.0 mm³");
    expect(formatWeight!(oneMm.grams, formatNum)).toBe("1.2 mg");
    expect(formatFilament!(oneMm.filamentMeters, formatNum)).toBe("0.42 mm");

    // Normal 20 mm cube (8 cm³): identical to before.
    expect(formatVolume!(normal.volumeMm3, formatNum)).toBe("8.00 cm³");
    expect(formatWeight!(normal.grams, formatNum)).toBe("9.9 g");
    expect(formatGrams!(normal.grams, formatNum)).toBe("9.9");
    expect(formatFilament!(normal.filamentMeters, formatNum)).toBe("3.33 m");
    expect(roundVal!(normal.volumeMm3, 1)).toBe(8000);
    expect(roundVal!(normal.grams, 2)).toBe(9.92);

    // True zero still formats as 0.
    expect(formatVolume!(0, formatNum)).toBe("0.00 cm³");
    expect(formatWeight!(0, formatNum)).toBe("0.0 g");
    expect(roundVal!(0, 2)).toBe(0);

    // Both TopActionPanel and MCP estimate_print wire up these helpers.
    const panel = readFileSync("apps/web/src/components/workplane/TopActionPanel.tsx", "utf8");
    expect(panel).toContain("formatPrintEstimateVolume(");
    expect(panel).toContain("formatPrintEstimateWeight(");
    expect(panel).toContain("formatPrintEstimateGrams(");
    expect(panel).toContain("formatPrintEstimateFilament(");

    const editor = readFileSync("apps/web/src/components/LayerlingEditor.tsx", "utf8");
    const mcpIdx = editor.indexOf('command.action === "estimate_print"');
    const mcpSlice = editor.slice(mcpIdx, mcpIdx + 3500);
    expect(mcpSlice).toContain("roundPrintEstimateValue(");
  });
});
