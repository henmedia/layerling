import { describe, expect, it } from "vitest";
import { buildVase, floorLayout } from "@/lib/vase/vase-geometry.mjs";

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

describe("Audit gp19-43: spokeWindows dense sampling and containment on wavy lamp shades", () => {
  it("builds hanging and standing spoked shades across wave styles without crashing", () => {
    const styles = ["weich", "spitz", "bogen", "lamellen"] as const;
    for (const sectionWaveStyle of styles) {
      for (const lampSpokes of [2, 3, 4, 6]) {
        const params = {
          body: "hohl",
          lamp: "haengend",
          lampSocket: "e14",
          lampSpokes,
          lampRing: 5,
          lampSpokeWidth: 5,
          section: "welle",
          sectionWaves: 16,
          sectionWaveAmp: 0.35,
          sectionWaveStyle,
          diameter: 180,
          height: 160,
          quality: "entwurf",
        };
        const mesh = buildVase(params);
        expect(openEdges(mesh.vertices, mesh.indices), `${sectionWaveStyle} spokes=${lampSpokes}`).toBe(0);
        expect(volume(mesh.vertices, mesh.indices), `${sectionWaveStyle} spokes=${lampSpokes} vol`).toBeGreaterThan(0);
      }
    }

    // Soft wave with 3 spokes keeps its 3 spoke windows rather than collapsing to a closed plate.
    const softLayout = floorLayout({
      body: "hohl",
      lamp: "haengend",
      lampSocket: "e14",
      lampSpokes: 3,
      lampRing: 5,
      lampSpokeWidth: 5,
      section: "welle",
      sectionWaves: 16,
      sectionWaveAmp: 0.35,
      sectionWaveStyle: "weich",
      diameter: 180,
      height: 160,
      quality: "entwurf",
      vaseV2: true,
    });
    expect(softLayout.drains.length).toBe(4); // 1 socket hole + 3 windows

    // Bogen wave lantern shade keeps its 3 spoke windows in vaseV2.
    const lanternLayout = floorLayout({
      profile: "schirmLaterne",
      diameter: 208,
      height: 154,
      section: "welle",
      sectionWaveStyle: "bogen",
      sectionWaves: 8,
      sectionWaveAmp: 0.15,
      body: "hohl",
      lamp: "haengend",
      lampSocket: "e14",
      lampSpokes: 3,
      quality: "entwurf",
      vaseV2: true,
    });
    expect(lanternLayout.drains.length).toBe(4);

    const standing = buildVase({
      body: "hohl",
      lamp: "stehend",
      footHeight: 40,
      lampSocket: "e14",
      lampSpokes: 4,
      lampRing: 5,
      lampSpokeWidth: 5,
      section: "welle",
      sectionWaves: 24,
      sectionWaveAmp: 0.25,
      sectionWaveStyle: "spitz",
      diameter: 180,
      height: 160,
      quality: "entwurf",
      vaseV2: true,
    });
    expect(openEdges(standing.vertices, standing.indices), "standing spitz 24").toBe(0);
    expect(volume(standing.vertices, standing.indices), "standing spitz 24 vol").toBeGreaterThan(0);
  }, 30_000);
});
