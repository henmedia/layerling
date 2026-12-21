import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import * as mcpOpen from "../../scripts/layerling-mcp-open.mjs";

const serverSource = readFileSync(path.resolve(__dirname, "../../scripts/layerling-mcp-server.mjs"), "utf8");

describe("Audit gp8-04: MCP server validates editorNumber and editorId instead of silently falling back", () => {
  it("parses valid targets and rejects strings, zero, negative, non-integer, NaN, and empty editorId", () => {
    const parse = (mcpOpen as Record<string, unknown>).parseEditorTarget as
      | ((args?: Record<string, unknown>) => { targetNumber?: number; targetId?: string })
      | undefined;
    expect(typeof parse).toBe("function");

    expect(parse!({})).toEqual({ targetNumber: undefined, targetId: undefined });
    expect(parse!({ editorNumber: 49536 })).toEqual({ targetNumber: 49536, targetId: undefined });
    expect(parse!({ editorId: " tab-1 " })).toEqual({ targetNumber: undefined, targetId: "tab-1" });
    expect(parse!({ editorId: "   " })).toEqual({ targetNumber: undefined, targetId: undefined });

    expect(() => parse!({ editorNumber: "49536" })).toThrow(/editorNumber must be a positive whole number/);
    expect(() => parse!({ editorNumber: 0 })).toThrow(/editorNumber must be a positive whole number/);
    expect(() => parse!({ editorNumber: -5 })).toThrow(/editorNumber must be a positive whole number/);
    expect(() => parse!({ editorNumber: 12.5 })).toThrow(/editorNumber must be a positive whole number/);
    expect(() => parse!({ editorNumber: Number.NaN })).toThrow(/editorNumber must be a positive whole number/);
    expect(() => parse!({ editorId: 49536 })).toThrow(/editorId must be a string/);
    // Some assistants send null for every field they do not use.
    expect(parse!({ editorNumber: null, editorId: null })).toEqual({ targetNumber: undefined, targetId: undefined });
  });

  it("uses parseEditorTarget in bridgeCommand", () => {
    expect(serverSource).toContain("parseEditorTarget");
  });
});
