import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const dashboardCss = readFileSync("apps/web/src/app/dashboard.css", "utf8");

describe("Audit gp48-52: start page backup button touch target on coarse pointers", () => {
  it("gives .dashboard-topbar .backup-status-button a 40 px hit target inside @media (pointer: coarse)", () => {
    const start = dashboardCss.indexOf("@media (pointer: coarse)");
    expect(start).toBeGreaterThan(-1);
    const block = dashboardCss.slice(start);
    expect(block).toContain(".dashboard-topbar .backup-status-button");
    expect(block).toContain("min-width: 40px;");
    expect(block).toContain("min-height: 40px;");
    expect(block).toContain("height: 40px;");
  });
});
