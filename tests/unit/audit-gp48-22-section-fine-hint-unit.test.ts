import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { setLanguage, shownNumber, t } from "@/lib/i18n";
import { formatLengthMm, lengthDisplayUnit } from "@/lib/measurementUnits";
import type { WorkplaneWorkspaceSettings } from "@/types/layerling";

describe("Audit gp48-22: section view fine slider hint includes workspace unit", () => {
  it("passes lengthDisplayUnit(workspace).label into camera.sectionFineHint in WorkplaneViewport.tsx", () => {
    const src = readFileSync(join(process.cwd(), "apps/web/src/components/WorkplaneViewport.tsx"), "utf8");
    const line = src.split(/\r?\n/).find((l) => l.includes('t("camera.sectionFineHint"'));
    expect(line).toBeDefined();
    expect(line).toContain("formatLengthMm(fine.span, workspace.accuracy, workspace)");
    expect(line).toContain("lengthDisplayUnit(workspace).label");
  });

  it("formats camera.sectionFineHint with the active workspace unit across units and locales", () => {
    const cases: Array<{
      lang: "en" | "de";
      workspace: Pick<WorkplaneWorkspaceSettings, "units" | "scale" | "accuracy" | "inchFormat">;
      expectedUnit: string;
    }> = [
      { lang: "en", workspace: { units: "Metric (Default)", scale: "1:1 (millimeters)", accuracy: 2, inchFormat: "fractions" }, expectedUnit: "mm" },
      { lang: "de", workspace: { units: "Metric (Default)", scale: "1:1 (millimeters)", accuracy: 2, inchFormat: "fractions" }, expectedUnit: "mm" },
      { lang: "en", workspace: { units: "Metric (Default)", scale: "1:10 (centimeters)", accuracy: 2, inchFormat: "fractions" }, expectedUnit: "cm" },
      { lang: "en", workspace: { units: "Metric (Default)", scale: "1:1000 (meters)", accuracy: 3, inchFormat: "fractions" }, expectedUnit: "m" },
      { lang: "en", workspace: { units: "Imperial", scale: "1:1 (inches)", accuracy: 2, inchFormat: "decimal" }, expectedUnit: "in" },
      { lang: "en", workspace: { units: "Imperial", scale: "1:1 (inches)", accuracy: 2, inchFormat: "fractions" }, expectedUnit: "in" },
      { lang: "en", workspace: { units: "Imperial", scale: "1:1 (feet)", accuracy: 3, inchFormat: "decimal" }, expectedUnit: "ft" },
      { lang: "en", workspace: { units: "Bricks", scale: "1:1 (studs)", accuracy: 2, inchFormat: "decimal" }, expectedUnit: "stud" },
    ];
    try {
      for (const c of cases) {
        setLanguage(c.lang);
        const span = `${shownNumber(formatLengthMm(5, c.workspace.accuracy, c.workspace))} ${lengthDisplayUnit(c.workspace).label}`;
        const hint = t("camera.sectionFineHint", { span });
        expect(hint).toContain(`±${span}`);
        expect(hint).toContain(` ${c.expectedUnit}`);
      }
    } finally {
      setLanguage("en");
    }
  });
});
