import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { mcpThreadSizeParams } from "@/lib/mcpShapeSettings";
import { threadSettings } from "@/lib/threadGeometry";

const editorSource = readFileSync(path.resolve(__dirname, "../../apps/web/src/components/LayerlingEditor.tsx"), "utf8");

describe("Audit gp8-04: MCP update_object threadSize resets multi-start threadStarts", () => {
  it("applies threadStarts: undefined from mcpThreadSizeParams inside applyMcpThreadSettings", () => {
    const start = editorSource.indexOf("function applyMcpThreadSettings(");
    expect(start).toBeGreaterThan(-1);
    const end = editorSource.indexOf("function mcpString(", start);
    const body = editorSource.slice(start, end);

    // mcpThreadSizeParams signals a reset to 1 start with `{ threadStarts: undefined }`.
    const shapeParams = mcpThreadSizeParams({ threadSize: "M8" }, "v");
    expect("threadStarts" in shapeParams && shapeParams.threadStarts === undefined).toBe(true);

    // Because mcpShapeCustomization drops undefined keys, applyMcpThreadSettings must
    // forward an explicit `threadStarts: undefined` in params to threadSettings(...) so
    // an existing multi-start thread is reset to 1 start, matching the Inspector size menu.
    expect(body).toContain('"threadStarts" in params && params.threadStarts === undefined');
    const reset = threadSettings({
      threadDiameter: 8,
      threadPitch: 1.25,
      threadStarts: 4,
      ...("threadStarts" in shapeParams && shapeParams.threadStarts === undefined ? { threadStarts: undefined } : {}),
    });
    expect(reset.starts).toBe(1);
  });
});
