import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

describe("audit gp3-03: buildSectionSvg reads live projectInfoRef for MCP export_section_svg", () => {
  it("uses projectInfoRef.current.projectName instead of stale projectName closure", () => {
    const source = readFileSync(resolve(__dirname, "../../apps/web/src/components/LayerlingEditor.tsx"), "utf8");
    const start = source.indexOf("const buildSectionSvg = useCallback(");
    const end = source.indexOf("const sectionContours = useCallback(", start);
    expect(start).toBeGreaterThan(0);
    expect(end).toBeGreaterThan(start);
    const body = source.slice(start, end);

    expect(body).toContain("projectInfoRef.current.projectName");
    expect(body).not.toMatch(/(?<![.\w])projectName\b(?!\s*:)/);
  });
});
