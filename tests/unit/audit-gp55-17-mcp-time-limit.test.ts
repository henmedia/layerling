import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
// @ts-expect-error plain JavaScript without types
import { editorTargetSchema } from "../../scripts/layerling-mcp-tools.mjs";

it("names a time limit of its own for each tool", () => {
  const server = readFileSync("scripts/layerling-mcp-server.mjs", "utf8");
  const limits = [...server.matchAll(/bridgeCommand\([^;]*?, (\d+)\)/g), ...server.matchAll(/defaultTimeoutMs = (\d+)/g)].map((match) => Number(match[1]));
  expect(editorTargetSchema.properties.timeoutMs.description).toContain(`${Math.min(...limits)} to ${Math.max(...limits)}`);
});
