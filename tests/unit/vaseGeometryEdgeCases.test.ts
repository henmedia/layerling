import { describe, expect, it } from "vitest";
import { buildVase, floorLayout } from "@/lib/vase/vase-geometry.mjs";

function checkWatertightAndVolume(vertices: Float64Array, indices: Uint32Array) {
  const edges = new Map<string, number>();
  let volume = 0;
  let minZ = Infinity;
  for (let i = 0; i < vertices.length; i += 3) {
    if (vertices[i + 2] < minZ) minZ = vertices[i + 2];
  }
  const keyFor = (idx: number) =>
    `${vertices[idx * 3].toFixed(4)},${vertices[idx * 3 + 1].toFixed(4)},${vertices[idx * 3 + 2].toFixed(4)}`;
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i], b = indices[i + 1], c = indices[i + 2];
    const ax = vertices[a * 3], ay = vertices[a * 3 + 1], az = vertices[a * 3 + 2];
    const bx = vertices[b * 3], by = vertices[b * 3 + 1], bz = vertices[b * 3 + 2];
    const cx = vertices[c * 3], cy = vertices[c * 3 + 1], cz = vertices[c * 3 + 2];
    volume += (ax * (by * cz - bz * cy) + ay * (bz * cx - bx * cz) + az * (bx * cy - by * cx)) / 6;
    const pts = [keyFor(a), keyFor(b), keyFor(c)];
    for (let e = 0; e < 3; e += 1) {
      const p = pts[e], q = pts[(e + 1) % 3];
      const k = p < q ? `${p}|${q}` : `${q}|${p}`;
      edges.set(k, (edges.get(k) ?? 0) + 1);
    }
  }
  const nonManifold = [...edges.values()].filter((count) => count !== 2).length;
  return { nonManifold, volume, minZ };
}

describe("vase geometry edge cases", () => {
  it("keeps screw and snap lid zones above a floor thickened by plug-in legs on short vases", () => {
    for (const lidMode of ["schraube", "schnapp"] as const) {
      const params = {
        body: "hohl",
        height: 25,
        diameter: 80,
        bottom: 2,
        footHeight: 0,
        legMode: "stecken",
        legCount: 3,
        lidMode,
        lidDepth: 20,
        quality: "entwurf",
      };
      const layout = floorLayout(params);
      const actualFloorTop = layout.foot + layout.floor;
      expect(layout.floor).toBeGreaterThan(params.bottom);
      if (layout.shape.lid) {
        expect(layout.shape.lid.z0).toBeGreaterThanOrEqual(actualFloorTop + 1 - 1e-6);
      }
      const mesh = buildVase(params);
      const { nonManifold, volume, minZ } = checkWatertightAndVolume(mesh.vertices, mesh.indices);
      expect(nonManifold).toBe(0);
      expect(volume).toBeGreaterThan(0);
      expect(minZ).toBeGreaterThanOrEqual(-1e-4);
    }
  });

  it("raises slit floor zS above rubberFootDepth on solid vase-mode vases with rubber feet", () => {
    const params = {
      body: "voll",
      height: 60,
      diameter: 80,
      bottom: 1.2,
      reinforce: "rippen",
      rubberFeet: 4,
      rubberFootDepth: 3.5,
      quality: "entwurf",
    };
    const layout = floorLayout(params);
    expect(layout.reinforce).not.toBeNull();
    expect(layout.reinforce!.floor).toBeGreaterThan(params.rubberFootDepth);
    const mesh = buildVase(params);
    const { nonManifold, volume, minZ } = checkWatertightAndVolume(mesh.vertices, mesh.indices);
    expect(nonManifold).toBe(0);
    expect(volume).toBeGreaterThan(0);
    expect(minZ).toBeGreaterThanOrEqual(-1e-4);
  });

  it("caps baseEdge against Htop on short teapot-lid vases", () => {
    const params = {
      body: "hohl",
      height: 30,
      diameter: 80,
      bottom: 3,
      wall: 4,
      lidMode: "kanne",
      teapotShare: 0.5,
      baseEdge: "fase",
      baseEdgeSize: 25,
      quality: "entwurf",
    };
    const mesh = buildVase(params);
    const { nonManifold, volume, minZ } = checkWatertightAndVolume(mesh.vertices, mesh.indices);
    expect(nonManifold).toBe(0);
    expect(volume).toBeGreaterThan(0);
    expect(minZ).toBeGreaterThanOrEqual(-1e-4);
  });
});
