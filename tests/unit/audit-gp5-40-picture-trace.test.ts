import { describe, expect, it } from "vitest";
import { defaultTraceSettings, preparePicture, tracePicture } from "@/lib/pictureTrace";

function seededNoise(side: number, seed: number) {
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

describe("Audit gp5-40: pictureTrace resampled zero-length edge NaN", () => {
  it("does not crash or emit NaN nodes on marching-squares contours with zero-length edges when speck is 0", () => {
    const prep = preparePicture(seededNoise(64, 1));
    const settings = defaultTraceSettings(prep);

    const traced = tracePicture(prep, { ...settings, speck: 0 });
    expect(traced.rings.length).toBeGreaterThan(0);
    for (const ring of traced.rings) {
      for (const node of ring.nodes) {
        expect(Number.isFinite(node.x)).toBe(true);
        expect(Number.isFinite(node.y)).toBe(true);
        if (node.handleIn) {
          expect(Number.isFinite(node.handleIn.x)).toBe(true);
          expect(Number.isFinite(node.handleIn.y)).toBe(true);
        }
        if (node.handleOut) {
          expect(Number.isFinite(node.handleOut.x)).toBe(true);
          expect(Number.isFinite(node.handleOut.y)).toBe(true);
        }
      }
    }

    const smooth = tracePicture(prep, { ...settings, speck: 0, cornerAngle: 180 });
    for (const ring of smooth.rings) {
      for (const node of ring.nodes) {
        expect(Number.isFinite(node.x)).toBe(true);
        expect(Number.isFinite(node.y)).toBe(true);
      }
    }
  });
});
