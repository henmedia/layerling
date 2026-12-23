import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { LANGUAGES, LANGUAGE_INFO } from "../../apps/web/src/lib/languages";
import { englishHeadingPairs, headingIds, parseFrontMatter } from "../../scripts/build-guide.mjs";
import { expectEveryLanguage } from "./everyLanguage.fixtures";

const root = path.resolve(__dirname, "../..");

describe("audit gp-02: static pages support.html and logos.html", () => {
  it("support.html has translated imprint and privacy labels and {mail} placeholder in every language", () => {
    const html = readFileSync(path.join(root, "apps/web/public/support.html"), "utf8");
    const match = html.match(/var TEXTS = (\{[\s\S]*?\n\});/);
    expect(match).not.toBeNull();
    const texts = JSON.parse(match![1]) as Record<string, Record<string, string>>;
    expectEveryLanguage("TEXTS of support.html", texts);
    const enKeys = Object.keys(texts.en);
    for (const [lang, entry] of Object.entries(texts)) {
      for (const key of enKeys) {
        expect(entry[key], `${lang}.${key}`).toBeTruthy();
      }
      expect(entry.w2d, `${lang}.w2d`).toContain("{mail}");
      if (lang !== "en") {
        expect(entry.imprint, `${lang}.imprint`).not.toBe(texts.en.imprint);
        expect(entry.privacy, `${lang}.privacy`).not.toBe(texts.en.privacy);
      }
    }
  });

  it("support.html maps every language's #faqlink to its own guide FAQ page and existing anchor", () => {
    const html = readFileSync(path.join(root, "apps/web/public/support.html"), "utf8");
    const dirsMatch = html.match(/var GUIDE_DIRS = (\{[^\n]+\});/);
    const filesMatch = html.match(/var FAQ_FILES = (\{[^\n]+\});/);
    expect(dirsMatch).not.toBeNull();
    expect(filesMatch).not.toBeNull();
    const guideDirs = JSON.parse(dirsMatch![1]) as Record<string, string>;
    const faqFiles = new Function(`return (${filesMatch![1]})`)() as Record<string, string>;

    const enFaqBody = parseFrontMatter(readFileSync(path.join(root, "docs/guide/en/18-faq.md"), "utf8")).body;

    for (const lang of LANGUAGES) {
      const expectedDir = LANGUAGE_INFO[lang].guideDir;
      expect(guideDirs[lang], `GUIDE_DIRS.${lang}`).toBe(expectedDir);
      const docDir = path.join(root, "docs/guide", lang);
      const faqMd = readdirSync(docDir).find((f) => f.startsWith("18-"));
      expect(faqMd, `docs/guide/${lang}/18-*.md`).toBeTruthy();
      const expectedFile = faqMd!.replace(/^18-/, "").replace(/\.md$/, "");
      const actualFile = faqFiles[lang] ?? "faq";
      expect(actualFile, `FAQ file for ${lang}`).toBe(expectedFile);

      const faqBody = parseFrontMatter(readFileSync(path.join(docDir, faqMd!), "utf8")).body;
      const allIds = new Set([
        ...headingIds(faqBody),
        ...(lang === "en" ? [] : englishHeadingPairs(faqBody, enFaqBody).flat()),
      ]);
      const anchor = lang === "de" ? "wie-wird-layerling-gebaut-und-was-kostet-das" : "how-is-layerling-built-and-what-does-it-cost";
      expect(allIds.has(anchor), `${lang} anchor #${anchor}`).toBe(true);
    }
  });

  it("logos.html restores the swatch hex from data-hex instead of capturing mutable textContent", () => {
    const html = readFileSync(path.join(root, "apps/web/public/logos.html"), "utf8");
    expect(html).not.toContain("var orig = hexEl.textContent");
    expect(html).toContain("hexEl.textContent = hex;");
  });
});
