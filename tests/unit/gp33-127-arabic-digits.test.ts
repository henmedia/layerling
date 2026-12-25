import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { getLanguage, setLanguage } from "@/lib/i18n";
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
