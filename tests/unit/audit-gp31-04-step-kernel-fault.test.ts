import { afterEach, describe, expect, it, vi } from "vitest";
import type { OcctKernel, ShapeHandle } from "occt-wasm";
import type { WorkplaneShape } from "@/types/layerling";

const state = vi.hoisted(() => ({
  kernel: null as OcctKernel | null,
  dropCalls: 0,
  releasedHandles: [] as number[],
  importDeleteCalls: 0,
  importDeleteThrows: false,
  getVolumeThrows: null as Error | null,
  getSubShapesThrows: null as Error | null,
  fromBrepThrows: null as Error | null,
  writeStepThrows: null as Error | null,
  docDeleteThrows: false,
}));

vi.mock("@/lib/brepKernel", () => ({
  occtKernel: () => state.kernel,
  dropOcctKernel: () => {
    state.dropCalls += 1;
    state.kernel = null;
  },
  loadBrepWithOcct: async () => ({
    importSTEP: async () => ({
      ok: true,
      value: {
        wrapped: { id: 901 },
        delete: () => {
          state.importDeleteCalls += 1;
          if (state.importDeleteThrows) throw new Error("delete on disposed kernel");
        },
      },
    }),
    fromBREP: () => {
      if (state.fromBrepThrows) throw state.fromBrepThrows;
      return { ok: true, value: { wrapped: { id: 200 } } };
    },
    scale: (s: unknown) => s,
    translate: (s: unknown) => s,
    rotate: (s: unknown) => s,
    mirror: (s: unknown) => s,
    getSolids: (s: unknown) => [s],
    measureVolume: () => ({ ok: true, value: 100 }),
    getKernel: () => ({
      createXCAFDocument: () => ({
        delete: () => {
          if (state.docDeleteThrows) throw new Error("doc delete on broken kernel");
        },
      }),
      writeXCAFToSTEP: () => {
        if (state.writeStepThrows) throw state.writeStepThrows;
        return "ISO-10303-21;\nEND-ISO-10303-21;\n";
      },
    }),
  }),
}));

vi.mock("@/lib/cadProfileExtrusion", async (original) => {
  const actual = await original<typeof import("@/lib/cadProfileExtrusion")>();
  return {
    ...actual,
    cadModifierEnergyChainForShape: (shape: WorkplaneShape) =>
      shape.energyChainPart
        ? {
            kind: "energyChain" as const,
            key: `chain-${shape.id}`,
            layers: [],
            pins: [],
            add: [],
            addCut: [],
            cut: [],
            last: [],
            transform: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0],
          }
        : null,
  };
});

vi.mock("@/lib/energyChainSolid", () => ({
  energyChainPartSolid: () => 42 as unknown as ShapeHandle,
}));

vi.mock("@/lib/cadModifierRuntime", async (original) => {
  const actual = await original<typeof import("@/lib/cadModifierRuntime")>();
  return {
    ...actual,
    applyCadTransform: (_kernel: unknown, handle: ShapeHandle) => handle,
  };
});

import { exportShapesToStep } from "@/lib/stepExport";

function makeKernel(): OcctKernel {
  return {
    checkpoint: () => 1,
    releaseSince: () => {},
    release: (handle: ShapeHandle) => {
      state.releasedHandles.push(handle as unknown as number);
    },
    getSubShapes: () => {
      if (state.getSubShapesThrows) throw state.getSubShapesThrows;
      return [];
    },
    curveType: () => "line",
    surfaceType: () => "plane",
    isSolid: () => true,
    getVolume: () => {
      if (state.getVolumeThrows) throw state.getVolumeThrows;
      return 500;
    },
    toBREP: () => "DBRep_DrawableShape",
    getBoundingBox: () => ({ xmin: 0, ymin: 0, zmin: 0, xmax: 10, ymax: 10, zmax: 10 }),
  } as unknown as OcctKernel;
}

function chainShape(id = "c1"): WorkplaneShape {
  return {
    id,
    name: "ChainLink",
    kind: "mesh",
    color: "#336699",
    x: 0,
    z: 0,
    width: 10,
    depth: 10,
    size: 10,
    height: 10,
    rotation: 0,
    energyChainPart: { size: "10x15", piece: "link", windows: true, pinPlay: 0.3 },
  } as WorkplaneShape;
}

function importedStepShape(id = "imp1"): WorkplaneShape {
  return {
    id,
    name: "Imported",
    kind: "mesh",
    color: "#336699",
    x: 0,
    z: 0,
    width: 10,
    depth: 10,
    size: 10,
    height: 10,
    rotation: 0,
    importedMesh: {
      positions: [0, 0, 0, 1, 0, 0, 0, 1, 0],
      baseWidth: 10,
      baseDepth: 10,
      baseHeight: 10,
      triangleCount: 1,
      sourceFormat: "step",
      brepStep: "ISO-10303-21;STEP;",
    },
  } as WorkplaneShape;
}

afterEach(() => {
  state.kernel = null;
  state.dropCalls = 0;
  state.releasedHandles = [];
  state.importDeleteCalls = 0;
  state.importDeleteThrows = false;
  state.getVolumeThrows = null;
  state.getSubShapesThrows = null;
  state.fromBrepThrows = null;
  state.writeStepThrows = null;
  state.docDeleteThrows = false;
  delete (globalThis as { window?: unknown }).window;
});

describe("Audit gp31-04: STEP export Wasm memory fault propagation and faulted cleanup", () => {
  it("rethrows Wasm memory fault from energy chain volume reading and drops the broken kernel", async () => {
    state.kernel = makeKernel();
    state.getVolumeThrows = new Error("RuntimeError: memory access out of bounds");

    await expect(exportShapesToStep([chainShape()])).rejects.toThrow(/memory access out of bounds/);
    expect(state.dropCalls).toBeGreaterThanOrEqual(1);
    expect(state.kernel).toBeNull();
    expect(state.releasedHandles).toEqual([]);
  });

  it("keeps non-Wasm getVolume error as volume=0 fallback without dropping the energy chain link", async () => {
    state.kernel = makeKernel();
    state.getVolumeThrows = new Error("BRepGProp failed");

    const result = await exportShapesToStep([chainShape()]);
    expect(result.exportedCount).toBe(1);
    expect(result.skipped).toEqual([]);
    expect(state.dropCalls).toBe(0);
  });

  it("drops broken kernel before releasing local handle when hasStepOffsetGeometry hits a Wasm fault", async () => {
    state.kernel = makeKernel();
    state.getSubShapesThrows = new Error("RuntimeError: memory access out of bounds");

    await expect(exportShapesToStep([chainShape()])).rejects.toThrow(/memory access out of bounds/);
    expect(state.dropCalls).toBeGreaterThanOrEqual(1);
    expect(state.releasedHandles).toEqual([]);
  });

  it("does not call cached imported STEP delete on a disposed kernel after a Wasm fault (preserving the original error)", async () => {
    state.kernel = makeKernel();
    state.importDeleteThrows = true;
    state.fromBrepThrows = new Error("RuntimeError: memory access out of bounds");

    await expect(exportShapesToStep([importedStepShape(), chainShape()])).rejects.toThrow(/memory access out of bounds/);
    expect(state.dropCalls).toBeGreaterThanOrEqual(1);
    expect(state.importDeleteCalls).toBe(0);
  });

  it("still frees importedStepCache and energyChainCache on normal main-thread export", async () => {
    (globalThis as { window?: unknown }).window = {};
    state.kernel = makeKernel();

    const result = await exportShapesToStep([importedStepShape(), chainShape()]);
    expect(result.exportedCount).toBe(2);
    expect(state.importDeleteCalls).toBe(1);
    expect(state.releasedHandles).toEqual([42]);
  });

  it("preserves writeXCAFToSTEP Wasm fault even if doc.delete throws on the broken kernel", async () => {
    state.kernel = makeKernel();
    state.writeStepThrows = new Error("RuntimeError: memory access out of bounds");
    state.docDeleteThrows = true;

    await expect(exportShapesToStep([chainShape()])).rejects.toThrow(/memory access out of bounds/);
    expect(state.dropCalls).toBeGreaterThanOrEqual(1);
  });
});
