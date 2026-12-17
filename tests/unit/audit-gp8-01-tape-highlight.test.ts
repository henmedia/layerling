import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const viewportSource = readFileSync(
  resolve(process.cwd(), "apps/web/src/components/WorkplaneViewport.tsx"),
  "utf8",
);

describe("Audit gp8-01: tape element hover highlight cleanup", () => {
  it("clears hoverElement and hidden/edge hovers when shapes change", () => {
    const start = viewportSource.indexOf("const hoverShapeId =");
    expect(start).toBeGreaterThan(-1);
    const block = viewportSource.slice(start, start + 2400);
    expect(block).toContain("current.hover?.circleEdge?.shapeId");
    expect(block).toContain("current.hover?.edge?.shapeId");
    expect(block).toContain("shapeById.get(hoverShapeId)?.hidden");
    expect(block).toContain("hoverElementStale");
    expect(block).toContain("hoverElement: null");
  });

  it("tracks candidate.edge.shapeId as the owner of a started tape element", () => {
    const matches = viewportSource.match(/candidate\.attachment\?\.shapeId \?\? candidate\.circleEdge\?\.shapeId \?\? candidate\.edge\?\.shapeId/g) ?? [];
    expect(matches.length).toBeGreaterThanOrEqual(2);
  });

  it("clears tape hover and hoverElement on pointer leave", () => {
    const start = viewportSource.indexOf("const handlePointerLeave = useCallback(");
    expect(start).toBeGreaterThan(-1);
    const block = viewportSource.slice(start, start + 1300);
    expect(block).toContain("tapeModeRef.current");
    expect(block).toContain("hoverElement: null");
  });
});
