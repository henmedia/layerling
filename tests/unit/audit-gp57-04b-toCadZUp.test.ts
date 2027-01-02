import { afterEach, describe, expect, it, vi } from "vitest";
import type { OcctKernel, ShapeHandle } from "occt-wasm";
import type { WorkplaneShape } from "@/types/layerling";

const state = vi.hoisted(() => ({
  kernel: null as OcctKernel | null,
  dropCalls: 0,
  rotateCalls: 0,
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
    rotate: (s: unknown) => {
      state.rotateCalls += 1;
      return s;
    },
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

const boxShape: WorkplaneShape = {
  id: "b1",
  name: "Box",
  kind: "box",
  color: "#3b82f6",
  x: 0,
  z: 0,
  elevation: 0,
  size: 20,
  width: 20,
  depth: 20,
  height: 20,
  rotation: 0,
} as WorkplaneShape;

function heavyBsplineData() {
  const row = Array.from({ length: 50 }, () => ({ x: 0, y: 0, z: 0 }));
  const poles = Array.from({ length: 50 }, () => row);
  return { kind: "bspline" as const, bspline: { poles } };
}

function makeKernel(overrides: Partial<Record<string, unknown>> = {}): OcctKernel {
  return {
    checkpoint: () => 1,
    releaseSince: () => {},
    release: () => {},
    isSolid: () => true,
    isValid: () => true,
    subShapeCount: () => 6,
    getSubShapes: () => [101 as unknown as ShapeHandle],
    surfaceType: () => "bspline",
    surfaceData: () => heavyBsplineData(),
    transform: () => 201 as unknown as ShapeHandle,
    toBREP: () => "DBRep_DrawableShape",
    getVolume: () => 8000,
    getBoundingBox: () => ({ xmin: 0, ymin: 0, zmin: 0, xmax: 20, ymax: 20, zmax: 20 }),
    ...overrides,
  } as unknown as OcctKernel;
}

afterEach(() => {
  state.kernel = null;
  state.dropCalls = 0;
  state.rotateCalls = 0;
  state.fromBrepResult = null;
});

describe("Audit gp57-04b: toCadZUp fallback and kernel fault propagation", () => {
  it("falls back to brep.rotate when hasWrittenOutWall throws a non-memory error", async () => {
    state.kernel = makeKernel({
      surfaceData: () => {
        throw new Error("simulated surfaceData failure");
      },
    });

    const result = await exportShapesToStep([boxShape]);
    expect(result.exportedCount).toBe(1);
    expect(state.rotateCalls).toBe(1);
    expect(state.dropCalls).toBe(0);
  });

  it("drops the broken kernel and rejects when hasWrittenOutWall hits a WASM memory fault", async () => {
    state.kernel = makeKernel({
      surfaceData: () => {
        throw new WebAssembly.RuntimeError("memory access out of bounds");
      },
    });

    await expect(exportShapesToStep([boxShape])).rejects.toThrow(/memory access out of bounds/);
    expect(state.dropCalls).toBeGreaterThanOrEqual(1);
    expect(state.rotateCalls).toBe(0);
  });

  it("drops the broken kernel and rejects when brep.fromBREP returns a WASM memory fault in Err", async () => {
    state.kernel = makeKernel();
    state.fromBrepResult = {
      ok: false,
      error: { message: "fromBREP failed: memory access out of bounds", cause: new WebAssembly.RuntimeError("memory access out of bounds") },
    };

    await expect(exportShapesToStep([boxShape])).rejects.toThrow(/memory access out of bounds/);
    expect(state.dropCalls).toBeGreaterThanOrEqual(1);
    expect(state.rotateCalls).toBe(0);
  });

  it("falls back cleanly when the kernel mock does not expose subShapeCount", async () => {
    const k = makeKernel();
    delete (k as unknown as Record<string, unknown>).subShapeCount;
    state.kernel = k;

    const result = await exportShapesToStep([boxShape]);
    expect(result.exportedCount).toBe(1);
    expect(state.rotateCalls).toBe(1);
    expect(state.dropCalls).toBe(0);
  });
});
