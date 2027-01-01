import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

describe("create_tool_insert MCP handler validates unknown ids", () => {
  it("checks that every id in params.ids exists in currentShapes before building outlines", () => {
    const source = readFileSync(path.resolve("apps/web/src/components/LayerlingEditor.tsx"), "utf-8");
    const marker = 'if (command.action === "create_tool_insert")';
    const start = source.indexOf(marker);
    expect(start).toBeGreaterThan(0);
    const block = source.slice(start, start + 5000);
    expect(block).toContain("const unknown = toolIds.filter((entry) => !live.some((shape) => shape.id === entry));");
    expect(block).toContain('if (unknown.length) throw new Error(`No object with id ${unknown.join(", ")}`);');
  });
});
