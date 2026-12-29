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
 * Issue #3175: Offsetting (or hollowing) an oval head folded its crown along the seam because the smooth loft through
 * ellipses ends in a tiny flat disc (0.8 % of the half width), and OCCT's JoinType.Intersection (as well as
 * BRepOffset_MakeOffset inside cad.shell) extends the underlying B-spline surface past that disc, detaching the seam
 * edge or corrugating the crown. Inward round offsets on some sizes were also falsely rejected by loose exact bounds
 * on the trimmed offset face and fell back to the folded sharp join.
 */

function makeHead(cad: OcctKernel, extra: Partial<WorkplaneShape>): ShapeHandle {
  const width = extra.width ?? 150;
  const depth = extra.depth ?? 190;
  const height = extra.height ?? 230;
  const shape = {
    id: "head-3175",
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

/** Measures mesh bounds, open edges, and largest dihedral angles on the crown, mid-wall, and bottom neck rim. */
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
    let xmin = Infinity, xmax = -Infinity, ymin = Infinity, ymax = -Infinity, zmin = Infinity, zmax = -Infinity;
    for (let i = 0; i < P.length; i += 3) {
      if (P[i] < xmin) xmin = P[i]; if (P[i] > xmax) xmax = P[i];
      if (P[i + 1] < ymin) ymin = P[i + 1]; if (P[i + 1] > ymax) ymax = P[i + 1];
      if (P[i + 2] < zmin) zmin = P[i + 2]; if (P[i + 2] > zmax) zmax = P[i + 2];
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
    const triCount = Math.floor(I.length / 3);
    const maxSlots = Math.max(16, triCount * 3);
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
    return { xmin, xmax, ymin, ymax, zmin, zmax, openEdges, crownWorst, midWorst, neckWorst };
  } finally {
    cad.release(copy);
  }
}

/** Area of the bottom planar face sitting at y = ymin. */
function bottomFaceArea(cad: OcctKernel, shape: ShapeHandle, ymin: number) {
  const faces = cad.getSubShapes(shape, "face");
  try {
    let area = 0;
    for (const face of faces) {
      if (cad.surfaceType(face) !== "plane") continue;
      const box = cad.getBoundingBox(face, { precise: false });
      if (Math.abs(box.ymin - ymin) < 0.05 && Math.abs(box.ymax - ymin) < 0.05) {
        area += cad.getSurfaceArea(face);
      }
    }
    return area;
  } finally {
    faces.forEach((face) => cad.release(face));
  }
}

const HEAD_CASES: Array<{ label: string; extra: Partial<WorkplaneShape>; width: number; depth: number; height: number }> = [
  {
    label: "reporter 241x278x303",
    extra: { width: 241, depth: 278, height: 303, headJaw: 0.8733333333333333, headNeck: 1 },
    width: 241,
    depth: 278,
    height: 303,
  },
  {
    label: "247x285x303",
    extra: { width: 247, depth: 285, height: 303, headJaw: 0.8733333333333333, headNeck: 1 },
    width: 247,
    depth: 285,
    height: 303,
  },
  {
    label: "default 150x190x230",
    extra: { width: 150, depth: 190, height: 230 },
    width: 150,
    depth: 190,
    height: 230,
  },
  {
    label: "straight neck 150x190x230",
    extra: { width: 150, depth: 190, height: 230, headNeckStraight: true },
    width: 150,
    depth: 190,
    height: 230,
  },
];

describe("Issue #3175: oval head offset and shell keep the crown smooth", () => {
  let cad: OcctKernel;

  beforeAll(async () => {
    const wasm = join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm");
    cad = await OcctKernel.init({ wasm });
  });

  it.each(HEAD_CASES)("offsets cleanly (+3 sharp, +3 round, -3 round, -3 sharp) with sharp neck on sharp ($label)", ({ label, extra, width, depth, height }) => {
    const solid = makeHead(cad, extra);
    const beforeHandles = cad.shapeCount;
    try {
      const baseVol = cad.getVolume(solid);
      const baseBottomArea = bottomFaceArea(cad, solid, 0);

      const grownRound = offsetSolid(cad, solid, 3, false, "round");
      const grownSharp = offsetSolid(cad, solid, 3, false, "sharp");
      const shrunkRound = offsetSolid(cad, solid, 3, true, "round");
      const shrunkSharp = offsetSolid(cad, solid, 3, true, "sharp");
      try {
        const volRoundOut = cad.getVolume(grownRound);
        const volSharpOut = cad.getVolume(grownSharp);
        const volRoundIn = cad.getVolume(shrunkRound);
        const volSharpIn = cad.getVolume(shrunkSharp);

        const mRoundOut = measureMesh(cad, grownRound);
        const mSharpOut = measureMesh(cad, grownSharp);
        const mRoundIn = measureMesh(cad, shrunkRound);
        const mSharpIn = measureMesh(cad, shrunkSharp);

        // Smooth crown on all four offsets (base heads themselves sit at 12.4-14.8 deg at the tiny cap rim).
        expect(mRoundOut.crownWorst, `${label} +3 round crown`).toBeLessThan(20);
        expect(mSharpOut.crownWorst, `${label} +3 sharp crown`).toBeLessThan(20);
        expect(mRoundIn.crownWorst, `${label} -3 round crown`).toBeLessThan(20);
        expect(mSharpIn.crownWorst, `${label} -3 sharp crown`).toBeLessThan(20);
        // Splice seam at mid-height stays smooth too.
        expect(mSharpOut.midWorst, `${label} +3 sharp mid`).toBeLessThan(12);

        // Closed valid single solids with zero open mesh edges.
        for (const [tag, h, m] of [
          ["+3 round", grownRound, mRoundOut],
          ["+3 sharp", grownSharp, mSharpOut],
          ["-3 round", shrunkRound, mRoundIn],
          ["-3 sharp", shrunkSharp, mSharpIn],
        ] as const) {
          expect(cad.isValid(h), `${label} ${tag} valid`).toBe(true);
          expect(cad.subShapeCount(h, "solid"), `${label} ${tag} solid count`).toBe(1);
          expect(m.openEdges, `${label} ${tag} open edges`).toBe(0);
        }

        // Exact bounding box extents.
        expect(mRoundOut.ymin, `${label} +3 round ymin`).toBeCloseTo(-3, 1);
        expect(mRoundOut.ymax, `${label} +3 round ymax`).toBeCloseTo(height + 3, 1);
        expect(mRoundOut.xmax - mRoundOut.xmin, `${label} +3 round width`).toBeCloseTo(width + 6, 1);
        expect(mRoundOut.zmax - mRoundOut.zmin, `${label} +3 round depth`).toBeCloseTo(depth + 6, 1);

        expect(mSharpOut.ymin, `${label} +3 sharp ymin`).toBeCloseTo(-3, 1);
        expect(mSharpOut.ymax, `${label} +3 sharp ymax`).toBeCloseTo(height + 3, 1);
        expect(mSharpOut.xmax - mSharpOut.xmin, `${label} +3 sharp width`).toBeGreaterThanOrEqual(width + 6 - 0.15);
        expect(mSharpOut.zmax - mSharpOut.zmin, `${label} +3 sharp depth`).toBeGreaterThanOrEqual(depth + 6 - 0.15);

        expect(mRoundIn.ymin, `${label} -3 round ymin`).toBeCloseTo(3, 1);
        expect(mRoundIn.ymax, `${label} -3 round ymax`).toBeCloseTo(height - 3, 1);
        expect(mRoundIn.xmax - mRoundIn.xmin, `${label} -3 round width`).toBeCloseTo(width - 6, 1);
        expect(mRoundIn.zmax - mRoundIn.zmin, `${label} -3 round depth`).toBeCloseTo(depth - 6, 1);

        expect(mSharpIn.ymin, `${label} -3 sharp ymin`).toBeCloseTo(3, 1);
        expect(mSharpIn.ymax, `${label} -3 sharp ymax`).toBeCloseTo(height - 3, 1);
        expect(mSharpIn.xmax - mSharpIn.xmin, `${label} -3 sharp width`).toBeCloseTo(width - 6, 1);
        expect(mSharpIn.zmax - mSharpIn.zmin, `${label} -3 sharp depth`).toBeCloseTo(depth - 6, 1);

        // Volumes match the round offset closely; sharp outward adds the sharp neck corner ring.
        expect(volRoundOut).toBeGreaterThan(baseVol);
        expect(volSharpOut, `${label} +3 sharp vol > round`).toBeGreaterThan(volRoundOut);
        expect(volSharpOut / volRoundOut, `${label} +3 sharp vol ratio`).toBeLessThan(1.01);
        expect(volRoundIn).toBeLessThan(baseVol);
        expect(Math.abs(volSharpIn - volRoundIn) / volRoundIn, `${label} -3 sharp vs round vol`).toBeLessThan(1e-3);

        // Neck edge stays sharp with "sharp" (sharp dihedral angle at bottom rim and wider bottom plane than round).
        const sharpBottomArea = bottomFaceArea(cad, grownSharp, -3);
        const roundBottomArea = bottomFaceArea(cad, grownRound, -3);
        expect(roundBottomArea, `${label} +3 round bottom area`).toBeCloseTo(baseBottomArea, 0);
        expect(sharpBottomArea, `${label} +3 sharp bottom area > round`).toBeGreaterThan(roundBottomArea * 1.04);
        expect(mSharpOut.neckWorst, `${label} +3 sharp neck angle`).toBeGreaterThan(75);
        expect(mRoundOut.neckWorst, `${label} +3 round neck angle`).toBeLessThan(20);
        expect(mSharpIn.neckWorst, `${label} -3 sharp neck angle`).toBeGreaterThan(75);
      } finally {
        cad.release(grownRound);
        cad.release(grownSharp);
        cad.release(shrunkRound);
        cad.release(shrunkSharp);
      }
      expect(cad.shapeCount, `${label} handle leak`).toBe(beforeHandles);
    } finally {
      cad.release(solid);
    }
  }, 120_000);

  it("flags folded raw OCCT offsets and leaves clean offsets and ordinary solids untouched", () => {
    const rep = makeHead(cad, HEAD_CASES[0].extra);
    const def = makeHead(cad, HEAD_CASES[2].extra);
    const flatTop = makeHead(cad, { width: 150, depth: 190, height: 230, headTop: 0.3 });
    const box = cad.makeBox(40, 30, 20);
    const beforeHandles = cad.shapeCount;
    try {
      const rawRepFold = cad.offset(rep, 3, 1e-6, JoinType.Intersection);
      const rawDefFold = cad.offset(def, 3, 1e-6, JoinType.Intersection);
      const cleanRepSharp = offsetSolid(cad, rep, 3, false, "sharp");
      const cleanRepIn = offsetSolid(cad, rep, 3, true, "sharp");
      const flatTopSharp = offsetSolid(cad, flatTop, 3, false, "sharp");
      const grownBox = offsetSolid(cad, box, 2, false, "sharp");
      try {
        expect(offsetSurfaceFolded(cad, rep, rawRepFold, 3)).toBe(true);
        expect(offsetSurfaceFolded(cad, def, rawDefFold, 3)).toBe(true);
        expect(offsetSurfaceFolded(cad, rep, cleanRepSharp, 3)).toBe(false);
        expect(offsetSurfaceFolded(cad, rep, cleanRepIn, 3)).toBe(false);
        expect(offsetSurfaceFolded(cad, flatTop, flatTopSharp, 3)).toBe(false);
        expect(offsetSurfaceFolded(cad, box, grownBox, 2)).toBe(false);
        // Flat-top head takes the direct single-offset path (3 faces, no splice).
        expect(cad.subShapeCount(flatTopSharp, "face")).toBe(3);
      } finally {
        cad.release(rawRepFold);
        cad.release(rawDefFold);
        cad.release(cleanRepSharp);
        cad.release(cleanRepIn);
        cad.release(flatTopSharp);
        cad.release(grownBox);
      }
      expect(cad.shapeCount).toBe(beforeHandles);
    } finally {
      cad.release(rep);
      cad.release(def);
      cad.release(flatTop);
      cad.release(box);
    }
  }, 120_000);
});
