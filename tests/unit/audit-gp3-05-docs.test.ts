import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";

const ROOT = resolve(process.cwd());
const GUIDE = join(ROOT, "docs", "guide");

describe("audit gp3-05: third-pass guide, FAQ, and What's-new regressions", () => {
  it("documents Sector Round/Sides in both English and German chapter 03", () => {
    const en = readFileSync(join(GUIDE, "en", "03-shapes.md"), "utf8");
    const de = readFileSync(join(GUIDE, "de", "03-formen.md"), "utf8");
    expect(en).toContain("{{ui:prop.sectorRound}}");
    expect(de).toContain("{{ui:prop.sectorRound}}");
    const deSectorLine = de
      .split("\n")
      .find((line) => line.includes("{{ui:shape.sector}}") && line.includes("{{ui:prop.sectorAngle}}"));
    expect(deSectorLine).toContain("{{ui:prop.sectorRound}}");
    expect(deSectorLine).toContain("{{ui:prop.sides}}");
  });

  it("matches the split dovetail auto-swap rule in FAQ chapter 18 across all 27 languages", () => {
    const langDirs = readdirSync(GUIDE, { withFileTypes: true })
      .filter((entry) => entry.isDirectory() && entry.name !== "images" && entry.name !== "scenes")
      .map((entry) => entry.name)
      .sort();
    expect(langDirs.length).toBe(27);

    for (const lang of langDirs) {
      const ch05Name = readdirSync(join(GUIDE, lang)).find((f) => f.startsWith("05-") && f.endsWith(".md"));
      const ch18Name = readdirSync(join(GUIDE, lang)).find((f) => f.startsWith("18-") && f.endsWith(".md"));
      expect(ch05Name, `${lang} ch05`).toBeTruthy();
      expect(ch18Name, `${lang} ch18`).toBeTruthy();

      const ch05Line = readFileSync(join(GUIDE, lang, ch05Name!), "utf8")
        .split("\n")
        .find((l) => l.includes("{{ui:split.connectors.dovetail}}") && l.includes("{{ui:split.swapSides}}"));
      const ch18Line = readFileSync(join(GUIDE, lang, ch18Name!), "utf8")
        .split("\n")
        .find((l) => l.includes("{{ui:split.connectors.dovetail}}") && l.includes("{{ui:split.swapSides}}"));

      expect(ch05Line, `${lang} ch05 dovetail line`).toBeTruthy();
      expect(ch18Line, `${lang} ch18 dovetail line`).toBeTruthy();
      // The FAQ answer should not be shorter than Ch 05's base + auto-swap note
      const ch05AfterSwap = ch05Line!.slice(ch05Line!.indexOf("{{ui:split.swapSides}}"));
      const ch18AfterSwap = ch18Line!.slice(ch18Line!.indexOf("{{ui:split.swapSides}}"));
      expect(ch18AfterSwap.length, `${lang} ch18 includes auto-swap sentence`).toBeGreaterThanOrEqual(
        Math.floor(ch05AfterSwap.length * 0.8),
      );
    }
  });

  it("does not quote untranslated English 'no flat top face' in the German unreleased What's-new card", () => {
    const cards = JSON.parse(readFileSync(join(ROOT, "docs", "whatsNew-unreleased.json"), "utf8")) as Array<{
      body?: Record<string, string>;
    }>;
    for (const card of cards) {
      const deBody = card.body?.de ?? "";
      expect(deBody).not.toContain("no flat top face");
    }
  });
});
