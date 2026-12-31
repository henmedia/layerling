import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const globalsCss = readFileSync("apps/web/src/app/globals.css", "utf8");

describe("Audit gp48-50: start page header and dismiss touch targets on coarse pointers", () => {
  it("raises dashboard header buttons and dismiss controls to 40 px inside @media (pointer: coarse)", () => {
    const marker = "/* Touch screens: give Print Check and Settings controls a comfortable 40 px hit target. */";
    const start = globalsCss.indexOf(marker);
    expect(start).toBeGreaterThan(-1);
    const block = globalsCss.slice(start);
    expect(block).toContain(".dashboard-topbar .theme-switch-button");
    expect(block).toContain(".whats-new-done");
    expect(block).toContain(".whats-new-close");
    expect(block).toContain(".dashboard-welcome-hide");
    expect(block).toContain("min-height: 40px;");
    expect(block).toContain("min-width: 40px;");
  });
});
