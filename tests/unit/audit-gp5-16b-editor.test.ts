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

describe("audit gp5-16b: LayerlingEditor guards and state consistency", () => {
  it("rebuiltBodyMayLand guards historyViewStateRef and sketchOnScreenRef, and scheduleSketchFillUpdate checks source fingerprint after await", () => {
    const block = sliceBetween("const rebuiltBodyMayLand = useCallback(", "const revolvedShapeWithSettings = useCallback(");
    expect(block).toContain("historyViewStateRef.current");
    expect(block).toContain("sketchOnScreenRef.current");
    expect(block).toContain("projectShapesFingerprint([now])");
    expect(block).toContain("rebuiltBodyMayLand(id, sourceProjectId, sourceFingerprint)");
    // A fill is not dropped when the body moved meanwhile or a sketch is open: it is built again.
    expect(block.match(/updateIn\(250\);/g)?.length).toBe(3);
    expect(block).toContain("if (sketchOf() !== sourceSketch || !rebuiltBodyMayLand(id, sourceProjectId)) return settled();");
  });

  it("removeEdgeTreatment and editEdgeTreatment check sketchOnScreenRef after await and removeEdgeTreatment reads edgeModifierRef.current", () => {
    const removeBlock = sliceBetween("const removeEdgeTreatment = useCallback(", "const editEdgeTreatment = useCallback(");
    const removeAwait = removeBlock.indexOf("await restoreEdgeTreatmentInShape(");
    expect(removeAwait).toBeGreaterThan(-1);
    const removeAfter = removeBlock.slice(removeAwait);
    expect(removeAfter).toContain("sketchOnScreenRef.current");
    expect(removeAfter).toContain("edgeModifierRef.current");
    expect(removeAfter).not.toContain("const openTool = edgeModifier ?");

    const editBlock = sliceBetween("const editEdgeTreatment = useCallback(", "const sketchKeyRunRef = useRef");
    const editAwait = editBlock.indexOf("await restoreEdgeTreatmentInShape(");
    expect(editAwait).toBeGreaterThan(-1);
    const editAfter = editBlock.slice(editAwait);
    expect(editAfter).toContain("sketchOnScreenRef.current");
  });

  it("beginSketchEdit checks historyViewStateRef and uses currentTarget (not stale selectedShape) after awaiting Manifold", () => {
    const block = sliceBetween("const beginSketchEdit = useCallback(", "const cancelSketch = useCallback(");
    const awaitPos = block.indexOf("await getManifoldRuntime()");
    expect(awaitPos).toBeGreaterThan(-1);
    const beforeAwait = block.slice(0, awaitPos);
    const afterAwait = block.slice(awaitPos);
    expect(beforeAwait).toContain("historyViewStateRef.current");
    expect(afterAwait).toContain("historyViewStateRef.current");
    expect(afterAwait).toContain("currentTarget.sketchProfile");
    expect(afterAwait).toContain("revolveBodyStretch(currentTarget");
    expect(afterAwait).not.toContain("revolveBodyStretch(selectedShape");
  });

  it("nudgeSplitBy and keyboard split arrow handling skip colors mode where no split plane is shown", () => {
    const nudgeBlock = sliceBetween("const nudgeSplitBy = useCallback(", "const toggleSplitPick = useCallback(");
    expect(nudgeBlock).toContain('current.mode === "colors"');

    const keyBlock = sliceBetween("if (splitSession) {", "if (historyViewIndex !== null) {");
    expect(keyBlock).toContain('splitSession.mode !== "colors"');
  });

  it("changeListFolder restores openGroupLevels if commitShapes is refused", () => {
    const block = sliceBetween("const changeListFolder = useCallback(", "const renameListFolder = useCallback(");
    expect(block).toContain("if (!commitShapes(");
    expect(block).toContain("setOpenGroupLevels(levels)");
  });
});
