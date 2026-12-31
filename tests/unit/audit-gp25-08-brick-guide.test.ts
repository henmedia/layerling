import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { expectEveryLanguage } from "./everyLanguage.fixtures";

const GUIDE_ROOT = "docs/guide";

function chapter3Path(lang: string): string {
  const dir = join(GUIDE_ROOT, lang);
  const file = readdirSync(dir).find((name) => name.startsWith("03-") && name.endsWith(".md"));
  if (!file) throw new Error(`Missing chapter 3 for ${lang}`);
  return join(dir, file);
}

function buildingBricksSection(markdown: string): string {
  const sections = markdown.split(/^## /m).slice(1);
  // The section with the building-bricks picture: headings come and go before it, the picture stays.
  return sections.find((section) => section.includes("(shot:building-bricks)")) ?? "";
}

// Per-language phrases that confirm the last paragraph of the Building bricks section documents whole-stud/plate resize
// (and phrases from the old "only stretches / no longer fits" sentence that must be gone).
const EXPECTED_BY_LANG: Record<string, { has: string; notHas: string }> = {
  ar: { has: "أقرب عدد صحيح من النتوءات والألواح", notHas: "لا تعود تناسب القطع الأخرى" },
  cs: { has: "nejbližší celé výstupky a destičky", notHas: "na jiné kostky nepasuje" },
  da: { has: "nærmeste hele knopper og plader", notHas: "passer den ikke længere" },
  de: { has: "nächsten ganzen Noppen und Platten", notHas: "passt es nicht mehr auf andere Steine" },
  en: { has: "nearest whole studs and plates", notHas: "no longer fits other bricks" },
  es: { has: "espigas y placas enteras más cercanas", notHas: "ya no encaja en otros bloques" },
  fi: { has: "lähimmät kokonaiset nupit ja levyt", notHas: "enää sovi muihin palikoihin" },
  fr: { has: "tenons et plaques entiers les plus proches", notHas: "ne s'adapte alors plus" },
  he: { has: "מספר הבליטות והלוחות השלם הקרוב ביותר", notHas: "כבר לא מתאים ללבנים אחרות" },
  hu: { has: "legközelebbi egész bütyköket és lapokat", notHas: "már nem illik más kockákra" },
  it: { has: "bottoncini e le piastre interi più vicini", notHas: "non si incastra più sugli altri mattoncini" },
  ja: { has: "最も近い整数個のポッチとプレート", notHas: "他のブロックにははまらなくなります" },
  ko: { has: "가장 가까운 정수 개의 돌기와 플레이트", notHas: "더 이상 맞지 않습니다" },
  ms: { has: "bilangan bulat tonjolan dan plat yang terdekat", notHas: "tidak lagi muat pada blok lain" },
  nb: { has: "nærmeste hele knotter og plater", notHas: "passer den ikke lenger på andre klosser" },
  nl: { has: "dichtstbijzijnde hele noppen en plaatjes", notHas: "past het niet meer op andere stenen" },
  pl: { has: "najbliższą pełną liczbę wypustek i płytek", notHas: "nie pasuje już do innych klocków" },
  "pt-br": { has: "pinos e placas inteiros mais próximos", notHas: "não encaixa mais em outros blocos" },
  "pt-pt": { has: "pinos e placas inteiros mais próximos", notHas: "já não encaixa noutros blocos" },
  ro: { has: "cel mai apropiat număr întreg de nopi și plăci", notHas: "nu se mai potrivește pe alte cărămizi" },
  ru: { has: "ближайшее целое число шипов и пластин", notHas: "перестаёт подходить к другим кирпичикам" },
  sl: { has: "najbližje cele čepke in ploščice", notHas: "ne ustreza več drugim gradnikom" },
  sv: { has: "närmaste hela knoppar och plattor", notHas: "passar den inte längre på andra klossar" },
  th: { has: "จำนวนเต็มของปุ่มและแผ่นที่ใกล้ที่สุด", notHas: "สวมกับตัวต่ออื่นไม่ได้อีก" },
  tr: { has: "en yakın tam çıkıntı ve plaka sayısını", notHas: "diğer bloklara artık oturmaz" },
  uk: { has: "найближче ціле число шипів і пластинок", notHas: "більше не підходить до інших цеглинок" },
  "zh-cn": { has: "最接近的整颗凸点和整层薄板", notHas: "不再适配其他积木" },
  "zh-tw": { has: "最接近的整顆凸點和整層薄板", notHas: "不再適配其他積木" },
};

describe("Audit gp25-08: chapter 3 Building bricks resize note across all 28 guide languages", () => {
  it("documents whole-stud/plate resize in the Building bricks section of chapter 3 in every language", () => {
    const langs = readdirSync(GUIDE_ROOT, { withFileTypes: true })
      .filter((entry) => entry.isDirectory() && entry.name !== "images")
      .map((entry) => entry.name)
      .sort();
    expectEveryLanguage("EXPECTED_BY_LANG", EXPECTED_BY_LANG);
    expect(langs).toEqual(Object.keys(EXPECTED_BY_LANG).sort());

    const mismatches: string[] = [];
    for (const lang of langs) {
      const md = readFileSync(chapter3Path(lang), "utf8");
      const section = buildingBricksSection(md);
      const lastParagraph = section.trim().split(/\r?\n\r?\n/).pop() ?? "";
      const { has, notHas } = EXPECTED_BY_LANG[lang];
      if (!lastParagraph.includes(has) || lastParagraph.includes(notHas)) {
        mismatches.push(`${lang}: ${lastParagraph}`);
      }
      // Keep blank line after shot:building-bricks intact.
      expect(section, `${lang} shot blank line`).toMatch(/\(shot:building-bricks\)\r?\n\r?\n/);
    }
    expect(mismatches).toEqual([]);
  });
});
