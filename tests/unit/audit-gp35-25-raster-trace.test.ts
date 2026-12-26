// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { importedShapeFromSvgWithReport } from "@/lib/svgImport";
import { ringCrossesItself, traceRaster, traceRasterRings, type RasterPixels } from "@/lib/rasterTrace";

const BLACK: [number, number, number, number] = [0, 0, 0, 255];
const WHITE: [number, number, number, number] = [255, 255, 255, 255];

function makePic(
  width: number,
  height: number,
  paint: (x: number, y: number) => [number, number, number, number],
): RasterPixels {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      data.set(paint(x, y), (y * width + x) * 4);
    }
  }
  return { width, height, data };
}

function countInterRingCrossings(rings: Array<Array<{ x: number; y: number }>>) {
  const segs = rings.flatMap((ring, r) => ring.map((a, i) => ({ r, a, b: ring[(i + 1) % ring.length] })));
  const side = (p: { x: number; y: number }, q: { x: number; y: number }, r: { x: number; y: number }) =>
    (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);
  let count = 0;
  for (let i = 0; i < segs.length; i += 1) {
    for (let j = i + 1; j < segs.length; j += 1) {
      if (segs[i].r === segs[j].r) continue;
      if (
        side(segs[i].a, segs[i].b, segs[j].a) * side(segs[i].a, segs[i].b, segs[j].b) < 0 &&
        side(segs[j].a, segs[j].b, segs[i].a) * side(segs[j].a, segs[j].b, segs[i].b) < 0
      ) {
        count += 1;
      }
    }
  }
  return count;
}

describe("Audit gp35-25: rasterTrace prevents inter-ring crossings on thin outlines", () => {
  it("refines close concentric rings instead of letting them cross under maxSegments", () => {
    const thinRings = makePic(200, 200, (x, y) => {
      const r = Math.hypot(x + 0.5 - 100, y + 0.5 - 100);
      if ((r >= 80 && r <= 82) || (r >= 76 && r <= 78) || (r >= 72 && r <= 74) || (r >= 68 && r <= 70)) return BLACK;
      return WHITE;
    });
    const traced = traceRasterRings(thinRings, { maxSegments: 120 });
    expect(traced.rings.filter(ringCrossesItself)).toEqual([]);
    expect(countInterRingCrossings(traced.rings)).toBe(0);

    const svg = traceRaster(thinRings, { maxSegments: 120 });
    const imported = importedShapeFromSvgWithReport("thin-rings.svg", svg.svg);
    expect(imported.skippedShapes).toBe(0);
    expect(imported.shape.importedMesh?.triangleCount).toBeGreaterThan(500);
  });

  it("produces zero inter-ring crossings at default maxSegments on 20 concentric thin rings", () => {
    const manyThinRings = makePic(400, 400, (x, y) => {
      const r = Math.hypot(x + 0.5 - 200, y + 0.5 - 200);
      for (let k = 0; k < 20; k += 1) {
        const r0 = 180 - k * 4;
        if (r >= r0 - 2 && r <= r0) return BLACK;
      }
      return WHITE;
    });
    const traced = traceRasterRings(manyThinRings);
    expect(traced.rings.filter(ringCrossesItself)).toEqual([]);
    expect(countInterRingCrossings(traced.rings)).toBe(0);

    const svg = traceRaster(manyThinRings);
    const imported = importedShapeFromSvgWithReport("many-thin-rings.svg", svg.svg);
    expect(imported.skippedShapes).toBe(0);
  });
});
