import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const editorSource = readFileSync(
  path.resolve(__dirname, "../../apps/web/src/components/LayerlingEditor.tsx"),
  "utf8",
);

describe("audit gp48-08: mirrorSelectionAcross reads live selection", () => {
  it("uses liveSelection() instead of stale render-closure shapes so rapid double-mirror toggles back", () => {
    const start = editorSource.indexOf("const mirrorSelectionAcross = useCallback(");
    const end = editorSource.indexOf("const previewMirrorSelection = useCallback(", start);
    expect(start).toBeGreaterThan(-1);
    expect(end).toBeGreaterThan(start);
    const block = editorSource.slice(start, end);
    expect(block).toContain("liveSelection()");
    expect(block).toContain("effectiveMirrorAnchorId(");
    expect(block).not.toMatch(/mirroredShapesForSelection\(\s*shapes\s*,/);
  });
});
