import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const viewportSource = readFileSync(path.resolve("apps/web/src/components/WorkplaneViewport.tsx"), "utf8");

describe("handlePointerLeave clears face and point pick hovers (Audit gp21-07)", () => {
  it("clears matePointHoverRef, mateFaceHoverRef, and cadFaceHoverRef when pointer leaves the canvas", () => {
    const start = viewportSource.indexOf("const handlePointerLeave = useCallback(");
    const end = viewportSource.indexOf("const finishDrag = useCallback(", start);
    expect(start).toBeGreaterThan(-1);
    expect(end).toBeGreaterThan(start);
    const body = viewportSource.slice(start, end);
    expect(body).toContain("matePointHoverRef.current = null");
    expect(body).toContain("syncPointMarks(");
    expect(body).toContain("mateFaceHoverRef.current = null");
    expect(body).toContain("syncLayFlatHover(");
    expect(body).toContain("cadFaceHoverRef.current = null");
    expect(body).toContain("syncCadFaceLayer(");
  });
});
