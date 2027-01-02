import { readFileSync } from "node:fs";
import path from "node:path";
import { JSDOM } from "jsdom";
import { describe, expect, it } from "vitest";
import { pdfGuideUrl, type PdfGuideId } from "@/lib/catalogueUrls";
import { LANGUAGES, languageFromTag } from "@/lib/languages";

const root = path.resolve(__dirname, "../..");
const html = readFileSync(path.join(root, "apps/web/public/pdfs.html"), "utf8");
const IDS: PdfGuideId[] = ["cheatsheet", "3dprint", "sketch", "quickstart", "hardware", "tools", "shapes"];

function open(query: string, browserLanguages = ["en-US"], scripts = true) {
  return new JSDOM(html, {
    url: `https://layerling.com/pdfs.html${query}`,
    ...(scripts ? { runScripts: "dangerously" as const } : {}),
    beforeParse(win) {
      Object.defineProperty(win.navigator, "languages", { value: browserLanguages, configurable: true });
      Object.defineProperty(win.navigator, "language", { value: browserLanguages[0], configurable: true });
    },
  }).window;
}

const links = (win: ReturnType<typeof open>) => [...win.document.querySelectorAll<HTMLAnchorElement>("#grid .pdf-btn")].map((a) => a.href);

describe("audit gp57-53: the PDF overview page", () => {
  it("knows the spellings a browser uses for Norwegian, Chinese and Portuguese", () => {
    for (const tag of ["no", "nn-NO", "zh", "zh-Hant-TW", "zh-HK", "zh-Hans-CN", "zh_TW", "pt", "pt-PT", "pt-AO", "pt-BR-u-nu-latn", "de-AT", "fr-CA"]) {
      const win = open("", [tag]);
      const expected = tag === "nn-NO" ? "nb" : tag === "zh" ? "zh-cn" : tag === "pt" || tag === "pt-AO" ? "pt-pt" : languageFromTag(tag);
      expect(win.document.documentElement.lang, tag).toBe(expected);
      win.close();
    }
    // Other languages that only begin with the same letters go on to the next one.
    const other = open("?lang=ptx", ["de-DE"]);
    expect(other.document.documentElement.lang).toBe("de");
    other.close();
  });

  it("offers the English downloads without JavaScript", () => {
    const win = open("", ["en-US"], false);
    expect(links(win)).toEqual(IDS.map((id) => pdfGuideUrl(id, "en")));
    win.close();
  });

  it("shows every language with its own addresses, title and description", () => {
    const descriptions = new Set<string>();
    for (const language of LANGUAGES) {
      const win = open(`?lang=${language}`);
      expect(win.document.documentElement.lang).toBe(language);
      expect(win.document.documentElement.dir).toBe(language === "ar" || language === "he" ? "rtl" : "ltr");
      expect(links(win), language).toEqual(IDS.map((id) => pdfGuideUrl(id, language)));
      descriptions.add(win.document.querySelector('meta[name="description"]')!.getAttribute("content")!);
      win.close();
    }
    expect(descriptions.size).toBe(LANGUAGES.length);
  });

  it("follows a dark system where no theme was chosen, as the logo and support pages do", () => {
    expect(html).toMatch(/@media \(prefers-color-scheme: dark\)\s*\{\s*:root:not\(\[data-theme\]\)/);
  });
});
