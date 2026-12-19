import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

describe("Audit gp15-11: One file per plate keeps export panel open until all plates finish", () => {
  it("finishNotice in exportDesign guards setTopPanel(null) with !plateRun", () => {
    const editor = fs.readFileSync(path.resolve("apps/web/src/components/LayerlingEditor.tsx"), "utf8");
    const start = editor.indexOf("const finishNotice = (label: string, note = \"\") => {");
    expect(start).toBeGreaterThan(-1);
    const block = editor.slice(start, editor.indexOf("const deliver = async", start));
    expect(block).toContain("if (!plateRun) setTopPanel(null);");
  });
});
