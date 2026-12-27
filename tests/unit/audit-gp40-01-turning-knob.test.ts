import * as THREE from "three";
import { describe, expect, it } from "vitest";
import {
  createTurningKnobGeometry,
  turningKnobOutlineLoop,
  turningKnobPlan,
  TURNING_KNOB_COLLAR_LEDGE,
  TURNING_KNOB_MIN_WALL,
  type TurningKnobFields,
} from "@/lib/turningKnob";

function checkClosedManifold(geometry: THREE.BufferGeometry) {
  const pos = geometry.getAttribute("position");
  const idx = geometry.getIndex();
  const vertexMap = new Map<string, number>();
  const weld: number[] = [];
  let nextId = 0;
  for (let i = 0; i < pos.count; i += 1) {
    const key = `${Math.round(pos.getX(i) * 1e4)},${Math.round(pos.getY(i) * 1e4)},${Math.round(pos.getZ(i) * 1e4)}`;
    let id = vertexMap.get(key);
    if (id === undefined) {
      id = nextId++;
      vertexMap.set(key, id);
    }
    weld.push(id);
  }
  const directed = new Map<number, number>();
  const undirected = new Map<number, number>();
  const triCount = idx ? idx.count / 3 : pos.count / 3;
  let signedVolume = 0;
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), cross = new THREE.Vector3();
  for (let t = 0; t < triCount; t += 1) {
    const i0 = idx ? idx.getX(t * 3) : t * 3;
    const i1 = idx ? idx.getX(t * 3 + 1) : t * 3 + 1;
    const i2 = idx ? idx.getX(t * 3 + 2) : t * 3 + 2;
    a.fromBufferAttribute(pos, i0);
    b.fromBufferAttribute(pos, i1);
    c.fromBufferAttribute(pos, i2);
    cross.crossVectors(b, c);
    signedVolume += a.dot(cross) / 6;
    const verts = [weld[i0], weld[i1], weld[i2]];
    if (verts[0] === verts[1] || verts[1] === verts[2] || verts[2] === verts[0]) continue;
    for (let e = 0; e < 3; e += 1) {
      const u = verts[e];
      const v = verts[(e + 1) % 3];
      const dKey = u * nextId + v;
      directed.set(dKey, (directed.get(dKey) ?? 0) + 1);
      const uKey = u < v ? u * nextId + v : v * nextId + u;
      undirected.set(uKey, (undirected.get(uKey) ?? 0) + 1);
    }
  }
  let openEdges = 0, nonManifoldEdges = 0, flippedEdges = 0;
  for (const [, count] of undirected) {
    if (count === 1) openEdges += 1;
    else if (count !== 2) nonManifoldEdges += 1;
  }
  for (const [key, count] of directed) {
    const v = key % nextId;
    const u = (key - v) / nextId;
    if (count !== 1 || directed.get(v * nextId + u) !== 1) flippedEdges += 1;
  }
  return { openEdges, nonManifoldEdges, flippedEdges, signedVolume };
}

describe("audit gp40-01: turningKnob geometry limits", () => {
  it("caps fluted chamfer inside the ridge neck when deep flutes sweep past 180 degrees", () => {
    const cases: TurningKnobFields[] = [
      {
        turningKnobGrip: "fluted",
        turningKnobDiameter: 300,
        turningKnobFlutes: 14,
        turningKnobFluteDepth: 34,
        turningKnobCollarHeight: 20,
        turningKnobChamfer: 40,
        height: 110,
        turningKnobCenter: "shaft",
        centerHoleSize: 100,
        boreForm: "doubleD",
        boreFlat: 86,
        turningKnobHoleDepth: 108,
      },
      {
        turningKnobGrip: "fluted",
        turningKnobDiameter: 97.8,
        turningKnobFlutes: 12,
        turningKnobFluteDepth: 35,
        turningKnobCollarHeight: 0.1,
        turningKnobChamfer: 33,
        height: 138,
        turningKnobCenter: "insert",
        turningKnobInsertSize: "1/4-20",
      },
    ];
    for (const fields of cases) {
      const plan = turningKnobPlan(fields);
      expect(plan.chamfer).toBeGreaterThan(0);
      expect(turningKnobOutlineLoop(plan, plan.chamfer).segments.length).toBeGreaterThan(0);
      const geom = createTurningKnobGeometry(fields);
      const check = checkClosedManifold(geom);
      geom.dispose();
      expect(check.openEdges).toBe(0);
      expect(check.nonManifoldEdges).toBe(0);
      expect(check.flippedEdges).toBe(0);
      expect(check.signedVolume).toBeGreaterThan(0);
    }
  });

  it("never crashes when large centre + collar + huge chamfer push star root past max diameter", () => {
    for (const lobes of [3, 6, 12]) {
      const fields: TurningKnobFields = {
        turningKnobGrip: "star",
        turningKnobLobes: lobes,
        turningKnobCenter: "hex",
        turningKnobHexSize: "custom",
        turningKnobHexAcrossFlats: 100,
        turningKnobPocketRoom: 1.5,
        turningKnobCollarHeight: 3,
        turningKnobChamfer: 90,
        height: 200,
      };
      const plan = turningKnobPlan(fields);
      expect(plan.star).not.toBeNull();
      expect(plan.limits.minDiameter).toBeLessThanOrEqual(plan.limits.maxDiameter);
      expect(plan.collarDiameter).toBeGreaterThanOrEqual(plan.centerMaxDiameter + 2 * TURNING_KNOB_MIN_WALL - 1e-3);
      expect(plan.collarDiameter + 2 * (plan.gripTopChamfer + TURNING_KNOB_COLLAR_LEDGE)).toBeLessThanOrEqual(plan.gripNarrowestDiameter + 1e-3);
      const geom = createTurningKnobGeometry(fields);
      const check = checkClosedManifold(geom);
      geom.dispose();
      expect(check.openEdges).toBe(0);
      expect(check.nonManifoldEdges).toBe(0);
      expect(check.flippedEdges).toBe(0);
      expect(check.signedVolume).toBeGreaterThan(0);
    }
  });
});
