import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
// @ts-expect-error - plain JS MCP tool definitions
import { tools } from "../../scripts/layerling-mcp-tools.mjs";

type ToolDef = { name: string; description: string; inputSchema: unknown };

describe("Audit gp57-03: MCP tool descriptions and SKILL.md references", () => {
  const toolList = tools as ToolDef[];
  const knownTools = new Set(toolList.map((tool) => tool.name));

  it("never mentions a non-existent layerling_* tool name in any MCP tool description or schema", () => {
    const unknownRefs: Array<[string, string]> = [];
    for (const tool of toolList) {
      const serialized = JSON.stringify(tool);
      for (const match of serialized.matchAll(/\blayerling_[a-z0-9_]+\b/g)) {
        const ref = match[0];
        if (ref !== "layerling_mcp" && !knownTools.has(ref)) {
          unknownRefs.push([tool.name, ref]);
        }
      }
    }
    expect(unknownRefs).toEqual([]);
  });

  it("keeps all three SKILL.md copies identical, under 26,000 chars, and free of unknown tool references", () => {
    const copies = [
      ".agents/skills/layerling-mcp-skill/SKILL.md",
      ".claude/skills/layerling-mcp-skill/SKILL.md",
      "docs/skills/layerling-mcp-skill/SKILL.md",
    ].map((path) => readFileSync(path, "utf8"));
    expect(copies[0]).toBe(copies[1]);
    expect(copies[0]).toBe(copies[2]);
    expect(copies[0].replace(/\r\n/g, "\n").length).toBeLessThan(26_000);
    const unknown = [...copies[0].matchAll(/\blayerling_[a-z0-9_]+\b/g)]
      .map((match) => match[0])
      .filter((ref) => ref !== "layerling_mcp" && !knownTools.has(ref));
    expect(unknown).toEqual([]);
  });
});
