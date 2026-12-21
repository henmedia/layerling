import { describe, expect, it } from "vitest";
import { buildParts } from "@/lib/vase/vase-parts.mjs";
import { signedArea2, triangulate } from "@/lib/vase/mesh-tools.mjs";

function openEdges(vertices: ArrayLike<number>, indices: ArrayLike<number>) {
  const edges = new Map<string, number>();
  for (let t = 0; t < indices.length; t += 3) {
    for (let k = 0; k < 3; k += 1) {
      const edge = `${indices[t + k]}>${indices[t + ((k + 1) % 3)]}`;
      edges.set(edge, (edges.get(edge) ?? 0) + 1);
    }
  }
  let bad = 0;
  for (const [edge, count] of edges) {
    const [a, b] = edge.split(">");
    if (count !== 1 || edges.get(`${b}>${a}`) !== 1) bad += 1;
  }
  return bad;
}

function volume(vertices: ArrayLike<number>, indices: ArrayLike<number>) {
  let sum = 0;
  for (let t = 0; t < indices.length; t += 3) {
    const a = indices[t] * 3, b = indices[t + 1] * 3, c = indices[t + 2] * 3;
    sum += (vertices[a] * (vertices[b + 1] * vertices[c + 2] - vertices[b + 2] * vertices[c + 1])
      - vertices[a + 1] * (vertices[b] * vertices[c + 2] - vertices[b + 2] * vertices[c])
      + vertices[a + 2] * (vertices[b] * vertices[c + 1] - vertices[b + 1] * vertices[c])) / 6;
  }
  return sum;
}

describe("Audit gp19-43: earClip collinearity jitter fallback for flat-backed wall rails", () => {
  it("builds wandschiene and wandhalter on flat-backed pots that hit 1-ULP surfaceY jitter", () => {
    const cases = [
      { profile: "schirmKuppel", diameter: 60, height: 120, wall: 2 },
      { profile: "schirmKuppel", diameter: 50, height: 100, wall: 2 },
      { profile: "bauchig", diameter: 46, height: 60, wall: 2 },
    ];
    for (const c of cases) {
      const res = buildParts({ body: "hohl", wallMount: "schiene", quality: "entwurf", ...c });
      const rail = res.parts.find((pt) => pt.id === "wandschiene");
      const holder = res.parts.find((pt) => pt.id === "wandhalter");
      expect(rail, `${c.profile} ${c.diameter} rail`).toBeTruthy();
      expect(holder, `${c.profile} ${c.diameter} holder`).toBeTruthy();
      expect(res.notes.some((n) => n.includes("ließ sich nicht bauen"))).toBe(false);
      expect(openEdges(rail!.mesh.vertices, rail!.mesh.indices)).toBe(0);
      expect(volume(rail!.mesh.vertices, rail!.mesh.indices)).toBeGreaterThan(0);
      expect(openEdges(holder!.mesh.vertices, holder!.mesh.indices)).toBe(0);
      expect(volume(holder!.mesh.vertices, holder!.mesh.indices)).toBeGreaterThan(0);
    }
  });

  it("triangulates a flat-edge polygon with 1-ULP jitter and keeps all triangles CCW positive area", () => {
    const flat = 22.4;
    const poly: [number, number][] = [
      [7, flat + 3.5e-15],
      [7, flat + 3],
      [10, flat + 6],
      [-10, flat + 6],
      [-7, flat + 3],
      [-7, flat + 3.5e-15],
      [-5.25, flat],
      [-3.5, flat],
      [-1.75, flat],
      [0, flat],
      [1.75, flat],
      [3.5, flat],
      [5.25, flat],
    ];
    const res = triangulate(poly, []);
    expect(res.complete).toBe(true);
    expect(res.triangles.length).toBe(poly.length - 2);
    let area2 = 0;
    for (const [a, b, c] of res.triangles) {
      const pa = res.points[a], pb = res.points[b], pc = res.points[c];
      const tri2 = (pb[0] - pa[0]) * (pc[1] - pa[1]) - (pb[1] - pa[1]) * (pc[0] - pa[0]);
      expect(tri2).toBeGreaterThan(0);
      area2 += tri2;
    }
    expect(area2).toBeCloseTo(signedArea2(poly), 6);
  });

  it("still refuses a self-intersecting bowtie polygon", () => {
    const bowtie: [number, number][] = [
      [0, 0],
      [10, 10],
      [10, 0],
      [0, 10],
    ];
    expect(triangulate(bowtie, []).complete).toBe(false);
  });
});
