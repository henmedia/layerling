import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const editor = readFileSync(join(process.cwd(), "apps/web/src/components/LayerlingEditor.tsx"), "utf8");

function callback(name: string) {
  const start = editor.indexOf(`const ${name} = useCallback(`);
  expect(start, name).toBeGreaterThan(-1);
  const end = editor.indexOf("\n  const ", start + 10);
  return editor.slice(start, end === -1 ? undefined : end);
}

describe("audit gp9-06: tool panels clear busy state if an off-thread worker rejects", () => {
  it("applySplit catches worker rejections and clears splitSession.busy", () => {
    const body = callback("applySplit");
    expect(body).toContain("try {");
    expect(body).toMatch(/catch \(error: unknown\) \{\s*if \(splitRunRef\.current !== runId\) return;/);
    expect(body).toContain("setSplitSession((current) => current ? { ...current, busy: false, error: message } : current);");
  });

  it("applyHolePattern catches worker rejections and clears holePatternTool.busy", () => {
    const body = callback("applyHolePattern");
    expect(body).toContain("try {");
    expect(body).toMatch(/catch \(error: unknown\) \{\s*(?:if \(droppedUnderHistory\([^)]*\)\) return;\s*)?if \(holePatternApplyRunRef\.current !== run\) return;/);
    expect(body).toContain("setHolePatternTool((current) => (current ? { ...current, busy: false } : current));");
  });

  it("applyCookieCutterTool catches rejections and clears cookieCutterTool.busy", () => {
    const body = callback("applyCookieCutterTool");
    expect(body).toMatch(/\.catch\(\(error: unknown\) => \{\s*(?:if \(droppedUnderHistory\([^)]*\)\) return;\s*)?if \(cookieCutterRunRef\.current !== run\) return;/);
    expect(body).toContain("setCookieCutterTool((current) => current ? { ...current, busy: false, error: message } : current);");
  });
});
