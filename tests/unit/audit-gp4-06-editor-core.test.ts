import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const editorSource = readFileSync(path.resolve("apps/web/src/components/LayerlingEditor.tsx"), "utf8");

describe("audit gp4-06: editor core", () => {
  it("lets go of the scene a drag began with once the drag ends, so its replaced meshes can be freed", () => {
    const start = editorSource.indexOf("const updateProjectInteractionActive = useCallback(");
    expect(start).toBeGreaterThan(-1);
    const block = editorSource.slice(start, editorSource.indexOf("const updateProjectWorkspaceSettings", start));
    const ending = block.slice(block.indexOf("projectInteractionActiveRef.current = false;"));
    expect(ending).toContain("interactionStartShapesRef.current = null;");
    // Esc and the label text read it only while the interaction is still going on.
    const cancel = editorSource.slice(editorSource.indexOf("const cancelInteraction = useCallback("), start);
    expect(cancel).toContain("if (!start || !projectInteractionActiveRef.current) return;");
    expect(editorSource).toContain("const start = (typing && interactionStartShapesRef.current?.find(");
  });
});
