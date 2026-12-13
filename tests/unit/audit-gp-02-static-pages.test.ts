import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = path.resolve(__dirname, "../..");

describe("audit gp-02: static pages support.html and logos.html", () => {
  it("support.html has translated imprint and privacy labels and {mail} placeholder in every language", () => {
    const html = readFileSync(path.join(root, "apps/web/public/support.html"), "utf8");
    const match = html.match(/var TEXTS = (\{[\s\S]*?\n\});/);
    expect(match).not.toBeNull();
    const texts = JSON.parse(match![1]) as Record<string, Record<string, string>>;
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

  it("logos.html restores the swatch hex from data-hex instead of capturing mutable textContent", () => {
    const html = readFileSync(path.join(root, "apps/web/public/logos.html"), "utf8");
    expect(html).not.toContain("var orig = hexEl.textContent");
    expect(html).toContain("hexEl.textContent = hex;");
  });
});
