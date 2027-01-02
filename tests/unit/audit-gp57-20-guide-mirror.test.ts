import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const guide = path.resolve("docs/guide");
const languages = readdirSync(guide, { withFileTypes: true }).filter((entry) => entry.isDirectory() && entry.name !== "images").map((entry) => entry.name);

describe("Audit gp57-20: keeping the outline as drawn with a separate stamp", () => {
  it("covers every language", () => expect(languages).toHaveLength(28));

  it.each(languages)("names the window's mirror box right after the Mirror tool, which turns only the cutter (%s)", (language) => {
    const text = readFileSync(path.join(guide, language, "05-solids-and-holes.md"), "utf8");
    const paragraph = text.split(/\r?\n/).find((line) => line.includes("{{ui:editor.tool.mirror}}") && line.includes("{{ui:cookieCutter.fillet}}"))!;
    const after = paragraph.slice(paragraph.indexOf("{{ui:mirror.leftRight}}"), paragraph.indexOf("PNG"));
    expect(after).toContain("{{ui:cookieCutter.support.stamp}}");
    expect(after).toContain("{{ui:cookieCutter.mirror}}");
  });
});
