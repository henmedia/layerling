import { beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { OcctKernel, type ShapeHandle } from "occt-wasm";
import type { WorkplaneShape } from "@/types/layerling";
import { cadModifierProfileForShape } from "@/lib/cadProfileExtrusion";
import { profileExtrusionSolid } from "@/lib/cadProfileSolid";
import { applyCadTransform } from "@/lib/cadModifierRuntime";
import { shellSolid, shellSolidOutward } from "@/lib/cadShell";

/*
 * Issue #3175: Hollowing an oval head (inward round/sharp and outward sharp) folded the crown along the seam because
 * OCCT's thick-solid shell enlarged the underlying B-spline past the tiny 0.8 % crown disc, and inward cavities fell
 * back to the folded Intersection join when exact bounds on the trimmed offset face were slightly loose.
 */

function makeHead(cad: OcctKernel, extra: Partial<WorkplaneShape>): ShapeHandle {
  const width = extra.width ?? 150;
  const depth = extra.depth ?? 190;
  const height = extra.height ?? 230;
  const shape = {
    id: "head-shell-3175",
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

/** Measures open mesh edges and largest dihedral angle in the top 60 mm crown window at 0.05/0.05 deflection. */
function measureCrown(cad: OcctKernel, shape: ShapeHandle, crownWindow = 60) {
  const copy = cad.copy(shape);
  try {
    const mesh = cad.tessellate(copy, { linearDeflection: 0.05, angularDeflection: 0.05 });
    const P = mesh.positions;
    const I = mesh.indices;
    let ymax = -Infinity;
    for (let i = 1; i < P.length; i += 3) if (P[i] > ymax) ymax = P[i];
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
    for (let slot = 0; slot < slots; slot += 1) {
      if (edgeCount[slot] !== 2) {
        openEdges += 1;
        continue;
      }
      if (midY[slot] > ymax - crownWindow) crownWorst = Math.max(crownWorst, degs[slot]);
    }
    return { openEdges, crownWorst };
  } finally {
    cad.release(copy);
  }
}

const HEAD_CASES: Array<{ label: string; extra: Partial<WorkplaneShape> }> = [
  { label: "reporter 241x278x303", extra: { width: 241, depth: 278, height: 303, headJaw: 0.8733333333333333, headNeck: 1 } },
  { label: "247x285x303", extra: { width: 247, depth: 285, height: 303, headJaw: 0.8733333333333333, headNeck: 1 } },
  { label: "default 150x190x230", extra: { width: 150, depth: 190, height: 230 } },
  { label: "straight neck 150x190x230", extra: { width: 150, depth: 190, height: 230, headNeckStraight: true } },
];

describe("Issue #3175: hollowing an oval head keeps the crown smooth", () => {
  let cad: OcctKernel;

  beforeAll(async () => {
    const wasm = join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm");
    cad = await OcctKernel.init({ wasm });
  });

  it.each(HEAD_CASES)("hollows without folding the crown ($label)", ({ label, extra }) => {
    const solid = makeHead(cad, extra);
    const beforeHandles = cad.shapeCount;
    try {
      const baseVol = cad.getVolume(solid);
      const runs: Array<[string, ShapeHandle]> = [];
      try {
        runs.push(["shell in round", shellSolid(cad, solid, 3, "bottom", "round")]);
        if (label === "reporter 241x278x303") {
          runs.push(["shell in sharp", shellSolid(cad, solid, 3, "bottom", "sharp")]);
          runs.push(["shell out sharp", shellSolidOutward(cad, solid, 3, "bottom", "sharp")]);
        } else if (label === "default 150x190x230") {
          runs.push(["shell out sharp", shellSolidOutward(cad, solid, 3, "bottom", "sharp")]);
        }
        for (const [tag, h] of runs) {
          expect(cad.isValid(h), `${label} ${tag} valid`).toBe(true);
          expect(cad.getVolume(h), `${label} ${tag} volume`).toBeLessThan(baseVol * 0.25);
          const m = measureCrown(cad, h);
          expect(m.openEdges, `${label} ${tag} open edges`).toBe(0);
          expect(m.crownWorst, `${label} ${tag} crown`).toBeLessThan(20);
        }
      } finally {
        runs.forEach(([, h]) => cad.release(h));
      }
      expect(cad.shapeCount, `${label} shell handle leak`).toBe(beforeHandles);
    } finally {
      cad.release(solid);
    }
  }, 120_000);
});
