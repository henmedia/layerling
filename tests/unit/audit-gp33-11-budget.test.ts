import { afterEach, describe, expect, it, vi } from "vitest";
import { segmentMesh, summarizeSegmentation, weldMesh } from "@/lib/meshSurfaceSegments";
import { buildTopology } from "@/lib/meshSurfaceTopology";

/*
 * Audit gp33-11: the time given to Make exact was looked at only while curved faces were searched for. Finding the flat
 * faces, joining them and drawing their outlines went on to the end: 300,000 triangles took up to 15 s past the time.
 */
/** A free-form ring of n by k fields: no two triangles in one plane, no face to find. */
function wavyRing(n: number, k: number) {
  const out: number[] = [];
  const at = (i: number, j: number) => {
    const u = (2 * Math.PI * (i % n)) / n, v = (2 * Math.PI * (j % k)) / k, r = 8 + 1.5 * Math.sin(3 * u) * Math.cos(2 * v);
    return [(30 + r * Math.cos(v)) * Math.cos(u), (30 + r * Math.cos(v)) * Math.sin(u), r * Math.sin(v)];
  };
  for (let i = 0; i < n; i += 1) for (let j = 0; j < k; j += 1) out.push(...at(i, j), ...at(i + 1, j), ...at(i + 1, j + 1), ...at(i, j), ...at(i + 1, j + 1), ...at(i, j + 1));
  return weldMesh(Float32Array.from(out));
}
/** How many flat faces are begun: each takes the cosine of its angle once. */
function countingCosines<T>(run: () => T) {
  const cosine = Math.cos;
  let count = 0;
  const spy = vi.spyOn(Math, "cos").mockImplementation((value: number) => {
    count += 1;
    return cosine(value);
  });
  const result = run();
  spy.mockRestore();
  return { result, count };
}

afterEach(() => vi.restoreAllMocks());

describe("audit gp33-11: a time limit ends every step of finding a mesh's faces", () => {
  it("stops looking for flat faces once the time is up, and leaves the rest as a facet for each triangle", () => {
    const mesh = wavyRing(60, 40);
    // The clock stands still for the first look and is past every limit from then on.
    let looks = 0;
    vi.spyOn(Date, "now").mockImplementation(() => ((looks += 1) > 1 ? 60_000 : 0));
    const { result: seg, count } = countingCosines(() => segmentMesh(mesh, { budgetMs: 1_000 })!);
    expect(seg.timedOut).toBe(true);
    // 4,800 triangles: some 4,800 faces were begun before, and as many again for what was left.
    expect(count).toBeLessThan(400);
    // Whole and usable all the same: every triangle in one face.
    expect(seg.regions.reduce((sum, region) => sum + region.triangles.length, 0)).toBe(4_800);
    seg.regions.forEach((region, id) => {
      expect(region.id).toBe(id);
      for (const t of region.triangles) expect(seg.regionOfTriangle[t]).toBe(id);
    });
    expect(summarizeSegmentation(seg).facets).toBeGreaterThan(4_000);
  }, 30_000);

  it("goes on past the search's own share until all of the time is up", () => {
    // The search for curved faces has no time at all, the rest has enough: the flat faces are found whole.
    const mesh = wavyRing(12, 8);
    vi.spyOn(Date, "now").mockReturnValue(0);
    const whole = segmentMesh(mesh, { budgetMs: -1, finishMs: 5_000 })!;
    vi.restoreAllMocks();
    expect(whole.timedOut).toBe(true);
    expect(whole.regions.map((region) => region.triangles)).toEqual(segmentMesh(mesh, { budgetMs: -1, finishMs: 1e9 })!.regions.map((region) => region.triangles));
  }, 30_000);

  it("gives no outlines when the time is up on the way, and the same ones as without a limit when it is not", () => {
    const seg = segmentMesh(wavyRing(16, 10), { budgetMs: 1e9 })!;
    let asked = 0;
    expect(buildTopology(seg, undefined, { overdue: () => (asked += 1) > 0 })).toBeNull();
    expect(asked).toBe(1);
    // Up only at the third look: further on, the outlines are left as well.
    asked = 0;
    expect(buildTopology(seg, undefined, { overdue: () => (asked += 1) > 2 })).toBeNull();
    expect(buildTopology(seg, undefined, { overdue: () => false })).toEqual(buildTopology(seg));
  }, 30_000);
});
