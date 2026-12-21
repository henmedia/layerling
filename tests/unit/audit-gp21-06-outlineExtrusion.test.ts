import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { extrudeOutlineGeometry, type OutlinePoint } from "@/lib/outlineExtrusion";
import { createRoundedPolygonGeometry } from "@/lib/roundedPolygonGeometry";
import { createSectorGeometry } from "@/lib/sectorGeometry";
import { exportMeshesTo3mf } from "@/lib/threemfExport";

function meshStats(geom: THREE.BufferGeometry) {
  const pos = geom.getAttribute("position");
  const idx = geom.getIndex();
  let nonFinite = 0;
  for (let i = 0; i < pos.count; i += 1) {
    if (!Number.isFinite(pos.getX(i)) || !Number.isFinite(pos.getY(i)) || !Number.isFinite(pos.getZ(i))) nonFinite += 1;
  }
  const quant = (v: number) => Math.round(v * 1e4);
  const vMap = new Map<string, number>();
  const vertId = new Int32Array(pos.count);
  const coords: Array<[number, number, number]> = [];
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const key = `${quant(x)},${quant(y)},${quant(z)}`;
    let id = vMap.get(key);
    if (id === undefined) {
      id = coords.length;
      vMap.set(key, id);
      coords.push([x, y, z]);
    }
    vertId[i] = id;
  }
  const triCount = idx ? idx.count / 3 : pos.count / 3;
  const edges = new Map<string, number>();
  let signedVol = 0;
  for (let t = 0; t < triCount; t += 1) {
    const a = vertId[idx ? idx.getX(t * 3) : t * 3];
    const b = vertId[idx ? idx.getX(t * 3 + 1) : t * 3 + 1];
    const c = vertId[idx ? idx.getX(t * 3 + 2) : t * 3 + 2];
    if (a === b || b === c || c === a) continue;
    const [ax, ay, az] = coords[a];
    const [bx, by, bz] = coords[b];
    const [cx, cy, cz] = coords[c];
    signedVol += (ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx)) / 6;
    for (const [u, v] of [[a, b], [b, c], [c, a]]) {
      const key = `${u}->${v}`;
      edges.set(key, (edges.get(key) ?? 0) + 1);
    }
  }
  let openEdges = 0;
  let nonManifoldEdges = 0;
  for (const [key, count] of edges) {
    if (count > 1) nonManifoldEdges += 1;
    const [u, v] = key.split("->");
    if ((edges.get(`${v}->${u}`) ?? 0) !== count) openEdges += 1;
  }
  return { nonFinite, openEdges, nonManifoldEdges, signedVol };
}

describe("Audit gp21-06: outlineExtrusion", () => {
  const outer: OutlinePoint[] = [{ x: -5, y: -5 }, { x: 5, y: -5 }, { x: 5, y: 5 }, { x: -5, y: 5 }];
  const hole1: OutlinePoint[] = [{ x: -2, y: -2 }, { x: 2, y: -2 }, { x: 2, y: 2 }, { x: -2, y: 2 }];
  const hole2: OutlinePoint[] = [{ x: 2.5, y: -1 }, { x: 4, y: -1 }, { x: 4, y: 1 }, { x: 2.5, y: 1 }];

  it("keeps hole cap indices aligned when an outer or hole loop repeats its closing point", () => {
    const withOuterDup = extrudeOutlineGeometry([[...outer, outer[0]], hole1], 10);
    const s1 = meshStats(withOuterDup);
    withOuterDup.dispose();
    expect(s1.nonFinite).toBe(0);
    expect(s1.openEdges).toBe(0);
    expect(s1.nonManifoldEdges).toBe(0);
    expect(s1.signedVol).toBeCloseTo(840, 3);

    const withHoleDup = extrudeOutlineGeometry([outer, [...hole1, hole1[0]], hole2], 10);
    const s2 = meshStats(withHoleDup);
    withHoleDup.dispose();
    expect(s2.nonFinite).toBe(0);
    expect(s2.openEdges).toBe(0);
    expect(s2.nonManifoldEdges).toBe(0);
    // 100 - 16 - 3 = 81 mm^2 * 10 mm = 810 mm^3
    expect(s2.signedVol).toBeCloseTo(810, 3);
  });

  it("clamps non-finite height to the minimum thickness instead of emitting NaN vertices", () => {
    for (const badHeight of [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]) {
      const geom = extrudeOutlineGeometry([outer], badHeight);
      const s = meshStats(geom);
      geom.dispose();
      expect(s.nonFinite).toBe(0);
      expect(s.openEdges).toBe(0);
      expect(s.nonManifoldEdges).toBe(0);
      expect(s.signedVol).toBeCloseTo(1, 3);
    }
  });

  it("keeps standard roundedPolygon and sector outlines closed, manifold, and 3MF-exportable", () => {
    const poly = createRoundedPolygonGeometry(20, 10, 20, 6, 2, false);
    const sp = meshStats(poly);
    expect(sp.nonFinite).toBe(0);
    expect(sp.openEdges).toBe(0);
    expect(sp.nonManifoldEdges).toBe(0);
    expect(sp.signedVol).toBeGreaterThan(0);

    const sector = createSectorGeometry({ width: 30, depth: 30, height: 8, sectorAngle: 360, sectorInnerDiameter: 12 });
    const ss = meshStats(sector);
    expect(ss.nonFinite).toBe(0);
    expect(ss.openEdges).toBe(0);
    expect(ss.nonManifoldEdges).toBe(0);
    expect(ss.signedVol).toBeGreaterThan(0);

    const pos = sector.getAttribute("position");
    const positions = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i += 1) {
      positions[i * 3] = pos.getX(i);
      positions[i * 3 + 1] = pos.getY(i);
      positions[i * 3 + 2] = pos.getZ(i);
    }
    const indices = Uint32Array.from({ length: pos.count }, (_, i) => i);
    const bytes = exportMeshesTo3mf([{ name: "sector", color: "#0098c7", positions, indices }]);
    expect(bytes.length).toBeGreaterThan(100);
    expect(bytes[0]).toBe(0x50);
    expect(bytes[1]).toBe(0x4b);

    poly.dispose();
    sector.dispose();
  });
});
