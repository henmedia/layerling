import { describe, expect, it } from "vitest";
import { LANGUAGE_BOOT_SCRIPT, languageFromTag } from "@/lib/i18n";

describe("audit gp-04: language tag and boot script prototype safety", () => {
  it("rejects Object.prototype property names in languageFromTag", () => {
    expect(languageFromTag("toString")).toBeNull();
    expect(languageFromTag("constructor")).toBeNull();
    expect(languageFromTag("valueOf")).toBeNull();
    expect(languageFromTag("hasOwnProperty")).toBeNull();
    expect(languageFromTag("__proto__")).toBeNull();
  });

  it("ignores Object.prototype property names in LANGUAGE_BOOT_SCRIPT", () => {
    const painted = (languages: string[], stored: string | null = null) => {
      const documentElement = { lang: "" };
      const run = new Function("document", "navigator", "localStorage", LANGUAGE_BOOT_SCRIPT);
      run({ documentElement }, { languages, language: languages[0] }, { getItem: () => stored });
      return documentElement.lang;
    };

    expect(painted(["en-US"], "toString")).toBe("en");
    expect(painted(["de-DE"], "constructor")).toBe("de");
    expect(painted(["toString", "de-DE"])).toBe("de");
    expect(painted(["constructor", "valueOf"])).toBe("en");
    expect(painted(["zh-Hant-TW"])).toBe("zh-TW");
    expect(painted(["pt-BR"])).toBe("pt-BR");
  });
});
