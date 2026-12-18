import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const editor = readFileSync(join(process.cwd(), "apps/web/src/components/LayerlingEditor.tsx"), "utf8");

describe("audit gp14-13: toSvg uses displayShapeName for UI exports and keeps stored shape.name for MCP", () => {
  it("toSvg accepts nameOf defaulting to displayShapeName and uses it for layer name and empty-area error", () => {
    const start = editor.indexOf("async function toSvg(");
    expect(start).toBeGreaterThan(-1);
    const end = editor.indexOf("\n}\n", start);
    const body = editor.slice(start, end === -1 ? start + 2500 : end + 3);
    expect(body).toContain("nameOf: (shape: WorkplaneShape) => string = displayShapeName");
    expect(body).toContain("const label = nameOf(shape);");
    expect(body).toContain("`Top view of ${label} has no exportable area`");
    expect(body).toContain("layers.push({ name: label, color: shape.color, polygons });");
  });

  it("MCP export_mesh passes stored shape.name to toSvg while UI silhouetteSvg uses the default displayShapeName", () => {
    const mcpStart = editor.indexOf('if (command.action === "export_mesh")');
    expect(mcpStart).toBeGreaterThan(-1);
    const mcpEnd = editor.indexOf('if (command.action === "', mcpStart + 30);
    const mcpBody = editor.slice(mcpStart, mcpEnd === -1 ? undefined : mcpEnd);
    expect(mcpBody).toContain("toSvg(solids, liveProjectName, cutMeshes.map((mesh, index) => (cut[index] ? mesh : null)), (shape) => shape.name)");

    const uiStart = editor.indexOf("const silhouetteSvg = () =>");
    expect(uiStart).toBeGreaterThan(-1);
    const uiSnippet = editor.slice(uiStart, uiStart + 300);
    expect(uiSnippet).toContain("toSvg(cutSolids, exportName.trim() || projectName, meshes.map((mesh, index) => (cut[index] ? mesh : null)))");
  });
});
