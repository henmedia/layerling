import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const PAGE_TSX = path.resolve(process.cwd(), "apps/web/src/app/page.tsx");

describe("Audit gp10-06: dashboard view mode segmented toggle ARIA state", () => {
  it("marks the segmented container as role=group and exposes aria-pressed on grid and list buttons", () => {
    const source = fs.readFileSync(PAGE_TSX, "utf8");
    const start = source.indexOf('className="dashboard-segmented"');
    expect(start).toBeGreaterThan(-1);
    const snippet = source.slice(start, start + 650);
    expect(snippet).toContain('role="group"');
    expect(snippet).toContain('aria-pressed={viewMode === "grid"}');
    expect(snippet).toContain('aria-pressed={viewMode === "list"}');
  });
});
