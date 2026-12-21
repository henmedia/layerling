import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const editorSource = fs.readFileSync(
  path.resolve(__dirname, "../../apps/web/src/components/LayerlingEditor.tsx"),
  "utf8",
);

describe("Audit gp29-06: multi-plate ZIP export aborts on invalid SVG mesh", () => {
  it("marks plateRun.failed when invalidSvg stops a plate export so the ZIP loop does not silently skip that plate", () => {
    const exportStart = editorSource.indexOf("const exportDesign = useCallback(");
    expect(exportStart).toBeGreaterThan(-1);
    const invalidAnchor = editorSource.indexOf("const invalidSvg = exportable.map(invalidSvgMeshReason)", exportStart);
    expect(invalidAnchor).toBeGreaterThan(exportStart);
    const blockEnd = editorSource.indexOf("return;", invalidAnchor);
    expect(blockEnd).toBeGreaterThan(invalidAnchor);
    const block = editorSource.slice(invalidAnchor, blockEnd);
    expect(block).toContain("if (plateRun) plateRun.failed = true;");
  });
});
