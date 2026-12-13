import { describe, expect, it } from "vitest";
import { meshToProfile } from "@/lib/vase/vase-import.mjs";
import { profileFromSamples, readSvg, svgToProfile } from "@/lib/vase/svg-import.mjs";

function cylinderSoup(radius = 25, height = 80, segs = 24) {
  const tris: number[] = [];
  for (let i = 0; i < segs; i += 1) {
    const a0 = (i / segs) * 2 * Math.PI;
    const a1 = ((i + 1) / segs) * 2 * Math.PI;
    const x0 = radius * Math.cos(a0), y0 = radius * Math.sin(a0);
    const x1 = radius * Math.cos(a1), y1 = radius * Math.sin(a1);
    // side
    tris.push(x0, y0, 0, x1, y1, 0, x1, y1, height);
    tris.push(x0, y0, 0, x1, y1, height, x0, y0, height);
    // bottom cap (flat standing base)
    tris.push(0, 0, 0, x1, y1, 0, x0, y0, 0);
  }
  return new Float32Array(tris);
}

describe("audit-gp-15 vase importers", () => {
  it("meshToProfile ignores NaN triangles in flat-bottom check and handles invalid stations", () => {
    const clean = cylinderSoup(25, 80, 24);
    const withNaN = new Float32Array(clean.length + 9);
    withNaN.set(clean);
    withNaN.set([Number.NaN, 0, 0, 1, 0, 0, 0, 1, 0], clean.length);

    const resClean = meshToProfile(clean);
    const resNaN = meshToProfile(withNaN);
    expect(resClean.ok).toBe(true);
    expect(resNaN.ok).toBe(true);
    expect(resNaN.height).toBeCloseTo(resClean.height!, 6);
    expect(resNaN.diameter).toBeCloseTo(resClean.diameter!, 6);
    expect(resNaN.notes.some((n: string) => /keine ebene Fläche/.test(n))).toBe(false);

    const resBadStations = meshToProfile(clean, { stations: -5 });
    expect(resBadStations.ok).toBe(true);
    expect(resBadStations.height).toBeCloseTo(80, 3);
  });

  it("svg-import ignores negative/zero width, non-finite viewBox, and non-numeric shape attributes", () => {
    const negWidthSvg = `<svg width="-100mm" height="100mm" viewBox="0 0 100 100"><rect x="10" y="10" width="80" height="80"/></svg>`;
    const resNeg = svgToProfile(negWidthSvg);
    expect(resNeg.ok).toBe(true);
    expect(resNeg.height).toBeGreaterThan(0);
    expect(resNeg.diameter).toBeGreaterThan(0);

    const badViewBox = `<svg width="100mm" height="100mm" viewBox="bad 0 100 100"><rect x="10" y="10" width="80" height="80"/></svg>`;
    const readBadVb = readSvg(badViewBox);
    expect(readBadVb.paths.length).toBe(1);
    expect(Number.isFinite(readBadVb.paths[0].start[0])).toBe(true);
    expect(Number.isFinite(readBadVb.paths[0].start[1])).toBe(true);

    const badAttr = `<svg width="100mm" height="100mm" viewBox="0 0 100 100"><circle cx="bad" cy="50" r="20"/></svg>`;
    const readBadAttr = readSvg(badAttr);
    expect(readBadAttr.paths.length).toBe(1);
    expect(Number.isFinite(readBadAttr.paths[0].start[0])).toBe(true);
  });

  it("profileFromSamples handles duplicate ts, Infinity, and large sample arrays without crashing or emitting NaN", () => {
    expect(profileFromSamples([0, 0.5, 1], [10, Number.POSITIVE_INFINITY, 10], 50)).toBeNull();
    const dup = profileFromSamples([0, 0.5, 0.5, 1], [10, 20, 20, 10], 50);
    expect(dup).not.toBeNull();
    for (const pt of dup!.profilePoints) {
      for (const v of pt) if (typeof v === "number") expect(Number.isFinite(v)).toBe(true);
    }
    // Large array that would previously hit RangeError in Math.max(...rs) on small stacks; still verify loop works
    const n = 5000;
    const ts = Array.from({ length: n }, (_, i) => i / (n - 1));
    const rs = Array.from({ length: n }, (_, i) => 20 + 5 * Math.sin((i / (n - 1)) * Math.PI));
    const large = profileFromSamples(ts, rs, 100);
    expect(large).not.toBeNull();
    expect(large!.diameter).toBeCloseTo(50, 2);
  });
});
