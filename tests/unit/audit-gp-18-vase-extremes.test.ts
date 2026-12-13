import { describe, expect, it } from "vitest";
import { buildVase, vaseShape } from "@/lib/vase/vase-geometry.mjs";
import { buildParts } from "@/lib/vase/vase-parts.mjs";

/** Signed volume of a closed triangle mesh (positive = outward normals). */
function meshVolume(vertices: ArrayLike<number>, indices: ArrayLike<number>): number {
  let vol = 0;
  for (let i = 0; i < indices.length; i += 3) {
    const i0 = indices[i] * 3, i1 = indices[i + 1] * 3, i2 = indices[i + 2] * 3;
    const ax = vertices[i0], ay = vertices[i0 + 1], az = vertices[i0 + 2];
    const bx = vertices[i1], by = vertices[i1 + 1], bz = vertices[i1 + 2];
    const cx = vertices[i2], cy = vertices[i2 + 1], cz = vertices[i2 + 2];
    vol += (ax * (by * cz - bz * cy) + ay * (bz * cx - bx * cz) + az * (bx * cy - by * cx)) / 6;
  }
  return vol;
}

/** Counts boundary (count === 1) and non-manifold (count > 2) edges on an indexed mesh. */
function edgeCounts(indices: ArrayLike<number>, vertexCount: number) {
  const keys = new Float64Array(indices.length);
  let k = 0;
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i], b = indices[i + 1], c = indices[i + 2];
    keys[k++] = (a < b ? a : b) * vertexCount + (a < b ? b : a);
    keys[k++] = (b < c ? b : c) * vertexCount + (b < c ? c : b);
    keys[k++] = (c < a ? c : a) * vertexCount + (c < a ? a : c);
  }
  keys.sort();
  let boundary = 0;
  let nonManifold = 0;
  let i = 0;
  while (i < keys.length) {
    let j = i + 1;
    while (j < keys.length && keys[j] === keys[i]) j += 1;
    const n = j - i;
    if (n === 1) boundary += 1;
    else if (n > 2) nonManifold += 1;
    i = j;
  }
  return { boundary, nonManifold };
}

function expectValidMesh(mesh: { vertices: ArrayLike<number>; indices: ArrayLike<number>; triangleCount?: number }, label: string) {
  const { vertices, indices } = mesh;
  expect(indices.length, `${label}: non-empty`).toBeGreaterThan(0);
  let nonFinite = 0;
  for (let i = 0; i < vertices.length; i += 1) {
    if (!Number.isFinite(vertices[i])) nonFinite += 1;
  }
  expect(nonFinite, `${label}: finite vertices`).toBe(0);
  const vol = meshVolume(vertices, indices);
  expect(vol, `${label}: positive volume`).toBeGreaterThan(0);
  const edges = edgeCounts(indices, vertices.length / 3);
  expect(edges, `${label}: watertight`).toEqual({ boundary: 0, nonManifold: 0 });
}

describe("Audit gp-18: vase extremes", () => {
  it("caps Voronoi grid points to the per-quality budget on large fine vases", () => {
    // At entwurf (budget 200,000), 300 x 400 mm with voronoiGap 0.3 would otherwise allocate 2400 x 1200 = 2.88M quads.
    const mesh = buildVase({
      effect: "voronoi",
      quality: "entwurf",
      voronoiGap: 0.3,
      diameter: 300,
      height: 400,
    });
    expectValidMesh(mesh, "large-voronoi-entwurf");
    // Unbudgeted 2.88M quads produces ~10M triangles; budgeted entwurf stays well below 1.5M triangles.
    expect(mesh.triangleCount).toBeLessThan(1_500_000);
  });

  it("keeps inner wall inside outer wall and omits screw thread on narrow 10 mm necks", () => {
    const cases = [
      {
        label: "10mm-schale-screw",
        params: { body: "hohl", diameter: 10, height: 60, profile: "schale", lidMode: "schraube", threadPitch: 5, quality: "entwurf" },
        expectThreadNote: true,
      },
      {
        label: "10mm-gezeichnet-narrow",
        params: { body: "hohl", diameter: 10, height: 60, profile: "gezeichnet", profilePoints: [[0, 1], [0.5, 0.05], [1, 0.1]], quality: "entwurf" },
        expectThreadNote: false,
      },
      {
        label: "10mm-gezeichnet-screw",
        params: { body: "hohl", diameter: 10, height: 60, profile: "gezeichnet", profilePoints: [[0, 1], [0.5, 0.2], [1, 0.2]], lidMode: "schraube", threadPitch: 5, quality: "entwurf" },
        expectThreadNote: true,
      },
    ];
    for (const c of cases) {
      const sh = vaseShape(c.params);
      for (let i = 0; i <= 40; i += 1) {
        const z = (sh.H * i) / 40;
        for (let k = 0; k < 16; k += 1) {
          const th = (2 * Math.PI * k) / 16;
          const outer = sh.outerAt(th, z);
          const inner = sh.innerAt(th, z);
          expect(inner, `${c.label} z=${z}`).toBeGreaterThan(0);
          const minGap = outer > 0.45 ? 0.4 - 1e-6 : outer * 0.5 - 1e-6;
          expect(outer - inner, `${c.label} z=${z}`).toBeGreaterThanOrEqual(minGap);
        }
      }
      const mesh = buildVase(c.params);
      expectValidMesh(mesh, c.label);
      if (c.expectThreadNote) {
        expect(mesh.notes.some((n: string) => n.includes("Gewinde"))).toBe(true);
        const { parts, notes } = buildParts(c.params);
        expect(parts.find((p: { id: string }) => p.id === "deckel")).toBeUndefined();
        expect(notes.some((n: string) => n.includes("Gewinde"))).toBe(true);
      }
    }
  });

  it("keeps solid vase-mode slits inside narrow necks without folding back", () => {
    const cases = [
      { label: "schale-rippen", params: { body: "voll", reinforce: "rippen", reinforceCount: 6, reinforceDepth: 6, diameter: 10, height: 60, profile: "schale", quality: "entwurf" } },
      { label: "schale-doppelwand", params: { body: "voll", reinforce: "doppelwand", reinforceCount: 6, reinforceDepth: 6, diameter: 10, height: 60, profile: "schale", quality: "entwurf" } },
      { label: "gezeichnet-rippen", params: { body: "voll", reinforce: "rippen", reinforceCount: 6, reinforceDepth: 6, diameter: 10, height: 60, profile: "gezeichnet", profilePoints: [[0, 1], [0.5, 0.12], [1, 0.15]], quality: "entwurf" } },
      { label: "gezeichnet-doppelwand", params: { body: "voll", reinforce: "doppelwand", reinforceCount: 6, reinforceDepth: 6, diameter: 10, height: 60, profile: "gezeichnet", profilePoints: [[0, 1], [0.5, 0.12], [1, 0.15]], quality: "entwurf" } },
    ];
    for (const c of cases) {
      const mesh = buildVase(c.params);
      expectValidMesh(mesh, c.label);
    }
  });

  it("keeps docked saucer magnet boss above z = 0, omits inverted saucer ribs, and keeps wall-plate strips on their side of x = 0", () => {
    // 4a: docked saucer magnet boss when saucerHeight < magnetHeight + 1.8
    const docked = buildParts({ body: "hohl", diameter: 90, height: 100, saucerMode: "andock", saucerHold: "magnet", saucerHeight: 6, magnetHeight: 6, quality: "entwurf" });
    const dish = docked.parts.find((p: { id: string }) => p.id === "andockschale");
    expect(dish).toBeDefined();
    expectValidMesh(dish.mesh, "docked-saucer-magnet-extreme");
    for (let i = 2; i < dish.mesh.vertices.length; i += 3) {
      expect(dish.mesh.vertices[i]).toBeGreaterThanOrEqual(-1e-6);
    }

    // 4b: saucer ribs when rim < 1.43 mm — every connected component (shell) must have positive volume (no inverted boxes)
    const narrowSaucer = buildParts({ body: "hohl", diameter: 10, height: 60, profile: "gezeichnet", profilePoints: [[0, 0.2], [0.5, 1], [1, 0.8]], saucerMode: "schale", saucerRibs: "ja", quality: "entwurf" });
    const saucer = narrowSaucer.parts.find((p: { id: string }) => p.id === "untersetzer");
    expect(saucer).toBeDefined();
    expectValidMesh(saucer.mesh, "narrow-saucer-ribs");
    // Check per-shell signed volumes so no inverted rib box can hide inside the positive saucer body volume.
    const vCount = saucer.mesh.vertices.length / 3;
    const parent = Int32Array.from({ length: vCount }, (_, i) => i);
    const find = (x: number): number => (parent[x] === x ? x : (parent[x] = find(parent[x])));
    for (let i = 0; i < saucer.mesh.indices.length; i += 3) {
      const a = find(saucer.mesh.indices[i]);
      parent[find(saucer.mesh.indices[i + 1])] = a;
      parent[find(saucer.mesh.indices[i + 2])] = a;
    }
    const shellVols = new Map<number, number>();
    const v = saucer.mesh.vertices, idx = saucer.mesh.indices;
    for (let i = 0; i < idx.length; i += 3) {
      const root = find(idx[i]);
      const i0 = idx[i] * 3, i1 = idx[i + 1] * 3, i2 = idx[i + 2] * 3;
      const dv = (v[i0] * (v[i1 + 1] * v[i2 + 2] - v[i1 + 2] * v[i2 + 1])
        + v[i0 + 1] * (v[i1 + 2] * v[i2] - v[i1] * v[i2 + 2])
        + v[i0 + 2] * (v[i1] * v[i2 + 1] - v[i1 + 1] * v[i2])) / 6;
      shellVols.set(root, (shellVols.get(root) ?? 0) + dv);
    }
    for (const vol of shellVols.values()) {
      expect(vol).toBeGreaterThan(0);
    }

    // 4c: wall-plate strips when innerAt - fitClearance < 1.6 (both clamped and omitted regimes)
    for (const [label, params] of [
      ["wall-plate-omit-strips", { body: "hohl", diameter: 10, height: 60, profile: "schale", lamp: "wand", quality: "entwurf" }],
      ["wall-plate-clamp-strips", { body: "hohl", diameter: 10, height: 60, profile: "zylinder", wall: 3.5, lamp: "wand", quality: "entwurf" }],
    ] as const) {
      const wpRes = buildParts(params);
      const wp = wpRes.parts.find((p: { id: string }) => p.id === "wandplatte");
      expect(wp, label).toBeDefined();
      expectValidMesh(wp.mesh, label);
      // Every vertex above the plate (z > 2.4) belongs to an alignment strip and must stay strictly away from x = 0.
      for (let i = 0; i < wp.mesh.vertices.length; i += 3) {
        if (wp.mesh.vertices[i + 2] > 2.4 + 1e-6) {
          expect(Math.abs(wp.mesh.vertices[i]), `${label}: strip crosses x=0`).toBeGreaterThanOrEqual(0.2 - 1e-6);
        }
      }
    }
  });
});
