import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { LANGUAGE_INFO, type Language } from "@/lib/languages";

const root = resolve(__dirname, "../..");
const LANGUAGES = Object.keys(LANGUAGE_INFO) as Language[];

describe("Audit gp57-13: guide chapter 2 matches PlateBar order and sketch mm/in switch", () => {
  it("names plates.hide (not plates.remove) right before plates.selectBodies in all 28 languages", () => {
    for (const lang of LANGUAGES) {
      const text = readFileSync(join(root, "docs", "guide", lang, "02-view-and-workplane.md"), "utf8");
      const line = text.split(/\r?\n/).find((l) => l.includes("{{ui:plates.selectBodies}}"));
      expect(line, `${lang}: selectBodies line`).toBeDefined();
      expect(line, `${lang}: should reference plates.hide`).toContain("{{ui:plates.hide}}");
      expect(line, `${lang}: should not reference plates.remove`).not.toContain("{{ui:plates.remove}}");
    }
  });

  it("does not restrict the middle-click snap menu mm / in switch to the 3D editor in any of the 28 languages", () => {
    for (const lang of LANGUAGES) {
      const text = readFileSync(join(root, "docs", "guide", lang, "02-view-and-workplane.md"), "utf8");
      const line = text.split(/\r?\n/).find((l) => l.includes("mm / in"));
      expect(line, `${lang}: middle-click mm / in line`).toBeDefined();
      expect(line, `${lang}: should not restrict mm / in switch to 3D editor`).not.toMatch(/3D|ثلاثي الأبعاد|תלת-ממדי/);
    }
  });
});
