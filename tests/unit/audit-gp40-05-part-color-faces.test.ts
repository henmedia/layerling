import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { partColorFaces, type PartColorSource } from "@/lib/partColorFaces";

function boxPositions(minX: number, minY: number, minZ: number, maxX: number, maxY: number, maxZ: number): Float32Array {
  const g = new THREE.BoxGeometry(maxX - minX, maxY - minY, maxZ - minZ).toNonIndexed();
  g.translate((minX + maxX) / 2, (minY + maxY) / 2, (minZ + maxZ) / 2);
  const pos = Float32Array.from(g.getAttribute("position").array);
  g.dispose();
  return pos;
}

describe("partColorFaces audit gp40-05", () => {
  it("splits flush faces between different colours even when both sources share partKey", () => {
    const merged = boxPositions(0, 0, 0, 20, 10, 10);
    const red: PartColorSource = { positions: boxPositions(0, 0, 0, 10, 10, 10), groups: [], color: [1, 0, 0], partKey: "bin-1", order: 0, mirrored: false };
    const blue: PartColorSource = { positions: boxPositions(10, 0, 0, 20, 10, 10), groups: [], color: [0, 0, 1], partKey: "bin-1", order: 1, mirrored: false };

    const result = partColorFaces({ positions: merged, normals: null, offsetY: 0, sources: [red, blue] });
    expect(result.cut).not.toBeNull();
    expect(result.cut!.count).toBe(8);

    const pos = result.cut!.positions;
    let redCount = 0;
    let blueCount = 0;
    for (let t = 0; t < pos.length / 9; t += 1) {
      const y0 = pos[t * 9 + 1], y1 = pos[t * 9 + 4], y2 = pos[t * 9 + 7];
      if (Math.abs(y0 - 10) < 1e-4 && Math.abs(y1 - 10) < 1e-4 && Math.abs(y2 - 10) < 1e-4) {
        const cx = (pos[t * 9] + pos[t * 9 + 3] + pos[t * 9 + 6]) / 3;
        const r = result.colors[t * 9], b = result.colors[t * 9 + 2];
        if (cx < 10) {
          expect(r).toBeCloseTo(1, 5);
          expect(b).toBeCloseTo(0, 5);
          redCount += 1;
        } else {
          expect(b).toBeCloseTo(1, 5);
          expect(r).toBeCloseTo(0, 5);
          blueCount += 1;
        }
      }
    }
    expect(redCount).toBeGreaterThan(0);
    expect(blueCount).toBeGreaterThan(0);
  });

  it("matches surfaces within surfaceMatch on small parts where probeOffset * 2 is smaller than surfaceMatch", () => {
    // 5 mm assembly: probeOffset = 0.001, probeOffset * 2 = 0.002, surfaceMatch = 0.01.
    // Output triangle sits at y = 5.005 (0.005 mm from red's top face y = 5, 0.015 mm from blue's top face y = 5.02).
    const red = boxPositions(0, 0, 0, 5, 5, 5);
    const blue = boxPositions(0, 0, 0, 5, 5.02, 5);
    const tri = new Float32Array([1, 5.005, 1, 1, 5.005, 4, 4, 5.005, 4]);
    const result = partColorFaces({
      positions: tri,
      normals: null,
      offsetY: 0,
      sources: [
        { positions: red, groups: [], color: [1, 0, 0], partKey: "r", order: 0, mirrored: false },
        { positions: blue, groups: [], color: [0, 0, 1], partKey: "b", order: 1, mirrored: false },
      ],
    });
    expect(result.colors[0]).toBeCloseTo(1, 5);
    expect(result.colors[2]).toBeCloseTo(0, 5);
  });

  it("returns zeroed colours without throwing when sources is empty", () => {
    const tri = new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]);
    const result = partColorFaces({ positions: tri, normals: null, offsetY: 0, sources: [] });
    expect(result.cut).toBeNull();
    expect(result.colors).toHaveLength(9);
  });

  it("colours large multi-part assemblies (>8 parts) accurately including mirrored and flush coplanar parts", () => {
    // 16 parts in a 4x4 grid with flush coplanar neighbours and alternating mirrored sources.
    const sources: PartColorSource[] = [];
    const mergedChunks: Float32Array[] = [];
    for (let i = 0; i < 16; i += 1) {
      const gx = (i % 4) * 10;
      const gz = Math.floor(i / 4) * 10;
      const mirrored = i % 3 === 0;
      const g = new THREE.BoxGeometry(10, 10, 10).toNonIndexed();
      if (mirrored) g.scale(-1, 1, 1);
      g.translate(gx + 5, 5, gz + 5);
      const pos = Float32Array.from(g.getAttribute("position").array);
      g.dispose();
      const color: [number, number, number] = [((i + 1) % 5) / 4, ((i * 2 + 1) % 5) / 4, ((i * 3 + 1) % 5) / 4];
      sources.push({ positions: pos, groups: [], color, partKey: `p${i}`, order: i, mirrored });
      // Outward-wound merged mesh (un-mirrored geometry at the same place)
      const out = boxPositions(gx, 0, gz, gx + 10, 10, gz + 10);
      mergedChunks.push(out);
    }
    const merged = new Float32Array(mergedChunks.reduce((s, a) => s + a.length, 0));
    let off = 0;
    for (const chunk of mergedChunks) { merged.set(chunk, off); off += chunk.length; }

    const result = partColorFaces({ positions: merged, normals: null, offsetY: 0, sources });
    // Every triangle on the outer top face (y = 10) must take the colour of its own cell's part.
    const pos = result.cut ? result.cut.positions : merged;
    let checked = 0;
    for (let t = 0; t < pos.length / 9; t += 1) {
      const y0 = pos[t * 9 + 1], y1 = pos[t * 9 + 4], y2 = pos[t * 9 + 7];
      if (Math.abs(y0 - 10) < 1e-4 && Math.abs(y1 - 10) < 1e-4 && Math.abs(y2 - 10) < 1e-4) {
        const cx = (pos[t * 9] + pos[t * 9 + 3] + pos[t * 9 + 6]) / 3;
        const cz = (pos[t * 9 + 2] + pos[t * 9 + 5] + pos[t * 9 + 8]) / 3;
        const idx = Math.floor(cz / 10) * 4 + Math.floor(cx / 10);
        const expected = new THREE.Color().setRGB(...sources[idx].color, THREE.ColorManagement.workingColorSpace);
        expect(result.colors[t * 9]).toBeCloseTo(expected.r, 4);
        expect(result.colors[t * 9 + 1]).toBeCloseTo(expected.g, 4);
        expect(result.colors[t * 9 + 2]).toBeCloseTo(expected.b, 4);
        checked += 1;
      }
    }
    expect(checked).toBe(32);
  });
});
