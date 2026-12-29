import { beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { JoinType, OcctKernel, type ShapeHandle } from "occt-wasm";
import type { WorkplaneShape } from "@/types/layerling";
import { cadModifierProfileForShape } from "@/lib/cadProfileExtrusion";
import { profileExtrusionSolid } from "@/lib/cadProfileSolid";
import { applyCadTransform } from "@/lib/cadModifierRuntime";
import { offsetSurfaceFolded } from "@/lib/cadOffsetFold";
import { offsetSolid } from "@/lib/cadShell";

/*
 * Issue #3175 round-2 edge cases: large (+10/-10) offsets on the default oval head, narrow-neck (0.3) outward sharp
 * offsets, full outward volume preservation on headCrown = 0.2 (+10 sharp), and fast refusal of evolute-crossing
 * self-intersections (headCrown = 0.7 at +10 mm, where minimum concave waist radius is ~8.77 mm).
 * Kept in its own file so it runs in parallel with headOffsetCrown3175.e2e.ts without extending suite wall time.
 */

function makeHead(cad: OcctKernel, extra: Partial<WorkplaneShape>): ShapeHandle {
  const width = extra.width ?? 150;
  const depth = extra.depth ?? 190;
  const height = extra.height ?? 230;
  const shape = {
    id: "head-3175-r2",
    name: "Head",
    kind: "head",
    x: 0,
    z: 0,
    elevation: 0,
    size: Math.max(width, depth),
    width,
    depth,
    height,
    rotation: 0,
    color: "#d9a066",
    headCrown: 0.45,
    headJaw: 0.72,
    headNeck: 0.62,
    headTop: 0,
    ...extra,
  } as WorkplaneShape;
  const profile = cadModifierProfileForShape(shape, { single: true });
  expect(profile).not.toBeNull();
  const local = profileExtrusionSolid(cad, profile!);
  const solid = applyCadTransform(cad, local, profile!.transform);
  if (solid !== local) cad.release(local);
  return solid;
}

function measureMesh(
  cad: OcctKernel,
  shape: ShapeHandle,
  deflection = { linearDeflection: 0.05, angularDeflection: 0.05 },
  crownWindow = 60,
) {
  const copy = cad.copy(shape);
  try {
    const mesh = cad.tessellate(copy, deflection);
    const P = mesh.positions;
    const I = mesh.indices;
    let ymin = Infinity, ymax = -Infinity;
    for (let i = 1; i < P.length; i += 3) {
      if (P[i] < ymin) ymin = P[i];
      if (P[i] > ymax) ymax = P[i];
    }
    const placeIds = new Map<string, number>();
    const vCount = Math.floor(P.length / 3);
    const corner = new Int32Array(vCount);
    const q = (v: number) => Math.round(v * 1e4) || 0;
    for (let i = 0; i < vCount; i += 1) {
      const k = `${q(P[3 * i])},${q(P[3 * i + 1])},${q(P[3 * i + 2])}`;
      let id = placeIds.get(k);
      if (id === undefined) {
        id = placeIds.size;
        placeIds.set(k, id);
      }
      corner[i] = id;
    }
    const places = Math.max(1, placeIds.size);
    const maxSlots = Math.max(16, Math.floor(I.length / 3) * 3);
    const edgeSlot = new Map<number, number>();
    const edgeCount = new Uint8Array(maxSlots);
    const nx0 = new Float32Array(maxSlots);
    const ny0 = new Float32Array(maxSlots);
    const nz0 = new Float32Array(maxSlots);
    const degs = new Float32Array(maxSlots);
    const midY = new Float32Array(maxSlots);
    let slots = 0;
    for (let t = 0; t < I.length; t += 3) {
      const a = I[t], b = I[t + 1], c = I[t + 2];
      const ca = corner[a], cb = corner[b], cc = corner[c];
      if (ca === cb || cb === cc || ca === cc) continue;
      const ax = P[3 * a], ay = P[3 * a + 1], az = P[3 * a + 2];
      const ux = P[3 * b] - ax, uy = P[3 * b + 1] - ay, uz = P[3 * b + 2] - az;
      const wx = P[3 * c] - ax, wy = P[3 * c + 1] - ay, wz = P[3 * c + 2] - az;
      const nx = uy * wz - uz * wy;
      const ny = uz * wx - ux * wz;
      const nz = ux * wy - uy * wx;
      const invLen = 1 / (Math.hypot(nx, ny, nz) || 1);
      const unx = nx * invLen, uny = ny * invLen, unz = nz * invLen;
      for (let e = 0; e < 3; e += 1) {
        const p = e === 0 ? a : e === 1 ? b : c;
        const qIdx = e === 0 ? b : e === 1 ? c : a;
        const cp = e === 0 ? ca : e === 1 ? cb : cc;
        const cq = e === 0 ? cb : e === 1 ? cc : ca;
        const key = cp < cq ? cp * places + cq : cq * places + cp;
        let slot = edgeSlot.get(key);
        if (slot === undefined) {
          slot = slots++;
          edgeSlot.set(key, slot);
          edgeCount[slot] = 1;
          nx0[slot] = unx;
          ny0[slot] = uny;
          nz0[slot] = unz;
          midY[slot] = (P[3 * p + 1] + P[3 * qIdx + 1]) * 0.5;
        } else {
          const next = edgeCount[slot] + 1;
          edgeCount[slot] = next;
          if (next === 2) {
            const dot = Math.max(-1, Math.min(1, nx0[slot] * unx + ny0[slot] * uny + nz0[slot] * unz));
            degs[slot] = Math.acos(dot) * (180 / Math.PI);
          }
        }
      }
    }
    let openEdges = 0;
    let crownWorst = 0;
    let midWorst = 0;
    let neckWorst = 0;
    for (let slot = 0; slot < slots; slot += 1) {
      if (edgeCount[slot] !== 2) {
        openEdges += 1;
        continue;
      }
      const deg = degs[slot];
      const y = midY[slot];
      if (y > ymax - crownWindow) crownWorst = Math.max(crownWorst, deg);
      else if (y > ymin + 2) midWorst = Math.max(midWorst, deg);
      else neckWorst = Math.max(neckWorst, deg);
    }
    return { ymin, ymax, openEdges, crownWorst, midWorst, neckWorst };
  } finally {
    cad.release(copy);
  }
}

describe("Issue #3175 round-2 edge cases: large offsets, narrow neck, volume integrity, and evolute refusal", () => {
  let cad: OcctKernel;
  const editorStd = { linearDeflection: 0.05, angularDeflection: 0.16 };

  beforeAll(async () => {
    const wasm = join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm");
    cad = await OcctKernel.init({ wasm });
  });

  it("offsets default head cleanly at -10 (round/sharp) and +10 sharp with full volume and closed mesh", () => {
    const def = makeHead(cad, { width: 150, depth: 190, height: 230 });
    const beforeHandles = cad.shapeCount;
    try {
      const defInRound = offsetSolid(cad, def, 10, true, "round");
      const defInSharp = offsetSolid(cad, def, 10, true, "sharp");
      const defOutRound = offsetSolid(cad, def, 10, false, "round");
      const defOutSharp = offsetSolid(cad, def, 10, false, "sharp");
      try {
        const mInRound = measureMesh(cad, defInRound, editorStd);
        const mInSharp = measureMesh(cad, defInSharp, editorStd);
        const mOutSharp = measureMesh(cad, defOutSharp, editorStd);
        for (const [tag, h, m] of [
          ["def -10 round", defInRound, mInRound],
          ["def -10 sharp", defInSharp, mInSharp],
          ["def +10 sharp", defOutSharp, mOutSharp],
        ] as const) {
          expect(cad.isValid(h), `${tag} valid`).toBe(true);
          expect(cad.subShapeCount(h, "solid"), `${tag} solid count`).toBe(1);
          expect(m.openEdges, `${tag} open edges`).toBe(0);
          expect(m.crownWorst, `${tag} std crown`).toBeLessThan(20);
          expect(m.midWorst, `${tag} std mid`).toBeLessThan(15);
        }
        expect(mInSharp.ymin).toBeCloseTo(10, 1);
        expect(mInSharp.ymax).toBeCloseTo(220, 1);
        expect(Math.abs(cad.getVolume(defInSharp) - cad.getVolume(defInRound)) / cad.getVolume(defInRound)).toBeLessThan(1e-3);

        expect(mOutSharp.ymin).toBeCloseTo(-10, 1);
        expect(mOutSharp.ymax).toBeCloseTo(240, 1);
        expect(mOutSharp.neckWorst).toBeGreaterThan(75);
        expect(cad.getVolume(defOutSharp)).toBeGreaterThan(cad.getVolume(defOutRound));
      } finally {
        cad.release(defInRound);
        cad.release(defInSharp);
        cad.release(defOutRound);
        cad.release(defOutSharp);
      }
      expect(cad.shapeCount).toBe(beforeHandles);
    } finally {
      cad.release(def);
    }
  }, 120_000);

  it("offsets narrow-neck head (0.3) outward sharp (+3 and +10) cleanly", () => {
    const neck3 = makeHead(cad, { width: 160, depth: 200, height: 240, headNeck: 0.3 });
    const beforeHandles = cad.shapeCount;
    try {
      const out3Sharp = offsetSolid(cad, neck3, 3, false, "sharp");
      const out10Round = offsetSolid(cad, neck3, 10, false, "round");
      const out10Sharp = offsetSolid(cad, neck3, 10, false, "sharp");
      try {
        const m3Sweep = measureMesh(cad, out3Sharp);
        const m3Std = measureMesh(cad, out3Sharp, editorStd);
        expect(cad.isValid(out3Sharp)).toBe(true);
        expect(m3Sweep.openEdges).toBe(0);
        expect(m3Sweep.crownWorst).toBeLessThan(20);
        expect(m3Sweep.midWorst).toBeLessThan(12);
        expect(m3Std.crownWorst).toBeLessThan(20);
        expect(m3Sweep.ymin).toBeCloseTo(-3, 1);
        expect(m3Sweep.ymax).toBeCloseTo(243, 1);

        const m10Std = measureMesh(cad, out10Sharp, editorStd);
        expect(cad.isValid(out10Sharp)).toBe(true);
        expect(m10Std.openEdges).toBe(0);
        expect(m10Std.crownWorst).toBeLessThan(20);
        expect(m10Std.midWorst).toBeLessThan(12);
        expect(m10Std.ymin).toBeCloseTo(-10, 1);
        expect(m10Std.ymax).toBeCloseTo(250, 1);
        expect(cad.getVolume(out10Sharp)).toBeGreaterThan(cad.getVolume(out10Round));
      } finally {
        cad.release(out3Sharp);
        cad.release(out10Round);
        cad.release(out10Sharp);
      }
      expect(cad.shapeCount).toBe(beforeHandles);
    } finally {
      cad.release(neck3);
    }
  }, 120_000);

  it("preserves full outward volume on crown 0.2 +10 sharp and refuses evolute folds on crown 0.7 +10 quickly", () => {
    const crown2 = makeHead(cad, { width: 150, depth: 190, height: 230, headCrown: 0.2 });
    const crown7 = makeHead(cad, { width: 150, depth: 190, height: 230, headCrown: 0.7 });
    const beforeHandles = cad.shapeCount;
    try {
      const c2Round = offsetSolid(cad, crown2, 10, false, "round");
      const c2Sharp = offsetSolid(cad, crown2, 10, false, "sharp");
      try {
        expect(cad.isValid(c2Sharp)).toBe(true);
        expect(cad.getVolume(c2Sharp)).toBeGreaterThan(cad.getVolume(c2Round));
        const m = measureMesh(cad, c2Sharp);
        expect(m.openEdges).toBe(0);
        expect(m.crownWorst).toBeLessThan(20);
      } finally {
        cad.release(c2Round);
        cad.release(c2Sharp);
      }

      const rawArc8 = cad.offset(crown7, 8, 1e-6, JoinType.Arc);
      const rawArc10 = cad.offset(crown7, 10, 1e-6, JoinType.Arc);
      try {
        expect(offsetSurfaceFolded(cad, crown7, rawArc8, 8)).toBe(false);
        expect(offsetSurfaceFolded(cad, crown7, rawArc10, 10)).toBe(true);
      } finally {
        cad.release(rawArc8);
        cad.release(rawArc10);
      }

      const refuseStart = Date.now();
      expect(() => offsetSolid(cad, crown7, 10, false, "round")).toThrow(/cannot be grown or shrunk/i);
      expect(() => offsetSolid(cad, crown7, 10, false, "sharp")).toThrow(/cannot be grown or shrunk/i);
      expect(Date.now() - refuseStart).toBeLessThan(15_000);

      expect(cad.shapeCount).toBe(beforeHandles);
    } finally {
      cad.release(crown2);
      cad.release(crown7);
    }
  }, 120_000);
});
