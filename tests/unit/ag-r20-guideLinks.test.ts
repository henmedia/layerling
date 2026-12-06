import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { brokenSectionLinks, withDefaultLanguage } from "../../scripts/build-guide.mjs";

const root = path.resolve(__dirname, "../..");

describe("guide links into sections (Antigravity round 20)", () => {
  it("names a link whose section the target page does not carry", () => {
    const pages = new Map([
      ["faq", { file: "18-faq.md", html: '<p><a href="/guide-ko/tablet-and-touch.html#fingers-and-stylus">x</a> <a href="/guide-ko/tablet-and-touch.html#fingers-and-a-stylus">y</a></p>' }],
      ["tablet-and-touch", { file: "16-tablet.md", html: '<h2 id="fingers-and-a-stylus">Fingers</h2>' }],
    ]);
    expect(brokenSectionLinks("ko", pages)).toEqual(["ko/18-faq.md: link to tablet-and-touch#fingers-and-stylus finds no such section"]);
  });

  it("counts an English or former id kept as a second anchor", () => {
    const pages = new Map([
      ["a", { file: "01-a.md", html: '<a href="/guide/b.html#old-name">x</a>' }],
      ["b", { file: "02-b.md", html: '<h2 id="new-name"><span class="heading-alias" id="old-name"></span>New</h2>' }],
    ]);
    expect(brokenSectionLinks("en", pages)).toEqual([]);
  });

  it("has the Korean FAQ point at the stylus section by its real id", () => {
    const faq = readFileSync(path.join(root, "docs/guide/ko/18-faq.md"), "utf8");
    expect(faq).toContain("chapter:tablet-and-touch#fingers-and-a-stylus");
    expect(faq).not.toContain("#fingers-and-stylus)");
  });

  it("adds the English page as x-default, and nothing where there is no English one", () => {
    expect(withDefaultLanguage({ en: "/guide/a.html", de: "/anleitung/a.html" })).toEqual({ en: "/guide/a.html", de: "/anleitung/a.html", "x-default": "/guide/a.html" });
    expect(withDefaultLanguage({ de: "/anleitung/a.html" })).toEqual({ de: "/anleitung/a.html" });
  });
});
