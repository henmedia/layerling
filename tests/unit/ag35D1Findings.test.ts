import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { paintBodyMatrix } from "@/lib/paintMesh";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { nearestSite, surfaceSites } from "@/lib/surfaceTextureSites";
import { normalizeVaseSettings } from "@/lib/vaseSettings";
import { sceneWithVaseAccessories } from "@/lib/vaseShape";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Round 35 (Antigravity), fork D1: the nearest point of an even texture found with fewer cells looked into (10), and a
 * vase's accessories turned and mirrored as their vase is (28).
 */

function ellipsoid(rx: number, ry: number, rz: number, seg: number) {
  const vertices: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i <= seg; i += 1) {
    const th = (i / seg) * Math.PI;
    for (let j = 0; j <= seg * 2; j += 1) {
      const ph = (j / (seg * 2)) * Math.PI * 2;
      vertices.push(rx * Math.sin(th) * Math.cos(ph), ry * Math.sin(th) * Math.sin(ph), rz * Math.cos(th));
    }
  }
  const row = seg * 2 + 1;
  for (let i = 0; i < seg; i += 1) {
    for (let j = 0; j < seg * 2; j += 1) {
      const a = i * row + j, b = a + row;
      indices.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  return { vertices, indices };
}

describe("ag35D1: nearest point of an even texture", () => {
  it("finds the nearest facing point as a look at every point does, also from outside the grid", () => {
    const sites = surfaceSites(ellipsoid(30, 20, 15, 24), { area: 6, seed: 2, relax: 0, reach: 4, neighbours: 12, maxSites: 60000 });
    expect(sites.count).toBeGreaterThan(200);
    let seed = 7;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    const within = 4 * sites.size;
    for (let q = 0; q < 3000; q += 1) {
      const k = Math.floor(rnd() * sites.count);
      const spread = q % 5 === 0 ? 40 : 4;
      const x = sites.points[k * 3] + (rnd() - 0.5) * spread, y = sites.points[k * 3 + 1] + (rnd() - 0.5) * spread, z = sites.points[k * 3 + 2] + (rnd() - 0.5) * spread;
      const nx = sites.normals[k * 3], ny = sites.normals[k * 3 + 1], nz = sites.normals[k * 3 + 2];
      let bestD = within * within;
      for (let s = 0; s < sites.count; s += 1) {
        const dx = sites.points[s * 3] - x, dy = sites.points[s * 3 + 1] - y, dz = sites.points[s * 3 + 2] - z;
        const d = dx * dx + dy * dy + dz * dz;
        if (d < bestD && sites.normals[s * 3] * nx + sites.normals[s * 3 + 1] * ny + sites.normals[s * 3 + 2] * nz > -0.3) bestD = d;
      }
      const found = nearestSite(sites, x, y, z, nx, ny, nz, within);
      if (bestD >= within * within) {
        expect(found).toBe(-1);
        continue;
      }
      const dx = sites.points[found * 3] - x, dy = sites.points[found * 3 + 1] - y, dz = sites.points[found * 3 + 2] - z;
      expect(dx * dx + dy * dy + dz * dz).toBe(bestD);
    }
  });

  it("keeps twice each neighbour's distance for the cells' borders", () => {
    const sites = surfaceSites(ellipsoid(30, 20, 15, 24), { area: 6, seed: 2, relax: 0, reach: 4, neighbours: 12, maxSites: 60000 });
    expect(sites.nearAcross?.length).toBe(sites.nearList.length);
    for (let s = 0; s < sites.count; s += 1) {
      for (let q = sites.nearStart[s]; q < sites.nearStart[s + 1]; q += 1) {
        const o = sites.nearList[q] * 3;
        const across = 2 * (Math.hypot(sites.points[o] - sites.points[s * 3], sites.points[o + 1] - sites.points[s * 3 + 1], sites.points[o + 2] - sites.points[s * 3 + 2]) || 1);
        expect(sites.nearAcross![q]).toBe(across);
      }
    }
  });
});

describe("ag35D1: a vase's accessories turned and mirrored with it", () => {
  function potShape(turn: Partial<WorkplaneShape>): WorkplaneShape {
    const asset = toolbarShapeAssets.find((entry) => entry.kind === "vase")!;
    const shape = makeShapeFromAsset(asset, { x: 30, z: -40 });
    const vase = normalizeVaseSettings({ ...shape.vase, body: "hohl", saucerMode: "schale", saucerSpout: "ja", insertMode: "pflanze", legMode: "stecken" });
    return canonicalizeShape({ ...shape, id: "pot", width: 140, depth: 120, size: 140, height: 120, vase, ...turn });
  }
  const name = () => "part";
  const world = (matrix: THREE.Matrix4, positions: ArrayLike<number>, offset = [0, 0, 0]) => {
    const out: number[] = [];
    const v = new THREE.Vector3();
    for (let i = 0; i < positions.length; i += 3) {
      v.set(positions[i] + offset[0], positions[i + 1] + offset[1], positions[i + 2] + offset[2]).applyMatrix4(matrix);
      out.push(v.x, v.y, v.z);
    }
    return out;
  };

  it("puts each part together where the turned and mirrored vase's own frame puts it", () => {
    const plain = sceneWithVaseAccessories([potShape({})], "pot", name, true);
    const plainVase = plain.shapes.find((shape) => shape.id === "pot")!;
    for (const turn of [{ rotation: 90 }, { rotation: 35, mirrorX: true }, { rotation: -60, rotationX: 20, mirrorZ: true }, { mirrorY: true }]) {
      const together = sceneWithVaseAccessories([potShape(turn)], "pot", name, true);
      const vase = together.shapes.find((shape) => shape.id === "pot")!;
      expect(together.parts).toHaveLength(plain.parts.length);
      together.parts.forEach((part, index) => {
        const before = plain.parts[index];
        // Where the part begins in the vase's frame, from the parts of the vase that is neither turned nor mirrored.
        const at = [before.x - plainVase.x, (before.elevation ?? 0) - (plainVase.elevation ?? 0), before.z - plainVase.z];
        const positions = part.importedMesh!.positions;
        const got = world(paintBodyMatrix(part), positions);
        const wanted = world(paintBodyMatrix(vase), positions, at);
        let worst = 0;
        got.forEach((value, i) => (worst = Math.max(worst, Math.abs(value - wanted[i]))));
        expect(worst).toBeLessThan(1e-6);
      });
    }
  }, 120_000);

  it("lays parts out upright: turned about the vertical with the vase, never tilted", () => {
    const laid = sceneWithVaseAccessories([potShape({ rotation: 90, rotationX: 30, mirrorY: true })], "pot", name);
    expect(laid.parts.length).toBeGreaterThan(0);
    for (const part of laid.parts) {
      expect(part.rotation).toBe(90);
      expect(part.rotationX ?? 0).toBe(0);
      expect(part.rotationZ ?? 0).toBe(0);
      expect(part.mirrorY ?? false).toBe(false);
      // Mirrored top to bottom, the vase's parts come mirrored across instead.
      expect(part.mirrorX).toBe(true);
    }
  });

  it("places the parts of a vase neither turned nor mirrored as before", () => {
    const laid = sceneWithVaseAccessories([potShape({})], "pot", name);
    for (const part of laid.parts) {
      expect(part.rotation).toBe(0);
      expect(part.mirrorX ?? false).toBe(false);
    }
  });
});
