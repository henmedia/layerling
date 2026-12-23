import { readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { expectEveryLanguage } from "./everyLanguage.fixtures";
// @ts-expect-error the guide build is a plain .mjs module
import { GUIDE_LANGUAGES } from "../../scripts/build-guide.mjs";

const root = resolve(__dirname, "../..");
const LANGUAGES = Object.keys(GUIDE_LANGUAGES) as Array<keyof typeof GUIDE_LANGUAGES>;

function readChapter(language: string, prefix: string): { file: string; text: string } {
  const dir = join(root, "docs", "guide", language);
  const file = readdirSync(dir).find((entry) => entry.startsWith(`${prefix}-`) && entry.endsWith(".md"));
  if (!file) throw new Error(`Missing chapter ${prefix} in ${language}`);
  return { file, text: readFileSync(join(dir, file), "utf8").replace(/\r\n/g, "\n") };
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

const HOLE_SNAP_PATTERN: Record<string, RegExp> = {
  ar: /مركز الثقب/,
  cs: /střed otvoru/,
  da: /Midten af et hul/,
  de: /Mitte eines Lochs/,
  en: /middle of a hole/,
  es: /centro de un agujero/,
  fi: /reiän keskelle/,
  fr: /centre d[’']un trou/,
  he: /למרכז של חור/,
  hu: /furat közepére/,
  it: /centro di un foro/,
  ja: /穴の中心/,
  ko: /구멍의 중심/,
  ms: /Tengah lubang/,
  nb: /Midten av et hull/,
  nl: /midden van een gat/,
  pl: /środek otworu/,
  "pt-br": /centro de um furo/,
  "pt-pt": /centro de um furo/,
  ro: /mijlocul unei găuri/,
  ru: /центру отверстия/,
  sl: /Sredina luknje/,
  sv: /Mitten av ett hål/,
  th: /กึ่งกลางของรู/,
  tr: /deliğin ortasına/,
  uk: /Середина отвору/,
  "zh-cn": /孔的中心/,
  "zh-tw": /孔的中心/,
};

const BROWSER_WIDE_FLUSH_PATTERN: Record<string, RegExp> = {
  ar: /في هذا المتصفح/,
  cs: /v tomto prohlížeči/,
  da: /i denne browser/,
  de: /in diesem Browser/,
  en: /in this browser/,
  es: /de este navegador/,
  fi: /tämän selaimen/,
  fr: /de ce navigateur/,
  he: /בדפדפן הזה/,
  hu: /böngésző minden tervére/,
  it: /di questo browser/,
  ja: /このブラウザのすべて/,
  ko: /이 브라우저의 모든/,
  ms: /dalam pelayar ini/,
  nb: /i denne nettleseren/,
  nl: /in deze browser/,
  pl: /w tej przeglądarce/,
  "pt-br": /neste navegador/,
  "pt-pt": /neste navegador/,
  ro: /din acest browser/,
  ru: /в этом браузере/,
  sl: /v tem brskalniku/,
  sv: /i den här webbläsaren/,
  th: /ในเบราว์เซอร์นี้/,
  tr: /Bu tarayıcıdaki tüm/,
  uk: /в цьому браузері/,
  "zh-cn": /此浏览器中的所有设计/,
  "zh-tw": /此瀏覽器中的所有設計/,
};

describe("audit gp26-10: hole-centre snap and browser-wide flushFaces in all 27 guide languages", () => {
  it("mentions hole-centre placement snap in chapter 3 at the same heading as English in all 27 languages", () => {
    expectEveryLanguage("HOLE_SNAP_PATTERN", HOLE_SNAP_PATTERN);
    const enLines = readChapter("en", "03").text.split("\n");
    const enIdx = enLines.findIndex((line, i) => i < 30 && line.includes("[[Alt]]"));
    expect(enIdx).toBeGreaterThan(-1);
    const enHeadingIdx = headingIndexBeforeLine(enLines, enIdx);

    for (const language of LANGUAGES) {
      const { file, text } = readChapter(language, "03");
      const lines = text.split("\n");
      const idx = lines.findIndex((line, i) => i < 30 && line.includes("[[Alt]]"));
      expect(idx, `${language}/${file}: face snap paragraph`).toBeGreaterThan(-1);
      expect(headingIndexBeforeLine(lines, idx), `${language}/${file}: same heading as EN`).toBe(enHeadingIdx);
      expect(lines[idx], `${language}/${file}: mentions hole-centre snap`).toMatch(HOLE_SNAP_PATTERN[language]);
    }
  });

  it("mentions browser-wide scope for flushFaces in chapter 2 at the same heading as English in all 27 languages", () => {
    expectEveryLanguage("BROWSER_WIDE_FLUSH_PATTERN", BROWSER_WIDE_FLUSH_PATTERN);
    const enLines = readChapter("en", "02").text.split("\n");
    const enIdx = enLines.findIndex((line) => line.includes("{{ui:workspace.flushFaces}}"));
    expect(enIdx).toBeGreaterThan(-1);
    const enHeadingIdx = headingIndexBeforeLine(enLines, enIdx);

    for (const language of LANGUAGES) {
      const { file, text } = readChapter(language, "02");
      const lines = text.split("\n");
      const idx = lines.findIndex((line) => line.includes("{{ui:workspace.flushFaces}}"));
      expect(idx, `${language}/${file}: flushFaces paragraph`).toBeGreaterThan(-1);
      expect(headingIndexBeforeLine(lines, idx), `${language}/${file}: same heading as EN`).toBe(enHeadingIdx);
      expect(lines[idx], `${language}/${file}: mentions browser-wide scope`).toMatch(BROWSER_WIDE_FLUSH_PATTERN[language]);
    }
  });
});
