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

describe("Audit gp35-58: transparent sticker fix keeps white-card logos and coloured shapes as in 1.214.0", () => {
  it("traces a coloured logo on an opaque white card with transparent margins as the logo, not the card", () => {
    const cardLogo = makePic(100, 100, (x, y) => {
      if (x < 10 || x >= 90 || y < 10 || y >= 90) return CLEAR;
      if (x >= 35 && x < 65 && y >= 35 && y < 65) return RED;
      return WHITE;
    });
    const prep = preparePicture(cardLogo);
    const settings = defaultTraceSettings(prep);
    expect(settings.part).toBe("object");
    const traced = tracePicture(prep, settings);
    expect(traced.rings).toHaveLength(1);
    const tracedArea = ringArea(sampleRing(traced.rings[0].nodes));
    // 30x30 logo (~900), NOT 80x80 white card (~6400).
    expect(tracedArea).toBeGreaterThan(800);
    expect(tracedArea).toBeLessThan(1100);
  });

  it("still finds an enclosed opaque white hole inside a coloured shape on a transparent ground when holes are on", () => {
    const redWithWhiteHole = makePic(100, 100, (x, y) => {
      const r = Math.hypot(x + 0.5 - 50, y + 0.5 - 50);
      if (r > 35) return CLEAR;
      return r <= 12 ? WHITE : RED;
    });
    const prep = preparePicture(redWithWhiteHole);
    const settings = defaultTraceSettings(prep);
    expect(settings.part).toBe("object");
    const traced = tracePicture(prep, { ...settings, holes: true });
    expect(traced.rings.filter((r) => r.hole)).toHaveLength(1);
  });

  it("still preserves the white half of a red+white sticker on a transparent ground", () => {
    const sticker = makePic(100, 100, (x, y) => {
      const r = Math.hypot(x + 0.5 - 50, y + 0.5 - 50);
      if (r > 35) return CLEAR;
      return y < 50 ? RED : WHITE;
    });
    const prep = preparePicture(sticker);
    const settings = defaultTraceSettings(prep);
    expect(settings.part).toBe("object");
    const traced = tracePicture(prep, settings);
    expect(traced.rings).toHaveLength(1);
    const tracedArea = ringArea(sampleRing(traced.rings[0].nodes));
    const expected = Math.PI * 35 * 35;
    expect(tracedArea).toBeGreaterThan(expected * 0.92);
    expect(tracedArea).toBeLessThan(expected * 1.08);
  });

  it("traces an all-white shape on a transparent ground when object mode is requested", () => {
    const whiteDisc = makePic(100, 100, (x, y) =>
      Math.hypot(x + 0.5 - 50, y + 0.5 - 50) <= 30 ? WHITE : CLEAR,
    );
    const prep = preparePicture(whiteDisc);
    const settings = defaultTraceSettings(prep);
    const traced = tracePicture(prep, { ...settings, part: "object", threshold: 0.5 });
    expect(traced.rings).toHaveLength(1);
    const tracedArea = ringArea(sampleRing(traced.rings[0].nodes));
    const expected = Math.PI * 30 * 30;
    expect(tracedArea).toBeGreaterThan(expected * 0.92);
    expect(tracedArea).toBeLessThan(expected * 1.08);
  });
});
