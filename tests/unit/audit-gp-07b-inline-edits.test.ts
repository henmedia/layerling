import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const viewportSource = readFileSync(
  resolve(__dirname, "../../apps/web/src/components/WorkplaneViewport.tsx"),
  "utf8",
);

describe("audit gp-07b: rotation pinnedMeasureKey, inline edit cleanup, and tape mode origin refresh", () => {
  it("clears pinnedMeasureKey in both commitRotationEdit and cancelRotationEdit", () => {
    const commitStart = viewportSource.indexOf("const commitRotationEdit = useCallback(");
    const cancelStart = viewportSource.indexOf("const cancelRotationEdit = useCallback(");
    const pickStart = viewportSource.indexOf("const pickShape = useCallback(", cancelStart);
    expect(commitStart).toBeGreaterThan(-1);
    expect(cancelStart).toBeGreaterThan(commitStart);
    expect(pickStart).toBeGreaterThan(cancelStart);

    const commitBody = viewportSource.slice(commitStart, cancelStart);
    const cancelBody = viewportSource.slice(cancelStart, pickStart);
    expect(commitBody).toContain("setPinnedMeasureKey(null);");
    expect(cancelBody).toContain("setPinnedMeasureKey(null);");
  });

  it("tracks and clears tabDimensionEdit timeout on unmount and mode switch", () => {
    expect(viewportSource).toContain("const tabDimensionTimerRef = useRef<number | null>(null);");
    expect(viewportSource).toContain("tabDimensionTimerRef.current = window.setTimeout(");
    expect(viewportSource).toContain("window.clearTimeout(tabDimensionTimerRef.current);");
  });

  it("clears and gates ruler/tape inline edits on splitActive/workplaneMode and target deletion", () => {
    expect(viewportSource).toContain("setRulerDimensionEditing(null);");
    expect(viewportSource).toContain("setRulerDuplicateEditing(null);");
    expect(viewportSource).toContain("setTapeLengthEditing(null);");
    expect(viewportSource).toContain("{!workplaneMode && !splitActive && rulerDimensionEditing ? (");
    expect(viewportSource).toContain("{!workplaneMode && !splitActive && rulerDuplicateEditing ? (");
    expect(viewportSource).toContain("{!workplaneMode && !splitActive && tapeLengthEditing ? (");
    expect(viewportSource).toContain("tapeModel.segments.some((segment) => segment.id === tapeLengthEditing.segmentId)");
  });

  it("requests a render when tapeMode, tapeDeleteMode, or tapeMoveMode changes so origin dimensions sync", () => {
    expect(viewportSource).toContain("tapeModeRef.current = tapeMode;\n    if (threeRef.current) threeRef.current.needsRender = true;");
    expect(viewportSource).toContain("tapeDeleteModeRef.current = tapeDeleteMode;\n    if (threeRef.current) threeRef.current.needsRender = true;");
    expect(viewportSource).toContain("tapeMoveModeRef.current = tapeMoveMode;\n    if (threeRef.current) threeRef.current.needsRender = true;");
  });
});
