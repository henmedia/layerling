import { beforeEach, describe, expect, it, vi } from "vitest";
import type { OcctKernel } from "occt-wasm";
import type { WorkplaneShape } from "@/types/layerling";

const state = vi.hoisted(() => ({
  kernel: null as OcctKernel | null,
  dropCalls: 0,
  nextId: 100,
  cutAllResult: null as { ok: boolean; value?: unknown; error?: unknown } | null,
  fuseAllResult: null as { ok: boolean; value?: unknown; error?: unknown } | null,
  cutCalls: 0,
  fuseCalls: 0,
}));

function makeSolid(tag?: string) {
  const id = state.nextId++;
  return {
    wrapped: { id },
    tag,
    delete: () => {},
  };
}

function makeKernel(): OcctKernel {
  return {
    checkpoint: () => 1,
    releaseSince: () => {},
    isValid: () => true,
    isSolid: () => true,
    getBoundingBox: () => ({ xmin: -10, ymin: 0, zmin: -10, xmax: 10, ymax: 10, zmax: 10 }),
    subShapeCount: () => 6,
    getSubShapes: () => [],
    surfaceType: () => "plane",
    copy: (h: number) => h,
    release: () => {},
  } as unknown as OcctKernel;
}

vi.mock("@/lib/brepKernel", () => ({
  occtKernel: () => state.kernel,
  dropOcctKernel: () => {
    state.dropCalls += 1;
    state.kernel = null;
  },
  loadBrepWithOcct: async () => Object.freeze({
    box: () => makeSolid("box"),
    cylinder: () => makeSolid("cylinder"),
    cone: () => makeSolid("cone"),
    sphere: () => makeSolid("sphere"),
    ellipsoid: () => makeSolid("ellipsoid"),
    translate: () => makeSolid("translate"),
    rotate: () => makeSolid("rotate"),
    scale: () => makeSolid("scale"),
    mirror: () => makeSolid("mirror"),
    applyMatrix: () => ({ ok: true, value: makeSolid("matrix") }),
    fromBREP: () => ({ ok: true, value: makeSolid("fromBREP") }),
    importSTEP: async () => ({ ok: true, value: makeSolid("importSTEP") }),
    cutAll: () => {
      state.cutCalls += 1;
      return state.cutAllResult ?? { ok: true, value: makeSolid("cutAll") };
    },
    fuseAll: () => {
      state.fuseCalls += 1;
      return state.fuseAllResult ?? { ok: true, value: makeSolid("fuseAll") };
    },
    clone: () => ({ ok: true, value: makeSolid("clone") }),
    simplify: () => ({ ok: true, value: makeSolid("simplify") }),
    compound: () => makeSolid("compound"),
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

const base = { color: "#3b82f6", x: 0, z: 0, elevation: 0, rotation: 0 } as const;

function box(id: string, extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return { ...base, id, name: id, kind: "box", width: 20, depth: 20, height: 10, size: 20, ...extra } as WorkplaneShape;
}

function group(id: string, children: WorkplaneShape[]): WorkplaneShape {
  return {
    ...base,
    id,
    name: id,
    kind: "mesh",
    width: 30,
    depth: 20,
    height: 10,
    size: 30,
    multicolor: false,
    groupedShapes: children,
  } as WorkplaneShape;
}

describe("Audit gp48-34: stepExport cutBodies/fuseBodies propagate kernel memory faults returned as Result.Err", () => {
  beforeEach(() => {
    state.kernel = makeKernel();
    state.dropCalls = 0;
    state.cutAllResult = null;
    state.fuseAllResult = null;
    state.cutCalls = 0;
    state.fuseCalls = 0;
  });

  it("drops the kernel and rejects when brep.cutAll returns a WASM memory fault inside Err", async () => {
    state.cutAllResult = {
      ok: false,
      error: { message: "cutAll failed: memory access out of bounds", cause: new WebAssembly.RuntimeError("memory access out of bounds") },
    };
    const scene = [box("body"), box("hole", { hole: true, width: 6, depth: 6, height: 12, elevation: -1, size: 6 })];
    await expect(exportShapesToStep(scene)).rejects.toThrow(/memory access out of bounds/);
    expect(state.cutCalls).toBe(1);
    expect(state.dropCalls).toBeGreaterThanOrEqual(1);
    expect(state.kernel).toBeNull();
  });

  it("drops the kernel and rejects when brep.fuseAll returns a WASM memory fault inside Err", async () => {
    state.fuseAllResult = {
      ok: false,
      error: { message: "fuseAll failed: unreachable" },
    };
    const scene = [group("pair", [box("a", { x: -5 }), box("b", { x: 5 })])];
    await expect(exportShapesToStep(scene)).rejects.toThrow(/unreachable/);
    expect(state.fuseCalls).toBe(1);
    expect(state.dropCalls).toBeGreaterThanOrEqual(1);
    expect(state.kernel).toBeNull();
  });

  it("does not drop the kernel on ordinary non-fatal cutAll/fuseAll Err results", async () => {
    state.cutAllResult = { ok: false, error: new Error("cutAll failed: BOPAlgo failed") };
    const cutScene = [box("body"), box("hole", { hole: true, width: 6, depth: 6, height: 12, elevation: -1, size: 6 })];
    const cutRes = await exportShapesToStep(cutScene);
    expect(state.cutCalls).toBe(1);
    expect(cutRes.exportedCount).toBe(1);
    expect(state.dropCalls).toBe(0);

    state.cutAllResult = null;
    state.fuseAllResult = { ok: false, error: new Error("fuseAll failed: BOPAlgo failed") };
    const fuseScene = [group("pair", [box("a", { x: -5 }), box("b", { x: 5 })])];
    const fuseRes = await exportShapesToStep(fuseScene);
    expect(state.fuseCalls).toBeGreaterThanOrEqual(1);
    expect(fuseRes.exportedCount).toBeGreaterThanOrEqual(1);
    expect(state.dropCalls).toBe(0);
  });
});
