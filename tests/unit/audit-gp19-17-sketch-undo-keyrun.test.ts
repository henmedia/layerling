import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const editorSource = () =>
  readFileSync(path.resolve(__dirname, "../../apps/web/src/components/LayerlingEditor.tsx"), "utf8");

describe("audit gp19-17: sketchUndo and sketchRedo clear sketchKeyRunRef", () => {
  it("clears sketchKeyRunRef.current in both sketchUndo and sketchRedo so arrow-key runs do not merge across undo/redo", () => {
    const src = editorSource();
    const undoStart = src.indexOf("const sketchUndo = useCallback(");
    const redoStart = src.indexOf("const sketchRedo = useCallback(");
    const afterRedo = src.indexOf("const setActiveSketchTool = useCallback(", redoStart);
    expect(undoStart).toBeGreaterThan(-1);
    expect(redoStart).toBeGreaterThan(undoStart);
    expect(afterRedo).toBeGreaterThan(redoStart);

    const undoBody = src.slice(undoStart, redoStart);
    const redoBody = src.slice(redoStart, afterRedo);

    expect(undoBody).toContain("sketchKeyRunRef.current = null;");
    expect(redoBody).toContain("sketchKeyRunRef.current = null;");
  });
});
