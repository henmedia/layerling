// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it, vi } from "vitest";
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
import {
  formatCompactSettingsLength,
  formatPresetLengthWithUnit,
  formatSettingsLength,
  SettingsLengthInput,
} from "@/components/workplane/SettingsLengthInput";
import { customSnapGridLabel, DEFAULT_WORKPLANE_WORKSPACE, snapGridOptionsForUnits, snapGridStep } from "@/lib/workplaneSettings";

const impFrac = { ...DEFAULT_WORKPLANE_WORKSPACE, units: "Imperial", scale: "1:1 (inches)", inchFormat: "fraction" as const, accuracy: 2 as const };
const impDec = { ...DEFAULT_WORKPLANE_WORKSPACE, units: "Imperial", scale: "1:1 (inches)", inchFormat: "decimal" as const, accuracy: 2 as const };
const meters = { ...DEFAULT_WORKPLANE_WORKSPACE, units: "Metric (Default)", scale: "1:1000 (meters)", accuracy: 2 as const };
const feet = { ...DEFAULT_WORKPLANE_WORKSPACE, units: "Imperial", scale: "1:1 (feet)", accuracy: 2 as const };

describe("Audit gp48-33: exact settings lengths, distinct meter/inch presets, RTL and undo-blur", () => {
  it("does not collapse non-64th exact values (printer play 0.20..0.40 mm, 2.54 mm, 19.0625 mm) in fractional inches", () => {
    const plays = [0.2, 0.25, 0.3, 0.35, 0.4].map((mm) => formatSettingsLength(mm, impFrac, { trimTrailingZeros: true }));
    expect(new Set(plays).size).toBe(5);
    expect(plays).not.toContain("1/64");
    expect(formatSettingsLength(2.54, impFrac, { trimTrailingZeros: true })).toBe("0.1");
    expect(formatSettingsLength(19.0625, impFrac, { trimTrailingZeros: true })).toBe("0.750492");
    // Exact 1/64 multiples still keep their clean inch fractions.
    expect(formatSettingsLength(19.05, impFrac, { trimTrailingZeros: true })).toBe("¾");
    expect(formatSettingsLength(25.4 / 64, impFrac, { trimTrailingZeros: true })).toBe("1/64");

    expect(formatCompactSettingsLength(2.54, impFrac)).toBe("0.1");
    expect(formatCompactSettingsLength(19.05, impFrac)).toBe("¾");
    expect(customSnapGridLabel("custom:2.54:1", [], impFrac)).toBe("0.1 in");
    expect(customSnapGridLabel("custom:19.05:1", [], impFrac)).toBe("¾ in");
  });

  it("never formats MIN_WHEEL_STEP (0.0001 mm) as 0 in meters or feet and preserves 19.0625 mm in meters", () => {
    expect(formatSettingsLength(0.0001, meters, { trimTrailingZeros: true })).toBe("0.0000001");
    expect(formatSettingsLength(0.0001, feet, { trimTrailingZeros: true })).not.toBe("0");
    expect(formatSettingsLength(19.0625, meters, { trimTrailingZeros: true })).toBe("0.0190625");
  });

  it("keeps every snap grid preset label distinct in meters and exact in decimal inches", () => {
    const metricLabels = snapGridOptionsForUnits("Metric (Default)")
      .map((opt) => snapGridStep(opt))
      .filter((step) => step > 0)
      .map((step) => formatPresetLengthWithUnit(step, meters));
    expect(new Set(metricLabels).size).toBe(metricLabels.length);
    expect(metricLabels).toContain("0.0005 m");
    expect(metricLabels).toContain("0.001 m");
    expect(metricLabels).toContain("0.00025 m");

    expect(formatPresetLengthWithUnit(25.4 / 64, impDec)).toBe("0.015625 in");
    expect(formatPresetLengthWithUnit(25.4 / 32, impDec)).toBe("0.03125 in");
    expect(formatPresetLengthWithUnit(25.4 / 16, impDec)).toBe("0.0625 in");
  });

  it("sets dir=ltr on SettingsLengthInput and does not mutate exact mm when an edit is reverted back to the shown text", () => {
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    const onCommitMm = vi.fn();
    try {
      act(() => {
        root.render(createElement(SettingsLengthInput, { valueMm: 200, workspace: impFrac, onCommitMm }));
      });
      const input = host.querySelector("input")!;
      expect(input.getAttribute("dir")).toBe("ltr");
      expect(input.value).toBe("7⅞");
      act(() => { input.focus(); });
      // Simulate typing a digit and deleting it back to the original shown text "7⅞".
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
      act(() => {
        setter.call(input, "7⅞1");
        input.dispatchEvent(new Event("input", { bubbles: true }));
      });
      act(() => {
        setter.call(input, "7⅞");
        input.dispatchEvent(new Event("input", { bubbles: true }));
      });
      act(() => { input.blur(); });
      expect(onCommitMm).not.toHaveBeenCalled();
    } finally {
      act(() => root.unmount());
      host.remove();
    }
  });
});
