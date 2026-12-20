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
