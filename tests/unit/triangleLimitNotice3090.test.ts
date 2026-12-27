import { readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { numberLocale, translate, type Language } from "@/lib/i18n";
import { noticeHelpSection } from "@/lib/noticeHelp";
import { raisedTriangleLimit, withLooseHoleHint } from "@/lib/triangleLimitNotice";
import { DEFAULT_BOOLEAN_TRIANGLE_LIMIT, normalizeWorkspaceSettings, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";

/*
 * Discussion #3090: a colour lithophane of 616,000 triangles could not be drilled, and "the limit is 250,000" read like
 * a limit of the browser. The message now carries a button that raises the setting far enough for that mesh.
 */
const languages = readdirSync(join(__dirname, "..", "..", "docs", "guide"), { withFileTypes: true })
  .filter((entry) => entry.isDirectory() && entry.name !== "images").map((entry) => entry.name as Language);
const message = (key: "status.cutTooComplex" | "status.groupNotMerged", triangles: number, limit: number, language: Language = "en") => translate(language, key, {
  triangles: triangles.toLocaleString(numberLocale(language)), limit: limit.toLocaleString(numberLocale(language)),
});

describe("the button that raises the triangle limit", () => {
  it("takes the next preset that holds the mesh, and half millions above the presets", () => {
    const raised = (triangles: number, limit = DEFAULT_BOOLEAN_TRIANGLE_LIMIT) => raisedTriangleLimit(message("status.cutTooComplex", triangles, limit), limit, "en");
    expect(raised(616_208)).toBe(1_000_000);
    expect(raised(120_000, 100_000)).toBe(250_000);
    // Too close to the preset to be sure of it.
    expect(raised(990_000)).toBe(1_500_000);
    expect(raised(2_102_704)).toBe(2_500_000);
    expect(raised(4_900_000, 1_000_000)).toBe(5_000_000);
  });

  it("offers nothing above the highest limit, below the limit in force, or for another message", () => {
    expect(raisedTriangleLimit(message("status.cutTooComplex", 5_100_000, 250_000), 250_000, "en")).toBeNull();
    expect(raisedTriangleLimit(message("status.cutTooComplex", 616_208, 250_000), 1_000_000, "en")).toBeNull();
    // This one stops at the fallback's own limit, which no setting raises.
    expect(raisedTriangleLimit(translate("en", "status.cutNotWatertightTooComplex", { triangles: "616,208", limit: "150,000" }), 250_000, "en")).toBeNull();
    expect(raisedTriangleLimit("Box added", 250_000, "en")).toBeNull();
    expect(raisedTriangleLimit(null, 250_000, "en")).toBeNull();
  });

  it("reads the count in every language, also inside a longer message", () => {
    expect(languages.length).toBe(28);
    for (const language of languages) {
      for (const key of ["status.cutTooComplex", "status.groupNotMerged"] as const) {
        expect(raisedTriangleLimit(message(key, 616_208, 250_000, language), 250_000, language), `${language} ${key}`).toBe(1_000_000);
        expect(raisedTriangleLimit(`3 x: ${message(key, 2_102_704, 250_000, language)} 7`, 250_000, language), `${language} ${key}`).toBe(2_500_000);
      }
    }
  });

  it("gives a limit the settings take as it is", () => {
    for (const triangles of [260_000, 616_208, 1_200_000, 3_300_000, 5_000_000]) {
      const limit = raisedTriangleLimit(message("status.cutTooComplex", triangles, 250_000), 250_000, "en")!;
      expect(limit).toBeGreaterThanOrEqual(triangles);
      expect(normalizeWorkspaceSettings({ ...DEFAULT_WORKPLANE_WORKSPACE, booleanTriangleLimit: limit }).booleanTriangleLimit).toBe(limit);
    }
  });

  it("leads to the question about the limit in the FAQ", () => {
    for (const language of languages) expect(noticeHelpSection(message("status.cutTooComplex", 616_208, 250_000, language), language), language).toBe("faqCutLimit");
  });
});

describe("the hint that a hole may stay ungrouped", () => {
  it("follows a cut too large for the limit, the time or the memory, in every language", () => {
    for (const language of languages) {
      const hint = translate(language, "status.holeMayStayLoose");
      const atLimit = message("status.cutTooComplex", 616_208, 250_000, language);
      for (const told of [atLimit, translate(language, "status.computeTimedOut"), translate(language, "error.outOfMemory")]) {
        expect(withLooseHoleHint(told, true, language), language).toContain(hint);
        expect(withLooseHoleHint(told, false, language), language).toBe(told);
      }
      // The button that raises the limit and the way to the FAQ stay.
      expect(raisedTriangleLimit(withLooseHoleHint(atLimit, true, language), 250_000, language), language).toBe(1_000_000);
      expect(noticeHelpSection(withLooseHoleHint(translate(language, "status.computeTimedOut"), true, language), language), language).toBe("faqCutLimit");
    }
  });

  it("does not follow a cut that failed for another reason", () => {
    const open = translate("en", "status.cutOpenPart", { name: "Box", count: 3 });
    expect(withLooseHoleHint(open, true, "en")).toBe(open);
  });
});
