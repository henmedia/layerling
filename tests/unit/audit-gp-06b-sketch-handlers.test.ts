import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const editorSource = readFileSync(path.resolve("apps/web/src/components/LayerlingEditor.tsx"), "utf8");

function sliceBetween(startMarker: string, endMarker: string) {
  const start = editorSource.indexOf(startMarker);
  expect(start).toBeGreaterThan(-1);
  const end = editorSource.indexOf(endMarker, start);
  expect(end).toBeGreaterThan(start);
  return editorSource.slice(start, end);
}

describe("sketch async handlers guard stale state and project switches", () => {
  it("beginSketchEdit re-checks projectId, sketchActiveRef, and target lock after awaiting Manifold", () => {
    const block = sliceBetween("const beginSketchEdit = useCallback", "const cancelSketch = useCallback");
    const awaitPos = block.indexOf("await getManifoldRuntime()");
    expect(awaitPos).toBeGreaterThan(-1);
    const afterAwait = block.slice(awaitPos);
    expect(afterAwait).toContain("projectInfoRef.current.projectId !== sourceProjectId");
    expect(afterAwait).toContain("sketchActiveRef.current");
    expect(afterAwait).toContain("bodyLocked(currentTarget)");
  });

  it("addSketchImageFile and importSketchSvgFile re-check sketchActiveRef/projectId and read latest sketchHistoryRef", () => {
    const imgBlock = sliceBetween("const addSketchImageFile = useCallback", "const toggleSelectedSketchImageLock = useCallback");
    expect(imgBlock).toContain("if (!sketchActiveRef.current || projectInfoRef.current.projectId !== sourceProjectId) return;");

    const svgBlock = sliceBetween("const importSketchSvgFile = useCallback", "const copySketchSelectionToClipboard = useCallback");
    expect(svgBlock).toContain("if (!sketchActiveRef.current || projectInfoRef.current.projectId !== sourceProjectId) return;");
    expect(svgBlock).toContain("sketchHistoryRef.current[");
    expect(svgBlock).toContain("...latest.points");
  });

  it("finishSketch has a re-entrancy guard, post-await project/active/target checks, and commits from shapesRef.current", () => {
    const block = sliceBetween("const sketchFinishBusyRef = useRef(false);", "useEffect(() => {\n    if (!projectId)");
    expect(block).toContain("if (sketchFinishBusyRef.current) return;");
    expect(block).toContain("sketchFinishBusyRef.current = true;");
    expect(block).toContain("sketchFinishBusyRef.current = false;");
    expect(block).toContain("if (!sketchActiveRef.current || projectInfoRef.current.projectId !== sourceProjectId) return;");
    expect(block).toContain("if (!currentEdited || bodyLocked(currentEdited)) return;");
    expect(block).toContain("const liveShapes = shapesRef.current;");
    expect(block).not.toContain("shapes.map((shape) => (shape.id === edited.id ? resolved : shape))");
  });
});
