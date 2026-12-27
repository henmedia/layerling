// @vitest-environment node
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { tools } from "../../scripts/layerling-mcp-tools.mjs";

const editorSource = readFileSync(path.resolve("apps/web/src/components/LayerlingEditor.tsx"), "utf8").replace(/\r\n/g, "\n");
const cutOutMcpBlock = (() => {
  const start = editorSource.indexOf('if (command.action === "cut_out") {');
  const end = editorSource.indexOf('if (command.action === "punch") {', start);
  return editorSource.slice(start, end);
})();

describe("MCP layerling_cut_out schema and argument checks (#3098)", () => {
  const tool = tools.find((entry: { name: string }) => entry.name === "layerling_cut_out")!;

  it("declares hostId as required and partIds alongside partId", () => {
    expect(tool).toBeDefined();
    expect(tool.inputSchema.required).toEqual(["hostId"]);
    expect(tool.inputSchema.properties.partId).toMatchObject({ type: "string" });
    expect(tool.inputSchema.properties.partIds).toMatchObject({
      type: "array",
      minItems: 1,
      items: { type: "string" },
    });
    expect(tool.inputSchema.properties.keepBoth).toMatchObject({ type: "boolean" });
  });

  it("validates mutual exclusion, missing part, duplicates, host-in-partIds, and keepBoth with multiple parts", () => {
    expect(cutOutMcpBlock).toContain('if (hasPartId && hasPartIds) throw new Error("Pass either partId or partIds, not both")');
    expect(cutOutMcpBlock).toContain('if (!hasPartId && !hasPartIds) throw new Error("Pass partId or partIds")');
    expect(cutOutMcpBlock).toContain('if (!Array.isArray(params.partIds) || params.partIds.length === 0');
    expect(cutOutMcpBlock).toContain('if (new Set(requestedPartIds).size !== requestedPartIds.length) throw new Error("partIds must not contain duplicates")');
    expect(cutOutMcpBlock).toContain('if (requestedPartIds.includes(host.id)) throw new Error("hostId must not be in partIds")');
    expect(cutOutMcpBlock).toContain('if (keepBoth && resolvedParts.length > 1) throw new Error("keepBoth is only available with one part")');
  });

  it("returns `parts` when called with `partIds` and `part` when called with `partId`", () => {
    expect(cutOutMcpBlock).toContain("if (hasPartIds) {");
    expect(cutOutMcpBlock).toContain("parts: resolvedParts.map(committedSummary)");
    expect(cutOutMcpBlock).toContain("part: committedSummary(resolvedParts[0])");
  });
});
