// The tests of audit-gp57-18-heavyWallStepAndCompound.part1.e2e.ts to part3.e2e.ts, which share them out via partOfTests.ts.
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { gunzipSync } from "node:zlib";
import { afterEach, beforeAll, describe, expect, vi } from "vitest";
import { itOfPart } from "../unit/partOfTests";
const it = itOfPart([1, 2, 3]);
import Manifold from "manifold-3d";
import type { OcctKernel, ShapeHandle } from "occt-wasm";
import { applyCadTransform } from "@/lib/cadModifierRuntime";
import { heldByMesh } from "@/lib/cadQuickVolume";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Audit gp57-18: end-to-end regressions for the two items held back from gp57-04b:
 * 1. stepExport.ts buildImportedBody & transformGroupSolid non-uniform scaling + rotation/mirroring
 *    (and exact Z-up placement in toCadZUp) on heavy degree-14 B-spline walls (LI).
 * 2. cadModifierRuntime.ts generalTransformPreservingHeavyWalls on multi-solid compounds containing
 *    at least one heavy-walled solid.
 */

const FIXTURE = join(dirname(fileURLToPath(import.meta.url)), "../fixtures/smooth-loft-sideways-3296-shrunk.brep.gz");

vi.mock("@/lib/brepKernel", async () => {
  const brep = { ...(await import("brepjs")) };
  const { OcctKernel } = await import("occt-wasm");
  const wasm = join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm");
  let ready: Promise<typeof brep> | null = null;
  let raw: OcctKernel | null = null;
  return {
    occtKernel: () => raw,
    dropOcctKernel: () => undefined,
    loadBrepWithOcct: () =>
      (ready ??= (async () => {
        raw = await OcctKernel.init({ wasm });
        brep.registerKernel("occt-wasm", brep.OcctWasmAdapter.fromKernel(raw));
        return brep;
      })()),
  };
});

let cad: OcctKernel;
let liBrep: string;
let liBox: { xmin: number; xmax: number; ymin: number; ymax: number; zmin: number; zmax: number };
let liShape: WorkplaneShape;
let liImportedStep: string;
let liBaseVol: number;

describe("audit gp57-18: heavy-wall STEP placement (group & imported) and multi-solid compounds", () => {
  beforeAll(async () => {
    const { loadBrepWithOcct, occtKernel } = await import("@/lib/brepKernel");
    await loadBrepWithOcct();
    cad = occtKernel()!;
    const runtime = await Manifold();
    runtime.setup();
    rememberManifoldRuntime(runtime);

    liBrep = gunzipSync(readFileSync(FIXTURE)).toString("utf8");
    const shrunk = cad.fromBREP(liBrep);
    liBox = cad.getBoundingBox(shrunk);
    liBaseVol = heldByMesh(cad, shrunk)!.volume;
    const copy = cad.copy(shrunk);
    const { positions, indices } = cad.tessellate(copy, { linearDeflection: 0.05, angularDeflection: 0.2 });
    cad.release(copy);
    const W = liBox.xmax - liBox.xmin;
    const D = liBox.zmax - liBox.zmin;
    const H = liBox.ymax - liBox.ymin;
    const cx = (liBox.xmin + liBox.xmax) / 2;
    const cz = (liBox.zmin + liBox.zmax) / 2;
    const centered = cad.translate(shrunk, -cx, -liBox.ymin, -cz);
    liImportedStep = cad.exportStep(centered);
    cad.release(centered);
    cad.release(shrunk);

    liShape = {
      id: "li",
      name: "LI",
      kind: "mesh",
      color: "#3b82f6",
      x: cx,
      z: cz,
      elevation: liBox.ymin,
      size: Math.max(W, D),
      width: W,
      depth: D,
      height: H,
      rotation: 0,
      cadBrep: liBrep,
      cadBrepFrame: { x: cx, z: cz, elevation: liBox.ymin, width: W, depth: D, height: H },
      importedMesh: {
        positions: Array.from(positions).map((value, index) => value - [cx, liBox.ymin, cz][index % 3]),
        indices: Array.from(indices),
        baseWidth: W,
        baseDepth: D,
        baseHeight: H,
        triangleCount: indices.length / 3,
      },
    } as unknown as WorkplaneShape;
  });

  afterEach(() => vi.restoreAllMocks());

  it("exports rotated+stretched LI+hole groups via transformGroupSolid as valid smooth STEP with zero handle leaks", async () => {
    const { exportShapesToStep } = await import("@/lib/stepExport");
    const W = liBox.xmax - liBox.xmin;
    const D = liBox.zmax - liBox.zmin;
    const H = liBox.ymax - liBox.ymin;
    const cx = (liBox.xmin + liBox.xmax) / 2;
    const cz = (liBox.zmin + liBox.zmax) / 2;
    const r = Math.min(W, H) * 0.14;
    const rotatedLiChild = { ...liShape, rotation: 30 };
    const holeCyl = {
      id: "h", name: "h", kind: "cylinder", color: "#3b82f6", rotation: 0,
      x: cx, z: cz, elevation: liBox.ymin - 5, size: r, width: r, depth: r, height: H + 10, hole: true,
    } as unknown as WorkplaneShape;

    for (const [label, extra] of [
      ["unrotated-group", { rotation: 0, rotationX: 0, rotationZ: 0 }],
      ["rotated-group", { rotation: 45, rotationX: 90, rotationZ: 30 }],
      ["mirrored-oblique-group", { rotation: 35, rotationX: 25, rotationZ: 15, mirrorX: true, mirrorY: true }],
    ] as const) {
      const grp = {
        id: label, name: label, kind: "group", multicolor: false, color: "#3b82f6",
        x: cx, z: cz, elevation: liBox.ymin,
        size: W * 1.2, width: W * 1.2, depth: D * 0.85, height: H * 0.9,
        ...extra,
        groupedShapes: [rotatedLiChild, holeCyl],
      } as unknown as WorkplaneShape;
      const before = cad.shapeCount;
      const { blob, skipped } = await exportShapesToStep([grp]);
      expect(skipped).toEqual([]);
      expect(cad.shapeCount).toBe(before);
      const back = cad.importStep(await blob.text());
      try {
        expect(cad.isValid(back)).toBe(true);
        const faces = cad.subShapeCount(back, "face");
        expect(faces).toBeGreaterThanOrEqual(37);
        expect(faces).toBeLessThan(100);
        expect(heldByMesh(cad, back)?.volume ?? 0).toBeGreaterThan(0);
      } finally {
        cad.release(back);
      }
    }
  });

  it("exports non-uniformly scaled, mirrored, and rotated STEP-imported LI with exact placement, volume, and zero handle leaks", async () => {
    const { exportShapesToStep } = await import("@/lib/stepExport");
    const W = liBox.xmax - liBox.xmin;
    const D = liBox.zmax - liBox.zmin;
    const H = liBox.ymax - liBox.ymin;

    const cases = [
      { label: "stretch-only", scale: [1.25, 0.9, 0.85] as const, extra: { rotation: 0, rotationX: 0, rotationZ: 0 } },
      { label: "stretch-rot-mirrorX", scale: [1.25, 0.9, 0.85] as const, extra: { rotation: 45, rotationX: 90, rotationZ: 30, mirrorX: true } },
      { label: "stretch-rot-mirrorYZ", scale: [1.2, 0.85, 1.1] as const, extra: { rotation: 20, rotationX: 35, rotationZ: 15, mirrorY: true, mirrorZ: true } },
    ];

    for (const { label, scale, extra } of cases) {
      const imp = {
        id: label, name: label, kind: "mesh", color: "#3b82f6",
        x: 10, z: -5, elevation: 2,
        size: Math.max(W * scale[0], D * scale[2]),
        width: W * scale[0], depth: D * scale[2], height: H * scale[1],
        ...extra,
        importedMesh: { ...liShape.importedMesh!, brepStep: liImportedStep },
      } as unknown as WorkplaneShape;

      const before = cad.shapeCount;
      const { blob, skipped } = await exportShapesToStep([imp]);
      expect(skipped).toEqual([]);
      expect(cad.shapeCount).toBe(before);

      const back = cad.importStep(await blob.text());
      try {
        expect(cad.isValid(back)).toBe(true);
        expect(cad.subShapeCount(back, "face")).toBe(36);
        const vol = heldByMesh(cad, back)!.volume;
        const expVol = liBaseVol * scale[0] * scale[1] * scale[2];
        expect(Math.abs(vol - expVol) / expVol).toBeLessThan(0.005);

        // Verify world-space Z-up bounding box matches the reference scale -> center -> mirror -> Rz -> Ry -> Rx -> translate -> Z-up transform of LI's mesh vertices.
        const pos = liShape.importedMesh!.positions;
        const h = H * scale[1];
        const mx = "mirrorX" in extra && extra.mirrorX ? -1 : 1;
        const my = "mirrorY" in extra && extra.mirrorY ? -1 : 1;
        const mz = "mirrorZ" in extra && extra.mirrorZ ? -1 : 1;
        const [cz, sz] = [Math.cos((extra.rotationZ * Math.PI) / 180), Math.sin((extra.rotationZ * Math.PI) / 180)];
        const [cy, sy] = [Math.cos((extra.rotation * Math.PI) / 180), Math.sin((extra.rotation * Math.PI) / 180)];
        const [cx, sx] = [Math.cos((extra.rotationX * Math.PI) / 180), Math.sin((extra.rotationX * Math.PI) / 180)];
        const expBb = { xmin: Infinity, xmax: -Infinity, ymin: Infinity, ymax: -Infinity, zmin: Infinity, zmax: -Infinity };
        for (let i = 0; i < pos.length; i += 3) {
          let x = pos[i] * scale[0] * mx;
          let y = (pos[i + 1] * scale[1] - h / 2) * my;
          let z = pos[i + 2] * scale[2] * mz;
          // Rz
          [x, y] = [cz * x - sz * y, sz * x + cz * y];
          // Ry
          [x, z] = [cy * x + sy * z, -sy * x + cy * z];
          // Rx
          [y, z] = [cx * y - sx * z, sx * y + cx * z];
          // world translate
          x += 10;
          y += 2 + h / 2;
          z += -5;
          // CAD Z-up (+90° about X: (x, y, z) -> (x, -z, y))
          const zx = x;
          const zy = -z;
          const zz = y;
          if (zx < expBb.xmin) expBb.xmin = zx;
          if (zx > expBb.xmax) expBb.xmax = zx;
          if (zy < expBb.ymin) expBb.ymin = zy;
          if (zy > expBb.ymax) expBb.ymax = zy;
          if (zz < expBb.zmin) expBb.zmin = zz;
          if (zz > expBb.zmax) expBb.zmax = zz;
        }
        const gotBb = cad.getBoundingBox(back);
        expect(Math.abs(gotBb.xmin - expBb.xmin)).toBeLessThan(0.5);
        expect(Math.abs(gotBb.xmax - expBb.xmax)).toBeLessThan(0.5);
        expect(Math.abs(gotBb.ymin - expBb.ymin)).toBeLessThan(0.5);
        expect(Math.abs(gotBb.ymax - expBb.ymax)).toBeLessThan(0.5);
        expect(Math.abs(gotBb.zmin - expBb.zmin)).toBeLessThan(0.5);
        expect(Math.abs(gotBb.zmax - expBb.zmax)).toBeLessThan(0.5);
      } finally {
        cad.release(back);
      }
    }
  });

  it("transforms multi-solid compounds with heavy walls per-solid and repacks a valid compound with zero handle leaks", () => {
    const W = liBox.xmax - liBox.xmin;
    const li = cad.fromBREP(liBrep);
    const box = cad.translate(cad.makeBox(15, 15, 15), liBox.xmax + 10, liBox.ymin, liBox.zmin);
    const li2 = cad.translate(li, W + 30, 0, 0);
    const boxVol = 15 * 15 * 15;

    try {
      for (const [children, mat, expScale] of [
        [[li, box], [1.2, 0, 0, 0, 0, 0.85, 0, 0, 0, 0, 1, 0], 1.2 * 0.85],
        [[box, li], [1.2, 0, 0, 0, 0, 0.85, 0, 0, 0, 0, 1, 0], 1.2 * 0.85],
        [[li, box], [-1.2, 0, 0, 0, 0, 0.85, 0, 0, 0, 0, 1, 0], 1.2 * 0.85],
        [[li, li2], [1.1, 0, 0, 0, 0, 0.9, 0, 0, 0, 0, 1, 0], 1.1 * 0.9],
      ] as const) {
        const comp = cad.makeCompound([...children]);
        const origGT = cad.generalTransform.bind(cad);
        let fellBackToWhole = false;
        const spy = vi.spyOn(cad, "generalTransform").mockImplementation((sh, m) => {
          if (sh === comp) fellBackToWhole = true;
          return origGT(sh, m);
        });
        const beforeHandles = cad.shapeCount;
        const moved = applyCadTransform(cad, comp, [...mat]);
        spy.mockRestore();
        try {
          expect(fellBackToWhole).toBe(false);
          expect(cad.isCompound(moved)).toBe(true);
          expect(cad.isValid(moved)).toBe(true);
          expect(cad.subShapeCount(moved, "solid")).toBe(children.length);
          const outSolids = cad.getSubShapes(moved, "solid");
          const outVol = outSolids.reduce((sum, s) => sum + (heldByMesh(cad, s)?.volume ?? 0), 0);
          for (const s of outSolids) cad.release(s);
          const expVol = children.reduce((sum, c) => sum + (c === box ? boxVol : liBaseVol), 0) * expScale;
          expect(Math.abs(outVol - expVol) / expVol).toBeLessThan(0.005);

          const back = cad.importStep(cad.exportStep(moved));
          try {
            expect(cad.isValid(back)).toBe(true);
            expect(cad.subShapeCount(back, "solid")).toBe(children.length);
          } finally {
            cad.release(back);
          }
        } finally {
          cad.release(moved);
          expect(cad.shapeCount).toBe(beforeHandles);
          cad.release(comp);
        }
      }
    } finally {
      cad.release(li2);
      cad.release(box);
      cad.release(li);
    }
  });
});
