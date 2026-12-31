import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const globalsCss = readFileSync("apps/web/src/app/globals.css", "utf8");

describe("Audit gp48-36: Print Check and Settings touch targets on coarse pointers", () => {
  it("defines 40 px minimum touch targets inside @media (pointer: coarse)", () => {
    const marker = "/* Touch screens: give Print Check and Settings controls a comfortable 40 px hit target. */";
    const start = globalsCss.indexOf(marker);
    expect(start).toBeGreaterThan(-1);
    const block = globalsCss.slice(start);
    expect(block).toContain("@media (pointer: coarse)");
    expect(block).toContain(".print-check-show");
    expect(block).toContain(".print-check-nozzles button");
    expect(block).toContain(".print-check-nozzle-field input");
    expect(block).toContain(".print-check-panel .edge-modifier-footer button");
    expect(block).toContain(".workspace-custom-snap-add");
    expect(block).toContain(".workspace-printer-play-field input");
    expect(block).toContain(".workspace-dimensions input");
    expect(block).toContain(".workspace-select select");
    expect(block).toContain("min-height: 40px;");
  });
});
