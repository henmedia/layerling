import { beforeAll, describe, expect, it, vi } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import type { OcctKernel } from "occt-wasm";
import type { WorkplaneShape } from "@/types/layerling";
import { fuzzyFuse } from "@/lib/cadFuzzyCut";
import { profileExtrusionSolid } from "@/lib/cadProfileSolid";
import { sceneShape } from "@/lib/shapeCatalog";

/*
 * Audit gp15-03: In stepExport.ts, `checkedCut` (the fallback of `cutWithMeshHoles` when the plain cut
 * fails or yields an invalid body) passed the caller's `body` handle directly into `checkedHoleCut` with
 * `fuzzyOnCopy = false`. On a near-flush joined body (#2847), the fuzzy cut widened `body`'s tolerances
 * in place and missed the hole, so the plain cut attempt after it missed the hole too, exporting the
 * STEP solid with the hole filled in.
 */

let rawKernel: OcctKernel | null = null;
let failNextCutAll = false;

vi.mock("@/lib/brepKernel", async () => {
  const brep = await import("brepjs");
  const { OcctKernel } = await import("occt-wasm");
  const wasm = join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm");
  let ready: Promise<typeof brep> | null = null;
  return {
    occtKernel: () => rawKernel,
    dropOcctKernel: () => undefined,
    loadBrepWithOcct: () =>
      (ready ??= (async () => {
        const kernel = await OcctKernel.init({ wasm });
        rawKernel = kernel;
        brep.registerKernel("occt-wasm", brep.OcctWasmAdapter.fromKernel(kernel));
        return {
          ...brep,
          cutAll: ((...args: Parameters<typeof brep.cutAll>) => {
            if (failNextCutAll) {
              failNextCutAll = false;
              return { ok: false, error: new Error("simulated plain cut failure") };
            }
            return brep.cutAll(...args);
          }) as typeof brep.cutAll,
        };
      })()),
  };
});

let brep: typeof import("brepjs");
let exportShapesToStep: typeof import("@/lib/stepExport").exportShapesToStep;

beforeAll(async () => {
  brep = await import("brepjs");
  ({ exportShapesToStep } = await import("@/lib/stepExport"));
  const { loadBrepWithOcct } = await import("@/lib/brepKernel");
  await loadBrepWithOcct();
});

function boxMeshPositions(w: number, h: number, d: number): Float32Array {
  const x0 = -w / 2, x1 = w / 2, y0 = 0, y1 = h, z0 = -d / 2, z1 = d / 2;
  return new Float32Array([
    // bottom
    x0, y0, z0, x1, y0, z0, x1, y0, z1, x0, y0, z0, x1, y0, z1, x0, y0, z1,
    // top
    x0, y1, z0, x1, y1, z1, x1, y1, z0, x0, y1, z0, x0, y1, z1, x1, y1, z1,
    // front (z1)
    x0, y0, z1, x1, y0, z1, x1, y1, z1, x0, y0, z1, x1, y1, z1, x0, y1, z1,
    // back (z0)
    x0, y0, z0, x1, y1, z0, x1, y0, z0, x0, y0, z0, x0, y1, z0, x1, y1, z0,
    // right (x1)
    x1, y0, z0, x1, y1, z1, x1, y0, z1, x1, y0, z0, x1, y1, z0, x1, y1, z1,
    // left (x0)
    x0, y0, z0, x0, y0, z1, x0, y1, z1, x0, y0, z0, x0, y1, z1, x0, y1, z0,
  ]);
}

function stepShapeFromHandle(cad: OcctKernel, handle: number, id: string, name: string, hole = false): WorkplaneShape {
  const box = cad.getBoundingBox(handle as never);
  const w = box.xmax - box.xmin;
  const h = box.ymax - box.ymin;
  const d = box.zmax - box.zmin;
  const cx = (box.xmin + box.xmax) / 2;
  const cz = (box.zmin + box.zmax) / 2;
  const centered = cad.translate(handle as never, -cx, -box.ymin, -cz);
  const stepText = cad.exportStep(centered);
  cad.release(centered);
  return sceneShape({
    id,
    name,
    kind: "mesh",
    hole,
    x: cx,
    z: cz,
    elevation: box.ymin,
    width: w,
    depth: d,
    height: h,
    size: Math.max(w, d, h),
    importedMesh: {
      positions: boxMeshPositions(w, h, d),
      baseWidth: w,
      baseDepth: d,
      baseHeight: h,
      triangleCount: 12,
      sourceFormat: "step",
      brepStep: stepText,
    },
  });
}

describe("STEP export checkedCut on near-flush body (#2847, Audit gp15-03)", () => {
  it("cuts a near-flush capsule hole when cutWithMeshHoles falls back to checkedCut", async () => {
    const cad = rawKernel!;
    const b1 = cad.translate(cad.makeBox(10.000001, 33.49999999556015, 45), -6.7499997370605485 - 10.000001 / 2, 0, 14.5 - 45 / 2);
    const b2 = cad.translate(cad.makeBox(4.9999990000000025, 88, 35), -4.249999500000001 - 4.9999990000000025 / 2, 0, -15.999999761581421 - 35 / 2);
    const joined = cad.unifySameDomain(cad.simplify(fuzzyFuse(cad, b1, b2, (k, s) => k.isValid(s))));

    const rawCapsule = profileExtrusionSolid(cad, {
      kind: "extrusion",
      loops: [{
        x: 12.5,
        z: -12.5,
        segments: [
          { kind: "arc", x: 12.5, z: 12.5, cx: 12.5, cz: 0, rx: 12.5, rz: 12.5, start: -Math.PI / 2, end: Math.PI / 2 },
          { kind: "line", x: -12.5, z: 12.5 },
          { kind: "arc", x: -12.500000000000002, z: -12.5, cx: -12.5, cz: 0, rx: 12.5, rz: 12.5, start: Math.PI / 2, end: (3 * Math.PI) / 2 },
          { kind: "line", x: 12.5, z: -12.5 },
        ],
      }],
      height: 37,
      transform: [6.123233995736766e-17, -1, 0, 30.25, 1, 6.123233995736766e-17, 0, 31.78, 0, 0, 1, 14],
    });
    const capsule = cad.transform(rawCapsule, [6.123233995736766e-17, -1, 0, 30.25, 1, 6.123233995736766e-17, 0, 31.78, 0, 0, 1, 14]);

    const bodyShape = stepShapeFromHandle(cad, joined, "body2847", "NearFlushBody", false);
    const capsuleHole = stepShapeFromHandle(cad, capsule, "capsule2847", "CapsuleHole", true);
    // A small mesh hole (without brepStep) so cutWithMeshHoles runs; simulate plain cutAll failing so checkedCut runs.
    const smallMeshHole = sceneShape({
      id: "meshHole",
      name: "MeshHole",
      kind: "mesh",
      hole: true,
      x: -4.25,
      z: -20,
      elevation: 60,
      width: 10,
      depth: 4,
      height: 4,
      size: 10,
      importedMesh: {
        positions: boxMeshPositions(10, 4, 4),
        baseWidth: 10,
        baseDepth: 4,
        baseHeight: 4,
        triangleCount: 12,
        sourceFormat: "stl",
      },
    });

    failNextCutAll = true;
    try {
      const { blob, skipped, exportedCount } = await exportShapesToStep([bodyShape, capsuleHole, smallMeshHole]);
      expect(failNextCutAll).toBe(false);
      expect(skipped).toEqual([]);
      expect(exportedCount).toBe(1);
      const read = cad.importStep(await blob.text());
      expect(cad.isValid(read)).toBe(true);
      const vol = Math.abs(cad.getVolume(read));
      // Joined boxes = 28883.75 mm³; capsule takes ~3004.7 mm³, smallMeshHole takes ~80 mm³ -> ~25799 mm³.
      expect(vol).toBeLessThan(25850);
      expect(vol).toBeGreaterThan(25750);
    } finally {
      failNextCutAll = false;
    }
  }, 120_000);
});
