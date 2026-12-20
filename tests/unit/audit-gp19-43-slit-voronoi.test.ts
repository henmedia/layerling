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

describe("Audit gp19-43: slitBody clamps slit tip depth against wall chords", () => {
  it("builds double-wall and ribbed spiral vases with deep Voronoi joints", () => {
    for (const voronoiDepth of [5, 6, 8, 10]) {
      const mesh = buildVase({
        body: "voll",
        reinforce: "doppelwand",
        reinforceCount: 12,
        reinforceDepth: 6,
        effect: "voronoi",
        voronoiDepth,
        diameter: 90,
        height: 120,
        quality: "entwurf",
      });
      expect(openEdges(mesh.vertices, mesh.indices), `doppelwand voronoiDepth=${voronoiDepth}`).toBe(0);
      expect(volume(mesh.vertices, mesh.indices), `doppelwand voronoiDepth=${voronoiDepth} vol`).toBeGreaterThan(0);
    }

    const ribbed = buildVase({
      body: "voll",
      reinforce: "rippen",
      reinforceCount: 12,
      reinforceDepth: 2,
      effect: "voronoi",
      voronoiDepth: 8,
      diameter: 90,
      height: 120,
      quality: "entwurf",
    });
    expect(openEdges(ribbed.vertices, ribbed.indices), "rippen voronoiDepth=8").toBe(0);
    expect(volume(ribbed.vertices, ribbed.indices), "rippen voronoiDepth=8 vol").toBeGreaterThan(0);
  });

  it("keeps standard double-wall and ribbed spiral vases watertight and leaves rippen untouched in vaseV2", () => {
    for (const reinforce of ["rippen", "doppelwand"] as const) {
      const mesh = buildVase({
        body: "voll",
        reinforce,
        reinforceCount: 12,
        reinforceDepth: 5,
        diameter: 90,
        height: 120,
        quality: "entwurf",
        vaseV2: true,
      });
      expect(openEdges(mesh.vertices, mesh.indices), reinforce).toBe(0);
      expect(volume(mesh.vertices, mesh.indices), `${reinforce} vol`).toBeGreaterThan(0);
    }

    // rippen is never clamped even with vaseV2: true (byte-identical to legacy).
    const rippenCfg = {
      profile: "schirmGlocke",
      diameter: 137,
      height: 110,
      quality: "entwurf",
      section: "welle",
      sectionWaveStyle: "lamellen",
      sectionWaves: 16,
      sectionWaveAmp: 0.25,
      body: "voll",
      reinforce: "rippen",
      reinforceDepth: 2,
      reinforceCount: 29,
    };
    const rippenOld = buildVase(rippenCfg, { positions: false });
    const rippenV2 = buildVase({ ...rippenCfg, vaseV2: true }, { positions: false });
    expect(rippenV2.vertices).toEqual(rippenOld.vertices);
    expect(rippenV2.indices).toEqual(rippenOld.indices);
  });
});
