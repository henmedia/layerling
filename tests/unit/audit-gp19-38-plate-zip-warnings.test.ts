import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

describe("Audit gp19-38: One file per plate ZIP export preserves bed overhang and union failure warnings", () => {
  it("records overhangs/unionFailed/splinters on PlateExportRun and surfaces them after ZIP delivery", () => {
    const editor = fs.readFileSync(path.resolve("apps/web/src/components/LayerlingEditor.tsx"), "utf8");
    const eachStart = editor.indexOf('if (!plateRun && buildPlates.exportPlate === "each"');
    expect(eachStart).toBeGreaterThan(-1);
    const eachEnd = editor.indexOf("const source = plateRun ?", eachStart);
    expect(eachEnd).toBeGreaterThan(eachStart);
    const eachBlock = editor.slice(eachStart, eachEnd);

    // Must collect per-plate warnings from each run instead of blindly overwriting setNotice
    expect(eachBlock).toContain("run.overhangs");
    expect(eachBlock).toContain("run.unionFailed");
    expect(eachBlock).toContain("bedOverhangMessage(");
    expect(eachBlock).toContain('t("status.exportUnionFailed")');

    // And the inner plateRun export must populate plateRun.overhangs / unionFailed / splinters
    const overhangCheck = editor.indexOf("const exportOverhangs = bedPrinter ? plateOverhangs(", eachEnd);
    expect(overhangCheck).toBeGreaterThan(-1);
    const checkBlock = editor.slice(overhangCheck, overhangCheck + 600);
    expect(checkBlock).toContain("plateRun.overhangs");
    expect(checkBlock).toContain("plateRun.unionFailed");
  });
});
