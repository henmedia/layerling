import { describe, expect, it } from "vitest";
import { printCheckOpenMeshes } from "@/lib/printCheck";
import type { WorkplaneShape } from "@/types/layerling";

function meshShape(id: string, positions: number[], patch: Partial<WorkplaneShape> = {}) {
  return {
    id,
    name: id,
    kind: "mesh",
    color: "#888888",
    x: 0,
    z: 0,
    elevation: 0,
    rotation: 0,
    size: 20,
    width: 20,
    depth: 20,
    height: 20,
    importedMesh: {
      positions,
      baseWidth: 20,
      baseDepth: 20,
      baseHeight: 20,
      triangleCount: Math.floor(positions.length / 9),
      sourceFormat: "stl",
    },
    ...patch,
  } as unknown as WorkplaneShape;
}

/** Closed cylinder whose UV seam copies at u = segs differ by `seamEps` mm. */
function straddlingCylinderSoup(radius: number, seamEps: number, segs = 32, height = 20): number[] {
  const soup: number[] = [];
  const push = (a: number[], b: number[], c: number[]) => soup.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
  const pt = (i: number, y: number, isEnd: boolean) => {
    if (isEnd && i === segs) return [radius + seamEps, y, seamEps];
    const ang = (i / segs) * Math.PI * 2;
    return [Math.cos(ang) * radius, y, Math.sin(ang) * radius];
  };
  for (let i = 0; i < segs; i += 1) {
    const end = i === segs - 1;
    const b0 = pt(i, 0, false), b1 = pt(i + 1, 0, end);
    const t0 = pt(i, height, false), t1 = pt(i + 1, height, end);
    push(b0, t0, t1);
    push(b0, t1, b1);
    push([0, 0, 0], b0, b1);
    push([0, height, 0], t1, t0);
  }
  return soup;
}

/** Closed ball whose UV seam and poles have `seamEps` / `poleEps` mm jitter. */
function straddlingBallSoup(radius: number, seamEps: number, poleEps = seamEps, wSegs = 24, hSegs = 16): number[] {
  const soup: number[] = [];
  const push = (a: number[], b: number[], c: number[]) => soup.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
  const pt = (u: number, v: number) => {
    const phi = (u / wSegs) * Math.PI * 2;
    const theta = (v / hSegs) * Math.PI;
    let x = radius * Math.sin(theta) * Math.cos(phi);
    const y = radius + radius * Math.cos(theta);
    let z = radius * Math.sin(theta) * Math.sin(phi);
    if (u === wSegs && seamEps !== 0) {
      x += seamEps * 0.3;
      z += seamEps;
    }
    if ((v === 0 || v === hSegs) && poleEps !== 0) {
      x += Math.cos(phi) * poleEps;
      z += Math.sin(phi) * poleEps;
    }
    return [x, y, z];
  };
  for (let v = 0; v < hSegs; v += 1) {
    for (let u = 0; u < wSegs; u += 1) {
      const p00 = pt(u, v), p10 = pt(u + 1, v), p01 = pt(u, v + 1), p11 = pt(u + 1, v + 1);
      if (v > 0) push(p00, p10, p11);
      if (v < hSegs - 1) push(p00, p11, p01);
    }
  }
  return soup;
}

/** Closed hollow tube (outer wall, inner wall, top & bottom rings) with a straddling seam on both walls. */
function straddlingTubeSoup(outerR: number, innerR: number, seamEps: number, segs = 32, height = 20): number[] {
  const soup: number[] = [];
  const push = (a: number[], b: number[], c: number[]) => soup.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
  const ring = (r: number, i: number, y: number, isEnd: boolean) => {
    if (isEnd && i === segs) return [r + seamEps, y, seamEps];
    const ang = (i / segs) * Math.PI * 2;
    return [Math.cos(ang) * r, y, Math.sin(ang) * r];
  };
  for (let i = 0; i < segs; i += 1) {
    const end = i === segs - 1;
    const ob0 = ring(outerR, i, 0, false), ob1 = ring(outerR, i + 1, 0, end);
    const ot0 = ring(outerR, i, height, false), ot1 = ring(outerR, i + 1, height, end);
    const ib0 = ring(innerR, i, 0, false), ib1 = ring(innerR, i + 1, 0, end);
    const it0 = ring(innerR, i, height, false), it1 = ring(innerR, i + 1, height, end);
    // Outer wall
    push(ob0, ot0, ot1); push(ob0, ot1, ob1);
    // Inner wall (reversed)
    push(ib0, it1, it0); push(ib0, ib1, it1);
    // Top ring
    push(ot0, it0, it1); push(ot0, it1, ot1);
    // Bottom ring
    push(ob0, ob1, ib1); push(ob0, ib1, ib0);
  }
  return soup;
}

describe("printCheckOpenMeshes on seams straddling the 1e-4 mm grid", () => {
  it("passes closed ball, tube and cylinder moved so their seam straddles a 1e-4 mm grid line", () => {
    // Seam corners at 10.000049 and 10.000051 (2e-6 mm apart) or 10.00004 and 10.00006 (2e-5 mm apart)
    // land on opposite sides of the 10.00005 rounding boundary.
    const cylinder = meshShape("cyl-straddle", straddlingCylinderSoup(10.000049, 2e-6), { x: 0 });
    const ball = meshShape("ball-straddle", straddlingBallSoup(10.00004, 2e-5, 2e-5), { x: 0.000005, z: 0.000045 });
    const tube = meshShape("tube-straddle", straddlingTubeSoup(10.000049, 6.000049, 2e-6), { x: 0 });
    expect(printCheckOpenMeshes([cylinder])).toEqual([]);
    expect(printCheckOpenMeshes([ball])).toEqual([]);
    expect(printCheckOpenMeshes([tube])).toEqual([]);
  });

  it("also passes a straddling seam on the tapered/meshForShape fallback path", () => {
    const taperedCyl = meshShape("cyl-tapered", straddlingCylinderSoup(10.000049, 2e-6), { taperTopScale: 0.85 });
    expect(printCheckOpenMeshes([taperedCyl])).toEqual([]);
  });

  it("still reports real holes and narrow gaps wider than 1e-4 mm", () => {
    const cylWithHole = straddlingCylinderSoup(10, 0).slice(0, -18); // remove 2 triangles
    const open = printCheckOpenMeshes([meshShape("hole", cylWithHole)]);
    expect(open).toHaveLength(1);
    expect(open[0].openEdges).toBeGreaterThan(0);

    // A narrow seam gap of 2e-4 mm (> 1e-4 mm grid tolerance) must still be reported as open.
    const narrowGap = printCheckOpenMeshes([meshShape("narrow-gap", straddlingCylinderSoup(10, 2e-4))]);
    expect(narrowGap).toHaveLength(1);
    expect(narrowGap[0].openEdges).toBeGreaterThan(0);
  });

  it("still reports a mesh that has both straddling seam corners and a real hole", () => {
    const soup = straddlingCylinderSoup(10.000049, 2e-6);
    // Drop one side-wall triangle away from the seam (middle of cylinder) to create a real 3-edge hole.
    const midTri = Math.floor(soup.length / 18) * 9;
    const withHole = [...soup.slice(0, midTri), ...soup.slice(midTri + 9)];
    const found = printCheckOpenMeshes([meshShape("straddle-plus-hole", withHole)]);
    expect(found).toHaveLength(1);
    expect(found[0].openEdges).toBe(3);
    expect(found[0].nonManifoldEdges).toBe(0);
  });

  it("never hides shared (non-manifold) edges when joining straddling corners", () => {
    const soup = straddlingCylinderSoup(10.000049, 2e-6);
    // Attach a non-manifold fin along an existing side edge of the straddling cylinder.
    const fin = [soup[0], soup[1], soup[2], soup[3], soup[4], soup[5], 15, 10, 0];
    const withFin = printCheckOpenMeshes([meshShape("straddle-plus-fin", [...soup, ...fin])]);
    expect(withFin).toHaveLength(1);
    expect(withFin[0].nonManifoldEdges).toBeGreaterThanOrEqual(1);

    // A tiny sliver fin (< 1e-4 mm tall) attached to a closed cylinder edge creates a non-manifold edge;
    // the second look must never collapse it away and hide the non-manifold edge.
    const clean = straddlingCylinderSoup(10, 0);
    // Place the fin tip 6e-5 mm away across the grid line from clean[0..2] so pass 1 keeps the fin and sees nonManifoldEdges = 1.
    const sliverFin = [clean[0], clean[1], clean[2], clean[3], clean[4], clean[5], clean[0] + 6e-5, clean[1] + 6e-5, clean[2] + 6e-5];
    const withSliverFin = printCheckOpenMeshes([meshShape("sliver-fin", [...clean, ...sliverFin])]);
    expect(withSliverFin).toHaveLength(1);
    expect(withSliverFin[0].nonManifoldEdges).toBeGreaterThanOrEqual(1);
  });
});
