import { describe, expect, it } from "vitest";
import {
  defaultTraceSettings,
  preparePicture,
  tracePicture,
  type TraceNode,
  type TracePoint,
} from "@/lib/pictureTrace";
import { ringArea, type RasterPixels } from "@/lib/rasterTrace";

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

function sampleRing(nodes: readonly TraceNode[], steps = 12): TracePoint[] {
  const out: TracePoint[] = [];
  for (let i = 0; i < nodes.length; i += 1) {
    const a = nodes[i];
    const b = nodes[(i + 1) % nodes.length];
    for (let s = 0; s < steps; s += 1) {
      const u = s / steps;
      const v = 1 - u;
      if (a.handleOut && b.handleIn) {
        out.push({
          x: v * v * v * a.x + 3 * u * v * v * a.handleOut.x + 3 * u * u * v * b.handleIn.x + u * u * u * b.x,
          y: v * v * v * a.y + 3 * u * v * v * a.handleOut.y + 3 * u * u * v * b.handleIn.y + u * u * u * b.y,
        });
      } else {
        out.push({ x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u });
      }
    }
  }
  return out;
}

describe("Audit gp35-58: split rings at a 1px neck keep accurate containment depth", () => {
  // Two dark blobs joined by a 1px-high, 3px-long neck (softens to exactly 0.5 and pinches apart).
  const pinchedBlobs = makePic(100, 100, (x, y) => {
    const small = x >= 10 && x < 30 && y >= 40 && y < 60;
    const big = x >= 33 && x < 90 && y >= 10 && y < 90;
    const neck = x >= 30 && x < 33 && y === 50;
    return small || big || neck ? BLACK : WHITE;
  });

  it("flags both blobs split at a 1px neck as outlines, not as a hole or cut", () => {
    const prep = preparePicture(pinchedBlobs);
    const settings = defaultTraceSettings(prep);

    const dark = tracePicture(prep, { ...settings, part: "dark", holes: true });
    expect(dark.rings).toHaveLength(2);
    expect(dark.rings.every((r) => !r.hole && r.source === "outline")).toBe(true);

    // With holes off, the small blob must still stay as an outline.
    const noHoles = tracePicture(prep, { ...settings, part: "dark", holes: false });
    expect(noHoles.rings).toHaveLength(2);
    expect(noHoles.rings.every((r) => !r.hole)).toBe(true);
    const totalArea = noHoles.rings.reduce((sum, r) => sum + ringArea(sampleRing(r.nodes)), 0);
    expect(totalArea).toBeGreaterThan(4900);

    // In object mode, the small blob must stay an outline, not become source "cut".
    const obj = tracePicture(prep, { ...settings, part: "object", threshold: 0.2, holes: false });
    expect(obj.rings).toHaveLength(2);
    expect(obj.rings.every((r) => !r.hole && r.source === "outline")).toBe(true);
  });

  it("keeps a peninsula pinched inside a hole at depth 2 (outline, not hole) so it follows its hole", () => {
    // Dark outer frame 10..90, white hole 20..80, dark peninsula 47..67 x 40..60 connected to right hole wall via 1px neck at x 67..80 (actually 3px neck: peninsula 57..77, neck 77..80).
    const peninsulaInHole = makePic(100, 100, (x, y) => {
      const inOuter = x >= 5 && x < 95 && y >= 5 && y < 95;
      const inHole = x >= 20 && x < 80 && y >= 20 && y < 80;
      const inPeninsula = x >= 57 && x < 77 && y >= 40 && y < 60;
      const inNeck = x >= 77 && x < 80 && y === 50;
      return inOuter && (!inHole || inPeninsula || inNeck) ? BLACK : WHITE;
    });
    const prep = preparePicture(peninsulaInHole);
    const settings = defaultTraceSettings(prep);
    const traced = tracePicture(prep, { ...settings, part: "dark", holes: true });
    expect(traced.rings).toHaveLength(3);
    const holes = traced.rings.filter((r) => r.hole);
    const outlines = traced.rings.filter((r) => !r.hole);
    expect(holes).toHaveLength(1);
    expect(outlines).toHaveLength(2);
    // Removing the hole must also remove the inner peninsula (depth 2 inside depth 1).
    const removed = tracePicture(prep, { ...settings, part: "dark", holes: true, removed: [holes[0].key] });
    expect(removed.rings).toHaveLength(1);
    expect(removed.rings[0].hole).toBe(false);
  });
});
