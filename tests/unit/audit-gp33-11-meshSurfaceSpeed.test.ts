import { describe, expect, it, vi } from "vitest";
import { hypot2, hypot3 } from "@/lib/meshSurfaceFit";
import { segmentMesh, summarizeSegmentation, weldMesh } from "@/lib/meshSurfaceSegments";

/*
 * Audit gp33-11: Make exact measures distances in its own words now and lets a trial face grow on where it stopped,
 * instead of from its first patch again. Both must come out to the last digit as before: the numbers of a body's
 * faces and edges are kept in designs.
 */
describe("audit gp33-11: the same faces in half the time", () => {
  it("works out hypot to the last digit as Math.hypot does", () => {
    let seed = 7;
    const random = () => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed / 2147483648;
    };
    const odd = [0, -0, 1, -1, NaN, Infinity, -Infinity, 5e-324, 1e308, 3, 4];
    const wide = () => (random() - 0.5) * 10 ** (random() * 40 - 20);
    let different = 0;
    for (let i = 0; i < 60_000; i += 1) {
      const next = i % 3 === 0 ? () => random() * 100 - 50 : i % 3 === 1 ? wide : () => odd[Math.floor(random() * odd.length)];
      const x = next(), y = next(), z = next();
      if (!Object.is(hypot3(x, y, z), Math.hypot(x, y, z)) || !Object.is(hypot2(x, y), Math.hypot(x, y))) different += 1;
    }
    expect(different).toBe(0);
  });

  /** A strip of 30 mm width bent by `degrees` about a radius of 500 mm, on a flat base: `nx` by `ny` fields. */
  function bentStrip(nx: number, ny: number, degrees: number) {
    const radius = 500, half = (degrees * Math.PI) / 360;
    const top = (i: number, j: number) => {
      const angle = half * ((2 * i) / nx - 1);
      return [radius * Math.sin(angle), (30 * j) / ny, radius * Math.cos(angle) - radius];
    };
    const below = (i: number, j: number) => [top(i, j)[0], (30 * j) / ny, -8];
    const soup: number[] = [];
    const quad = (a: number[], b: number[], c: number[], d: number[]) => soup.push(...a, ...b, ...c, ...a, ...c, ...d);
    for (let i = 0; i < nx; i += 1) for (let j = 0; j < ny; j += 1) {
      quad(top(i, j), top(i + 1, j), top(i + 1, j + 1), top(i, j + 1));
      quad(below(i, j), below(i, j + 1), below(i + 1, j + 1), below(i + 1, j));
    }
    for (let i = 0; i < nx; i += 1) {
      quad(below(i, 0), below(i + 1, 0), top(i + 1, 0), top(i, 0));
      quad(below(i + 1, ny), below(i, ny), top(i, ny), top(i + 1, ny));
    }
    for (let j = 0; j < ny; j += 1) {
      quad(below(0, j + 1), below(0, j), top(0, j), top(0, j + 1));
      quad(below(nx, j), below(nx, j + 1), top(nx, j + 1), top(nx, j));
    }
    return new Float32Array(soup);
  }

  it("finds the bent strip whole, and lets a trial that ran into its limit go on instead of beginning again", () => {
    // 384 triangles of the bent side: two kinds fit the first patch and run into the trials' limit of 300.
    const welded = weldMesh(bentStrip(24, 8, 6));
    const sine = Math.sin;
    let fits = 0;
    const counted = vi.spyOn(Math, "sin").mockImplementation((value: number) => {
      fits += 1;
      return sine(value);
    });
    const seg = segmentMesh(welded)!;
    counted.mockRestore();
    expect(summarizeSegmentation(seg)).toMatchObject({ plane: 5, cylinder: 1, cone: 0, sphere: 0, torus: 0, facets: 0 });
    const round = seg.regions.find((region) => region.surface.kind === "cylinder")!;
    expect(round.triangles).toHaveLength(384);
    expect((round.surface as { radius: number }).radius).toBeCloseTo(500, 0);
    // Each step of a fit takes the sine of the surface's angles: some 6,400 with every trial begun again, some 4,000 without.
    expect(fits).toBeLessThan(5_500);
  }, 30_000);
});
