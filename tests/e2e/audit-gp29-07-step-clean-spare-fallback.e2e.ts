import { beforeAll, describe, expect, it, vi } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import type { OcctKernel } from "occt-wasm";
import type { WorkplaneShape } from "@/types/layerling";
import { sceneShape } from "@/lib/shapeCatalog";

/*
 * Audit gp29-07: In stepExport.ts, `cutWithMeshHoles` ran plain `cutBodies` on the live `body` handle
 * (where OCCT can widen vertex/edge tolerances in-place to ~10 mm on an unsound cut). When `checkedCut`
 * then failed and `exactIndices.length === 0`, line 1308 returned the poisoned `body` and deleted the clean
 * `spareBody`, emitting a STEP file with 5 mm confusion accuracy (`UNCERTAINTY_MEASURE_WITH_UNIT`) and a
 * poisoned B-Rep handle. Likewise, when `cutWithMeshHoles` (with `exactIndices.length > 0`) or `cutExactHoles`
 * returned `null`, `buildScope` fell back to the poisoned `part.solid` instead of the untouched `spareBody`.
 */

let rawKernel: OcctKernel | null = null;
let cutAllHook: ((callIndex: number, orig: () => unknown, args: unknown[]) => unknown) | null = null;
let cutAllCalls = 0;

vi.mock("@/lib/brepKernel", async () => {
  const brep = await import("brepjs");
  const { OcctKernel } = await import("occt-wasm");
  const wasm = join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm");
  let ready: Promise<typeof brep> | null = null;
  return {
    occtKernel: () => rawKernel,
    dropOcctKernel: () => {},
    loadBrepWithOcct: () =>
      (ready ??= (async () => {
        const kernel = await OcctKernel.init({ wasm });
        rawKernel = kernel;
        brep.registerKernel("occt-wasm", brep.OcctWasmAdapter.fromKernel(kernel));
        return {
          ...brep,
          cutAll: ((...args: Parameters<typeof brep.cutAll>) => {
            cutAllCalls += 1;
            const orig = () => brep.cutAll(...args);
            if (cutAllHook) return cutAllHook(cutAllCalls, orig, args);
            return orig();
          }) as typeof brep.cutAll,
        };
      })()),
  };
});

let exportShapesToStep: typeof import("@/lib/stepExport").exportShapesToStep;

beforeAll(async () => {
  ({ exportShapesToStep } = await import("@/lib/stepExport"));
  const { loadBrepWithOcct } = await import("@/lib/brepKernel");
  await loadBrepWithOcct();
});

function boxMeshPositions(w: number, h: number, d: number): Float32Array {
  const x0 = -w / 2, x1 = w / 2, y0 = 0, y1 = h, z0 = -d / 2, z1 = d / 2;
  return new Float32Array([
    x0, y0, z0, x1, y0, z0, x1, y0, z1, x0, y0, z0, x1, y0, z1, x0, y0, z1,
    x0, y1, z0, x1, y1, z1, x1, y1, z0, x0, y1, z0, x0, y1, z1, x1, y1, z1,
    x0, y0, z1, x1, y0, z1, x1, y1, z1, x0, y0, z1, x1, y1, z1, x0, y1, z1,
    x0, y0, z0, x1, y1, z0, x1, y0, z0, x0, y0, z0, x0, y1, z0, x1, y1, z0,
    x1, y0, z0, x1, y1, z1, x1, y0, z1, x1, y0, z0, x1, y1, z0, x1, y1, z1,
    x0, y0, z0, x0, y0, z1, x0, y1, z1, x0, y0, z0, x0, y1, z1, x0, y1, z0,
  ]);
}

function bakedBrepShapeFromHandle(cad: OcctKernel, handle: number, id: string, name: string, hole = false): WorkplaneShape {
  const box = cad.getBoundingBox(handle as never);
  const w = box.xmax - box.xmin;
  const h = box.ymax - box.ymin;
  const d = box.zmax - box.zmin;
  const cx = (box.xmin + box.xmax) / 2;
  const cz = (box.zmin + box.zmax) / 2;
  return {
    ...sceneShape({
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
        sourceFormat: "stl",
      },
    }),
    cadBrep: cad.toBREP(handle as never),
  };
}

function stepUncertainties(stepText: string): number[] {
  return [...stepText.matchAll(/UNCERTAINTY_MEASURE_WITH_UNIT\(LENGTH_MEASURE\(([^)]+)\)/g)].map((m) => Number(m[1]));
}

function makePoisonedRotCylAndMeshHole(cad: OcctKernel) {
  const rotCyl = cad.rotate(
    cad.translate(cad.makeCylinder(10, 20), 10, 10, 0),
    { point: { x: 10, y: 10, z: 10 }, direction: { x: 1, y: 0, z: 0 } },
    1e-7,
  );
  const bodyShape = bakedBrepShapeFromHandle(cad, rotCyl, "rotcyl-body", "RotCylBody", false);
  cad.release(rotCyl);
  const meshHole = sceneShape({
    id: "mesh-box-hole",
    name: "MeshBoxHole",
    kind: "mesh",
    hole: true,
    x: 10,
    z: 10,
    elevation: 0,
    width: 20,
    depth: 20,
    height: 20,
    size: 20,
    importedMesh: {
      positions: boxMeshPositions(20, 20, 20),
      baseWidth: 20,
      baseDepth: 20,
      baseHeight: 20,
      triangleCount: 12,
      sourceFormat: "stl",
    },
  });
  return { bodyShape, meshHole };
}

describe("STEP export clean spareBody fallback after failed hole cuts (Audit gp29-07)", () => {
  it("returns the clean spareBody instead of the tolerance-poisoned body when cutWithMeshHoles fails with exactIndices.length === 0", async () => {
    const cad = rawKernel!;
    const { bodyShape, meshHole } = makePoisonedRotCylAndMeshHole(cad);

    const boolSpy = vi.spyOn(cad, "booleanOp").mockImplementation(() => {
      throw new Error("simulated checkedCut fuzzy failure");
    });
    const cutSpy = vi.spyOn(cad, "cut").mockImplementation(() => {
      throw new Error("simulated checkedCut plain failure");
    });
    try {
      const { blob, skipped, exportedCount } = await exportShapesToStep([bodyShape, meshHole]);
      expect(exportedCount).toBe(1);
      expect(skipped.map((entry) => ({ name: entry.name, code: entry.code }))).toEqual([
        { name: "MeshBoxHole", code: "hole" },
      ]);
      const stepText = await blob.text();
      const unc = stepUncertainties(stepText);
      expect(unc.length).toBeGreaterThan(0);
      // Poisoned body had vertex tolerance widened to ~10 mm, causing OCCT to write LENGTH_MEASURE(5.) into the STEP file.
      for (const value of unc) {
        expect(value).toBeLessThan(1e-5);
      }
      const imported = cad.importStep(stepText);
      expect(cad.isValid(imported)).toBe(true);
      expect(Math.abs(Math.abs(cad.getVolume(imported)) - Math.PI * 100 * 20)).toBeLessThan(1);
      cad.release(imported);
    } finally {
      boolSpy.mockRestore();
      cutSpy.mockRestore();
    }
  });

  it("returns the clean spareBody when cutWithMeshHoles has exactIndices > 0 and the exact retry also returns null", async () => {
    const cad = rawKernel!;
    const { bodyShape, meshHole } = makePoisonedRotCylAndMeshHole(cad);
    const exactHole = sceneShape({
      id: "exact-bore",
      name: "ExactBore",
      kind: "cylinder",
      hole: true,
      x: 10,
      z: 10,
      elevation: -2,
      width: 6,
      depth: 6,
      height: 24,
      size: 24,
    });

    const boolSpy = vi.spyOn(cad, "booleanOp").mockImplementation(() => {
      throw new Error("simulated checkedCut fuzzy failure");
    });
    const cutSpy = vi.spyOn(cad, "cut").mockImplementation(() => {
      throw new Error("simulated checkedCut plain failure");
    });
    cutAllCalls = 0;
    // Let call 1 (mesh + exact plain cut on body) run and widen body's tolerance to ~10 mm, then fail call 2 (exact retry).
    cutAllHook = (call, orig) => (call === 2 ? { ok: false, error: new Error("simulated exact retry failure") } : orig());
    try {
      const { blob, skipped, exportedCount } = await exportShapesToStep([bodyShape, meshHole, exactHole]);
      expect(exportedCount).toBe(1);
      expect(skipped.map((entry) => ({ name: entry.name, code: entry.code }))).toEqual([
        { name: "MeshBoxHole", code: "hole" },
        { name: "RotCylBody", code: "holeCut" },
      ]);
      const stepText = await blob.text();
      const unc = stepUncertainties(stepText);
      expect(unc.length).toBeGreaterThan(0);
      for (const value of unc) {
        expect(value).toBeLessThan(1e-5);
      }
      const imported = cad.importStep(stepText);
      expect(cad.isValid(imported)).toBe(true);
      expect(Math.abs(Math.abs(cad.getVolume(imported)) - Math.PI * 100 * 20)).toBeLessThan(1);
      cad.release(imported);
    } finally {
      cutAllHook = null;
      boolSpy.mockRestore();
      cutSpy.mockRestore();
    }
  });

  it("returns the clean spareBody when cutExactHoles fails completely after cutAll widens body tolerance in-place", async () => {
    const cad = rawKernel!;
    const rotCyl = cad.rotate(
      cad.translate(cad.makeCylinder(10, 20), 10, 10, 0),
      { point: { x: 10, y: 10, z: 10 }, direction: { x: 1, y: 0, z: 0 } },
      1e-7,
    );
    const bodyShape = bakedBrepShapeFromHandle(cad, rotCyl, "rotcyl-exact", "RotCylExact", false);
    cad.release(rotCyl);
    const exactBoxHole = sceneShape({
      id: "exact-box-hole",
      name: "ExactBoxHole",
      kind: "box",
      hole: true,
      x: 10,
      z: 10,
      elevation: 0,
      width: 20,
      depth: 20,
      height: 20,
      size: 20,
    });

    const boolSpy = vi.spyOn(cad, "booleanOp").mockImplementation(() => {
      throw new Error("simulated checkedCut fuzzy failure");
    });
    const cutSpy = vi.spyOn(cad, "cut").mockImplementation(() => {
      throw new Error("simulated checkedCut plain failure");
    });
    cutAllCalls = 0;
    // Run the real cutAll (which poisons body's vertex tolerance to ~10 mm), then simulate OCCT returning ok:false.
    cutAllHook = (_call, orig) => {
      orig();
      return { ok: false, error: new Error("simulated late cutAll failure") };
    };
    try {
      const { blob, skipped, exportedCount } = await exportShapesToStep([bodyShape, exactBoxHole]);
      expect(exportedCount).toBe(1);
      expect(skipped.map((entry) => ({ name: entry.name, code: entry.code }))).toEqual([
        { name: "RotCylExact", code: "holeCut" },
      ]);
      const stepText = await blob.text();
      const unc = stepUncertainties(stepText);
      expect(unc.length).toBeGreaterThan(0);
      for (const value of unc) {
        expect(value).toBeLessThan(1e-5);
      }
      const imported = cad.importStep(stepText);
      expect(cad.isValid(imported)).toBe(true);
      expect(Math.abs(Math.abs(cad.getVolume(imported)) - Math.PI * 100 * 20)).toBeLessThan(1);
      cad.release(imported);
    } finally {
      cutAllHook = null;
      boolSpy.mockRestore();
      cutSpy.mockRestore();
    }
  });

  it("keeps working mesh-hole and exact-hole exports sound with expected volume", async () => {
    const cad = rawKernel!;
    const plate = sceneShape({ id: "pl-ok", name: "Plate", kind: "box", width: 30, depth: 20, height: 10 });
    const exactHole = sceneShape({ id: "eh-ok", name: "ExactBore", kind: "cylinder", hole: true, x: -6, width: 6, depth: 6, height: 14, elevation: -2 });
    const meshHole = sceneShape({
      id: "mh-ok",
      name: "MeshHole",
      kind: "mesh",
      hole: true,
      x: 6,
      width: 6,
      depth: 6,
      height: 14,
      elevation: -2,
      importedMesh: {
        positions: boxMeshPositions(6, 14, 6),
        baseWidth: 6,
        baseDepth: 6,
        baseHeight: 14,
        triangleCount: 12,
        sourceFormat: "stl",
      },
    });

    const { blob, skipped, exportedCount } = await exportShapesToStep([plate, exactHole, meshHole]);
    expect(skipped).toEqual([]);
    expect(exportedCount).toBe(1);
    const stepText = await blob.text();
    for (const value of stepUncertainties(stepText)) {
      expect(value).toBeLessThan(1e-5);
    }
    const imported = cad.importStep(stepText);
    expect(cad.isValid(imported)).toBe(true);
    const expected = 30 * 20 * 10 - Math.PI * 3 * 3 * 10 - 6 * 6 * 10;
    expect(Math.abs(Math.abs(cad.getVolume(imported)) - expected)).toBeLessThan(1);
    cad.release(imported);
  });
});
