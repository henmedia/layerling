import { afterEach, describe, expect, it } from "vitest";
import { MESSAGES_AR } from "@/lib/messages.ar";
import { MESSAGES_HE } from "@/lib/messages.he";
import { setLanguage } from "@/lib/i18n";
import { historyStepTextIn } from "@/lib/historyStepText";
import { edgeHistoryLabel } from "@/lib/edgeHistoryLabel";
import { formatSettingsLengthPair } from "@/components/workplane/SettingsLengthInput";
import { magnetSizeLabel } from "@/lib/magnetPocket";

const MEASURE_PRODUCT = /(?:Ø )?\{[a-zA-Z0-9_]+\}\s*×\s*(?:Ø )?\{[a-zA-Z0-9_]+\}(?:\s*×\s*\{[a-zA-Z0-9_]+\})?(?:\s*\{unit\})?/g;

/** Returns every `{a} × {b}` (or 3-way) measure in `text` that is NOT inside a balanced `\u2066...\u2069` LTR isolate. */
function unisolatedMeasures(text: string): string[] {
  const missing: string[] = [];
  for (const match of text.matchAll(MEASURE_PRODUCT)) {
    const start = match.index ?? 0;
    const end = start + match[0].length;
    const before = text.slice(0, start);
    const after = text.slice(end);
    const lastOpen = before.lastIndexOf("\u2066");
    const lastClose = before.lastIndexOf("\u2069");
    const nextClose = after.indexOf("\u2069");
    const nextOpen = after.indexOf("\u2066");
    const inside = lastOpen > lastClose && nextClose !== -1 && (nextOpen === -1 || nextClose < nextOpen);
    if (!inside) missing.push(match[0]);
  }
  return missing;
}

describe("audit gp52-03: Arabic and Hebrew bidi isolation around × measures", () => {
  afterEach(async () => {
    await setLanguage("en");
  });

  it("wraps every {a} × {b} and {a} × {b} × {c} measure in messages.ar.ts and messages.he.ts with LRI/PDI", () => {
    const failures: string[] = [];
    for (const [lang, catalogue] of [["ar", MESSAGES_AR], ["he", MESSAGES_HE]] as const) {
      for (const [key, value] of Object.entries(catalogue)) {
        if (typeof value !== "string") continue;
        const missing = unisolatedMeasures(value);
        if (missing.length > 0) {
          failures.push(`${lang}:${key} -> ${missing.join(", ")}`);
        }
      }
    }
    expect(failures).toEqual([]);
  });

  it("isolates prop.bentTubeInnerSize in Arabic and Hebrew", () => {
    expect(MESSAGES_AR["prop.bentTubeInnerSize"]).toContain("\u2066{size}\u2069");
    expect(MESSAGES_HE["prop.bentTubeInnerSize"]).toContain("\u2066{size}\u2069");
  });

  it("isolates code-built × measure labels in Arabic and Hebrew while leaving English plain", async () => {
    const step = { key: "historyStep.resizedOne" as const, values: { name: "Box" }, detail: { kind: "size" as const, mm: [30, 20, 12.5] } };
    expect(historyStepTextIn("en", step)).toBe("Resized Box (30 × 20 × 12.5 mm)");
    expect(historyStepTextIn("ar", step)).toContain("\u206630 × 20 × 12.5 mm\u2069");
    expect(historyStepTextIn("he", step)).toContain("\u206630 × 20 × 12.5 mm\u2069");

    const ws = { units: "Metric (Default)" as const, scale: "1:1 (millimeters)" as const, accuracy: 2 as const };
    await setLanguage("en");
    expect(edgeHistoryLabel({ kind: "fillet", amount: 2, sideAmount: 6, edgeCount: 4 }, ws)).toBe("Fillet (2 × 6 mm, 4 edges)");
    expect(formatSettingsLengthPair(20, 30, ws)).toBe("20 × 30 mm");
    expect(magnetSizeLabel({ diameter: 6, height: 2 }, ws)).toBe("6 × 2 mm");

    for (const lang of ["ar", "he"] as const) {
      await setLanguage(lang);
      expect(edgeHistoryLabel({ kind: "fillet", amount: 2, sideAmount: 6, edgeCount: 4 }, ws)).toContain("\u2066");
      expect(formatSettingsLengthPair(20, 30, ws)).toMatch(/^\u2066.*\u2069$/);
      expect(magnetSizeLabel({ diameter: 6, height: 2 }, ws)).toMatch(/^\u2066.*\u2069$/);
    }
  });
});
