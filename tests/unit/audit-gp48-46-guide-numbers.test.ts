import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const guideRoot = join(__dirname, "..", "..", "docs", "guide");
const LANGUAGES = readdirSync(guideRoot)
  .filter((name) => name !== "en" && name !== "images" && statSync(join(guideRoot, name)).isDirectory())
  .sort();

const DIGIT_MAP: Record<string, string> = {
  "٠": "0", "١": "1", "٢": "2", "٣": "3", "٤": "4", "٥": "5", "٦": "6", "٧": "7", "٨": "8", "٩": "9",
  "۰": "0", "۱": "1", "۲": "2", "۳": "3", "۴": "4", "۵": "5", "۶": "6", "۷": "7", "۸": "8", "۹": "9",
  "๐": "0", "๑": "1", "๒": "2", "๓": "3", "๔": "4", "๕": "5", "๖": "6", "๗": "7", "๘": "8", "๙": "9",
};

function toAsciiDigits(text: string): string {
  return text.replace(/[٠-٩۰-۹๐-๙]/g, (ch) => DIGIT_MAP[ch] ?? ch);
}

function stripNonProse(text: string): string {
  return text
    .replace(/\]\([^)]*\)/g, "]")
    .replace(/#[0-9a-fA-F]{3,6}\b/g, "")
    .replace(/\{\{ui:[^}]+\}\}/g, "")
    .replace(/U\+[0-9a-fA-F]{4,6}/g, "");
}

function normalizeNumber(raw: string): string {
  const compact = raw.replace(/[ \u00a0\u202f']/g, "");
  if (/^\d{1,3}(?:,\d{3})+$/.test(compact)) return compact.replace(/,/g, "");
  if (/^\d{1,3}(?:\.\d{3})+$/.test(compact)) return compact.replace(/\./g, "");
  if (compact.includes(",") && compact.includes(".")) {
    return compact.lastIndexOf(",") > compact.lastIndexOf(".")
      ? compact.replace(/\./g, "").replace(",", ".")
      : compact.replace(/,/g, "");
  }
  return compact.includes(",") ? compact.replace(",", ".") : compact;
}

/**
 * Extracts normalized numeric tokens from a guide section.
 * Allows decimal commas, native digits (Arabic-Indic, Thai), thousands separators,
 * directly attached unit/inflection suffixes (e.g. Czech "35mm", "25,4krát"), and
 * CJK ten-thousand multipliers (e.g. "40만" -> "400000", "330万" -> "3.3" million).
 */
function extractNumbers(text: string): Set<string> {
  const cleaned = toAsciiDigits(stripNonProse(text));
  const out = new Set<string>();
  const numRe = /(?<![A-Za-z0-9_#])(\d+(?:[ \u00a0\u202f'.,]\d{3})*(?:[.,]\d+)?|\d+(?:[.,]\d+)?)(?![0-9]|D\b|MF\b)/g;
  for (const m of cleaned.matchAll(numRe)) {
    const norm = normalizeNumber(m[1]);
    out.add(norm);
    // CJK 10,000 multiplier immediately after the number (e.g. 40만 -> 400000, 330万 -> 3300000 & 3.3)
    const after = cleaned.slice((m.index ?? 0) + m[0].length, (m.index ?? 0) + m[0].length + 2).trimStart();
    if (/^[万萬만]/.test(after)) {
      const val = Number(norm);
      if (Number.isFinite(val)) {
        const expanded = val * 10_000;
        out.add(String(expanded));
        if (expanded >= 1_000_000) {
          out.add(String(expanded / 1_000_000));
        }
      }
    }
  }
  return out;
}

function splitSections(markdown: string): Array<{ heading: string; body: string }> {
  const sections: Array<{ heading: string; body: string }> = [];
  let heading = "(top)";
  let lines: string[] = [];
  for (const line of markdown.split(/\r?\n/)) {
    if (/^#{1,3}\s+/.test(line)) {
      sections.push({ heading, body: lines.join("\n") });
      heading = line.trim();
      lines = [];
    } else {
      lines.push(line);
    }
  }
  sections.push({ heading, body: lines.join("\n") });
  return sections;
}

/**
 * Reasoned exceptions where a translation legitimately expresses a number in words,
 * another unit, or a shorter example without omitting feature behaviour.
 * Key format: `${file}#${sectionIndex}:${number}` -> languages allowed to omit that token.
 */
const ALLOWED_EXCEPTIONS: Record<string, { langs: string[]; reason: string }> = {
  "03-shapes.md#2:12": {
    langs: ["da", "de", "fi", "nb", "nl", "sv"],
    reason: "Box frame described as open frame without repeating '12-bar'",
  },
  "03-shapes.md#2:48": {
    langs: ["ja", "zh-cn", "zh-tw"],
    reason: "Trapezohedron described as 3–24 pairs of diamond faces instead of 6–48 faces",
  },
  "03-shapes.md#3:140": {
    langs: ["cs"],
    reason: "Formula-editing explanation omits the '(140+2)/2' -> '(40+6)/2' example",
  },
  "03-shapes.md#3:6": {
    langs: ["cs"],
    reason: "Formula-editing explanation omits the '(140+2)/2' -> '(40+6)/2' example",
  },
  "03-shapes.md#5:6": {
    langs: ["cs"],
    reason: "Written as compound word ('šestistranný' = six-sided)",
  },
  "03-shapes.md#5:8": {
    langs: ["ar"],
    reason: "Image alt text spells out 'eight' in Arabic words",
  },
  "04-select-and-arrange.md#12:5": {
    langs: ["de"],
    reason: "German spells out 'fünf' as a word",
  },
  "04-select-and-arrange.md#21:12": {
    langs: ["ar", "cs", "fr", "hu", "it", "nl", "pl", "ru", "sl", "zh-cn", "zh-tw"],
    reason: "Tooltip example gives only the first '(5 mm)' example, omitting '(12 mm)'",
  },
  "08-text.md#11:12": {
    langs: ["cs"],
    reason: "States that the button shows the tag count without quoting 'Make 12 name tags'",
  },
  "08-text.md#17:6": {
    langs: ["cs", "ru", "uk"],
    reason: "Written as compound word ('six-dot' / шеститочечные / šestibodové)",
  },
  "08-text.md#17:8": {
    langs: ["cs", "ru", "uk"],
    reason: "Written as compound word ('eight-dot' / восьмиточечные / osmibodové)",
  },
  "09-threads-and-mechanics.md#2:0": {
    langs: ["cs"],
    reason: "Written as Czech word ('nula')",
  },
  "09-threads-and-mechanics.md#8:180": {
    langs: ["fr", "nl"],
    reason: "Written as 'demi-tour' / 'halve slag' (half turn) instead of 180°",
  },
  "09-threads-and-mechanics.md#23:0": {
    langs: ["cs"],
    reason: "Written as Czech word ('nula')",
  },
  "12-files-and-saving.md#15:4": {
    langs: ["hu"],
    reason: "Written as Hungarian word ('négy')",
  },
  "12-files-and-saving.md#15:9": {
    langs: ["hu"],
    reason: "Written as Hungarian word ('kilenc')",
  },
  "18-faq.md#56:2": {
    langs: ["ar"],
    reason: "Arabic dual form ('مليونين' = two million) without a digit",
  },
  "19-features.md#1:2": {
    langs: ["nl"],
    reason: "Written as Dutch word ('twee')",
  },
  "19-features.md#3:0": {
    langs: ["zh-cn", "zh-tw"],
    reason: "Written as '归零' / '歸零' (reset to zero) without digit 0",
  },
};

describe("guide numeric-token parity against English", () => {
  const enFiles = readdirSync(join(guideRoot, "en")).filter((f) => f.endsWith(".md")).sort();

  it("keeps every English numeric token per section across all 27 other languages", () => {
    const missing: string[] = [];
    for (const file of enFiles) {
      const enSections = splitSections(readFileSync(join(guideRoot, "en", file), "utf8"));
      for (const lang of LANGUAGES) {
        const langSections = splitSections(readFileSync(join(guideRoot, lang, file), "utf8"));
        expect(langSections.length, `${lang}/${file} section count`).toBe(enSections.length);
        for (let i = 0; i < enSections.length; i++) {
          const enNums = extractNumbers(enSections[i].body);
          const langNums = extractNumbers(langSections[i].body);
          for (const num of enNums) {
            if (langNums.has(num)) continue;
            const ex = ALLOWED_EXCEPTIONS[`${file}#${i}:${num}`];
            if (ex && ex.langs.includes(lang)) continue;
            missing.push(`${lang}/${file}#${i} (${enSections[i].heading}): missing ${num}`);
          }
        }
      }
    }
    expect(missing).toEqual([]);
  });
});
