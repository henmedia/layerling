import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { sketchToolAfterInsert } from "@/lib/sketchInsertTool";

describe("the sketch tool after adding a point (Discussion #2952)", () => {
  it("keeps Add or Remove Points in hand, and Select after a double click", () => {
    expect(sketchToolAfterInsert("refine")).toBe("refine");
    expect(sketchToolAfterInsert("select")).toBe("select");
  });

  it("is what inserting a point goes by", () => {
    const editor = readFileSync("apps/web/src/components/LayerlingEditor.tsx", "utf8");
    const insert = editor.slice(editor.indexOf("const insertSketchPoint"), editor.indexOf("/** Rounds or chamfers one corner"));
    expect(insert).toContain("setSketchTool(sketchToolAfterInsert)");
  });
});
