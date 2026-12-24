import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { stretchLengthLabel } from "@/lib/editorBooleans";
import { toolInsertProblemText } from "@/lib/editorToolInsert";
import { historyStepDetailText } from "@/lib/historyStepText";
import { ensureLanguageLoaded, numberLocale, setLanguage, shownNumber, t } from "@/lib/i18n";
import { LANGUAGES } from "@/lib/languages";
import { magnetHoleSizeName, magnetSizeLabel } from "@/lib/magnetPocket";
import { formatFileSize } from "@/lib/formatFileSize";
import { formatLengthMm } from "@/lib/measurementUnits";
import { localizedError } from "@/lib/userErrors";

/** Notices, hints and buttons write a number as the language does, with a comma where it has one; they had a point in many places. */
describe("audit gp34-61: numbers in messages", () => {
  beforeAll(() => ensureLanguageLoaded("de"));
  afterEach(() => setLanguage("en", false));

  it("have a comma in German, and the digits they had", async () => {
    await setLanguage("de", false);
    expect(t("status.rotatedOne", { angle: 22.5 })).toContain("22,5");
    expect(t("status.rotatedOne", { angle: -7 })).toContain("-7");
    expect(toolInsertProblemText({ problem: "tooSmall", least: { width: 82.13, depth: 59.77 } } as never)).toContain("82,13 × 59,77 mm");
    expect(stretchLengthLabel(12.5)).toBe("12,5 mm");
    expect(historyStepDetailText({ kind: "length", mm: 2.5 }, 2)).toBe("2,5 mm");
    expect(historyStepDetailText({ kind: "angle", degrees: 7.25 }, 2)).toBe("7,25°");
    expect(magnetSizeLabel({ diameter: 6.5, height: 2.5 })).toBe("6,5 × 2,5 mm");
    expect(localizedError("The selected edges bend tighter than the fillet radius: the tightest bend has a radius of 2.35 mm.")).toContain("2,35 mm");
    expect(shownNumber("12.50 mm")).toBe("12,50 mm");
    expect(shownNumber("1⅝")).toBe("1⅝");
    expect(formatFileSize(4608)).toBe("4,5 KB");
  });

  it("stay as they were where the language writes a point", () => {
    expect(t("status.rotatedOne", { angle: 22.5 })).toContain("22.5");
    expect(stretchLengthLabel(12.5)).toBe("12.5 mm");
    for (const code of LANGUAGES) {
      const mark = new Intl.NumberFormat(numberLocale(code)).formatToParts(1.5).find((part) => part.type === "decimal")?.value;
      expect(shownNumber(1.5, code), code).toBe(mark === "," ? "1,5" : "1.5");
      expect(shownNumber("0.50", code), code).toBe(mark === "," ? "0,50" : "0.50");
    }
  });

  it("leaves a field's text, the bridge's measures, names and words alone", async () => {
    await setLanguage("de", false);
    expect(formatLengthMm(12.5, 2)).toBe("12.50");
    expect(historyStepDetailText({ kind: "length", mm: 2.5 }, 2, true)).toBe("2.5 mm");
    expect(historyStepDetailText({ kind: "angle", degrees: 7.25 }, 2, true)).toBe("7.25°");
    expect(magnetHoleSizeName({ diameter: 6.5, height: 2.5 })).toBe("6.5 × 2.5");
    expect(t("status.importingFile", { index: 1, total: 2, name: "Teil 1.5.stl", stepNote: "" })).toContain("Teil 1.5.stl");
  });

  it("the size in space of a tilted body has a comma too", () => {
    const source = readFileSync(join(process.cwd(), "apps/web/src/components/workplane/ShapeInspector.tsx"), "utf8");
    const at = source.indexOf('t("prop.tiltedOverall"');
    const size = source.lastIndexOf("const size = ", at);
    expect(at - size).toBeLessThan(400);
    expect(source.slice(size, at)).toContain("=> shownNumber(formatPropertyNumber(");
  });

  it("no message is handed a number written with a fixed point", () => {
    const root = join(process.cwd(), "apps/web/src");
    const found: string[] = [];
    for (const entry of readdirSync(root, { recursive: true, encoding: "utf8" })) {
      if (!/\.tsx?$/.test(entry) || /messages\.\w/.test(entry)) continue;
      const source = readFileSync(join(root, entry), "utf8");
      for (const call of source.matchAll(/(?<![\w.$])t(?:Plural)?\(\s*["'`(\w]/g)) {
        let [at, depth] = [call.index + call[0].indexOf("(") + 1, 1];
        for (; at < source.length && depth; at += 1) depth += source[at] === "(" ? 1 : source[at] === ")" ? -1 : 0;
        const text = source.slice(call.index, at);
        const bare = text.replace(/(?:shownNumber|Number|parseFloat)\((?:[^()]|\((?:[^()]|\([^()]*\))*\))*\)/g, "");
        if (/formatLengthMm\(|formatMeasurementNumber\(|\.toFixed\(/.test(bare)) found.push(`${entry}:${source.slice(0, call.index).split("\n").length} ${text.replace(/\s+/g, " ").slice(0, 140)}`);
      }
    }
    expect(found).toEqual([]);
  }, 60_000);
});
