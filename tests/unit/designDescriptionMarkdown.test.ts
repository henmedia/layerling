import { describe, expect, it } from "vitest";
import { designDescriptionBlocks } from "../../apps/web/src/lib/designDescriptionMarkdown";
import { parseMarkdown } from "../../apps/web/src/lib/markdownView";

const types = (text: string) => designDescriptionBlocks(text).map((block) => parseMarkdown(block).map((part) => part.type));

describe("a design's description as Markdown (Discussion #2278)", () => {
  it("keeps every line that was typed", () => {
    expect(types("Size: 40 mm\nMaterial: PETG\nPrinted: yes")).toEqual([["paragraph", "paragraph", "paragraph"]]);
  });

  it("cuts into blocks at empty lines", () => {
    expect(types("one\n\n\ntwo\r\nthree")).toEqual([["paragraph"], ["paragraph", "paragraph"]]);
  });

  it("keeps a list whole and sets a line after it apart", () => {
    const [block] = designDescriptionBlocks("Parts:\n- lid\n- box\n  with feet\nPrinted: yes");
    const parsed = parseMarkdown(block);
    expect(parsed.map((part) => part.type)).toEqual(["paragraph", "list", "paragraph"]);
    expect(parsed[1].type === "list" && parsed[1].items.length).toBe(2);
  });

  it("keeps a table and fenced code as they are", () => {
    expect(types("Sizes\n| a | b |\n|---|---|\n| 1 | 2 |")).toEqual([["paragraph", "table"]]);
    expect(designDescriptionBlocks("```\na\nb\n\nc\n```\nafter")).toEqual(["```\na\nb\n\nc\n```\nafter"]);
  });

  it("sets the line after a heading apart no further than Markdown does", () => {
    expect(designDescriptionBlocks("# Box\nSize: 4")).toEqual(["# Box\nSize: 4"]);
  });

  it("has nothing for an empty text", () => {
    expect(designDescriptionBlocks("\n  \n")).toEqual([]);
  });
});
