import { beforeAll, describe, expect, it, vi } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import type { OcctKernel } from "occt-wasm";
import type { WorkplaneShape } from "@/types/layerling";
import { fuzzyFuse } from "@/lib/cadFuzzyCut";
import { profileExtrusionSolid } from "@/lib/cadProfileSolid";
import { sceneShape } from "@/lib/shapeCatalog";

/*
 * Audit gp27-04: In stepExport.ts `buildScope` (and the exact-hole retry in `cutWithMeshHoles`), pure exact holes
 * (`!hole.madeFrom`) called `cutBodies` (`brep.cutAll`) without falling back to `checkedCut` when `cutBodies`
 * returned null or an unsound solid on a sound body, and passed live handles to `cutAll` where OCCT's in-place
 * tolerance widening could poison a subsequent `checkedCut` retry or a later body sharing the same hole. Mirroring
 * `cutWithMeshHoles` via `cutExactHoles` (running plain `cutAll` on the originals to stay byte-identical on working
 * exports while holding untouched pre-cut spares for `checkedCut` retries and later bodies sharing a poisoned hole)
 * rescues both failed and unsound exact-hole cuts while leaving every sound STEP export byte-identical.
 */

let rawKernel: OcctKernel | null = null;
let cutAllMode: "normal" | "fail-once" | "fail-always" | "throw-once" | "oom-once" = "normal";
let cutAllCalls = 0;
let dropKernelCalls = 0;

vi.mock("@/lib/brepKernel", async () => {
  const brep = await import("brepjs");
  const { OcctKernel } = await import("occt-wasm");
  const wasm = join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm");
  let ready: Promise<typeof brep> | null = null;
  return {
    occtKernel: () => rawKernel,
    dropOcctKernel: () => {
      dropKernelCalls += 1;
    },
    loadBrepWithOcct: () =>
      (ready ??= (async () => {
        const kernel = await OcctKernel.init({ wasm });
        rawKernel = kernel;
        brep.registerKernel("occt-wasm", brep.OcctWasmAdapter.fromKernel(kernel));
        return {
          ...brep,
          cutAll: ((...args: Parameters<typeof brep.cutAll>) => {
            cutAllCalls += 1;
            if (cutAllMode === "fail-once") {
              cutAllMode = "normal";
              return { ok: false, error: new Error("simulated plain cutAll failure") };
            }
            if (cutAllMode === "fail-always") {
              return { ok: false, error: new Error("simulated plain cutAll failure") };
            }
            if (cutAllMode === "throw-once") {
              cutAllMode = "normal";
              throw new Error("cutAll: operation failed");
            }
            if (cutAllMode === "oom-once") {
              cutAllMode = "normal";
              throw new WebAssembly.RuntimeError("memory access out of bounds");
            }
            return brep.cutAll(...args);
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

describe("STEP export checkedCut fallback for pure exact holes (Audit gp27-04)", () => {
  it("falls back to checkedCut when cutAll returns ok:false on a pure exact hole", async () => {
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

    // Pure exact STEP holes only (no mesh hole): previously cutBodies returned null and exported the solid uncut.
    const bodyShape = stepShapeFromHandle(cad, joined, "body2847", "NearFlushBody", false);
    const capsuleHole = stepShapeFromHandle(cad, capsule, "capsule2847", "CapsuleHole", true);

    cutAllMode = "fail-once";
    try {
      const { blob, skipped, exportedCount } = await exportShapesToStep([bodyShape, capsuleHole]);
      expect(cutAllMode).toBe("normal");
      expect(skipped).toEqual([]);
      expect(exportedCount).toBe(1);
      const read = cad.importStep(await blob.text());
      expect(cad.isValid(read)).toBe(true);
      const vol = Math.abs(cad.getVolume(read));
      // Joined boxes = 28883.75 mm³; capsule takes ~3004.7 mm³ -> ~25879 mm³.
      expect(vol).toBeLessThan(25930);
      expect(vol).toBeGreaterThan(25820);
    } finally {
      cutAllMode = "normal";
    }
  });

  it("falls back to checkedCut when cutAll throws on multiple pure exact holes", async () => {
    const cad = rawKernel!;
    const plate = sceneShape({ id: "pl", name: "Plate", kind: "box", width: 30, depth: 20, height: 10 });
    const h1 = sceneShape({ id: "h1", name: "Bore1", kind: "cylinder", hole: true, x: -6, width: 6, depth: 6, height: 14, elevation: -2 });
    const h2 = sceneShape({ id: "h2", name: "Bore2", kind: "cylinder", hole: true, x: 6, width: 6, depth: 6, height: 14, elevation: -2 });

    cutAllMode = "throw-once";
    try {
      const { blob, skipped, exportedCount } = await exportShapesToStep([plate, h1, h2]);
      expect(cutAllMode).toBe("normal");
      expect(skipped).toEqual([]);
      expect(exportedCount).toBe(1);
      const read = cad.importStep(await blob.text());
      expect(cad.isValid(read)).toBe(true);
      const expected = 30 * 20 * 10 - 2 * Math.PI * 3 * 3 * 10;
      expect(Math.abs(cad.getVolume(read) - expected)).toBeLessThan(1);
    } finally {
      cutAllMode = "normal";
    }
  });

  it("does not invoke checkedCut when cutBodies succeeds on working pure exact holes", async () => {
    const cad = rawKernel!;
    const plate = sceneShape({ id: "pl-ok", name: "Plate", kind: "box", width: 20, depth: 20, height: 10 });
    const bore = sceneShape({ id: "h-ok", name: "Bore", kind: "cylinder", hole: true, width: 6, depth: 6, height: 14, elevation: -2 });

    const boolSpy = vi.spyOn(cad, "booleanOp");
    try {
      const { blob, skipped, exportedCount } = await exportShapesToStep([plate, bore]);
      expect(boolSpy).not.toHaveBeenCalled();
      expect(skipped).toEqual([]);
      expect(exportedCount).toBe(1);
      const read = cad.importStep(await blob.text());
      expect(cad.isValid(read)).toBe(true);
      const expected = 20 * 20 * 10 - Math.PI * 3 * 3 * 10;
      expect(Math.abs(cad.getVolume(read) - expected)).toBeLessThan(1);
    } finally {
      boolSpy.mockRestore();
    }
  });

  it("still exports the uncut solid with holeCut skip code when both cutBodies and checkedCut fail", async () => {
    const cad = rawKernel!;
    const plate = sceneShape({ id: "pl-fail", name: "Plate", kind: "box", width: 20, depth: 20, height: 10 });
    const bore = sceneShape({ id: "h-fail", name: "Bore", kind: "cylinder", hole: true, width: 6, depth: 6, height: 14, elevation: -2 });

    const boolSpy = vi.spyOn(cad, "booleanOp").mockImplementation(() => {
      throw new Error("simulated fuzzy cut failure");
    });
    const cutSpy = vi.spyOn(cad, "cut").mockImplementation(() => {
      throw new Error("simulated plain cut failure");
    });
    cutAllMode = "fail-once";
    try {
      const { blob, skipped, exportedCount } = await exportShapesToStep([plate, bore]);
      expect(exportedCount).toBe(1);
      expect(skipped).toEqual([
        { name: "Plate", kind: "box", reason: "hole subtraction failed; exported solid without holes", code: "holeCut" },
      ]);
      const read = cad.importStep(await blob.text());
      expect(Math.abs(cad.getVolume(read) - 4000)).toBeLessThan(1);
    } finally {
      cutAllMode = "normal";
      boolSpy.mockRestore();
      cutSpy.mockRestore();
    }
  });

  it("falls back to checkedCut for remaining exact holes in cutWithMeshHoles when a mesh hole is skipped", async () => {
    const cad = rawKernel!;
    const plate = sceneShape({ id: "pl-mix", name: "Plate", kind: "box", width: 30, depth: 20, height: 10 });
    const exactHole = sceneShape({ id: "eh-mix", name: "ExactBore", kind: "cylinder", hole: true, x: -6, width: 6, depth: 6, height: 14, elevation: -2 });
    const meshHole = sceneShape({
      id: "mh-mix",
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

    // Fail plain cutAll on every call, and fail the first checkedCut attempt (while cutAllCalls === start + 1)
    // so cutWithMeshHoles drops meshHole and retries the remaining exactHole via cutBodies ?? checkedCut.
    const origBooleanOp = cad.booleanOp.bind(cad);
    const origCut = cad.cut.bind(cad);
    const startCalls = cutAllCalls;
    const boolSpy = vi.spyOn(cad, "booleanOp").mockImplementation((...args) => {
      if (cutAllCalls === startCalls + 1) throw new Error("simulated mesh-hole fuzzy cut failure");
      return origBooleanOp(...args);
    });
    const cutSpy = vi.spyOn(cad, "cut").mockImplementation((...args) => {
      if (cutAllCalls === startCalls + 1) throw new Error("simulated mesh-hole plain cut failure");
      return origCut(...args);
    });
    cutAllMode = "fail-always";
    try {
      const { blob, skipped, exportedCount } = await exportShapesToStep([plate, exactHole, meshHole]);
      expect(cutAllCalls).toBe(startCalls + 2);
      expect(exportedCount).toBe(1);
      // Only the failed mesh hole is omitted; the remaining exact hole is cut via checkedCut.
      expect(skipped.map((entry) => entry.name)).toEqual(["MeshHole"]);
      const read = cad.importStep(await blob.text());
      expect(cad.isValid(read)).toBe(true);
      const expected = 30 * 20 * 10 - Math.PI * 3 * 3 * 10;
      expect(Math.abs(cad.getVolume(read) - expected)).toBeLessThan(1);
    } finally {
      cutAllMode = "normal";
      boolSpy.mockRestore();
      cutSpy.mockRestore();
    }
  });

  it("propagates WASM memory faults from cutAll without falling back to checkedCut", async () => {
    const cad = rawKernel!;
    const plate = sceneShape({ id: "pl-oom", name: "Plate", kind: "box", width: 20, depth: 20, height: 10 });
    const bore = sceneShape({ id: "h-oom", name: "Bore", kind: "cylinder", hole: true, width: 6, depth: 6, height: 14, elevation: -2 });

    const boolSpy = vi.spyOn(cad, "booleanOp");
    const dropsBefore = dropKernelCalls;
    cutAllMode = "oom-once";
    try {
      await expect(exportShapesToStep([plate, bore])).rejects.toThrow(/memory access out of bounds/i);
      expect(boolSpy).not.toHaveBeenCalled();
      expect(dropKernelCalls).toBeGreaterThan(dropsBefore);
    } finally {
      cutAllMode = "normal";
      boolSpy.mockRestore();
    }
  });

  it("falls back to checkedCut when plain cutAll returns an unsound solid on a sound body (sphere R10 minus cyl R5 at x=5.00001)", async () => {
    const cad = rawKernel!;
    const sph = cad.makeSphere(10);
    const cyl = cad.translate(cad.makeCylinder(5, 30), 5 + 1e-5, 0, -15);
    const bodyShape = bakedBrepShapeFromHandle(cad, sph, "sph-r10", "SphereR10", false);
    const holeShape = bakedBrepShapeFromHandle(cad, cyl, "cyl-r5", "CylR5", true);
    cad.release(sph);
    cad.release(cyl);

    const boolSpy = vi.spyOn(cad, "booleanOp");
    try {
      const { blob, skipped, exportedCount } = await exportShapesToStep([bodyShape, holeShape]);
      expect(boolSpy).toHaveBeenCalled();
      expect(skipped).toEqual([]);
      expect(exportedCount).toBe(1);
      const read = cad.importStep(await blob.text());
      expect(cad.isValid(read)).toBe(true);
      expect(cad.subShapeCount(read, "solid")).toBe(1);
      // Plain cutAll returned an unsound 4160.58 mm³ solid; checkedCut returns the sound ~2983.28 mm³ solid.
      expect(Math.abs(Math.abs(cad.getVolume(read)) - 2983.2845)).toBeLessThan(1);
      cad.release(read);
    } finally {
      boolSpy.mockRestore();
    }
  });

  it("isolates cutBodies inputs so in-place cutter tolerance widening does not break checkedCut (box_minus_rotFlushCyl_1e-7)", async () => {
    const cad = rawKernel!;
    const box = cad.makeBox(20, 20, 20);
    const rotCyl = cad.rotate(
      cad.translate(cad.makeCylinder(10, 20), 10, 10, 0),
      { point: { x: 10, y: 10, z: 10 }, direction: { x: 1, y: 0, z: 0 } },
      1e-7,
    );
    const bodyShape = bakedBrepShapeFromHandle(cad, box, "box-20", "Box20", false);
    const holeShape = bakedBrepShapeFromHandle(cad, rotCyl, "rotcyl", "RotFlushCyl", true);
    cad.release(box);
    cad.release(rotCyl);

    const boolSpy = vi.spyOn(cad, "booleanOp");
    try {
      const { blob, skipped, exportedCount } = await exportShapesToStep([bodyShape, holeShape]);
      expect(boolSpy).toHaveBeenCalled();
      expect(skipped).toEqual([]);
      expect(exportedCount).toBe(1);
      const read = cad.importStep(await blob.text());
      expect(cad.isValid(read)).toBe(true);
      expect(cad.subShapeCount(read, "solid")).toBe(2);
      // 20^3 - pi * 10^2 * 20 = 1716.8147 mm³; without isolated clones, plain cutAll widened a cutter vertex tolerance to ~10 mm.
      expect(Math.abs(Math.abs(cad.getVolume(read)) - 1716.8147)).toBeLessThan(1);
      cad.release(read);
    } finally {
      boolSpy.mockRestore();
    }
  });

  it("falls back to checkedCut when plain cutAll returns an unsound solid on fillet_self_copy_1e-6", async () => {
    const cad = rawKernel!;
    const box = cad.makeBox(20, 20, 20);
    const fil = cad.fillet(box, cad.getSubShapes(box, "edge"), 3);
    const filShift = cad.translate(cad.copy(fil), 1e-6, 0, 0);
    const bodyShape = bakedBrepShapeFromHandle(cad, fil, "fil-body", "FilletBody", false);
    const holeShape = bakedBrepShapeFromHandle(cad, filShift, "fil-hole", "FilletHole", true);
    cad.release(filShift);
    cad.release(fil);
    cad.release(box);

    const boolSpy = vi.spyOn(cad, "booleanOp");
    try {
      const { blob, skipped, exportedCount } = await exportShapesToStep([bodyShape, holeShape]);
      expect(boolSpy).toHaveBeenCalled();
      expect(skipped).toEqual([]);
      expect(exportedCount).toBe(1);
      const read = cad.importStep(await blob.text());
      expect(cad.isValid(read)).toBe(true);
      expect(cad.subShapeCount(read, "solid")).toBe(1);
      // Plain cutAll left an unsound 7572.62 mm³ solid; checkedCut leaves only the tiny sound sliver (< 1 mm³).
      expect(Math.abs(cad.getVolume(read))).toBeLessThan(1);
      cad.release(read);
    } finally {
      boolSpy.mockRestore();
    }
  });

  it("keeps the plain cutBodies result without skipping when plain is unsound and checkedCut returns null", async () => {
    const cad = rawKernel!;
    const sph = cad.makeSphere(10);
    const cyl = cad.translate(cad.makeCylinder(5, 30), 5 + 1e-5, 0, -15);
    const bodyShape = bakedBrepShapeFromHandle(cad, sph, "sph-fb", "SphereFallback", false);
    const holeShape = bakedBrepShapeFromHandle(cad, cyl, "cyl-fb", "CylFallback", true);
    cad.release(sph);
    cad.release(cyl);

    const boolSpy = vi.spyOn(cad, "booleanOp").mockImplementation(() => {
      throw new Error("simulated checkedCut fuzzy failure");
    });
    const cutSpy = vi.spyOn(cad, "cut").mockImplementation(() => {
      throw new Error("simulated checkedCut plain failure");
    });
    try {
      const { skipped, exportedCount } = await exportShapesToStep([bodyShape, holeShape]);
      expect(boolSpy).toHaveBeenCalled();
      expect(exportedCount).toBe(1);
      expect(skipped).toEqual([]);
    } finally {
      boolSpy.mockRestore();
      cutSpy.mockRestore();
    }
  });

  it("keeps a 0-solid plain cut result without calling checkedCut when a hole consumes the body whole", async () => {
    const cad = rawKernel!;
    const consumed = sceneShape({ id: "gone", name: "Gone", kind: "box", x: 0, width: 10, depth: 10, height: 10 });
    const kept = sceneShape({ id: "kept", name: "Kept", kind: "box", x: 40, width: 10, depth: 10, height: 10 });
    const bigHole = sceneShape({ id: "big", name: "BigHole", kind: "box", hole: true, x: 0, width: 20, depth: 20, height: 20, elevation: -5 });

    const boolSpy = vi.spyOn(cad, "booleanOp");
    try {
      const { skipped, exportedCount } = await exportShapesToStep([consumed, kept, bigHole]);
      expect(boolSpy).not.toHaveBeenCalled();
      expect(skipped).toEqual([]);
      expect(exportedCount).toBe(1);
    } finally {
      boolSpy.mockRestore();
    }
  });

  it("keeps the plain cutBodies result without calling checkedCut when the input body itself is not sound", async () => {
    const cad = rawKernel!;
    const plate = sceneShape({ id: "pl-unsound", name: "UnsoundBody", kind: "box", width: 20, depth: 20, height: 10 });
    const bore = sceneShape({ id: "h-unsound", name: "Bore", kind: "cylinder", hole: true, width: 6, depth: 6, height: 14, elevation: -2 });

    const validSpy = vi.spyOn(cad, "isValid").mockReturnValue(false);
    const boolSpy = vi.spyOn(cad, "booleanOp");
    try {
      const { blob, skipped, exportedCount } = await exportShapesToStep([plate, bore]);
      // Twice for the cut, and twice for the file read back (lib/stepReadBack.ts).
      expect(validSpy).toHaveBeenCalledTimes(4);
      expect(boolSpy).not.toHaveBeenCalled();
      expect(skipped).toEqual([]);
      expect(exportedCount).toBe(1);
      validSpy.mockRestore();
      const read = cad.importStep(await blob.text());
      const expected = 20 * 20 * 10 - Math.PI * 3 * 3 * 10;
      expect(Math.abs(cad.getVolume(read) - expected)).toBeLessThan(1);
      cad.release(read);
    } finally {
      validSpy.mockRestore();
      boolSpy.mockRestore();
    }
  });

  it("keeps untouched pre-loop hole spares when two bodies share a cutter widened by body 1's plain cut (shared rotFlushCyl_1e-7)", async () => {
    const cad = rawKernel!;
    const box1 = cad.makeBox(20, 20, 20);
    const box2 = cad.makeBox(20, 20, 20);
    const widePlate = cad.translate(cad.makeBox(30, 30, 10), -5, -5, 5);
    const rotCyl = cad.rotate(
      cad.translate(cad.makeCylinder(10, 20), 10, 10, 0),
      { point: { x: 10, y: 10, z: 10 }, direction: { x: 1, y: 0, z: 0 } },
      1e-7,
    );
    const body1 = bakedBrepShapeFromHandle(cad, box1, "box1-shared", "Box20A", false);
    const body2 = bakedBrepShapeFromHandle(cad, box2, "box2-shared", "Box20B", false);
    const plate = bakedBrepShapeFromHandle(cad, widePlate, "plate-shared", "WidePlate", false);
    const holeShape = bakedBrepShapeFromHandle(cad, rotCyl, "rotcyl-shared", "SharedRotFlushCyl", true);
    cad.release(box1);
    cad.release(box2);
    cad.release(widePlate);
    cad.release(rotCyl);

    // Case 1: two bodies both needing checkedCut retry on the same shared hole (body 1 widens original cutter to ~10 mm).
    {
      const { blob, skipped, exportedCount } = await exportShapesToStep([body1, body2, holeShape]);
      expect(skipped).toEqual([]);
      expect(exportedCount).toBe(2);
      const read = cad.importStep(await blob.text());
      expect(cad.isValid(read)).toBe(true);
      expect(cad.subShapeCount(read, "solid")).toBe(4);
      // Two copies of (20^3 - pi * 10^2 * 20) = 2 * 1716.8147 = 3433.6294 mm³.
      expect(Math.abs(Math.abs(cad.getVolume(read)) - 2 * 1716.8147)).toBeLessThan(2);
      cad.release(read);
    }

    // Case 2: body 1 widens the shared cutter in-place, then body 2 (a wider plate whose plain cut silently returns
    // an uncut 9000 mm³ solid if given the widened cutter) still cuts cleanly using a fresh copy of the untouched spare.
    {
      const { blob, skipped, exportedCount } = await exportShapesToStep([body1, plate, holeShape]);
      expect(skipped).toEqual([]);
      expect(exportedCount).toBe(2);
      const read = cad.importStep(await blob.text());
      expect(cad.isValid(read)).toBe(true);
      // 1716.8147 + (30*30*10 - pi*10^2*10) = 1716.8147 + 5858.4073 = 7575.2220 mm³ (uncut plate would be ~10716.8).
      expect(Math.abs(Math.abs(cad.getVolume(read)) - (1716.8147 + 5858.4073))).toBeLessThan(2);
      cad.release(read);
    }
  });
});
