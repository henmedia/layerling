import { describe, expect, it } from "vitest";
import { LANGUAGES, LANGUAGE_INFO } from "../../apps/web/src/lib/languages";

describe("audit gp-02: LANGUAGE_INFO legal labels", () => {
  it("translates imprint and privacy labels for every non-English language", () => {
    const enLegal = LANGUAGE_INFO.en.legal;
    for (const lang of LANGUAGES) {
      const { imprint, privacy } = LANGUAGE_INFO[lang].legal;
      expect(imprint, `${lang}.legal.imprint`).toBeTruthy();
      expect(privacy, `${lang}.legal.privacy`).toBeTruthy();
      if (lang !== "en") {
        expect(imprint, `${lang}.legal.imprint`).not.toBe(enLegal.imprint);
        expect(privacy, `${lang}.legal.privacy`).not.toBe(enLegal.privacy);
      }
    }
    expect(LANGUAGE_INFO.ms.legal).toEqual({
      imprint: "Notis undang-undang",
      privacy: "Dasar privasi",
    });
    expect(LANGUAGE_INFO.th.legal).toEqual({
      imprint: "ข้อมูลทางกฎหมาย",
      privacy: "นโยบายความเป็นส่วนตัว",
    });
  });
});
