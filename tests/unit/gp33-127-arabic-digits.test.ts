import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { projectExportFileName } from "@/lib/exportNames";
import { getLanguage, LANGUAGES, setLanguage } from "@/lib/i18n";
import { localizedError } from "@/lib/userErrors";
import { renderInline } from "../../scripts/build-guide.mjs";

/*
 * Browsers with the language data from before 2026 write "ar" with the digits ٠ to ٩, newer ones with 0 to 9. Everything
 * else in the program asks for the numbers of numberLocale (ar-AE), which are 0 to 9 everywhere: so the locale asked for
 * is what counts here.
 */
const NumberFormat = Intl.NumberFormat;
let asked: unknown[] = [];

beforeEach(() => {
  asked = [];
  Intl.NumberFormat = function (locales?: string | string[], options?: Intl.NumberFormatOptions) {
    asked.push(locales);
    return new NumberFormat(locales, options);
  } as unknown as typeof Intl.NumberFormat;
});

afterEach(() => {
  Intl.NumberFormat = NumberFormat;
});

describe("numbers in Arabic", () => {
  it("are written with the digits of the number fields in a message", async () => {
    const before = getLanguage();
    try {
      await setLanguage("ar");
      asked = [];
      const text = localizedError("Drawing views support up to 250,000 triangles; these views have 312,500");
      expect(text).toContain("250,000");
      expect(text).toContain("312,500");
      expect(asked).toEqual(["ar-AE"]);
    } finally {
      await setLanguage(before);
    }
  });

  it("are written with those digits in the guide", () => {
    expect(renderInline("{{value:LIMIT}}", { language: "ar", values: { LIMIT: 0.005 } })).toBe("0.005");
    expect(asked).toEqual(["ar-AE"]);
    expect(renderInline("{{value:LIMIT}}", { language: "de", values: { LIMIT: 0.005 } })).toBe("0,005");
  });
});

describe("dates in Arabic (audit gp37 F3)", () => {
  it("are asked for with numberLocale everywhere, not with the bare language or the browser's own", () => {
    const root = join(__dirname, "../../apps/web/src");
    const raw = /(?:DateTimeFormat|toLocale(?:Date|Time)?String)\((?:language|undefined|getLanguage\(\))[,)]|(?:formatHistoryStateTime|historyStateClockLabel)\([^()]*, language\)/;
    const found = readdirSync(root, { recursive: true, encoding: "utf8" })
      .filter((file) => /\.tsx?$/.test(file) && !/messages\./.test(file))
      .filter((file) => raw.test(readFileSync(join(root, file), "utf8")));
    expect(found).toEqual([]);
  });
});

describe("the word for a cut in the name of its SVG (audit gp37 F3)", () => {
  it("is each language's own and one a file name may hold", () => {
    for (const language of LANGUAGES) {
      const messages = readFileSync(join(__dirname, `../../apps/web/src/lib/messages.${language}.ts`), "utf8");
      const word = /"camera\.sectionFileSuffix": "([^"]*)"/.exec(messages)![1];
      if (language !== "en") expect(word, language).not.toBe("section");
      expect(projectExportFileName(word, "svg"), language).toBe(`${word}.svg`);
    }
  });
});
