import { describe, expect, it } from "vitest";
import { buildVase } from "@/lib/vase/vase-geometry.mjs";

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

describe("Audit gp19-43: twisted non-circular wall lamps retry halveMesh with full inner rows", () => {
  it("builds short heavily twisted wavy and drawn wall shades watertight with flat back at y <= 0", () => {
    const cases = [
      {
        name: "trial14-fass-welle-twist",
        params: {
          quality: "entwurf",
          body: "hohl",
          profile: "fass",
          diameter: 237,
          height: 41,
          wall: 8.4,
          bottom: 4.8,
          section: "welle",
          sectionWaves: 9,
          sectionWaveAmp: 0.22,
          sectionWaveStyle: "weich",
          twist: -313,
          baseEdge: "rund",
          baseEdgeSize: 0.9,
          lamp: "wand",
        },
      },
      {
        name: "trial42-trommel-gezeichnet-twist",
        params: {
          quality: "entwurf",
          body: "hohl",
          profile: "schirmTrommel",
          diameter: 158,
          height: 31,
          wall: 3,
          bottom: 0,
          section: "gezeichnet",
          twist: 226,
          effect: "rauschen",
          baseEdge: "rund",
          baseEdgeSize: 9.1,
          lamp: "wand",
        },
      },
    ];
    for (const c of cases) {
      const mesh = buildVase(c.params);
      expect(openEdges(mesh.vertices, mesh.indices), c.name).toBe(0);
      expect(volume(mesh.vertices, mesh.indices), `${c.name} vol`).toBeGreaterThan(0);
      let maxY = -Infinity;
      for (let i = 1; i < mesh.vertices.length; i += 3) maxY = Math.max(maxY, mesh.vertices[i]);
      expect(maxY, `${c.name} flat back`).toBeLessThanOrEqual(1e-7);
    }
  });
});
