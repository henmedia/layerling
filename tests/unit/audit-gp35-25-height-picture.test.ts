import { describe, expect, it } from "vitest";
import { base64ToBytes, surfaceTextureOwnImage } from "@/lib/surfaceTextureImages";

function solidRgba(width: number, height: number, r: number, g: number, b: number, a = 255) {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < width * height; i += 1) {
    data[i * 4] = r;
    data[i * 4 + 1] = g;
    data[i * 4 + 2] = b;
    data[i * 4 + 3] = a;
  }
  return data;
}

describe("Audit gp35-25: surfaceTextureOwnImage 1px dimensions", () => {
  it("fills all target pixels when a 1x1, Nx1 or 1xN picture is expanded to the 2px minimum", () => {
    for (const [w, h] of [[1, 1], [100, 1], [1, 100]] as const) {
      const own = surfaceTextureOwnImage(solidRgba(w, h, 255, 255, 255), w, h);
      const bytes = base64ToBytes(own.data);
      expect(own.width).toBeGreaterThanOrEqual(2);
      expect(own.height).toBeGreaterThanOrEqual(2);
      expect(bytes.length).toBe(own.width * own.height);
      expect(Array.from(bytes).every((v) => v === 255)).toBe(true);
    }
  });

  it("preserves horizontal gradient values when a 10x1 strip is expanded to 10x2", () => {
    const rgba = new Uint8ClampedArray(10 * 1 * 4);
    for (let x = 0; x < 10; x += 1) {
      const v = x * 25;
      rgba[x * 4] = v;
      rgba[x * 4 + 1] = v;
      rgba[x * 4 + 2] = v;
      rgba[x * 4 + 3] = 255;
    }
    const own = surfaceTextureOwnImage(rgba, 10, 1);
    const bytes = base64ToBytes(own.data);
    expect(own.width).toBe(10);
    expect(own.height).toBe(2);
    for (let x = 0; x < 10; x += 1) {
      expect(bytes[x]).toBe(x * 25);
      expect(bytes[10 + x]).toBe(x * 25);
    }
  });
});
