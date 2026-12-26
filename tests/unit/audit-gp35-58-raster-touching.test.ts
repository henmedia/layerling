// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { importedShapeFromSvgWithReport, MAX_SVG_PATH_COMMANDS, validateSvgSourcePreflight } from "@/lib/svgImport";
import { traceRaster, traceRasterRings, type RasterPixels } from "@/lib/rasterTrace";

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

function seededNoise(side: number, seed: number): RasterPixels {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const data = new Uint8ClampedArray(side * side * 4);
  for (let i = 0; i < side * side; i += 1) {
    const v = next() > 0.5 ? 0 : 255;
    data[i * 4] = v;
    data[i * 4 + 1] = v;
    data[i * 4 + 2] = v;
    data[i * 4 + 3] = 255;
  }
  return { width: side, height: side, data };
}

describe("Audit gp35-58: rasterTrace ignores touching rings and caps refinement under SVG import limit", () => {
  it("does not refine an outer disc and off-centre hole that merely touch across a 1px wall", () => {
    // Disc r=400 at (500, 500) with off-centre hole r=300 at (599, 500): wall is ~1px thin on the right.
    const touchingDisc = makePic(1000, 1000, (x, y) => {
      const ro = Math.hypot(x + 0.5 - 500, y + 0.5 - 500);
      const ri = Math.hypot(x + 0.5 - 599, y + 0.5 - 500);
      return ro <= 400 && ri >= 300 ? BLACK : WHITE;
    });
    const traced = traceRasterRings(touchingDisc);
    const totalSegments = traced.rings.reduce((sum, r) => sum + r.length, 0);
    // Without touching-ring refinement, stays well within default maxSegments (1200), ~406 segments (not ~5600).
    expect(totalSegments).toBeLessThanOrEqual(1200);

    const svg = traceRaster(touchingDisc);
    const imported = importedShapeFromSvgWithReport("touching-disc.svg", svg.svg);
    expect(imported.skippedShapes).toBe(0);
  }, 30_000);

  it("never pushes a dense noisy picture past MAX_SVG_PATH_COMMANDS during inter-ring refinement", () => {
    const noise = seededNoise(540, 17);
    const traced = traceRaster(noise);
    const commandCount = traced.svg.match(/[MmZzLl]/g)?.length ?? 0;
    expect(commandCount).toBeLessThanOrEqual(MAX_SVG_PATH_COMMANDS);
    expect(() => validateSvgSourcePreflight(traced.svg)).not.toThrow();
  }, 30_000);
});
