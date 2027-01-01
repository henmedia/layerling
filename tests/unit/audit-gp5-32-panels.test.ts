import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

describe("Audit gp5-32: panel interaction guards", () => {
  it("T1: ToolInsertPanel recomputes stale debounced outline synchronously in create() before calling onCreate", () => {
    const source = readFileSync(join(process.cwd(), "apps/web/src/components/workplane/ToolInsertPanel.tsx"), "utf8");
    const createIdx = source.indexOf("const create = async () =>");
    expect(createIdx).toBeGreaterThan(-1);
    const createBody = source.slice(createIdx, createIdx + 900);
    // The button and the test print's take the pockets from one helper, which finds them anew when they are stale.
    expect(createBody.indexOf("pocketsNow()")).toBeGreaterThan(-1);
    expect(createBody.indexOf("pocketsNow()")).toBeLessThan(createBody.indexOf("onCreate("));
    const helperIdx = source.indexOf("const pocketsNow = ");
    expect(helperIdx).toBeGreaterThan(-1);
    expect(source.slice(helperIdx, helperIdx + 1200)).toContain("pocketOutline(");
  });

  it("H1: HolePatternPanel's Repick button is Cancel while busy", () => {
    const source = readFileSync(join(process.cwd(), "apps/web/src/components/workplane/HolePatternPanel.tsx"), "utf8");
    expect(source).toContain("if (!ready || busy) onCancel();");
    expect(source).toContain('{ready && !busy ? t("holePattern.repick") : t("common.cancel")}');
  });

  it("C3: SplitPanel snaps lipWidth and stretchPeriod down to 0 (Auto) when stepping below their non-zero minimums", () => {
    const source = readFileSync(join(process.cwd(), "apps/web/src/components/workplane/SplitPanel.tsx"), "utf8");
    const lipIdx = source.indexOf('label={t("split.lipWidth")}');
    expect(lipIdx).toBeGreaterThan(-1);
    const lipBlock = source.slice(lipIdx, lipIdx + 700);
    expect(lipBlock).toContain("connectors.lipWidth === MIN_LIP_WIDTH ? 0 : MIN_LIP_WIDTH");

    const periodIdx = source.indexOf('label={t("split.patternPeriod")}');
    expect(periodIdx).toBeGreaterThan(-1);
    const periodBlock = source.slice(periodIdx, periodIdx + 700);
    expect(periodBlock).toContain("stretchPeriod === PATTERN_PERIOD_MIN ? 0 : PATTERN_PERIOD_MIN");
  });
});
