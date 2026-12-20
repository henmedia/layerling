import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

describe("Audit gp19-38: MCP print_estimate includes loose holes cutting the picked solids", () => {
  it("scopes picked objects through selectionExportShapes just like the export window and MCP export", () => {
    const editor = fs.readFileSync(path.resolve("apps/web/src/components/LayerlingEditor.tsx"), "utf8");
    const marker = 'if (requestedIds.length && ';
    const estIdx = editor.indexOf("No matching objects to estimate");
    expect(estIdx).toBeGreaterThan(-1);
    const block = editor.slice(estIdx - 250, estIdx + 250);
    expect(block).toContain("selectionExportShapes(");
  });
});
