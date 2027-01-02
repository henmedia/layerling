// The tests of audit-gp57-04-stepHeavyWallTransform.part1.e2e.ts to part2.e2e.ts, which share them out via partOfTests.ts.
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { gunzipSync } from "node:zlib";
import { afterEach, beforeAll, describe, expect, vi } from "vitest";
import { itOfPart } from "../unit/partOfTests";
const it = itOfPart([1, 2]);
import Manifold from "manifold-3d";
import type { OcctKernel, ShapeHandle } from "occt-wasm";
import { applyCadTransform } from "@/lib/cadModifierRuntime";
import { heldByMesh } from "@/lib/cadQuickVolume";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Audit gp57-04: stretching or exporting a sideways-shrunk smooth loft (LI from #3296, which holds degree-14
 * written-out B-spline walls with >5,000 poles) in a resized group with holes ran OCCT's generalTransform
 * (corrupting two heavy walls and taking ~5s) and brep.rotate in toCadZUp (making the solid invalid), which
 * caused STEP read-back to fall back to facettedBrep (17,000+ triangles, 55-152s). Transforming heavy B-spline
 * poles directly and using an exact 90° Z-up matrix keeps the smooth B-Rep valid and cuts export time to ~4-5s.
 */

// Pre-shrunk result of offsetSolidSideways(cad, smooth-loft-sideways-3296.brep.gz, 3, true, "round") (gp57-18).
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
let liShape: WorkplaneShape;
let liBox: { xmin: number; xmax: number; ymin: number; ymax: number; zmin: number; zmax: number };

function buildLiGroup(op: "thru" | "two" | "edge" | "post"): WorkplaneShape {
  const W = liBox.xmax - liBox.xmin;
  const D = liBox.zmax - liBox.zmin;
  const H = liBox.ymax - liBox.ymin;
  const cx = (liBox.xmin + liBox.xmax) / 2;
  const cz = (liBox.zmin + liBox.zmax) / 2;
  const base = { color: "#3b82f6", rotation: 0 };
  const r = Math.min(W, H) * 0.14;
  const cyl = (id: string, x: number, y: number, h: number, hole: boolean) => ({
    ...base,
    id,
    name: id,
    kind: "cylinder",
    x,
    z: cz,
    elevation: y,
    size: r,
    width: r,
    depth: r,
    height: h,
    hole,
  }) as unknown as WorkplaneShape;
  const parts: WorkplaneShape[] = {
    thru: [cyl("h", cx, liBox.ymin - 5, H + 10, true)],
    two: [cyl("h", cx - W * 0.15, liBox.ymin - 5, H + 10, true), cyl("k", cx + W * 0.15, liBox.ymin - 5, H + 10, true)],
    edge: [cyl("h", liBox.xmin + 0.3, liBox.ymin - 5, H + 10, true)],
    post: [cyl("p", cx, liBox.ymax - 6, 12, false)],
  }[op];
  return {
    ...base,
    id: `g-${op}`,
    name: `g-${op}`,
    kind: "group",
    multicolor: false,
    x: cx,
    z: cz,
    elevation: liBox.ymin,
    size: W,
    width: W,
    depth: D,
    height: H,
    groupedShapes: [liShape, ...parts],
  } as unknown as WorkplaneShape;
}

describe("audit gp57-04: STEP export and affine transform of heavy B-spline walls (LI)", () => {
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
    const copy = cad.copy(shrunk);
    const { positions, indices } = cad.tessellate(copy, { linearDeflection: 0.05, angularDeflection: 0.2 });
    cad.release(copy);
    cad.release(shrunk);

    const W = liBox.xmax - liBox.xmin;
    const D = liBox.zmax - liBox.zmin;
    const H = liBox.ymax - liBox.ymin;
    const cx = (liBox.xmin + liBox.xmax) / 2;
    const cz = (liBox.zmin + liBox.zmax) / 2;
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

  it("keeps heavy B-spline walls valid and exact under non-uniform scale and mirroring, with fallback on error", () => {
    const raw = cad.fromBREP(liBrep);
    const H = liBox.ymax - liBox.ymin;
    const sy = H / (H + 10);
    const stretched = applyCadTransform(cad, raw, [1, 0, 0, 0, 0, sy, 0, 0, 0, 0, 1, 0]);
    const mirrored = applyCadTransform(cad, raw, [-1, 0, 0, 0, 0, sy, 0, 0, 0, 0, 1, 0]);
    try {
      expect(cad.isSolid(stretched)).toBe(true);
      expect(cad.isValid(stretched)).toBe(true);
      expect(cad.isSolid(mirrored)).toBe(true);
      expect(cad.isValid(mirrored)).toBe(true);

      const rawFaces = cad.getSubShapes(raw, "face");
      const movedFaces = cad.getSubShapes(stretched, "face");
      try {
        expect(movedFaces.length).toBe(rawFaces.length);
        let maxErr = 0;
        for (let i = 0; i < rawFaces.length; i += 1) {
          if (cad.surfaceType(rawFaces[i]) !== "bspline") continue;
          const d = cad.surfaceData(rawFaces[i]);
          if (d.kind !== "bspline" || d.bspline.poles.length * (d.bspline.poles[0]?.length ?? 0) < 2000) continue;
          const { uMin, uMax, vMin, vMax } = cad.uvBounds(rawFaces[i]);
          for (let a = 1; a <= 5; a += 1) {
            const u = uMin + ((uMax - uMin) * a) / 6;
            for (let b = 1; b <= 5; b += 1) {
              const v = vMin + ((vMax - vMin) * b) / 6;
              const p0 = cad.pointOnSurface(rawFaces[i], u, v);
              const p1 = cad.pointOnSurface(movedFaces[i], u, v);
              maxErr = Math.max(maxErr, Math.hypot(p1.x - p0.x, p1.y - p0.y * sy, p1.z - p0.z));
            }
          }
        }
        expect(maxErr).toBeLessThan(0.01);
      } finally {
        for (const f of rawFaces) cad.release(f);
        for (const f of movedFaces) cad.release(f);
      }

      const vRaw = heldByMesh(cad, raw)!;
      const vStretched = heldByMesh(cad, stretched)!;
      const vMirrored = heldByMesh(cad, mirrored)!;
      expect(Math.abs(vStretched.volume - vRaw.volume * sy) / (vRaw.volume * sy)).toBeLessThan(0.005);
      expect(Math.abs(vMirrored.volume - vRaw.volume * sy) / (vRaw.volume * sy)).toBeLessThan(0.005);

      // Non-memory-fault error in the new path falls back cleanly to cad.generalTransform.
      const gtSpy = vi.spyOn(cad, "generalTransform");
      vi.spyOn(cad, "nurbsSurface").mockImplementationOnce(() => {
        throw new Error("simulated nurbs failure");
      });
      const fallback = applyCadTransform(cad, raw, [1, 0, 0, 0, 0, sy, 0, 0, 0, 0, 1, 0]);
      try {
        expect(gtSpy).toHaveBeenCalledWith(raw, [1, 0, 0, 0, 0, sy, 0, 0, 0, 0, 1, 0]);
        expect(cad.subShapeCount(fallback, "face")).toBeGreaterThan(0);
      } finally {
        cad.release(fallback);
      }
    } finally {
      cad.release(mirrored);
      cad.release(stretched);
      cad.release(raw);
    }
  });

  it("exports LI with thru hole, two holes, edge hole, and post as valid smooth B-Rep STEP without faceting", async () => {
    const { exportShapesToStep } = await import("@/lib/stepExport");
    for (const [op, minFaces] of [["thru", 37], ["two", 38], ["edge", 37], ["post", 38]] as const) {
      const { blob, skipped } = await exportShapesToStep([buildLiGroup(op)]);
      expect(skipped).toEqual([]);
      const step = await blob.text();
      const back = cad.importStep(step);
      try {
        const solids = cad.isSolid(back) ? [back] : cad.getSubShapes(back, "solid");
        expect(solids.length).toBe(1);
        expect(cad.isValid(back)).toBe(true);
        // Must stay a smooth B-Rep (~37-41 faces), not fall back to 17,000+ faceted triangles.
        const faceCount = cad.subShapeCount(back, "face");
        expect(faceCount).toBeGreaterThanOrEqual(minFaces);
        expect(faceCount).toBeLessThan(100);
        expect(heldByMesh(cad, solids[0])).not.toBeNull();
        for (const s of solids) if (s !== back) cad.release(s);
      } finally {
        cad.release(back);
      }
    }
  });
});
