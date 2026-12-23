import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { LANGUAGES } from "@/lib/languages";

/**
 * Whole-project audit GP33, package 07: paragraphs added to all languages stood in other places in 11 of them, so
 * they told things in another order than the English chapter (the hinge's screw holes far below its style, a tip in the
 * middle of a list). A paragraph is known by the interface names, pictures and MCP tools in it, which every language
 * shares. One without any is held in place by its neighbours: where a part has as many paragraphs as the English one,
 * each known paragraph has to be the same one counted from the heading (a bullet that speaks of "these points" had got
 * above the bullets that name them).
 */
const root = join(process.cwd(), "docs", "guide");
const chapters = (language: string) => readdirSync(join(root, language)).filter((file) => /^\d+-.*\.md$/.test(file)).sort();

/** The paragraphs of a chapter by heading, each as the names in it that are the same in every language. */
function sections(language: string, file: string) {
  const out: string[][] = [[]];
  let code = false;
  for (const line of readFileSync(join(root, language, file), "utf8").split(/\r?\n/)) {
    if (line.startsWith("```")) code = !code;
    if (!code && /^#{1,4} /.test(line)) out.push([]);
    else if (line.trim()) out[out.length - 1].push((line.match(/\{\{(?:ui|icon):[^}]+\}\}|shot:[\w-]+|`layerling_\w+`/g) ?? []).sort().join(" "));
  }
  return out;
}
const once = (list: string[], name: string) => list.filter((entry) => entry === name).length === 1;

describe("the guide tells things in the same order in every language", () => {
  const english = chapters("en").map((file) => ({ number: file.slice(0, 2), parts: sections("en", file) }));

  it.each(LANGUAGES.filter((language) => language !== "en"))("%s", (language) => {
    const moved: string[] = [];
    for (const file of chapters(language)) {
      const source = english.find((chapter) => chapter.number === file.slice(0, 2))!;
      const parts = sections(language, file);
      expect(parts.length, file).toBe(source.parts.length);
      parts.forEach((part, index) => {
        const original = source.parts[index];
        const shared = (name: string) => name !== "" && once(part, name) && once(original, name);
        const here = part.filter(shared);
        const there = original.filter(shared);
        const at = here.findIndex((name, position) => name !== there[position]);
        if (at >= 0) moved.push(`${file}, section ${index}: ${there[at]} expected, ${here[at]} found`);
        else if (part.length === original.length) {
          const off = here.find((name) => part.indexOf(name) !== original.indexOf(name));
          if (off) moved.push(`${file}, section ${index}: ${off} is paragraph ${part.indexOf(off) + 1}, in English ${original.indexOf(off) + 1}`);
        }
      });
    }
    expect(moved).toEqual([]);
  });
});
