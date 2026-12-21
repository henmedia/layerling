import { describe, expect, it } from "vitest";
import { newImageSides, referenceImageShape } from "../../apps/web/src/lib/referenceImage";

describe("newImageSides (#2930)", () => {
  it("gives the longer side 100 mm and keeps the proportions", () => {
    expect(newImageSides(945, 945)).toEqual({ width: 100, depth: 100 });
    expect(newImageSides(1600, 800)).toEqual({ width: 100, depth: 50 });
    expect(newImageSides(800, 1600)).toEqual({ width: 50, depth: 100 });
  });

  it("keeps the proportions of a very long, thin picture", () => {
    expect(newImageSides(2000, 10)).toEqual({ width: 200, depth: 1 });
    expect(newImageSides(10, 2000)).toEqual({ width: 1, depth: 200 });
    expect(newImageSides(100, 1000, 500)).toEqual({ width: 200, depth: 2000 });
  });

  it("is the size a reference image starts with", () => {
    const image = { dataUrl: "data:image/png;base64,AA==", mimeType: "image/png", pixelWidth: 800, pixelHeight: 600 };
    const shape = referenceImageShape(image, "a", "b");
    expect({ width: shape.width, depth: shape.depth }).toEqual(newImageSides(800, 600));
  });
});
