import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { createContourPrismAlongZ } from "@/lib/teardropGeometry";

function meshMetrics(geo: THREE.BufferGeometry) {
  const pos = geo.getAttribute("position") as THREE.BufferAttribute;
  const idx = geo.getIndex();
  const triCount = idx ? idx.count / 3 : pos.count / 3;
  const vertMap = new Map<string, number>();
  const vIds = new Int32Array(pos.count);
  let nextId = 0;
  for (let i = 0; i < pos.count; i += 1) {
    const key = `${Math.round(pos.getX(i) * 1e4)},${Math.round(pos.getY(i) * 1e4)},${Math.round(pos.getZ(i) * 1e4)}`;
    let id = vertMap.get(key);
    if (id === undefined) { id = nextId++; vertMap.set(key, id); }
    vIds[i] = id;
  }
  const edges = new Map<string, number>();
  let vol6 = 0;
  for (let t = 0; t < triCount; t += 1) {
    const i0 = idx ? idx.getX(t * 3) : t * 3;
    const i1 = idx ? idx.getX(t * 3 + 1) : t * 3 + 1;
    const i2 = idx ? idx.getX(t * 3 + 2) : t * 3 + 2;
    const a = vIds[i0], b = vIds[i1], c = vIds[i2];
    const ax = pos.getX(i0), ay = pos.getY(i0), az = pos.getZ(i0);
    const bx = pos.getX(i1), by = pos.getY(i1), bz = pos.getZ(i1);
    const cx = pos.getX(i2), cy = pos.getY(i2), cz = pos.getZ(i2);
    vol6 += ax * (by * cz - bz * cy) + ay * (bz * cx - bx * cz) + az * (bx * cy - by * cx);
    for (const [u, v] of [[a, b], [b, c], [c, a]]) {
      const rev = `${v},${u}`;
      const revC = edges.get(rev) ?? 0;
      if (revC > 0) {
        if (revC === 1) edges.delete(rev);
        else edges.set(rev, revC - 1);
      } else {
        edges.set(`${u},${v}`, (edges.get(`${u},${v}`) ?? 0) + 1);
      }
    }
  }
  let openEdges = 0;
  for (const count of edges.values()) openEdges += count;
  return { openEdges, volume: vol6 / 6 };
}

describe("Audit gp3-10: createContourPrismAlongZ cap winding", () => {
  it("produces watertight outward-facing geometry for both CCW and CW contours", () => {
    const ccw = createContourPrismAlongZ([{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }, { x: 0, y: 10 }], 10);
    const cw = createContourPrismAlongZ([{ x: 0, y: 0 }, { x: 0, y: 10 }, { x: 10, y: 10 }, { x: 10, y: 0 }], 10);
    const ccwMetrics = meshMetrics(ccw);
    const cwMetrics = meshMetrics(cw);
    ccw.dispose();
    cw.dispose();
    expect(ccwMetrics.openEdges).toBe(0);
    expect(cwMetrics.openEdges).toBe(0);
    expect(ccwMetrics.volume).toBeCloseTo(1000, 3);
    expect(cwMetrics.volume).toBeCloseTo(1000, 3);
  });
});
