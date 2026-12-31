import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { partColorFaces, type PartColorSource } from "@/lib/partColorFaces";

function boxPositions(cx: number, cy: number, cz: number, sx: number, sy: number, sz: number) {
  const geometry = new THREE.BoxGeometry(sx, sy, sz).toNonIndexed();
  geometry.translate(cx, cy, cz);
  const out = Float32Array.from(geometry.getAttribute("position").array);
  geometry.dispose();
  return out;
}

describe("partColorFaces touching grid and cut-wall pruning (GP48-32)", () => {
  it("colours a 1500-body touching checkerboard accurately without spurious splits", () => {
    const sources: PartColorSource[] = [];
    const merged: number[] = [];
    for (let r = 0; r < 30; r += 1) {
      for (let c = 0; c < 50; c += 1) {
        const idx = r * 50 + c;
        const pos = boxPositions(c * 10, 5, r * 10, 10, 10, 10);
        const color: [number, number, number] = (r + c) % 2 === 0 ? [0.8, 0.1, 0.1] : [0.1, 0.2, 0.8];
        sources.push({ positions: pos, groups: [], color, partKey: `b-${idx}`, order: idx, mirrored: false });
        for (let i = 0; i < pos.length; i += 1) merged.push(pos[i]);
      }
    }
    const result = partColorFaces({ positions: Float32Array.from(merged), normals: null, offsetY: 0, sources });
    expect(result.cut).toBeNull();
    // Every box's 12 triangles (36 vertices * 3 floats = 108 floats) keep that box's exact colour.
    for (let idx = 0; idx < 1500; idx += 1) {
      const r = Math.floor(idx / 50);
      const c = idx % 50;
      const expected = (r + c) % 2 === 0 ? [0.8, 0.1, 0.1] : [0.1, 0.2, 0.8];
      const base = idx * 108;
      expect(result.colors[base]).toBeCloseTo(expected[0], 5);
      expect(result.colors[base + 1]).toBeCloseTo(expected[1], 5);
      expect(result.colors[base + 2]).toBeCloseTo(expected[2], 5);
    }
  });

  it("still splits a cut-wall triangle running across two stacked parts even when a third part touches an edge", () => {
    const sources: PartColorSource[] = [
      { positions: boxPositions(10, 5, 5, 20, 10, 10), groups: [], color: [1, 0, 0], partKey: "low", order: 0, mirrored: false },
      { positions: boxPositions(10, 15, 5, 20, 10, 10), groups: [], color: [0, 0, 1], partKey: "high", order: 1, mirrored: false },
      { positions: boxPositions(10, 10, -5, 20, 20, 10), groups: [], color: [0, 1, 0], partKey: "adjacent", order: 2, mirrored: false },
    ];
    const wall = Float32Array.from([10, 2, 2, 10, 18, 2, 10, 2, 8]);
    const { colors, cut } = partColorFaces({ positions: wall, normals: null, offsetY: 0, sources });
    expect(cut?.count).toBe(1);
    for (let tri = 0; tri * 9 < cut!.positions.length; tri += 1) {
      const midY = (cut!.positions[tri * 9 + 1] + cut!.positions[tri * 9 + 4] + cut!.positions[tri * 9 + 7]) / 3;
      expect([colors[tri * 9], colors[tri * 9 + 2]]).toEqual(midY < 10 ? [1, 0] : [0, 1]);
    }
  });
});
