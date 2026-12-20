import { describe, expect, it } from "vitest";
import { anyFieldWheelStep } from "@/lib/wheelAnyField";
import { setWheelSettings } from "@/lib/wheelValueStep";

describe("millimetre fields keep millimetre wheel steps in an inch workspace (audit gp19-48)", () => {
  it("steps mm-marked fields by 1 mm on Auto and fieldStep mm when set, even in inches", () => {
    setWheelSettings({ fieldStep: 0, dragStep: 0.01, turnStep: 0.1, millimetersPerUnit: 25.4 });
    expect(anyFieldWheelStep("mm", undefined, 25.4)).toBe(1);
    expect(anyFieldWheelStep("length", undefined, 25.4)).toBeCloseTo(1 / 16, 9);

    setWheelSettings({ fieldStep: 0.5, dragStep: 0.01, turnStep: 0.1, millimetersPerUnit: 25.4 });
    expect(anyFieldWheelStep("mm", undefined, 25.4)).toBe(0.5);
    expect(anyFieldWheelStep("length", undefined, 25.4)).toBeCloseTo(0.5 / 25.4, 9);

    // Restore default wheel settings.
    setWheelSettings({ fieldStep: 0, dragStep: 0.01, turnStep: 0.1, millimetersPerUnit: 1 });
  });
});
