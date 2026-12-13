import { describe, expect, it } from "vitest";
import {
  base64ToBytes,
  blurGreyImage,
  bytesToBase64,
  normalizeSurfaceTextureOwnImage,
  SURFACE_TEXTURE_IMAGE_PRESETS,
  surfaceTextureOwnImage,
  surfaceTexturePresetImage,
  type GreyImage,
} from "@/lib/surfaceTextureImages";

const wrap = (i: number, n: number) => ((i % n) + n) % n;

function blurGreyImageOld(image: GreyImage, radius: number, clampEdges = false): GreyImage {
  const r = Math.round(radius);
  if (r <= 0) return image;
  const { width: w, height: h } = image;
  const index = clampEdges ? (i: number, n: number) => Math.min(n - 1, Math.max(0, i)) : wrap;
  let a = Float64Array.from(image.data);
  let b = new Float64Array(a.length);
  for (let pass = 0; pass < 3; pass += 1) {
    for (let y = 0; y < h; y += 1) {
      for (let x = 0; x < w; x += 1) {
        let sum = 0;
        for (let k = -r; k <= r; k += 1) sum += a[y * w + index(x + k, w)];
        b[y * w + x] = sum / (2 * r + 1);
      }
    }
    [a, b] = [b, a];
    for (let y = 0; y < h; y += 1) {
      for (let x = 0; x < w; x += 1) {
        let sum = 0;
        for (let k = -r; k <= r; k += 1) sum += a[index(y + k, h) * w + x];
        b[y * w + x] = sum / (2 * r + 1);
      }
    }
    [a, b] = [b, a];
  }
  return { width: w, height: h, data: Uint8Array.from(a, (x) => Math.round(x)) };
}

describe("audit-gp-15 surfaceTextureImages", () => {
  it("blurGreyImage matches naive box blur byte-for-byte across presets, tiny sizes, and clamp modes", () => {
    const samples: GreyImage[] = [
      surfaceTexturePresetImage(SURFACE_TEXTURE_IMAGE_PRESETS[0], 64),
      surfaceTexturePresetImage("terrazzo", 48),
      { width: 3, height: 5, data: Uint8Array.from([10, 200, 50, 0, 255, 128, 33, 44, 55, 99, 12, 240, 1, 2, 3]) },
      { width: 2, height: 2, data: Uint8Array.from([0, 255, 128, 64]) },
    ];
    for (const img of samples) {
      for (const clampEdges of [false, true]) {
        for (const radius of [1, 3, 7, 16]) {
          const expected = blurGreyImageOld(img, radius, clampEdges);
          const actual = blurGreyImage(img, radius, clampEdges);
          expect(actual.width).toBe(expected.width);
          expect(actual.height).toBe(expected.height);
          expect(Array.from(actual.data)).toEqual(Array.from(expected.data));
        }
      }
    }
  });

  it("blurGreyImage ignores non-finite radius and empty images", () => {
    const img: GreyImage = { width: 4, height: 4, data: new Uint8Array(16).fill(100) };
    expect(blurGreyImage(img, Number.NaN)).toBe(img);
    expect(blurGreyImage(img, Number.POSITIVE_INFINITY)).toBe(img);
    const empty: GreyImage = { width: 0, height: 0, data: new Uint8Array(0) };
    expect(blurGreyImage(empty, 4)).toBe(empty);
  });

  it("base64ToBytes round-trips all byte values and handles unpadded/noisy input", () => {
    const allBytes = Uint8Array.from({ length: 256 }, (_, i) => i);
    expect(Array.from(base64ToBytes(bytesToBase64(allBytes)))).toEqual(Array.from(allBytes));
    for (const len of [0, 1, 2, 3, 4, 5, 17]) {
      const buf = allBytes.slice(0, len);
      const b64 = bytesToBase64(buf);
      expect(Array.from(base64ToBytes(b64))).toEqual(Array.from(buf));
      expect(Array.from(base64ToBytes(b64.replace(/=+$/, "")))).toEqual(Array.from(buf));
    }
  });

  it("surfaceTextureOwnImage returns a valid image for NaN or non-positive dimensions", () => {
    for (const [w, h] of [[0, 0], [-4, 10], [Number.NaN, 10], [10, Number.POSITIVE_INFINITY]]) {
      const own = surfaceTextureOwnImage(new Uint8Array(0), w, h);
      expect(normalizeSurfaceTextureOwnImage(own)).not.toBeNull();
    }
  });
});
