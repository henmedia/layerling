import { describe, expect, it } from "vitest";
import { applySurfaceTexture, surfaceTexturePositions, type SurfaceTexturePattern } from "@/lib/surfaceTexture";
import { surfaceMeshReport } from "@/lib/surfaceTextureMesh";
import { analyzeTriangleSoup } from "@/lib/svgImport";

type Vec3 = [number, number, number];

/** Closed box on the plate (inside frame, y up), wound outward. */
function box(w: number, h: number, d: number): number[] {
  const p = (x: number, y: number, z: number): Vec3 => [(x - 0.5) * w, y * h, (z - 0.5) * d];
  const quads: Vec3[][] = [
    [p(0, 0, 1), p(1, 0, 1), p(1, 1, 1), p(0, 1, 1)],
    [p(1, 0, 0), p(0, 0, 0), p(0, 1, 0), p(1, 1, 0)],
    [p(1, 0, 1), p(1, 0, 0), p(1, 1, 0), p(1, 1, 1)],
    [p(0, 0, 0), p(0, 0, 1), p(0, 1, 1), p(0, 1, 0)],
    [p(0, 1, 1), p(1, 1, 1), p(1, 1, 0), p(0, 1, 0)],
    [p(0, 0, 0), p(1, 0, 0), p(1, 0, 1), p(0, 0, 1)],
  ];
  return quads.flatMap(([a, b, c, d]) => [...a, ...b, ...c, ...a, ...c, ...d]);
}

describe("audit gp5-22: surfaceTexture cornerCuts and weaveCuts", () => {
  it.each<SurfaceTexturePattern>(["siding", "rope", "topographic", "weave"])(
    "keeps a 5 mm box closed and manifold when %s stands out with depth >= half side (cornerCuts deduplication)",
    (pattern) => {
      const res = applySurfaceTexture(box(5, 5, 5), { pattern, spacing: 50, depth: 5, width: 1 }, { maxTriangles: 250_000 });
      expect(surfaceMeshReport(res.indices, res.vertices.length / 3)).toEqual({ shells: 1, openEdges: 0, nonManifoldEdges: 0 });
      const soup = analyzeTriangleSoup(surfaceTexturePositions(res));
      expect(soup.boundaryEdges).toBe(0);
      expect(soup.nonManifoldEdges).toBe(0);
      expect(soup.degenerateTriangles).toBe(0);
    },
  );

  it("keeps weave at smallest panel settings free of degenerate triangles", () => {
    const res = applySurfaceTexture(box(5, 5, 5), { pattern: "weave", spacing: 0.5, depth: 0.05, width: 0.1 }, { maxTriangles: 250_000 });
    expect(surfaceMeshReport(res.indices, res.vertices.length / 3)).toEqual({ shells: 1, openEdges: 0, nonManifoldEdges: 0 });
    const soup = analyzeTriangleSoup(surfaceTexturePositions(res));
    expect(soup.boundaryEdges).toBe(0);
    expect(soup.nonManifoldEdges).toBe(0);
    expect(soup.degenerateTriangles).toBe(0);
  }, 20_000);
});
