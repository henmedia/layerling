import { describe, expect, it } from "vitest";
import { exactOfferFits } from "@/lib/exactOfferCheck";
import { closeSmallMeshHoles } from "@/lib/meshHoleFill";
import { segmentMesh, weldMesh } from "@/lib/meshSurfaceSegments";
import type { MeshData } from "@/lib/editorMeshCore";

function makeStraddlingCylinder(radius: number, seamEps: number, dropOneCapTri = false): number[] {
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
    if (!(dropOneCapTri && i === 5)) pushTri([0, height, 0], t1, t0);
  }
  return soup;
}

function soupToMeshData(soup: number[]): MeshData {
  const vertices: [number, number, number][] = [];
  const faces: [number, number, number][] = [];
  for (let i = 0; i + 8 < soup.length; i += 9) {
    const b = vertices.length;
    vertices.push(
      [soup[i], soup[i + 1], soup[i + 2]],
      [soup[i + 3], soup[i + 4], soup[i + 5]],
      [soup[i + 6], soup[i + 7], soup[i + 8]],
    );
    faces.push([b, b + 1, b + 2]);
  }
  return { name: "cyl", vertices, faces };
}

describe("Audit gp44-08: grid-straddling UV seam welding in Make exact and hole fill", () => {
  it("welds 2 nm UV seams straddling the 1e-4 mm grid boundary in weldMesh and exactOfferFits", () => {
    // 10.000049 and 10.000051 lie 2e-6 mm apart on opposite sides of the 10.00005 rounding line.
    const soup = makeStraddlingCylinder(10.000049, 2e-6);
    const welded = weldMesh(soup);
    const seg = segmentMesh(welded);
    expect(seg).not.toBeNull();
    expect(seg!.regions.some((r) => r.surface.kind === "cylinder")).toBe(true);
    expect(exactOfferFits(soup)).toBe(true);
  });

  it("closes real holes on a mesh whose UV seam straddles the 1e-5 mm grid boundary", () => {
    // 10.000004 and 10.000006 lie 2e-6 mm apart on opposite sides of the 10.000005 rounding line.
    const soup = makeStraddlingCylinder(10.000004, 2e-6, true);
    const repaired = closeSmallMeshHoles(soupToMeshData(soup));
    expect(repaired.closed).toBe(1);
    expect(repaired.open).toBe(0);
  });

  it("leaves already-closed curved meshes unchanged", () => {
    const clean = makeStraddlingCylinder(10, 0);
    const welded = weldMesh(clean);
    expect(welded.triangles.length).toBe(96);
    expect(exactOfferFits(clean)).toBe(true);
  });
});
