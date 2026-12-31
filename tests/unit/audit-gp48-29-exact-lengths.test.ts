import { describe, expect, it } from "vitest";
import { formatSettingsLength } from "@/components/workplane/SettingsLengthInput";
import { customSnapGridLabel } from "@/lib/workplaneSettings";

const mm = { units: "Metric (Default)", scale: "1:1 (millimeters)", accuracy: 2 as const };

describe("lengths the user set are shown as they are kept", () => {
  it.each([[19.0625, "19.0625"], [0.125, "0.125"], [20, "20"], [100, "100"], [0.01, "0.01"]])("%s mm", (value, text) => {
    expect(formatSettingsLength(value, mm, { trimTrailingZeros: true })).toBe(text);
  });
  it("in a snap step that is no longer in the list", () => {
    expect(customSnapGridLabel("custom:19.0625:1", [], mm)).toBe("19.0625 mm");
  });
});
