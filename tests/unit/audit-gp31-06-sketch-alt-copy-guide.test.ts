import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { LANGUAGES } from "@/lib/i18n";
import { expectEveryLanguage } from "./everyLanguage.fixtures";

const root = join(__dirname, "..", "..");

// Each language's word/stem for "copy" as used in its chapter 07 #2951 Alt-drag copy line.
const COPY_TOKEN: Record<string, RegExp> = {
  ar: /نسخ/,
  cs: /kop[ií]/i,
  da: /kopi/i,
  de: /kopie/i,
  en: /copy/i,
  es: /copia/i,
  fi: /kopio/i,
  fr: /copie/i,
  he: /עותק/,
  hu: /másol/i,
  it: /copia/i,
  ja: /コピー/,
  ko: /사본|복사/,
  ms: /salin/i,
  nb: /kopi/i,
  nl: /kopie/i,
  pl: /kopi/i,
  "pt-br": /cópia/i,
  "pt-pt": /cópia/i,
  ro: /copie/i,
  ru: /копи/i,
  sl: /kopij/i,
  sv: /kopia/i,
  th: /สำเนา|คัดลอก/,
  tr: /kopya/i,
  uk: /копі/i,
  "zh-cn": /副本|复制/,
  "zh-tw": /複本|複製/,
};

describe("Audit gp31-06: chapter 07 Keys table documents Alt-drag copy (#2951)", () => {
  it("mentions copying a multi-part selection in the | [[Alt]] | row across all 27 languages", () => {
    expectEveryLanguage("COPY_TOKEN", COPY_TOKEN);
    for (const lang of LANGUAGES) {
      const dir = join(root, "docs", "guide", lang);
      const ch07 = readdirSync(dir).find((name) => name.startsWith("07-") && name.endsWith(".md"));
      expect(ch07, `${lang}: chapter 07`).toBeDefined();
      const body = readFileSync(join(dir, ch07!), "utf8");
      const altRow = body.split(/\r?\n/).find((line) => line.startsWith("| [[Alt]] |"));
      expect(altRow, `${lang}: | [[Alt]] | row`).toBeDefined();
      expect(altRow, `${lang}: | [[Alt]] | row keeps sketch.select`).toContain("{{ui:sketch.select}}");
      expect(altRow, `${lang}: | [[Alt]] | row mentions Alt-drag copy`).toMatch(COPY_TOKEN[lang]);
    }
  });
});
