import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { defaultTraceSettings, preparePicture, tracePathData, tracePicture } from "@/lib/pictureTrace";
import { fieldRings, shapeField, traceRaster, type RasterPixels } from "@/lib/rasterTrace";

const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");

// Fixed SHA-256 digests measured on v1.214.0 (layerling-gp35-ref) before the gp35-25 speed commits.
const REF_1214_FIELD_RINGS_NOISE96_SHA256 = "0cbc3f1943bc4dbd005fea305e460cdcf79c2e4a836ff82268337d07a76e5502";
const REF_1214_PICTURE_TRACE_NESTED220_SHA256 = "3007e04346b4381456e47051adc81f254a4a4260bc9fdab3d8f51dd18cd1fe0b";
const REF_1214_PICTURE_TRACE_NESTED220_META = [
  "o:18:18:false:outline",
  "h:11:11:true:hole",
  "h:18:11:true:hole",
  "h:26:11:true:hole",
  "o:11:11:false:outline",
  "o:18:11:false:outline",
  "o:26:11:false:outline",
  "h:11:18:true:hole",
  "h:18:18:true:hole",
  "h:26:18:true:hole",
  "o:11:18:false:outline",
  "o:18:18#2:false:outline",
  "o:26:18:false:outline",
  "h:11:26:true:hole",
  "h:18:26:true:hole",
  "h:26:26:true:hole",
  "o:11:26:false:outline",
  "o:18:26:false:outline",
  "o:26:26:false:outline",
];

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

describe("Audit gp35-25: determinism and bit-identical fieldRings / containment depth", () => {
  it("produces identical rings and traces across repeated runs on noisy and nested pictures", () => {
    const noise = seededNoise(96, 17);
    const f = shapeField(noise, "dark");
    const r1 = fieldRings(f, noise.width + 2, noise.height + 2, 0.5);
    const r2 = fieldRings(f, noise.width + 2, noise.height + 2, 0.5);
    expect(r1).toEqual(r2);
    expect(sha256(JSON.stringify(r1))).toBe(REF_1214_FIELD_RINGS_NOISE96_SHA256);

    const t1 = traceRaster(noise);
    const t2 = traceRaster(noise);
    expect(t1.svg).toBe(t2.svg);

    const p1 = preparePicture(noise);
    const p2 = preparePicture(noise);
    const s1 = defaultTraceSettings(p1);
    const s2 = defaultTraceSettings(p2);
    expect(s1).toEqual(s2);
    expect(tracePathData(tracePicture(p1, s1))).toBe(tracePathData(tracePicture(p2, s2)));
  }, 30_000);

  it("matches exact containment depth when large outer rings (> 64 vertices) enclose many inner holes and islands", () => {
    // Large jagged outer ring (> 200 vertices) enclosing 9 smaller squares (holes), each with an inner island -> 19 rings total.
    const size = 220;
    const data = new Uint8ClampedArray(size * size * 4);
    for (let y = 0; y < size; y += 1) {
      for (let x = 0; x < size; x += 1) {
        const dx = x + 0.5 - 110;
        const dy = y + 0.5 - 110;
        const r = Math.hypot(dx, dy);
        const a = Math.atan2(dy, dx);
        let dark = r <= 96 + 4 * Math.sin(a * 16);
        if (dark) {
          for (let gy = -1; gy <= 1; gy += 1) {
            for (let gx = -1; gx <= 1; gx += 1) {
              const hx = Math.abs(dx - gx * 45);
              const hy = Math.abs(dy - gy * 45);
              if (hx <= 14 && hy <= 14 && !(hx <= 5 && hy <= 5)) dark = false;
            }
          }
        }
        const v = dark ? 0 : 255;
        const o = (y * size + x) * 4;
        data[o] = v;
        data[o + 1] = v;
        data[o + 2] = v;
        data[o + 3] = 255;
      }
    }
    const prep = preparePicture({ width: size, height: size, data });
    const settings = defaultTraceSettings(prep);
    const traced = tracePicture(prep, settings);
    expect(traced.rings).toHaveLength(19);
    expect(traced.rings.filter((r) => !r.hole)).toHaveLength(10); // 1 outer + 9 islands
    expect(traced.rings.filter((r) => r.hole)).toHaveLength(9); // 9 holes
    expect(traced.rings.map((r) => `${r.key}:${r.hole}:${r.source}`)).toEqual(REF_1214_PICTURE_TRACE_NESTED220_META);
    expect(sha256(tracePathData(traced))).toBe(REF_1214_PICTURE_TRACE_NESTED220_SHA256);
  });
});
