import { describe, expect, it } from "vitest";
import { applySurfaceTexture, surfaceTexturePositions, type SurfaceTextureResult } from "@/lib/surfaceTexture";
import { crackFillBody } from "@/lib/surfaceTextureCracks";
import { surfaceMeshReport } from "@/lib/surfaceTextureMesh";
import { analyzeTriangleSoup } from "@/lib/svgImport";

type Vec3 = [number, number, number];

function cylinder(radius: number, height: number, segments = 48, rings = 6): number[] {
  const out: number[] = [];
  const tri = (a: Vec3, b: Vec3, c: Vec3) => out.push(...a, ...b, ...c);
  const at = (k: number, y: number): Vec3 => {
    const a = (2 * Math.PI * k) / segments;
    return [radius * Math.cos(a), y, radius * Math.sin(a)];
  };
  for (let k = 0; k < segments; k += 1) {
    for (let j = 0; j < rings - 1; j += 1) {
      const y0 = (height * j) / (rings - 1), y1 = (height * (j + 1)) / (rings - 1);
      tri(at(k, y0), at(k, y1), at(k + 1, y1));
      tri(at(k, y0), at(k + 1, y1), at(k + 1, y0));
    }
    tri([0, height, 0], at(k + 1, height), at(k, height));
    tri([0, 0, 0], at(k, 0), at(k + 1, 0));
  }
  return out;
}

function boxMesh(w: number, h: number, d: number): number[] {
  const [x0, x1, y0, y1, z0, z1] = [-w / 2, w / 2, 0, h, -d / 2, d / 2];
  const p: Vec3[] = [
    [x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0],
    [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1],
  ];
  const faces = [
    [0, 2, 1], [0, 3, 2], [4, 5, 6], [4, 6, 7],
    [0, 1, 5], [0, 5, 4], [2, 3, 7], [2, 7, 6],
    [0, 4, 7], [0, 7, 3], [1, 2, 6], [1, 6, 5],
  ];
  return faces.flatMap((f) => f.flatMap((i) => p[i]));
}

function signedVolume(positions: ArrayLike<number>) {
  let volume = 0;
  for (let i = 0; i < positions.length; i += 9) {
    const [ax, ay, az, bx, by, bz, cx, cy, cz] = Array.from({ length: 9 }, (_, k) => positions[i + k]);
    volume += (ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx)) / 6;
  }
  return volume;
}

function expectClosedManifold(body: Pick<SurfaceTextureResult, "vertices" | "indices">) {
  expect(surfaceMeshReport(body.indices, body.vertices.length / 3)).toMatchObject({ openEdges: 0, nonManifoldEdges: 0 });
  const positions = surfaceTexturePositions(body);
  const analysis = analyzeTriangleSoup(positions);
  expect(analysis.boundaryEdges).toBe(0);
  expect(analysis.nonManifoldEdges).toBe(0);
  expect(signedVolume(positions)).toBeGreaterThan(0);
}

describe("audit gp38-12: crack gold fill stays closed and 2-manifold when crackRecess is 0", () => {
  it("minimal shrunk case: two notched patches sharing a zero-depth border edge stay closed and 2-manifold", () => {
    // Two interior notched vertices (2, 3) surrounded by a zero-depth border ring (0, 1, 4, 5), sharing edge (0, 1).
    const out = [
      0, 0, 0,
      2, 0, 0,
      1, 1, -1,
      1, -1, -1,
      1, 2, 0,
      1, -2, 0,
    ];
    const indices = [
      0, 1, 2,
      1, 4, 2,
      4, 0, 2,
      1, 0, 3,
      0, 5, 3,
      5, 1, 3,
    ];
    const g = [0, 0, 1, 1, 0, 0];
    const dir = [
      0, 0, 1,
      0, 0, 1,
      0, 0, 1,
      0, 0, 1,
      0, 0, 1,
      0, 0, 1,
    ];
    const fill = crackFillBody(out, indices, g, dir, 0);
    expect(fill.indices.length).toBeGreaterThan(0);
    expectClosedManifold(fill);
  });

  it("produces closed, manifold gold fill with crackRecess 0 across cylinder and box", () => {
    for (const [label, mesh, extra] of [
      ["cylinder crack", cylinder(25, 60), { crackStyle: "crack" as const, crackStart: "top" as const, crackSeed: 1 }],
      ["cylinder lightning", cylinder(25, 60), { crackStyle: "lightning" as const, crackStart: "anywhere" as const, crackSeed: 3444 }],
      ["box lightning", boxMesh(40, 50, 35), { crackStyle: "lightning" as const, crackStart: "top" as const, crackSeed: 7162, profile: "pointed" as const }],
    ]) {
      const result = applySurfaceTexture(
        mesh,
        { pattern: "cracks", detail: "coarse", direction: "inward", crackGold: true, crackRecess: 0, depth: 1.0, crackCount: 4, crackLength: 60, crackWidth: 1.5, ...extra },
        { maxTriangles: 40_000 },
      );
      expect(result.fill, label).not.toBeNull();
      expectClosedManifold(result.fill!);
    }
  });

  it("keeps ordinary positive crackRecess closed and unchanged", () => {
    const result = applySurfaceTexture(
      cylinder(25, 60),
      { pattern: "cracks", detail: "coarse", direction: "inward", crackGold: true, crackRecess: 0.2, depth: 0.8, crackCount: 4, crackLength: 70, crackWidth: 1.5, crackSeed: 1 },
      { maxTriangles: 40_000 },
    );
    expect(result.fill).not.toBeNull();
    expectClosedManifold(result.fill!);
  });
});
