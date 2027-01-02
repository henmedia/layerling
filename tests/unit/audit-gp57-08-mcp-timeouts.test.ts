import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
// @ts-expect-error plain JavaScript without types
import { editorTargetSchema } from "../../scripts/layerling-mcp-tools.mjs";

const serverSource = readFileSync("scripts/layerling-mcp-server.mjs", "utf8");

function toolCase(name: string) {
  const start = serverSource.indexOf(`case "${name}":`);
  expect(start).toBeGreaterThan(-1);
  const next = serverSource.indexOf('\n    case "layerling_', start + 1);
  return serverSource.slice(start, next > 0 ? next : start + 500);
}

describe("audit gp57-08: MCP tool time limits", () => {
  it("gives create_shape, update_object, align_objects and fitPrinter split_objects time limits above 15 s", () => {
    expect(toolCase("layerling_create_shape")).toContain(", 60000);");
    expect(toolCase("layerling_update_object")).toContain(", 120000);");
    expect(toolCase("layerling_align_objects")).toContain(", 30000);");
    expect(toolCase("layerling_split_objects")).toContain("args?.fitPrinter === true ? 240000 : 90000");
  });

  it("keeps the documented timeoutMs range aligned with the server limits", () => {
    const limits = [...serverSource.matchAll(/bridgeCommand\([^;]*?, (\d+)\)/g), ...serverSource.matchAll(/defaultTimeoutMs = (\d+)/g)].map((match) => Number(match[1]));
    expect(editorTargetSchema.properties.timeoutMs.description).toContain(`${Math.min(...limits)} to ${Math.max(...limits)}`);
  });
});
