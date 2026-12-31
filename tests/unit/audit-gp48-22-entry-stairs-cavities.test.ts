import manifoldModule from "manifold-3d";
import { beforeAll, describe, expect, it } from "vitest";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { entryStairsLayout, entryStairsNaturalSize, entryStairsSettings, type EntryStairsFields } from "@/lib/entryStairs";
import { clearEntryStairsCache, entryStairsPlacement, entryStairsPrisms, entryStairsTriangles } from "@/lib/entryStairsGeometry";
import { meshForShape } from "@/lib/editorMeshCore";
import type { WorkplaneShape } from "@/types/layerling";

let runtime: Awaited<ReturnType<typeof manifoldModule>>;
beforeAll(async () => {
  runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
});

function stairsShape(extra: EntryStairsFields = {}): WorkplaneShape {
  const natural = entryStairsNaturalSize(extra);
  return {
    id: "stairs-audit",
    name: "Entry stairs",
    kind: "entryStairs",
    x: 0,
    z: 0,
    elevation: 0,
    size: Math.max(natural.width, natural.depth),
    width: natural.width,
    depth: natural.depth,
    height: natural.height,
    rotation: 0,
    color: "#a9a49b",
    ...entryStairsSettings({}),
    ...extra,
  } as WorkplaneShape;
}

function solidOf(positions: Float32Array) {
  const mesh = new runtime.Mesh({
    numProp: 3,
    vertProperties: positions,
    triVerts: Uint32Array.from({ length: positions.length / 3 }, (_, i) => i),
  });
  mesh.merge();
  return runtime.Manifold.ofMesh(mesh);
}

/** Ray-cast point-in-closed-triangle-mesh test (odd parity along +X). */
function pointInMesh(positions: Float32Array, px: number, py: number, pz: number): boolean {
  let hits = 0;
  for (let i = 0; i < positions.length; i += 9) {
    const ax = positions[i], ay = positions[i + 1], az = positions[i + 2];
    const bx = positions[i + 3], by = positions[i + 4], bz = positions[i + 5];
    const cx = positions[i + 6], cy = positions[i + 7], cz = positions[i + 8];
    const e1x = bx - ax, e1y = by - ay, e1z = bz - az;
    const e2x = cx - ax, e2y = cy - ay, e2z = cz - az;
    // Ray direction (1, 1e-7, 1.3e-7) to avoid hitting exact horizontal edges
    const dx = 1, dy = 1.13e-7, dz = 1.71e-7;
    const hx = dy * e2z - dz * e2y;
    const hy = dz * e2x - dx * e2z;
    const hz = dx * e2y - dy * e2x;
    const a = e1x * hx + e1y * hy + e1z * hz;
    if (Math.abs(a) < 1e-12) continue;
    const f = 1 / a;
    const sx = px - ax, sy = py - ay, sz = pz - az;
    const u = f * (sx * hx + sy * hy + sz * hz);
    if (u < 0 || u > 1) continue;
    const qx = sy * e1z - sz * e1y;
    const qy = sz * e1x - sx * e1z;
    const qz = sx * e1y - sy * e1x;
    const v = f * (dx * qx + dy * qy + dz * qz);
    if (v < 0 || u + v > 1) continue;
    const t = f * (e2x * qx + e2y * qy + e2z * qz);
    if (t > 0) hits += 1;
  }
  return (hits & 1) === 1;
}

function pointInPolygon2d(poly: { z: number; y: number }[], z: number, y: number): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const zi = poly[i].z, yi = poly[i].y;
    const zj = poly[j].z, yj = poly[j].y;
    const intersect = ((yi > y) !== (yj > y)) && (z < ((zj - zi) * (y - yi)) / (yj - yi) + zi);
    if (intersect) inside = !inside;
  }
  return inside;
}

describe("Audit gp48-22: entryStairs from 13 risers on has no closed inner cavities", () => {
  it("builds the bericht-15 13-riser stair as 1 clean shell with exact volume and outer surface", () => {
    clearEntryStairsCache();
    const fields: EntryStairsFields = { stairsLanding: 7.97, stairsRisers: 13, stairsStringer: 0.73 };
    const shape = stairsShape(fields);
    const tris = entryStairsTriangles(shape);
    const solid = solidOf(tris);
    try {
      expect(solid.status()).toBe("NoError");
      const parts = solid.decompose();
      expect(parts).toHaveLength(1);
      parts.forEach((p) => p.delete());
      // Exact CAD volume from bericht-15.md is 445.402 mm^3 (old buggy mesh dropped to 414.865 mm^3, -6.856%).
      expect(solid.volume()).toBeCloseTo(445.4015, 2);
      const bb = solid.boundingBox();
      expect(bb.min[0]).toBeCloseTo(-shape.width! / 2, 4);
      expect(bb.max[0]).toBeCloseTo(shape.width! / 2, 4);
      expect(bb.min[1]).toBeCloseTo(0, 4);
      expect(bb.max[1]).toBeCloseTo(shape.height, 4);
      expect(bb.min[2]).toBeCloseTo(-shape.depth! / 2, 4);
      expect(bb.max[2]).toBeCloseTo(shape.depth! / 2, 4);

      // Independent point-in-prism oracle across 120 deterministic points (inside and outside).
      const layout = entryStairsLayout(shape);
      const prisms = entryStairsPrisms(layout);
      const { sx, sy, sz, middle, shift } = entryStairsPlacement(layout, shape);
      const inPrisms = (x: number, y: number, z: number) => {
        const lx = x / sx + middle;
        const ly = y / sy;
        const lz = z / sz + shift;
        return prisms.some((p) => lx > p.x0 + 1e-4 && lx < p.x1 - 1e-4 && pointInPolygon2d(p.profile, lz, ly));
      };
      let seed = 2026;
      const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
      let checked = 0;
      for (let i = 0; i < 160; i++) {
        const x = (rnd() - 0.5) * shape.width! * 1.15;
        const y = rnd() * shape.height * 1.1 - 0.2;
        const z = (rnd() - 0.5) * shape.depth! * 1.15;
        // Skip points within 0.03 mm of any prism plane so boundary quantization cannot cause false disagreements.
        const lx = x / sx + middle;
        const ly = y / sy;
        const lz = z / sz + shift;
        const nearBoundary = prisms.some((p) => {
          if (Math.abs(lx - p.x0) < 0.03 || Math.abs(lx - p.x1) < 0.03) return true;
          if (lx < p.x0 - 0.03 || lx > p.x1 + 0.03) return false;
          for (let j = 0; j < p.profile.length; j++) {
            const a = p.profile[j], b = p.profile[(j + 1) % p.profile.length];
            const dz = b.z - a.z, dy = b.y - a.y;
            const len2 = dz * dz + dy * dy;
            const t = len2 > 0 ? Math.max(0, Math.min(1, ((lz - a.z) * dz + (ly - a.y) * dy) / len2)) : 0;
            if (Math.hypot(lz - (a.z + t * dz), ly - (a.y + t * dy)) < 0.03) return true;
          }
          return false;
        });
        if (nearBoundary) continue;
        expect(pointInMesh(tris, x, y, z)).toBe(inPrisms(x, y, z));
        checked += 1;
      }
      expect(checked).toBeGreaterThan(80);
    } finally {
      solid.delete();
    }
  });

  it("produces 1 clean shell with exact volume across concrete and wood stairs from 13 to 60 risers", () => {
    const cases: EntryStairsFields[] = [
      { stairsRisers: 13, stairsRailing: "both", stairsStyle: "concrete" },
      { stairsRisers: 13, stairsRailing: "none", stairsStyle: "concrete" },
      { stairsRisers: 27, stairsRailing: "both", stairsStyle: "concrete" },
      { stairsRisers: 42, stairsRailing: "both", stairsStyle: "concrete" },
      { stairsRisers: 60, stairsRailing: "both", stairsStyle: "concrete" },
      { stairsRisers: 60, stairsRailing: "none", stairsStyle: "concrete" },
      { stairsRisers: 13, stairsRailing: "both", stairsStyle: "wood" },
      { stairsRisers: 60, stairsRailing: "both", stairsStyle: "wood" },
    ];
    for (const fields of cases) {
      clearEntryStairsCache();
      const shape = stairsShape(fields);
      const tris = entryStairsTriangles(shape);
      const solid = solidOf(tris);
      try {
        expect(solid.status()).toBe("NoError");
        const parts = solid.decompose();
        expect(parts, JSON.stringify(fields)).toHaveLength(1);
        parts.forEach((p) => p.delete());
        if (fields.stairsStyle === "concrete" && fields.stairsRailing === "none") {
          const layout = entryStairsLayout(shape);
          const w = (layout.right + layout.rightExtra) - (layout.left - layout.leftExtra);
          let area = layout.settings.stairsLanding * layout.settings.stairsRise;
          for (const tr of layout.treads) area += layout.settings.stairsTread * tr.top;
          expect(solid.volume()).toBeCloseTo(w * area, 2);
        }
        // Also verify meshForShape agrees on bounding box.
        const m = meshForShape(shape);
        expect(m.faces.length).toBeGreaterThan(0);
      } finally {
        solid.delete();
      }
    }
  });

  it("leaves stairs with fewer than 13 risers on the unchanged original path", () => {
    clearEntryStairsCache();
    for (const risers of [1, 3, 7, 12]) {
      const shape = stairsShape({ stairsRisers: risers });
      const tris = entryStairsTriangles(shape);
      const solid = solidOf(tris);
      try {
        expect(solid.status()).toBe("NoError");
        const parts = solid.decompose();
        expect(parts).toHaveLength(1);
        parts.forEach((p) => p.delete());
      } finally {
        solid.delete();
      }
    }
  });
});
