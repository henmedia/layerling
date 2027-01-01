import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const editorSource = readFileSync(path.resolve(__dirname, "../../apps/web/src/components/LayerlingEditor.tsx"), "utf8");

describe("Audit gp6-02: make_lid returns flipTop on cap-only standard screw caps", () => {
  it("includes flipTop in makeLid cap-only return and make_lid MCP cap-only response", () => {
    const capOnlyStart = editorSource.indexOf("if (!result.magnets && !hinge && !latch && !bodyCuts.length && !screwThread && !bayonet && !slide)");
    expect(capOnlyStart).toBeGreaterThan(-1);
    const capOnlyEnd = editorSource.indexOf("const posts = result.magnets?.posts", capOnlyStart);
    const capOnlyBlock = editorSource.slice(capOnlyStart, capOnlyEnd);
    expect(capOnlyBlock).toContain("flipTop:");

    const mcpStart = editorSource.indexOf('if (command.action === "make_lid")');
    expect(mcpStart).toBeGreaterThan(-1);
    const mcpBranchStart = editorSource.indexOf('if (!("bodyId" in result)) return withMcpLimitNote({', mcpStart);
    expect(mcpBranchStart).toBeGreaterThan(-1);
    const mcpBranchLine = editorSource.slice(mcpBranchStart, editorSource.indexOf("\n", mcpBranchStart));
    expect(mcpBranchLine).toContain("flipTop");
  });
});
