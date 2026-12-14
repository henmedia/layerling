import { describe, expect, it } from "vitest";
import { buildVase } from "@/lib/vase/vase-geometry.mjs";
import { buildParts } from "@/lib/vase/vase-parts.mjs";
import { capWithHoles } from "@/lib/vase/mesh-tools.mjs";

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

function expectWatertight(mesh: { vertices: ArrayLike<number>; indices: ArrayLike<number> }, label: string) {
  expect(mesh.indices.length, `${label}: non-empty`).toBeGreaterThan(0);
  for (let i = 0; i < mesh.vertices.length; i += 1) {
    expect(Number.isFinite(mesh.vertices[i]), `${label}: finite`).toBe(true);
  }
  expect(meshVolume(mesh.vertices, mesh.indices), `${label}: positive volume`).toBeGreaterThan(0);
  expect(edgeCounts(mesh.indices, mesh.vertices.length / 3), `${label}: watertight`).toEqual({ boundary: 0, nonManifold: 0 });
}

describe("Audit gp2-10: vase geometry edge cases", () => {
  it("keeps short planter and self-watering insert inner walls strictly above the insert floor", () => {
    for (const [label, params] of [
      ["short-planter", { body: "hohl", height: 40, diameter: 80, insertMode: "pflanze", quality: "entwurf" }],
      ["short-self-watering", { body: "hohl", height: 60, diameter: 90, profile: "zylinder", insertMode: "bewaesserung", reservoirHeight: 35, quality: "entwurf" }],
    ] as const) {
      const { parts } = buildParts(params);
      const insert = parts.find((p: { id: string }) => p.id === "einsatz");
      expect(insert, `${label}: insert built`).toBeDefined();
      expectWatertight(insert.mesh, label);

      // In the old code, inner[0] sat at z0 + 2 while inner[1] sat at z0 + (z1 - z0) / 16 < z0 + 2,
      // so the inner wall had vertices strictly between z0 and z0 + 2 at radius = outerR - wall.
      const verts = insert.mesh.vertices;
      let zMin = Infinity;
      for (let i = 2; i < verts.length; i += 3) zMin = Math.min(zMin, verts[i]);
      let minOuterR = Infinity;
      for (let i = 0; i < verts.length; i += 3) {
        if (Math.abs(verts[i + 2] - zMin) < 1e-4) {
          const r = Math.hypot(verts[i], verts[i + 1]);
          if (r > 10) minOuterR = Math.min(minOuterR, r);
        }
      }
      // Every vertex on the inner wall (radius between minOuterR - 2.5 and minOuterR - 0.5) must sit at z >= zMin + 2.
      let belowFloor = 0;
      for (let i = 0; i < verts.length; i += 3) {
        const z = verts[i + 2];
        const r = Math.hypot(verts[i], verts[i + 1]);
        if (z > zMin + 1e-4 && z < zMin + 2 - 1e-4 && r > minOuterR - 2.5 && r < minOuterR - 0.5) {
          belowFloor += 1;
        }
      }
      expect(belowFloor, `${label}: no inner-wall ring below floorT`).toBe(0);
    }
  });

  it("omits overlapping wall-plate screw holes on short lampshades", () => {
    for (const height of [20, 24, 30]) {
      const { parts } = buildParts({
        body: "hohl",
        lamp: "wand",
        height,
        diameter: 80,
        lampWallScrew: 6,
        quality: "entwurf",
      });
      const plate = parts.find((p: { id: string }) => p.id === "wandplatte");
      expect(plate, `wall plate at H=${height}`).toBeDefined();
      expectWatertight(plate.mesh, `wall-plate-H${height}`);
    }
  });

  it("omits teapot lid knob hole when the top is narrower than the knob hole", () => {
    const params = {
      body: "hohl",
      diameter: 60,
      height: 80,
      profile: "gezeichnet",
      profilePoints: [[0, 1], [0.7, 1], [1, 0.05]],
      lidMode: "kanne",
      lidKnob: "ja",
      quality: "entwurf",
    };
    const lid = buildVase(params, { part: "lid" });
    expectWatertight(lid, "narrow-top-teapot-lid");
    expect(lid.knob).toBeNull();
    const { parts } = buildParts(params);
    expect(parts.find((p: { id: string }) => p.id === "deckel")).toBeDefined();
    expect(parts.find((p: { id: string }) => p.id === "knauf")).toBeUndefined();
  });

  it("falls back to the outer ring in capWithHoles when a hole extends past 0.985 * ring", () => {
    const verts: number[] = [];
    const tris: number[] = [];
    const addVertex = (x: number, y: number, z: number) => {
      const id = verts.length / 3;
      verts.push(x, y, z);
      return id;
    };
    const n = 32;
    const R = 100;
    const ring: number[] = [];
    for (let i = 0; i < n; i += 1) {
      const a = (2 * Math.PI * i) / n;
      ring.push(addVertex(R * Math.cos(a), R * Math.sin(a), 0));
    }
    // Hole reaches x = 99.0 (past 0.985 * 100 = 98.5, but strictly inside the 32-gon whose apothem is 100*cos(pi/32) = 99.52).
    const loops = capWithHoles(ring, 0, [{ cx: 97, cy: 0, r: 2 }], false, verts, tris, addVertex);
    expect(loops.length).toBe(1);
    expect(tris.length).toBeGreaterThan(0);
  });
});
