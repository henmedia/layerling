import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const editorSource = readFileSync(path.resolve("apps/web/src/components/LayerlingEditor.tsx"), "utf8");

function sliceBetween(startMarker: string, endMarker: string) {
  const start = editorSource.indexOf(startMarker);
  expect(start, startMarker).toBeGreaterThan(-1);
  const end = editorSource.indexOf(endMarker, start + startMarker.length);
  expect(end, endMarker).toBeGreaterThan(start);
  return editorSource.slice(start, end);
}

describe("Audit gp39-03: async paint and picture paint race guards", () => {
  it("cancels queued or yielding addPaintStroke on undo/redo, another tab sync, clear/fill-gaps, sketch, or History view", () => {
    const add = sliceBetween("const addPaintStroke = useCallback", "const paintAtPick = useCallback");
    expect(add).toContain("const sourceHistoryJump = historyJumpRef.current;");
    expect(add).toContain("const sourceReset = paintStrokeResetRef.current;");
    expect(add).toContain("historyJumpRef.current === sourceHistoryJump");
    expect(add).toContain("paintStrokeResetRef.current === sourceReset");
    expect(add).toContain("!sketchActiveRef.current && !historyViewStateRef.current");
    expect(add).toContain("if (full) break;");

    const gaps = sliceBetween("const fillPaintGaps = useCallback", "const clearPaint = useCallback");
    expect(gaps).toContain("paintStrokeResetRef.current += 1;");

    const clear = sliceBetween("const clearPaint = useCallback", "// The tool belongs to the bodies it was started for");
    expect(clear).toContain("paintStrokeResetRef.current += 1;");
  });

  it("wires picturePaintSeqRef into openHistoryView and cancels paintPicture if a modal tool or History view intervenes", () => {
    const opened = sliceBetween("const openHistoryView = useCallback(", "return true;");
    expect(opened).toContain("picturePaintSeqRef");
    expect(opened).toContain("picturePaintSeqRef.current += 1;");

    const paintPic = sliceBetween("const paintPicture = useCallback(", "const referenceImageControls = useMemo");
    expect(paintPic).toContain("const run = ++picturePaintSeqRef.current;");
    expect(paintPic).toContain("edgeModifierRef.current || shellToolRef.current || paintToolRef.current");
    expect(paintPic).toContain("droppedUnderHistory(sourceProjectId, picturePaintSeqRef, run)");
    expect(paintPic).toContain("steps.return(null);");
  });
});
