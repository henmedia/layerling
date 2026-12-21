import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { anyFieldWheelStep } from "@/lib/wheelAnyField";
import { setWheelSettings } from "@/lib/wheelValueStep";

const WORKPLANE_DIR = path.resolve(process.cwd(), "apps/web/src/components/workplane");

describe("Audit gp20-01: mm-only panel inputs use data-wheel-step=mm", () => {
  it("marks IconTagPanel width and TopActionPanel SVG import width as mm, not workspace length", () => {
    const iconTag = fs.readFileSync(path.join(WORKPLANE_DIR, "IconTagPanel.tsx"), "utf8");
    expect(iconTag).toContain('data-wheel-step="mm"');
    expect(iconTag).not.toContain('data-wheel-step="length"');

    const topPanel = fs.readFileSync(path.join(WORKPLANE_DIR, "TopActionPanel.tsx"), "utf8");
    expect(topPanel).toContain('data-wheel-step="mm"');
    expect(topPanel).not.toContain('data-wheel-step="length"');
  });

  it("keeps 1 mm (Auto) and fieldStep mm wheel steps across cm, m, in, ft and stud workspaces", () => {
    try {
      for (const mmPerUnit of [1, 10, 1000, 25.4, 304.8, 8]) {
        setWheelSettings({ fieldStep: 0, dragStep: 0.01, turnStep: 0.1, millimetersPerUnit: mmPerUnit });
        expect(anyFieldWheelStep("mm", undefined, mmPerUnit)).toBe(1);

        setWheelSettings({ fieldStep: 0.5, dragStep: 0.01, turnStep: 0.1, millimetersPerUnit: mmPerUnit });
        expect(anyFieldWheelStep("mm", undefined, mmPerUnit)).toBe(0.5);
      }
    } finally {
      setWheelSettings({ fieldStep: 0, dragStep: 0.01, turnStep: 0.1, millimetersPerUnit: 1 });
    }
  });
});
