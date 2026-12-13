import { describe, expect, it } from "vitest";
import {
  defaultTraceSettings,
  preparePicture,
  tracePathData,
  tracePicture,
} from "@/lib/pictureTrace";

function squarePicture(size = 48) {
  const data = new Uint8ClampedArray(size * size * 4);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const inside = x >= 10 && x < size - 10 && y >= 10 && y < size - 10;
      const v = inside ? 0 : 255;
      const o = (y * size + x) * 4;
      data[o] = v;
      data[o + 1] = v;
      data[o + 2] = v;
      data[o + 3] = 255;
    }
  }
  return preparePicture({ width: size, height: size, data });
}

describe("audit-gp-15 pictureTrace", () => {
  it("tracePicture handles NaN threshold, speck, and cornerAngle without producing NaN or dropping everything", () => {
    const pic = squarePicture();
    const base = defaultTraceSettings(pic);
    const result = tracePicture(pic, {
      ...base,
      threshold: Number.NaN,
      speck: Number.NaN,
      cornerAngle: Number.NaN,
    });
    expect(result.rings.length).toBeGreaterThan(0);
    for (const ring of result.rings) {
      for (const node of ring.nodes) {
        expect(Number.isFinite(node.x)).toBe(true);
        expect(Number.isFinite(node.y)).toBe(true);
      }
    }
  });

  it("tracePathData skips empty rings instead of throwing", () => {
    expect(
      tracePathData({
        rings: [{ nodes: [], hole: false, key: "o:0:0", source: "outline" }],
      }),
    ).toBe("");
  });
});
