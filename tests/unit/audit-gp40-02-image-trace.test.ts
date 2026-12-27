import { describe, expect, it } from "vitest";
import { croppedPixels, tracePreviewPath } from "@/lib/sketchImageTrace";
import type { SketchImage } from "@/types/layerling";

const image: SketchImage = {
  id: "img-1",
  name: "sample.png",
  dataUrl: "",
  x: 0,
  z: 0,
  width: 40,
  depth: 40,
  pixelWidth: 100,
  pixelHeight: 100,
  rotation: 0,
  opacity: 1,
};

describe("Audit gp40-02: sketchImageTrace handles degenerate pixel buffers and empty rings safely", () => {
  it("returns an empty 0x0 pixel buffer unchanged in croppedPixels instead of fabricating a 1x1 buffer", () => {
    const empty = { width: 0, height: 0, data: new Uint8ClampedArray(0) };
    const result = croppedPixels(empty, [0, 0, 0, 0]);
    expect(result.width).toBe(0);
    expect(result.height).toBe(0);
    expect(result.data.length).toBe(0);
  });

  it("skips empty rings in tracePreviewPath without throwing", () => {
    const path = tracePreviewPath(
      {
        rings: [
          { nodes: [] },
          { nodes: [{ x: 0, y: 0, corner: true }, { x: 10, y: 0, corner: true }, { x: 10, y: 10, corner: true }] },
        ],
      },
      image,
      { width: 100, height: 100 },
    );
    expect(path.startsWith("M")).toBe(true);
    expect(path.endsWith("Z")).toBe(true);
  });
});
