import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const LIB_ROOT = path.resolve(process.cwd(), "apps/web/src/lib");
const GUIDE_ROOT = path.resolve(process.cwd(), "docs/guide");

function allMessageLanguages(): string[] {
  return fs
    .readdirSync(LIB_ROOT)
    .map((f) => /^messages\.([a-z]{2}(?:-[a-z]{2})?)\.ts$/.exec(f)?.[1])
    .filter((lang): lang is string => Boolean(lang))
    .sort();
}

function readMessageKey(lang: string, key: string): string {
  const text = fs.readFileSync(path.join(LIB_ROOT, `messages.${lang}.ts`), "utf8");
  const match = new RegExp(`"${key.replace(".", "\\.")}":\\s*"([^"]+)"`).exec(text);
  if (!match) throw new Error(`Missing key ${key} in messages.${lang}.ts`);
  return match[1];
}

function firstChapterPath(lang: string): string {
  const dir = path.join(GUIDE_ROOT, lang);
  const files = fs.readdirSync(dir).filter((f) => f.startsWith("01-") && f.endsWith(".md"));
  if (files.length !== 1) throw new Error(`Expected one 01-*.md in ${dir}, found ${files.join(", ")}`);
  return path.join(dir, files[0]);
}

describe("Audit gp20-01: UnitsSwitch label and guide heading across all 27 languages", () => {
  it("uses 'Unit and scale' (not the old mm/in-only wording) in ms and th messages", () => {
    expect(readMessageKey("ms", "inspector.unitsSwitch")).not.toContain("inci");
    expect(readMessageKey("th", "inspector.unitsSwitch")).not.toContain("นิ้ว");
  });

  it("matches inspector.unitsSwitch to a ### heading in chapter 01 of every language guide", () => {
    const langs = allMessageLanguages();
    expect(langs.length).toBe(27);
    const mismatches: string[] = [];
    for (const lang of langs) {
      const label = readMessageKey(lang, "inspector.unitsSwitch");
      const content = fs.readFileSync(firstChapterPath(lang), "utf8");
      const headings = content
        .split(/\r?\n/)
        .filter((line) => line.startsWith("### "))
        .map((line) => line.slice(4).trim());
      if (!headings.includes(label)) {
        mismatches.push(`${lang}: message="${label}" not in chapter 01 headings`);
      }
    }
    expect(mismatches).toEqual([]);
  });
});
