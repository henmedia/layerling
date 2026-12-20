import { describe, expect, it } from "vitest";
import { nearestSite, surfaceSites } from "@/lib/surfaceTextureSites";

function buildCylinder(radialSegs = 24, heightSegs = 12, radius = 20, height = 40) {
  const verts: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i <= heightSegs; i++) {
    const z = (i / heightSegs) * height;
    for (let s = 0; s < radialSegs; s++) {
      const a = (s / radialSegs) * Math.PI * 2;
      verts.push(radius * Math.cos(a), radius * Math.sin(a), z);
    }
  }
  for (let i = 0; i < heightSegs; i++) {
    for (let s = 0; s < radialSegs; s++) {
      const s1 = (s + 1) % radialSegs;
      const a = i * radialSegs + s;
      const b = i * radialSegs + s1;
      const c = (i + 1) * radialSegs + s1;
      const d = (i + 1) * radialSegs + s;
      indices.push(a, b, c, a, c, d);
    }
  }
  return { vertices: new Float64Array(verts), indices: new Uint32Array(indices) };
}

describe("Audit gp18-08: surfaceSites typed buffers and relaxation hint", () => {
  it("produces deterministic sites, normals, grid, and neighbour lists with and without relaxation", () => {
    const mesh = buildCylinder();
    for (const relax of [0, 12]) {
      const a = surfaceSites(mesh, { area: 64, seed: 7, relax, reach: 8, neighbours: 24, maxSites: 500 });
      const b = surfaceSites(mesh, { area: 64, seed: 7, relax, reach: 8, neighbours: 24, maxSites: 500 });
      expect(a.count).toBeGreaterThan(20);
      expect(b.count).toBe(a.count);
      expect(Array.from(b.points)).toEqual(Array.from(a.points));
      expect(Array.from(b.normals)).toEqual(Array.from(a.normals));
      expect(Array.from(b.start)).toEqual(Array.from(a.start));
      expect(Array.from(b.items)).toEqual(Array.from(a.items));
      expect(Array.from(b.nearStart)).toEqual(Array.from(a.nearStart));
      expect(Array.from(b.nearList)).toEqual(Array.from(a.nearList));
      // Every site finds itself as nearest when queried at its own point and normal.
      for (let s = 0; s < a.count; s++) {
        const hit = nearestSite(a, a.points[s * 3], a.points[s * 3 + 1], a.points[s * 3 + 2], a.normals[s * 3], a.normals[s * 3 + 1], a.normals[s * 3 + 2], a.size * 2);
        expect(hit).toBe(s);
      }
    }
  });
});
