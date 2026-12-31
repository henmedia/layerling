import { describe, expect, it } from "vitest";
import { exactOfferFits } from "@/lib/exactOfferCheck";
import { segmentMesh, weldMesh } from "@/lib/meshSurfaceSegments";

function makeStraddlingCylinder(radius: number, seamEps: number): number[] {
  const segs = 24;
  const height = 20;
  const soup: number[] = [];
  const pushTri = (a: number[], b: number[], c: number[]) => soup.push(...a, ...b, ...c);
  const ringPt = (i: number, y: number, isEnd: boolean) => {
    if (isEnd && i === segs) return [radius + seamEps, y, seamEps];
    const ang = (i / segs) * Math.PI * 2;
    return [Math.cos(ang) * radius, y, Math.sin(ang) * radius];
  };
  for (let i = 0; i < segs; i += 1) {
    const end = i === segs - 1;
    const b0 = ringPt(i, 0, false);
    const b1 = ringPt(i + 1, 0, end);
    const t0 = ringPt(i, height, false);
    const t1 = ringPt(i + 1, height, end);
    pushTri(b0, t0, t1);
    pushTri(b0, t1, b1);
    pushTri([0, 0, 0], b0, b1);
    pushTri([0, height, 0], t1, t0);
  }
  return soup;
}

function makeStraddlingSphere(radius: number, seamEps: number, poleEps: number): number[] {
  const wSegs = 24;
  const hSegs = 16;
  const soup: number[] = [];
  const pushTri = (a: number[], b: number[], c: number[]) => soup.push(...a, ...b, ...c);
  const pt = (u: number, v: number) => {
    const phi = (u / wSegs) * Math.PI * 2;
    const theta = (v / hSegs) * Math.PI;
    let x = radius * Math.sin(theta) * Math.cos(phi);
    const y = radius * Math.cos(theta);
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
      const p00 = pt(u, v);
      const p10 = pt(u + 1, v);
      const p01 = pt(u, v + 1);
      const p11 = pt(u + 1, v + 1);
      if (v > 0) pushTri(p00, p10, p11);
      if (v < hSegs - 1) pushTri(p00, p11, p01);
    }
  }
  return soup;
}

describe("Audit gp44-08: grid-straddling UV seam welding in Make exact", () => {
  it("welds 2 nm UV seams straddling the 1e-4 mm grid boundary in weldMesh and exactOfferFits", () => {
    // 10.000049 and 10.000051 lie 2e-6 mm apart on opposite sides of the 10.00005 rounding line.
    const soup = makeStraddlingCylinder(10.000049, 2e-6);
    const welded = weldMesh(soup, undefined, true);
    const seg = segmentMesh(welded);
    expect(seg).not.toBeNull();
    expect(seg!.regions.some((r) => r.surface.kind === "cylinder")).toBe(true);
    expect(exactOfferFits(soup)).toBe(true);
  });

  it("welds curved spheres with 2e-5 mm seam and pole jitter across grid boundaries", () => {
    const soup = makeStraddlingSphere(15, 2e-5, 2e-5);
    const welded = weldMesh(soup, undefined, true);
    const seg = segmentMesh(welded);
    expect(seg).not.toBeNull();
    expect(seg!.regions.some((r) => r.surface.kind === "sphere")).toBe(true);
    expect(exactOfferFits(soup)).toBe(true);
  });

  it("leaves already-closed curved meshes unchanged", () => {
    const clean = makeStraddlingCylinder(10, 0);
    const welded = weldMesh(clean, undefined, true);
    expect(welded.triangles.length).toBe(96);
    expect(exactOfferFits(clean)).toBe(true);
  });

  it("leaves the seam open without being asked: the edge tool keeps the edge numbers of 1.218.0", () => {
    expect(segmentMesh(weldMesh(makeStraddlingCylinder(10.000049, 2e-6)))).toBeNull();
  });
});
