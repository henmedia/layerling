import { describe, expect, it } from "vitest";
import {
  defaultTraceSettings,
  preparePicture,
  tracePicture,
  type TraceNode,
  type TracePoint,
} from "@/lib/pictureTrace";
import { ringArea, ringCrossesItself, type RasterPixels } from "@/lib/rasterTrace";

const BLACK: [number, number, number, number] = [0, 0, 0, 255];
const WHITE: [number, number, number, number] = [255, 255, 255, 255];
const RED: [number, number, number, number] = [220, 20, 20, 255];
const CLEAR: [number, number, number, number] = [0, 0, 0, 0];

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

describe("Audit gp35-25: pictureTrace transparent background, nested holes, and 1px spikes", () => {
  it("keeps opaque white parts of a colourful picture on a transparent background", () => {
    const sticker = makePic(100, 100, (x, y) => {
      const r = Math.hypot(x + 0.5 - 50, y + 0.5 - 50);
      if (r > 35) return CLEAR;
      return y < 50 ? RED : WHITE;
    });
    const prep = preparePicture(sticker);
    const settings = defaultTraceSettings(prep);
    expect(settings.part).toBe("object");
    const trace = tracePicture(prep, settings);
    expect(trace.rings).toHaveLength(1);
    const tracedArea = ringArea(sampleRing(trace.rings[0].nodes));
    const expected = Math.PI * 35 * 35;
    expect(tracedArea).toBeGreaterThan(expected * 0.92);
    expect(tracedArea).toBeLessThan(expected * 1.08);
  });

  it("propagates hole removal and construction-line toggle to nested holes and islands (depth >= 3)", () => {
    const bullseye = makePic(200, 200, (x, y) => {
      const r = Math.hypot(x + 0.5 - 100, y + 0.5 - 100);
      if (r <= 90 && (r >= 72 || (r <= 54 && (r >= 36 || r <= 18)))) return BLACK;
      return WHITE;
    });
    const prep = preparePicture(bullseye);
    const settings = defaultTraceSettings(prep);
    const full = tracePicture(prep, settings);
    expect(full.rings).toHaveLength(5);

    // Find the outermost hole (radius ~72, area ~16286)
    const outerHole = full.rings
      .filter((r) => r.source === "hole")
      .sort((a, b) => ringArea(sampleRing(b.nodes)) - ringArea(sampleRing(a.nodes)))[0];

    const removed = tracePicture(prep, { ...settings, removed: [outerHole.key] });
    expect(removed.rings).toHaveLength(1);
    expect(removed.rings[0].hole).toBe(false);

    const lined = tracePicture(prep, { ...settings, lines: [outerHole.key] });
    expect(lined.rings).toHaveLength(5);
    expect(lined.rings.filter((r) => r.line)).toHaveLength(4);
  });

  it("does not emit a self-overlapping zero-width spike for a 1-pixel stem on a shape", () => {
    const peninsula = makePic(80, 60, (x, y) => {
      if (x >= 10 && x < 30 && y >= 20 && y < 40) return BLACK;
      if (x >= 30 && x < 70 && y === 30) return BLACK;
      return WHITE;
    });
    const prep = preparePicture(peninsula);
    const settings = defaultTraceSettings(prep);
    const trace = tracePicture(prep, settings);
    expect(trace.rings.length).toBeGreaterThan(0);
    for (const ring of trace.rings) {
      expect(ringCrossesItself(sampleRing(ring.nodes))).toBe(false);
    }
  });
});
