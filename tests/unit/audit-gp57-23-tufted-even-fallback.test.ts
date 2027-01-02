import { describe, expect, it } from "vitest";
import { applySurfaceTexture } from "@/lib/surfaceTexture";

function boxPositions(half = 20, height = 40): number[] {
  const outline: [number, number][] = [[half, half], [-half, half], [-half, -half], [half, -half]];
  const out: number[] = [];
  const low = (k: number) => [outline[k % 4][0], 0, -outline[k % 4][1]];
  const high = (k: number) => [outline[k % 4][0], height, -outline[k % 4][1]];
  for (let k = 0; k < 4; k += 1) {
    out.push(...low(k), ...low(k + 1), ...high(k + 1), ...low(k), ...high(k + 1), ...high(k));
    if (k > 0 && k < 3) out.push(...low(0), ...low(k + 1), ...low(k), ...high(0), ...high(k), ...high(k + 1));
  }
  return out;
}

describe("Audit gp57-23: tufted projection='even' fallback preserves tuftHeight and tuftCurve", () => {
  it("keeps tuftHeight and tuftCurve when a non-ball body falls back from even to auto", () => {
    const box = boxPositions();
    const base = { pattern: "tufted" as const, tuftStyle: "diamond" as const, spacing: 12, depth: 2, detail: "coarse" as const };
    const fromEven = applySurfaceTexture(box, { ...base, projection: "even", tuftHeight: 24, tuftCurve: 0.8 });
    const fromAuto = applySurfaceTexture(box, { ...base, projection: "auto", tuftHeight: 24, tuftCurve: 0.8 });
    const withZero = applySurfaceTexture(box, { ...base, projection: "auto", tuftHeight: 0, tuftCurve: 0 });

    expect(fromEven.stats.projection).toBe(fromAuto.stats.projection);
    expect(fromEven.stats.triangles).toBe(fromAuto.stats.triangles);
    expect(fromEven.vertices.length).toBe(fromAuto.vertices.length);
    expect(fromEven.indices.length).toBe(fromAuto.indices.length);
    expect(fromEven.vertices.every((value, index) => value === fromAuto.vertices[index])).toBe(true);
    expect(fromEven.stats.triangles).not.toBe(withZero.stats.triangles);
  });
});
