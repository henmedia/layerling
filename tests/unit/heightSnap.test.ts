import { describe, expect, it } from "vitest";
import { heightAlignments, heightSnapOffset, type HeightSnapBox } from "@/lib/objectSnap";

const box = (minY: number, maxY: number, minX = 0, maxX = 10): HeightSnapBox => ({ minY, maxY, minX, maxX, minZ: 0, maxZ: 10 });

describe("height snap (forum, Kanal-Nautiker)", () => {
  it("pulls the bottom onto the top of another body and marks it as a face", () => {
    const result = heightSnapOffset(box(10.4, 14.4), [box(0, 10)], 1);
    expect(result.dy).toBeCloseTo(-0.4);
    expect(result.guides).toHaveLength(1);
    expect(result.guides[0]).toMatchObject({ value: 10, face: true });
  });

  it("pulls a middle onto a middle, softer than a face", () => {
    const result = heightSnapOffset(box(2.3, 8.3), [box(0, 10)], 1);
    expect(result.dy).toBeCloseTo(-0.3);
    expect(result.guides.find((guide) => guide.value === 5)).toMatchObject({ face: false });
  });

  it("does nothing beyond the threshold", () => {
    expect(heightSnapOffset(box(30, 34), [box(0, 10)], 1)).toEqual({ dy: null, guides: [] });
  });

  it("joins the footprints of the bodies that line up at one height", () => {
    const guides = heightAlignments(box(10, 14, 20, 30), [box(0, 10, 0, 10), box(5, 10, 40, 50)]);
    expect(guides).toHaveLength(1);
    expect(guides[0]).toMatchObject({ value: 10, minX: 0, maxX: 50 });
  });
});

describe("height handle snap (forum, Kanal-Nautiker)", () => {
  it("pulls a single dragged face onto the top of another body", () => {
    const result = heightSnapOffset(box(10.4, 10.4), [box(0, 10)], 1);
    expect(result.dy).toBeCloseTo(-0.4);
    expect(result.guides[0]).toMatchObject({ value: 10, face: true });
  });

  it("pulls a dragged face onto a middle, softer than a face", () => {
    const result = heightSnapOffset(box(5.3, 5.3), [box(0, 10)], 1);
    expect(result.dy).toBeCloseTo(-0.3);
    expect(result.guides).toHaveLength(1);
    expect(result.guides[0]).toMatchObject({ value: 5, face: false });
  });

  it("leaves a face alone that is far from every height", () => {
    expect(heightSnapOffset(box(30, 30), [box(0, 10)], 1)).toEqual({ dy: null, guides: [] });
  });

  it("is wired into the height handle: standing selections on the flat workplane, not with Keep proportions, off the grid when snapped", async () => {
    const { readFileSync } = await import("node:fs");
    const source = readFileSync("apps/web/src/components/WorkplaneViewport.tsx", "utf8");
    const start = source.indexOf('const resizingFromBottom = transform.handleKey === "bottom-height"');
    const body = source.slice(start, start + 6500);
    expect(body).toContain("workspaceRef.current.objectSnap && !proportionLockRef.current");
    expect(body).toContain("isWorldHorizontalWorkplane(placementWorkplaneRef.current)");
    expect(body).toContain("heightSnapOffset(");
    expect(body).toContain("heightSnapped\n          ? rawFrameHeight");
    expect(body).toContain("Math.abs(nextFrameHeight - landedHeight) < 1e-6");
    expect(source).toContain('if ((transform.resizeSnap || transform.kind === "lift" || transform.kind === "height") && threeRef.current)');
  });
});
