import { describe, expect, it } from "vitest";
import { tools } from "../../scripts/layerling-mcp-tools.mjs";

function findTool(name: string) {
  const tool = tools.find((entry: { name: string }) => entry.name === name);
  expect(tool, `tool ${name} should exist`).toBeDefined();
  return tool as {
    name: string;
    description: string;
    inputSchema: { properties: Record<string, { description?: string }> };
  };
}

describe("audit gp15-10: MCP tool Undo descriptions match current behaviour", () => {
  it("documents make_lid fitNeck as one undo step with rollback on failure", () => {
    const desc = findTool("layerling_make_lid").inputSchema.properties.fitNeck.description ?? "";
    expect(desc).not.toContain("step of its own");
    expect(desc).toContain("one undo step");
  });

  it("documents update_object gridfinitySplit as one undo step and gridfinitySplitOwnPlates as removing added plates on undo", () => {
    const props = findTool("layerling_update_object").inputSchema.properties;
    const splitDesc = props.gridfinitySplit.description ?? "";
    expect(splitDesc).not.toContain("two undo steps");
    expect(splitDesc).toContain("one undo step");

    const ownPlatesDesc = props.gridfinitySplitOwnPlates.description ?? "";
    expect(ownPlatesDesc).not.toContain("plates added stay, empty");
    expect(ownPlatesDesc).toContain("removes any build plates");
  });

  it("documents layerling_build_plates undo coverage accurately (only add and rename are not undone)", () => {
    const desc = findTool("layerling_build_plates").description;
    expect(desc).not.toContain("the plates themselves (add, rename, remove, move) are kept with the design and are not undone");
    expect(desc).toContain("add and rename");
  });
});
