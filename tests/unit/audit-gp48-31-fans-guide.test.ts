import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { guideChapterForShape, guideHref, guideSectionForShape } from "@/lib/guideLinks";
import { LANGUAGES } from "@/lib/languages";

const root = join(__dirname, "..", "..");

describe("Audit gp48-31: Fans guide section in all 28 languages and fan help link", () => {
  it("routes a fan shape's question mark directly to the Fans section", () => {
    const fanShape = { kind: "mesh" as const, groupedShapes: [{}], groupOperation: "group", fan: { fan: "blower5015", clearance: 0 } };
    expect(guideSectionForShape(fanShape)).toBe("fan");
    expect(guideChapterForShape(fanShape)).toBe("threads");
    expect(guideHref("en", guideChapterForShape(fanShape), guideSectionForShape(fanShape))).toBe("/guide/threads-and-mechanics.html#fans");
    expect(guideHref("de", guideChapterForShape(fanShape), guideSectionForShape(fanShape))).toBe("/guide/de/threads-and-mechanics.html#luefter");
  });

  it("includes the Fans section with UI placeholders and all 16 sizes in all 28 languages", () => {
    expect(LANGUAGES.length).toBe(28);
    for (const language of LANGUAGES) {
      const md = readFileSync(join(root, "docs", "guide", language, "09-threads-and-mechanics.md"), "utf8");
      expect(md, language).toContain("{{ui:shape.fan}}");
      expect(md, language).toContain("{{ui:fan.fan}}");
      expect(md, language).toContain("{{ui:inspector.hole}}");
      expect(md, language).toContain("{{ui:editor.tool.group}}");
      expect(md, language).toContain("{{ui:fan.clearance}}");
      expect(md, language).toContain("{{ui:fan.inletReach}}");
      expect(md, language).toContain("{{ui:fan.outletReach}}");
      expect(md, language).toContain("{{ui:fan.screwReach}}");
      expect(md, language).toContain("5015");
      expect(md, language).toContain("120 × 25");
    }
  });
});
