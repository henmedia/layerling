import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { isRoundWallFace, readHolePatternFace } from "@/lib/holePatternShapes";
import { createPyramidGeometry } from "@/lib/pyramidGeometry";
import { createBooleanHollowCylinderGeometry } from "@/lib/roundBodyGeometry";
import { createRoundedBoxGeometry } from "@/lib/roundedBoxGeometry";
import { screwBossPlan } from "@/lib/screwBoss";
import { createScrewHoleGeometry } from "@/lib/screwHoleGeometry";
import { buildSlotContourPoints, taperedSlotOutline } from "@/lib/slotGeometry";
import { measureThreadInsert } from "@/lib/threadInsertGeometry";

function zeroAreaTriangles(geometry: THREE.BufferGeometry): number {
  const pos = geometry.getAttribute("position");
  const idx = geometry.getIndex();
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  const ab = new THREE.Vector3(), ac = new THREE.Vector3(), cross = new THREE.Vector3();
  const triCount = idx ? idx.count / 3 : pos.count / 3;
  let zero = 0;
  for (let i = 0; i < triCount; i += 1) {
    const i0 = idx ? idx.getX(i * 3) : i * 3;
    const i1 = idx ? idx.getX(i * 3 + 1) : i * 3 + 1;
    const i2 = idx ? idx.getX(i * 3 + 2) : i * 3 + 2;
    a.fromBufferAttribute(pos, i0);
    b.fromBufferAttribute(pos, i1);
    c.fromBufferAttribute(pos, i2);
    cross.crossVectors(ab.subVectors(b, a), ac.subVectors(c, a));
    if (cross.length() < 1e-10) zero += 1;
  }
  return zero;
}

describe("Audit 10: M-Z generator edge-case fixes", () => {
  it("slotted screw hole with slot length 0 emits no zero-area degenerate triangles", () => {
    const geom = createScrewHoleGeometry({ kind: "counterbore", width: 8, depth: 8, height: 10, slot: true, sides: 24 });
    expect(zeroAreaTriangles(geom)).toBe(0);
    geom.dispose();
  });

  it("tapered slot with width === depth returns null outline and emits no duplicate contour vertices", () => {
    expect(taperedSlotOutline(20, 20, 0.5)).toBeNull();
    const pts = buildSlotContourPoints(20, 20, 32, 0.5);
    for (let i = 0; i < pts.length; i += 1) {
      const next = pts[(i + 1) % pts.length];
      expect(Math.hypot(next.x - pts[i].x, next.y - pts[i].y)).toBeGreaterThan(1e-6);
    }
  });

  it("screwBoss maintains MIN_HOLE when width/depth < 1.2", () => {
    const plan = screwBossPlan({ width: 1.0, depth: 1.0, height: 5, screwBossHole: 0.4 });
    expect(plan.holeRadius * 2).toBeGreaterThanOrEqual(0.4 - 1e-9);
    expect(plan.radius - plan.holeRadius).toBeGreaterThanOrEqual(0.4 - 1e-9);
  });

  it("measureThreadInsert on thin round wall reports depthShort instead of invalid", () => {
    // Thin hollow cylinder: outer radius 5 mm (diameter 10 mm), wall = 0.3 mm.
    // M3 insert d3 = 4 mm has rimSag = 5 - sqrt(25 - 4) ≈ 0.417 mm > wall (0.3 mm).
    const geom = createBooleanHollowCylinderGeometry(10, 20, 10, 0.3, 192);
    const positions = Array.from(geom.getAttribute("position").array as Float32Array);
    geom.dispose();
    const read = readHolePatternFace(positions, { x: 5, y: 10, z: 0 }, { x: 1, y: 0, z: 0 });
    expect(read.ok && isRoundWallFace(read.face)).toBe(true);
    if (!read.ok) return;
    const res = measureThreadInsert(read.face, { name: "M3", d3: 4, L: 5, W: 1.2 });
    expect(res.invalid).toBe(false);
    expect(res.depthShort).toBe(true);
    expect(res.materialDepth).toBe(0);
  });

  it("roundedBox guards NaN cornerFillet", () => {
    const geom = createRoundedBoxGeometry({ width: 20, depth: 20, height: 10, cornerFillet: Number.NaN });
    const pos = geom.getAttribute("position");
    expect(pos.count).toBeGreaterThan(0);
    for (let i = 0; i < pos.count; i += 1) {
      expect(Number.isFinite(pos.getX(i))).toBe(true);
      expect(Number.isFinite(pos.getY(i))).toBe(true);
      expect(Number.isFinite(pos.getZ(i))).toBe(true);
    }
    geom.dispose();
  });

  it("pyramid clamps height <= 0 and NaN sides", () => {
    const geom = createPyramidGeometry(20, 0, 20, Number.NaN);
    geom.computeBoundingBox();
    expect(geom.boundingBox!.max.y).toBeGreaterThan(0);
    geom.dispose();
  });
});
