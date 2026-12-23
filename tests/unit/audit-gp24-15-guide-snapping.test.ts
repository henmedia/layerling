import { readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { expectEveryLanguage } from "./everyLanguage.fixtures";
// @ts-expect-error the guide build is a plain .mjs module
import { GUIDE_LANGUAGES } from "../../scripts/build-guide.mjs";

const root = resolve(__dirname, "../..");
const LANGUAGES = Object.keys(GUIDE_LANGUAGES) as Array<keyof typeof GUIDE_LANGUAGES>;

function readChapter04(language: string): { file: string; text: string } {
  const dir = join(root, "docs", "guide", language);
  const file = readdirSync(dir).find((entry) => entry.startsWith("04-") && entry.endsWith(".md"));
  if (!file) throw new Error(`Missing chapter 04 in ${language}`);
  return { file, text: readFileSync(join(dir, file), "utf8").replace(/\r\n/g, "\n") };
}

function headingLevels(markdown: string): number[] {
  const levels: number[] = [];
  let inCode = false;
  for (const line of markdown.split("\n")) {
    if (line.startsWith("```")) { inCode = !inCode; continue; }
    if (inCode) continue;
    const match = /^(#{1,3}) /.exec(line);
    if (match) levels.push(match[1].length);
  }
  return levels;
}

function headingIndexBeforeLine(lines: string[], lineIndex: number): number {
  let headingIndex = -1;
  let inCode = false;
  for (let i = 0; i < lineIndex; i += 1) {
    if (lines[i].startsWith("```")) { inCode = !inCode; continue; }
    if (!inCode && /^#{1,3} /.test(lines[i])) headingIndex += 1;
  }
  return headingIndex;
}

const OLD_FALSE_DENIALS: Partial<Record<string, RegExp>> = {
  ar: /أما الرفع والمقبض على الوجه العلوي فلا/,
  cs: /zvedání a úchyt na horní stěně ne\./,
  da: /ikke løft og håndtaget på overfladen/,
  de: /das Anheben und der Griff auf der Oberseite fangen nicht/,
  en: /lifting and the handle on the top face do not/,
  es: /no la elevación ni el tirador de la cara superior/,
  fi: /nostaminen ja yläpinnan kahva eivät tartu/,
  fr: /le soulèvement et la poignée sur la face du dessus non/,
  he: /הרמה והידית שעל הפאה העליונה לא\./,
  hu: /az emelés és a felső lapon lévő fogantyú nem\./,
  it: /non quando la sollevi o ne trascini la maniglia sulla faccia superiore/,
  ja: /上下の持ち上げと上面のハンドルはスナップしません/,
  ko: /위쪽으로 들어 올리기와 윗면 핸들에는 적용되지 않습니다/,
  ms: /mengangkat dan pemegang pada permukaan atas tidak\./,
  nb: /løfting og håndtaket på toppflaten gjør det ikke/,
  nl: /optillen en de greep op het bovenvlak niet\./,
  pl: /a nie podnoszenie i uchwyt na górnej ścianie/,
  "pt-br": /erguer e a alça da face superior, não\./,
  "pt-pt": /elevar e a pega na face superior não encaixam/,
  ro: /ridicarea și mânerul de pe fața de sus nu se fixează/,
  ru: /но не подъём и ручка на верхней грани/,
  sl: /dviganje in ročaj na zgornji ploskvi pa ne\./,
  sv: /inte höjning och handtaget på ovansidan/,
  th: /ส่วนการยกขึ้นและการลากจุดจับที่ผิวด้านบนจะไม่สแนป/,
  tr: /kaldırma ve üst yüzeydeki tutamaç yakalanmaz/,
  uk: /але не підняття й маніпулятор на верхній грані/,
  "zh-cn": /抬升和顶面上的控点不会。/,
  "zh-tw": /抬升和頂面上的控點不會。/,
};

describe("audit gp24-15: chapter 4 snapping documents lift arrow and height handles in all 27 languages", () => {
  it("replaces the outdated denial with height-snapping details at the same heading as English", () => {
    expectEveryLanguage("OLD_FALSE_DENIALS", OLD_FALSE_DENIALS);
    const en04 = readChapter04("en").text;
    const enLines = en04.split("\n");
    const enLevels = headingLevels(en04);
    const enIdx = enLines.findIndex((line) => line.includes("{{ui:inspector.objectSnap}}"));
    expect(enIdx).toBeGreaterThan(-1);
    const enHeadingIdx = headingIndexBeforeLine(enLines, enIdx);

    for (const language of LANGUAGES) {
      const { file, text } = readChapter04(language);
      const lines = text.split("\n");
      expect(headingLevels(text), `${language}/${file}: heading levels`).toEqual(enLevels);

      const idx = lines.findIndex((line) => line.includes("{{ui:inspector.objectSnap}}"));
      expect(idx, `${language}/${file}: objectSnap paragraph`).toBeGreaterThan(-1);
      expect(headingIndexBeforeLine(lines, idx), `${language}/${file}: same heading as EN`).toBe(enHeadingIdx);

      const line = lines[idx];
      const oldPattern = OLD_FALSE_DENIALS[language];
      expect(line, `${language}/${file}: no outdated denial`).not.toMatch(oldPattern!);
      expect(line, `${language}/${file}: names inspector.snapHighlight`).toContain("{{ui:inspector.snapHighlight}}");
      expect(line, `${language}/${file}: names inspector.keepProportions`).toContain("{{ui:inspector.keepProportions}}");
      expect(line, `${language}/${file}: mentions Alt key`).toContain("[[Alt]]");
    }
  });
});
