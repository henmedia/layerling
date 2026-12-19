import { describe, expect, it } from "vitest";
import { segmentMesh, summarizeSegmentation, weldMesh } from "@/lib/meshSurfaceSegments";

function buildCylinderMesh(radius: number, height: number, sides: number) {
  const positions: number[] = [];
  const pushTri = (a: [number, number, number], b: [number, number, number], c: [number, number, number]) => {
    positions.push(...a, ...b, ...c);
  };
  const botCenter: [number, number, number] = [0, 0, 0];
  const topCenter: [number, number, number] = [0, 0, height];
  for (let i = 0; i < sides; i += 1) {
    const a0 = (i / sides) * Math.PI * 2;
    const a1 = ((i + 1) / sides) * Math.PI * 2;
    const b0: [number, number, number] = [radius * Math.cos(a0), radius * Math.sin(a0), 0];
    const b1: [number, number, number] = [radius * Math.cos(a1), radius * Math.sin(a1), 0];
    const t0: [number, number, number] = [radius * Math.cos(a0), radius * Math.sin(a0), height];
    const t1: [number, number, number] = [radius * Math.cos(a1), radius * Math.sin(a1), height];
    pushTri(b0, b1, t1);
    pushTri(b0, t1, t0);
    pushTri(botCenter, b1, b0);
    pushTri(topCenter, t0, t1);
  }
  return weldMesh(positions);
}

function buildConeFrustumMesh(rBot: number, rTop: number, height: number, sides: number) {
  const positions: number[] = [];
  const pushTri = (a: [number, number, number], b: [number, number, number], c: [number, number, number]) => {
    positions.push(...a, ...b, ...c);
  };
  const botCenter: [number, number, number] = [0, 0, 0];
  const topCenter: [number, number, number] = [0, 0, height];
  for (let i = 0; i < sides; i += 1) {
    const a0 = (i / sides) * Math.PI * 2;
    const a1 = ((i + 1) / sides) * Math.PI * 2;
    const b0: [number, number, number] = [rBot * Math.cos(a0), rBot * Math.sin(a0), 0];
    const b1: [number, number, number] = [rBot * Math.cos(a1), rBot * Math.sin(a1), 0];
    const t0: [number, number, number] = [rTop * Math.cos(a0), rTop * Math.sin(a0), height];
    const t1: [number, number, number] = [rTop * Math.cos(a1), rTop * Math.sin(a1), height];
    pushTri(b0, b1, t1);
    pushTri(b0, t1, t0);
    pushTri(botCenter, b1, b0);
    pushTri(topCenter, t0, t1);
  }
  return weldMesh(positions);
}

describe("Audit gp18-03: chordLimit scales with mesh diagonal", () => {
  it("recovers a large cylinder and cone frustum across scales (1x and 50x)", () => {
    // At 1x (r=8, h=20, 42 sides) chord sag is 0.022 mm; at 50x (r=400, h=1000) chord sag is 1.12 mm,
    // which previously exceeded the hardcoded 0.5 mm chordLimit cap and fell back to 44 planes.
    for (const scale of [1, 50]) {
      const cylSeg = segmentMesh(buildCylinderMesh(8 * scale, 20 * scale, 42));
      expect(cylSeg, `cyl scale=${scale}`).not.toBeNull();
      expect(summarizeSegmentation(cylSeg!)).toMatchObject({ plane: 2, cylinder: 1, facets: 0 });

      const coneSeg = segmentMesh(buildConeFrustumMesh(10 * scale, 4 * scale, 18 * scale, 42));
      expect(coneSeg, `cone scale=${scale}`).not.toBeNull();
      expect(summarizeSegmentation(coneSeg!)).toMatchObject({ plane: 2, cone: 1, facets: 0 });
    }
  });
});
