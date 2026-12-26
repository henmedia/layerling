import { describe, expect, it } from "vitest";
import {
  defaultTraceSettings,
  preparePicture,
  tracePicture,
  type TraceNode,
  type TracePoint,
} from "@/lib/pictureTrace";
import { ringArea, type RasterPixels } from "@/lib/rasterTrace";

const WHITE: [number, number, number, number] = [255, 255, 255, 255];
const RED: [number, number, number, number] = [210, 30, 40, 255];
const BLUE: [number, number, number, number] = [60, 140, 230, 255];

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

describe("Audit gp35-58: clicked areaContour keeps both lobes joined by a 1px neck", () => {
  it("does not drop the smaller lobe of a clicked patch connected by a 1px neck", () => {
    // Red body on white with a blue two-lobe patch: 20x20 left lobe, 1px-high 4px-long neck, 14x14 right lobe.
    const pic = makePic(120, 100, (x, y) => {
      if (x < 10 || x >= 110 || y < 10 || y >= 90) return WHITE;
      const leftLobe = x >= 25 && x < 45 && y >= 40 && y < 60;
      const neck = x >= 45 && x < 49 && y === 50;
      const rightLobe = x >= 49 && x < 63 && y >= 43 && y < 57;
      return leftLobe || neck || rightLobe ? BLUE : RED;
    });
    const prep = preparePicture(pic);
    const settings = defaultTraceSettings(prep);
    const traced = tracePicture(prep, { ...settings, areas: [{ id: "patch", x: 35, y: 50 }] });
    const areaRing = traced.rings.find((r) => r.key === "a:patch");
    expect(areaRing).toBeDefined();
    const pts = sampleRing(areaRing!.nodes);
    const maxX = Math.max(...pts.map((p) => p.x));
    const tracedArea = ringArea(pts);
    // Both lobes together are 400 + 196 = 596 px^2 and extend to x = 63; losing the right lobe drops area to ~400 and maxX to ~45.
    expect(maxX).toBeGreaterThan(60);
    expect(tracedArea).toBeGreaterThan(540);
  });
});
