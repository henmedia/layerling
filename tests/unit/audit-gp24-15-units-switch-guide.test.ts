import { readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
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

function readMessageValue(language: string, key: string): string {
  const file = join(root, "apps", "web", "src", "lib", `messages.${language}.ts`);
  const source = readFileSync(file, "utf8");
  const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = new RegExp(`"${escaped}":\\s*"((?:[^"\\\\]|\\\\.)*)"`).exec(source);
  if (!match) throw new Error(`Missing key ${key} in messages.${language}.ts`);
  return match[1];
}

function sectionsOf(markdown: string): Array<{ level: number; heading: string; body: string }> {
  const lines = markdown.split("\n");
  const sections: Array<{ level: number; heading: string; body: string }> = [];
  let inCode = false;
  let current: { level: number; heading: string; lines: string[] } | null = null;
  for (const line of lines) {
    if (line.startsWith("```")) { inCode = !inCode; continue; }
    if (!inCode) {
      const m = /^(#{1,3}) (.+)$/.exec(line);
      if (m) {
        if (current) sections.push({ level: current.level, heading: current.heading, body: current.lines.join("\n") });
        current = { level: m[1].length, heading: m[2].trim(), lines: [] };
        continue;
      }
    }
    if (current) current.lines.push(line);
  }
  if (current) sections.push({ level: current.level, heading: current.heading, body: current.lines.join("\n") });
  return sections;
}

describe("audit gp24-15: chapters 1 and 2 document on-demand stud switch and scale tooltip in all 27 languages", () => {
  it("replaces unconditional mm | in | stud in chapter 1 and keeps stud condition + scale tooltip at the exact EN headings", () => {
    const enSecs = sectionsOf(readChapter("en", "01").text);
    const snapIdx = enSecs.findIndex((s) => s.heading === "Snap Grid");
    const unitIdx = enSecs.findIndex((s) => s.heading === "Unit and scale");
    expect(snapIdx).toBeGreaterThan(-1);
    expect(unitIdx).toBe(snapIdx + 1);

    for (const language of LANGUAGES) {
      const { file, text } = readChapter(language, "01");
      expect(text, `${language}/${file}: no unconditional **mm | in | stud**`).not.toContain("**mm | in | stud**");

      const secs = sectionsOf(text);
      expect(secs.map((s) => s.level), `${language}/${file}: heading levels`).toEqual(enSecs.map((s) => s.level));

      const snapBody = secs[snapIdx].body;
      expect(snapBody, `${language}/${file} Snap Grid: shows **mm | in**`).toContain("**mm | in**");
      expect(snapBody, `${language}/${file} Snap Grid: names inspector.snapGrid`).toContain("{{ui:inspector.snapGrid}}");

      const unitBody = secs[unitIdx].body;
      expect(unitBody, `${language}/${file} Unit and scale: shows **mm | in**`).toContain("**mm | in**");
      expect(unitBody, `${language}/${file} Unit and scale: mentions **stud**`).toContain("**stud**");
      expect(unitBody, `${language}/${file} Unit and scale: names inspector.snapGrid`).toContain("{{ui:inspector.snapGrid}}");
      // The scale tooltip example matches the language's own scale.centimeters label (e.g. 1:10 (centimeters)).
      const scaleCm = readMessageValue(language, "scale.centimeters");
      expect(unitBody, `${language}/${file} Unit and scale: mentions ${scaleCm}`).toContain(scaleCm);
      expect(unitBody, `${language}/${file} Unit and scale: mentions cm/m/ft`).toMatch(/\bcm\b.*\bm\b.*\bft\b/);
    }
  });

  it("replaces unconditional mm | in | stud in chapter 2 and notes conditional stud at the exact EN measurement heading", () => {
    const enSecs = sectionsOf(readChapter("en", "02").text);
    const measIdx = enSecs.findIndex((s) => s.heading === "Measurement: units, scale and snap steps");
    expect(measIdx).toBeGreaterThan(-1);

    for (const language of LANGUAGES) {
      const { file, text } = readChapter(language, "02");
      expect(text, `${language}/${file}: no unconditional **mm | in | stud**`).not.toContain("**mm | in | stud**");

      const secs = sectionsOf(text);
      expect(secs.map((s) => s.level), `${language}/${file}: heading levels`).toEqual(enSecs.map((s) => s.level));

      const measBody = secs[measIdx].body;
      expect(measBody, `${language}/${file} Measurement: shows **mm | in**`).toContain("**mm | in**");
      expect(measBody, `${language}/${file} Measurement: mentions **stud**`).toContain("**stud**");
      expect(measBody, `${language}/${file} Measurement: names inspector.snapGrid`).toContain("{{ui:inspector.snapGrid}}");
    }
  });
});
