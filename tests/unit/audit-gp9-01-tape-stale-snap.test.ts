import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

describe("Audit gp9-01: tape measure clears stale startEdge/startNormal on owner body change", () => {
  it("does not return early when startBodyChanged invalidates startEdge or startNormal without startElement", () => {
    const src = fs.readFileSync(
      path.resolve(process.cwd(), "apps/web/src/components/WorkplaneViewport.tsx"),
      "utf8",
    );
    const idx = src.indexOf("const elementStale = Boolean(current.startElement) && startBodyChanged;");
    expect(idx).toBeGreaterThan(-1);
    const block = src.slice(idx, idx + 700);
    expect(block).toContain("current.startEdge || current.startNormal");
    expect(block).toMatch(/if\s*\([^)]*!startSnapStale[^)]*\)\s*return;/);
  });
});
