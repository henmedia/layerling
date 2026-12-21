import { describe, expect, it } from "vitest";
import { drawingOutlines, ownImageOutline } from "@/lib/surfaceImageOutline";

function unitRingTwiceArea(ring: readonly number[]) {
  let sum = 0;
  const n = ring.length / 2;
  for (let i = 0, j = n - 1; i < n; j = i, i += 1) {
    sum += ring[j * 2] * ring[i * 2 + 1] - ring[i * 2] * ring[j * 2 + 1];
  }
  return Math.abs(sum);
}

describe("audit gp18-06: surfaceImageOutline quantized ring validity", () => {
  it("drops rings that collapse to duplicate integer points or zero area after quantization", () => {
    // An 8-bit 128/255 speck on the 1024x1024 fine raster has all 4 marching-squares
    // crossings within ~0.004 px of the pixel centre, so all 4 round to the same unit point.
    const size = 1024;
    const grey = new Float32Array(size * size);
    grey[500 * size + 500] = 128 / 255;
    expect(drawingOutlines(grey, size, size)).toEqual([]);

    // Same via ownImageOutline for an SVG (bitmap=false, minArea=0): a solid square plus one faint speck.
    const rgba = new Uint8ClampedArray(size * size * 4);
    for (let i = 0; i < size * size; i += 1) rgba[i * 4 + 3] = 255;
    for (let y = 100; y < 300; y += 1) {
      for (let x = 100; x < 300; x += 1) {
        const o = (y * size + x) * 4;
        rgba[o] = rgba[o + 1] = rgba[o + 2] = 255;
      }
    }
    const speck = (500 * size + 500) * 4;
    rgba[speck] = rgba[speck + 1] = rgba[speck + 2] = 128;

    const rings = ownImageOutline(rgba, size, size, false);
    expect(rings).toHaveLength(1);
    for (const ring of rings) {
      expect(ring.length).toBeGreaterThanOrEqual(6);
      expect(unitRingTwiceArea(ring)).toBeGreaterThan(0);
      const n = ring.length / 2;
      for (let i = 0; i < n; i += 1) {
        const next = (i + 1) % n;
        expect(ring[i * 2] === ring[next * 2] && ring[i * 2 + 1] === ring[next * 2 + 1]).toBe(false);
      }
    }
  });

  it("keeps valid non-degenerate rings unchanged", () => {
    const size = 128;
    const grey = new Float32Array(size * size);
    for (let y = 32; y < 96; y += 1) for (let x = 32; x < 96; x += 1) grey[y * size + x] = 1;
    const rings = drawingOutlines(grey, size, size);
    expect(rings).toHaveLength(1);
    expect(rings[0].length).toBe(16);
    expect(unitRingTwiceArea(rings[0])).toBeGreaterThan(0);
  });
});
