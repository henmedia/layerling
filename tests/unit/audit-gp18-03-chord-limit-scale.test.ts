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

function buildSphereMesh(radius: number, latSteps: number, lonSteps: number) {
  const positions: number[] = [];
  const pushTri = (a: [number, number, number], b: [number, number, number], c: [number, number, number]) => {
    positions.push(...a, ...b, ...c);
  };
  const pt = (lat: number, lon: number): [number, number, number] => [
    radius * Math.sin(lat) * Math.cos(lon),
    radius * Math.sin(lat) * Math.sin(lon),
    radius * Math.cos(lat),
  ];
  const north: [number, number, number] = [0, 0, radius];
  const south: [number, number, number] = [0, 0, -radius];
  for (let j = 0; j < lonSteps; j += 1) {
    const lon0 = (j / lonSteps) * Math.PI * 2;
    const lon1 = ((j + 1) / lonSteps) * Math.PI * 2;
    for (let i = 0; i < latSteps; i += 1) {
      const lat0 = (i / latSteps) * Math.PI;
      const lat1 = ((i + 1) / latSteps) * Math.PI;
      if (i === 0) {
        pushTri(north, pt(lat1, lon0), pt(lat1, lon1));
      } else if (i === latSteps - 1) {
        pushTri(pt(lat0, lon0), south, pt(lat0, lon1));
      } else {
        const a = pt(lat0, lon0), b = pt(lat1, lon0), c = pt(lat1, lon1), d = pt(lat0, lon1);
        pushTri(a, b, c);
        pushTri(a, c, d);
      }
    }
  }
  return weldMesh(positions);
}

function buildTorusMesh(major: number, minor: number, uSteps: number, vSteps: number) {
  const positions: number[] = [];
  const pushTri = (a: [number, number, number], b: [number, number, number], c: [number, number, number]) => {
    positions.push(...a, ...b, ...c);
  };
  const pt = (u: number, v: number): [number, number, number] => {
    const r = major + minor * Math.cos(v);
    return [r * Math.cos(u), r * Math.sin(u), minor * Math.sin(v)];
  };
  for (let i = 0; i < uSteps; i += 1) {
    const u0 = (i / uSteps) * Math.PI * 2;
    const u1 = ((i + 1) / uSteps) * Math.PI * 2;
    for (let j = 0; j < vSteps; j += 1) {
      const v0 = (j / vSteps) * Math.PI * 2;
      const v1 = ((j + 1) / vSteps) * Math.PI * 2;
      const a = pt(u0, v0), b = pt(u1, v0), c = pt(u1, v1), d = pt(u0, v1);
      pushTri(a, b, c);
      pushTri(a, c, d);
    }
  }
  return weldMesh(positions);
}

describe("Audit gp18-03: chordLimit scales with surface radius on large curved meshes", () => {
  it("recovers large cylinder, cone frustum, sphere, and torus across scales (1x and 50x)", () => {
    // At 1x (r=8, h=20, 42 sides) chord sag is 0.022 mm; at 50x (r=400, h=1000) chord sag is 1.12 mm,
    // which previously exceeded the hardcoded 0.5 mm chordLimit cap and fell back to planes/facets.
    for (const scale of [1, 50]) {
      const cylSeg = segmentMesh(buildCylinderMesh(8 * scale, 20 * scale, 42));
      expect(cylSeg, `cyl scale=${scale}`).not.toBeNull();
      expect(summarizeSegmentation(cylSeg!)).toMatchObject({ plane: 2, cylinder: 1, facets: 0 });

      const coneSeg = segmentMesh(buildConeFrustumMesh(10 * scale, 4 * scale, 18 * scale, 42));
      expect(coneSeg, `cone scale=${scale}`).not.toBeNull();
      expect(summarizeSegmentation(coneSeg!)).toMatchObject({ plane: 2, cone: 1, facets: 0 });

      const sphereSeg = segmentMesh(buildSphereMesh(10 * scale, 16, 32));
      expect(sphereSeg, `sphere scale=${scale}`).not.toBeNull();
      expect(summarizeSegmentation(sphereSeg!)).toMatchObject({ sphere: 1, facets: 0 });

      const torusSeg = segmentMesh(buildTorusMesh(20 * scale, 6 * scale, 36, 24));
      expect(torusSeg, `torus scale=${scale}`).not.toBeNull();
      expect(summarizeSegmentation(torusSeg!)).toMatchObject({ torus: 1, facets: 0 });
    }
  });
});
