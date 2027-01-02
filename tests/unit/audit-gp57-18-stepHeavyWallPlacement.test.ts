import { afterEach, describe, expect, it, vi } from "vitest";
import type { OcctKernel, ShapeHandle } from "occt-wasm";
import type { WorkplaneShape } from "@/types/layerling";

const state = vi.hoisted(() => ({
  kernel: null as OcctKernel | null,
  dropCalls: 0,
  rotateCalls: 0,
  applyMatrixCalls: 0,
  applyMatrixResult: null as { ok: boolean; value?: unknown; error?: unknown } | null,
  fromBrepResult: null as { ok: boolean; value?: unknown; error?: unknown } | null,
}));

function makeSolid(id: number) {
  return { wrapped: { id }, delete: () => {} };
}

vi.mock("@/lib/brepKernel", () => ({
  occtKernel: () => state.kernel,
  dropOcctKernel: () => {
    state.dropCalls += 1;
    state.kernel = null;
  },
  loadBrepWithOcct: async () => ({
    box: () => makeSolid(10),
    translate: (s: unknown) => s,
    scale: (s: unknown) => s,
    mirror: (s: unknown) => s,
    rotate: (s: unknown) => {
      state.rotateCalls += 1;
      return s;
    },
    applyMatrix: () => {
      state.applyMatrixCalls += 1;
      return state.applyMatrixResult ?? { ok: true, value: makeSolid(15) };
    },
    importSTEP: async () => ({ ok: true, value: makeSolid(11) }),
    fromBREP: () => state.fromBrepResult ?? { ok: true, value: makeSolid(20) },
    getSolids: (s: unknown) => [s],
    getFaces: () => [],
    getShells: () => [],
    measureVolume: () => ({ ok: true, value: 1000 }),
    getKernel: () => ({
      createXCAFDocument: () => ({ delete: () => {} }),
      writeXCAFToSTEP: () => "ISO-10303-21;\nEND-ISO-10303-21;\n",
    }),
  }),
}));

import { exportShapesToStep } from "@/lib/stepExport";

function heavyBsplineData() {
  const row = Array.from({ length: 50 }, () => ({ x: 0, y: 0, z: 0 }));
  const poles = Array.from({ length: 50 }, () => row);
  return {
    kind: "bspline" as const,
    bspline: {
      degreeU: 3,
      degreeV: 3,
      poles,
      knotsU: [0, 1],
      knotsV: [0, 1],
      multiplicitiesU: [4, 4],
      multiplicitiesV: [4, 4],
      periodicU: false,
      periodicV: false,
    },
  };
}

function makeImportedShape(overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return {
    id: "imp1",
    name: "ImportedLI",
    kind: "mesh",
    color: "#3b82f6",
    x: 5,
    z: -3,
    elevation: 2,
    size: 30,
    width: 30,
    depth: 12,
    height: 18,
    rotation: 0,
    importedMesh: {
      positions: [],
      indices: [],
      baseWidth: 20,
      baseDepth: 15,
      baseHeight: 10,
      triangleCount: 0,
      brepStep: "ISO-10303-21;\nEND-ISO-10303-21;\n",
    },
    ...overrides,
  } as unknown as WorkplaneShape;
}

function makeKernel(heavy: boolean, overrides: Partial<Record<string, unknown>> = {}) {
  let nextId = 200;
  const alloc = () => nextId++ as unknown as ShapeHandle;
  const transformMatrices: number[][] = [];
  let nurbsCalls = 0;
  const kernel = {
    checkpoint: () => 1,
    releaseSince: () => {},
    release: () => {},
    isSolid: () => true,
    isCompound: () => false,
    isValid: () => true,
    subShapeCount: (_s: ShapeHandle, type: string) => (type === "shell" || type === "wire" || type === "solid" ? 1 : 2),
    getSubShapes: () => [alloc(), alloc()],
    surfaceType: () => (heavy ? "bspline" : "plane"),
    surfaceData: () => heavyBsplineData(),
    nurbsSurface: () => {
      nurbsCalls += 1;
      return alloc();
    },
    outerWire: () => alloc(),
    fixWireOnFace: () => alloc(),
    makeFaceOnSurface: () => alloc(),
    healFace: () => alloc(),
    sewAndSolidify: () => alloc(),
    uvBounds: () => ({ uMin: 0, uMax: 1, vMin: 0, vMax: 1 }),
    surfaceNormal: () => ({ x: 0, y: 1, z: 0 }),
    reverseShape: () => alloc(),
    classifyPoint: () => "out",
    generalTransform: () => alloc(),
    transform: (_s: ShapeHandle, m: number[]) => {
      transformMatrices.push(m);
      return alloc();
    },
    toBREP: () => "DBRep_DrawableShape",
    getVolume: () => 8000,
    getBoundingBox: () => ({ xmin: 0, ymin: 0, zmin: 0, xmax: 20, ymax: 20, zmax: 20 }),
    ...overrides,
  } as unknown as OcctKernel;
  return { kernel, transformMatrices, getNurbsCalls: () => nurbsCalls };
}

afterEach(() => {
  state.kernel = null;
  state.dropCalls = 0;
  state.rotateCalls = 0;
  state.applyMatrixCalls = 0;
  state.applyMatrixResult = null;
  state.fromBrepResult = null;
});

describe("Audit gp57-18: heavy-wall placement in buildImportedBody and toCadZUp", () => {
  it("routes non-uniformly scaled heavy-wall STEP imports through applyCadTransform instead of brep.applyMatrix", async () => {
    const { kernel, transformMatrices, getNurbsCalls } = makeKernel(true);
    state.kernel = kernel;

    const result = await exportShapesToStep([makeImportedShape({ rotation: 45, rotationX: 90, mirrorX: true })]);
    expect(result.exportedCount).toBe(1);
    expect(getNurbsCalls()).toBeGreaterThan(0);
    expect(state.applyMatrixCalls).toBe(0);
    expect(state.rotateCalls).toBe(0);
    // Rigid rotation + Z-up both went through kernel.transform with exact quarter-turn entries.
    expect(transformMatrices.length).toBe(2);
  });

  it("keeps ordinary non-uniformly scaled STEP imports on the exact brep.applyMatrix + brep.rotate path", async () => {
    const { kernel, transformMatrices, getNurbsCalls } = makeKernel(false);
    state.kernel = kernel;

    const result = await exportShapesToStep([makeImportedShape({ rotation: 30, rotationX: 90 })]);
    expect(result.exportedCount).toBe(1);
    expect(getNurbsCalls()).toBe(0);
    expect(state.applyMatrixCalls).toBe(1);
    expect(state.rotateCalls).toBe(3); // rotY, rotX, and toCadZUp
    expect(transformMatrices).toEqual([]);
  });

  it("uses exact quarter-turn kernel.transform for uniformly scaled heavy-wall STEP imports rotated by 90°", async () => {
    const { kernel, transformMatrices } = makeKernel(true);
    state.kernel = kernel;

    const result = await exportShapesToStep([
      makeImportedShape({ width: 20, depth: 15, height: 10, rotationX: 90 }),
    ]);
    expect(result.exportedCount).toBe(1);
    expect(state.rotateCalls).toBe(0);
    // Centred on its height first, then turned and set down where it stands in one exact step.
    expect(transformMatrices.slice(0, 2)).toEqual([[1, 0, 0, 0, 0, 1, 0, -5, 0, 0, 1, 0], [1, 0, 0, 5, 0, 0, -1, 7, 0, 1, 0, -3]]);
  });

  it("falls back to brep.applyMatrix when heavy-wall scaling hits a non-memory error", async () => {
    const { kernel } = makeKernel(true, {
      toBREP: () => {
        throw new Error("simulated toBREP failure");
      },
    });
    state.kernel = kernel;

    const result = await exportShapesToStep([makeImportedShape()]);
    expect(result.exportedCount).toBe(1);
    expect(state.applyMatrixCalls).toBe(1);
    expect(state.dropCalls).toBe(0);
  });

  it("drops the broken kernel and rejects when brep.applyMatrix returns a WASM memory fault in Err", async () => {
    const { kernel } = makeKernel(false);
    state.kernel = kernel;
    state.applyMatrixResult = {
      ok: false,
      error: { message: "applyMatrix failed: memory access out of bounds", cause: new WebAssembly.RuntimeError("memory access out of bounds") },
    };

    await expect(exportShapesToStep([makeImportedShape()])).rejects.toThrow(/memory access out of bounds/);
    expect(state.dropCalls).toBeGreaterThanOrEqual(1);
  });

  it("keeps exact CAD_Z_UP_TRANSFORM in toCadZUp when an obliquely rotated heavy-wall input is already isValid=false", async () => {
    const { kernel, transformMatrices } = makeKernel(true, {
      isValid: () => false,
    });
    state.kernel = kernel;

    const box = {
      id: "b1", name: "Box", kind: "box", color: "#3b82f6",
      x: 0, z: 0, elevation: 0, size: 20, width: 20, depth: 20, height: 20, rotation: 0,
    } as WorkplaneShape;
    const result = await exportShapesToStep([box]);
    expect(result.exportedCount).toBe(1);
    expect(transformMatrices).toEqual([[1, 0, 0, 0, 0, 0, -1, 0, 0, 1, 0, 0]]);
    expect(state.rotateCalls).toBe(0);
  });

  it("still falls back to brep.rotate in toCadZUp when a valid input becomes invalid after CAD_Z_UP_TRANSFORM", async () => {
    const { kernel } = makeKernel(true, {
      isValid: (s: ShapeHandle) => (s as unknown as number) === 10,
    });
    state.kernel = kernel;

    const box = {
      id: "b1", name: "Box", kind: "box", color: "#3b82f6",
      x: 0, z: 0, elevation: 0, size: 20, width: 20, depth: 20, height: 20, rotation: 0,
    } as WorkplaneShape;
    const result = await exportShapesToStep([box]);
    expect(result.exportedCount).toBe(1);
    expect(state.rotateCalls).toBe(1);
  });
});
