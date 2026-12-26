import { describe, expect, it } from "vitest";
import { withPaintSince } from "@/components/workplane/groupColorsAsPaint";
import { normalizePaintStrokes, PAINT_MAX_STROKES, type PaintStroke } from "@/lib/paint";
import { PAINT_MAX_STORED_STROKES } from "@/lib/paintFiles";
import { withFaceColors } from "@/lib/pieceOfPaintedBody";
import type { WorkplaneShape } from "@/types/layerling";

const [a, b, c, d, e, f, g, h] = [[-10, 0, -10], [10, 0, -10], [10, 0, 10], [-10, 0, 10], [-10, 10, -10], [10, 10, -10], [10, 10, 10], [-10, 10, 10]];
const cube = [a, b, c, a, c, d, e, g, f, e, h, g, a, f, b, a, e, f, d, c, g, d, g, h, a, d, h, a, h, e, b, f, g, b, g, c].flat();
const body = (patch: Partial<WorkplaneShape> = {}) => ({
  id: "body", name: "Body", kind: "mesh", color: "#123456", x: 0, z: 0, size: 20, width: 20, depth: 20, height: 10, rotation: 0,
  importedMesh: { positions: [...cube], baseWidth: 20, baseDepth: 20, baseHeight: 10, triangleCount: 12, sourceFormat: "json" }, ...patch,
}) as WorkplaneShape;

describe("Audit gp35-46: normalizePaintStrokes keeps face strokes alongside hand strokes past 500 total", () => {
  it("does not drop the oldest face strokes produced by withPaintSince when total strokes exceed PAINT_MAX_STROKES", () => {
    const circle = (at: number): PaintStroke => ({
      mode: "circle", color: "#00ff00", size: [20, 10, 20],
      point: [(at % 19) - 9, 10, Math.floor(at / 19) % 19 - 9], normal: [0, 1, 0], diameter: 1,
    });
    const stale = withFaceColors(body(), ["#ff0000", ...new Array(11).fill("#123456")]);
    const hands = Array.from({ length: PAINT_MAX_STROKES - 1 }, (_, at) => circle(at));
    const made = withFaceColors(body(), ["#ff0000", "#0000ff", "#ffff00", ...new Array(9).fill("#123456")]);
    const both = withPaintSince({ ...stale, paint: [...stale.paint!, ...hands] }, made);
    expect(both.paint!.length).toBe(PAINT_MAX_STROKES + 2);

    const kept = normalizePaintStrokes(both.paint);
    expect(kept).toEqual(both.paint);
    expect(kept.slice(0, 3).map((s) => s.mode)).toEqual(["faces", "faces", "faces"]);
  });

  it("still caps hand strokes and face strokes separately at PAINT_MAX_STROKES each (PAINT_MAX_STORED_STROKES total)", () => {
    const face = (at: number): PaintStroke => ({
      mode: "faces", color: `#${String(at).padStart(6, "0")}`, size: [20, 10, 20], faces: [0, 1], faceCount: 12,
    });
    const fill = (at: number): PaintStroke => ({
      mode: "fill", size: [1, 1, 1], point: [at, 0, 0], normal: [0, 1, 0],
    });
    const manyFaces = Array.from({ length: PAINT_MAX_STROKES + 5 }, (_, i) => face(i));
    const manyHands = Array.from({ length: PAINT_MAX_STROKES + 7 }, (_, i) => fill(i));
    const kept = normalizePaintStrokes([...manyFaces, ...manyHands]);
    expect(kept).toHaveLength(PAINT_MAX_STORED_STROKES);
    expect(kept.filter((s) => s.mode === "faces")).toHaveLength(PAINT_MAX_STROKES);
    expect(kept.filter((s) => s.mode !== "faces")).toHaveLength(PAINT_MAX_STROKES);
    expect(kept[0].color).toBe("#000005");
    expect(kept[PAINT_MAX_STROKES].point![0]).toBe(7);
  });
});
