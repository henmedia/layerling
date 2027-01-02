import { describe, expect, it, vi } from "vitest";
import type { OcctKernel, ShapeHandle } from "occt-wasm";
import { applyCadTransform } from "@/lib/cadModifierRuntime";

function makeHeavyPoles() {
  const row = Array.from({ length: 50 }, (_, j) => ({ x: j, y: 0, z: 0 }));
  return Array.from({ length: 50 }, () => row);
}

function mockKernel(overrides: Partial<Record<string, unknown>> = {}) {
  let nextId = 100;
  const live = new Set<number>();
  const alloc = () => {
    const id = nextId++;
    live.add(id);
    return id as unknown as ShapeHandle;
  };
  const calls = {
    generalTransform: [] as number[],
    nurbsSurface: 0,
    sewAndSolidify: 0,
    getSubShapesFace: 0,
  };
  const cad = {
    isSolid: () => true,
    isCompound: () => false,
    makeCompound: () => alloc(),
    subShapeCount: (_s: ShapeHandle, type: string) => (type === "shell" ? 1 : type === "wire" ? 1 : 2),
    getSubShapes: (_s: ShapeHandle, type: string) => {
      if (type === "face") {
        calls.getSubShapesFace += 1;
        return [alloc(), alloc()];
      }
      return [alloc()];
    },
    surfaceType: () => "bspline",
    surfaceData: () => ({
      kind: "bspline",
      bspline: {
        degreeU: 3,
        degreeV: 3,
        poles: makeHeavyPoles(),
        knotsU: [0, 1],
        knotsV: [0, 1],
        multiplicitiesU: [4, 4],
        multiplicitiesV: [4, 4],
        periodicU: false,
        periodicV: false,
      },
    }),
    nurbsSurface: () => {
      calls.nurbsSurface += 1;
      return alloc();
    },
    outerWire: () => alloc(),
    fixWireOnFace: () => alloc(),
    makeFaceOnSurface: () => alloc(),
    healFace: () => alloc(),
    sewAndSolidify: () => {
      calls.sewAndSolidify += 1;
      return alloc();
    },
    uvBounds: () => ({ uMin: 0, uMax: 1, vMin: 0, vMax: 1 }),
    surfaceNormal: () => ({ x: 0, y: 1, z: 0 }),
    reverseShape: () => alloc(),
    classifyPoint: () => "out",
    getBoundingBox: () => ({ xmin: 0, ymin: 0, zmin: 0, xmax: 50, ymax: 50, zmax: 50 }),
    isValid: () => true,
    generalTransform: (s: ShapeHandle) => {
      calls.generalTransform.push(s as unknown as number);
      return alloc();
    },
    transform: () => alloc(),
    release: (h: ShapeHandle) => {
      live.delete(h as unknown as number);
    },
    ...overrides,
  } as unknown as OcctKernel;
  return { cad, calls, live };
}

describe("Audit gp57-04b: generalTransformPreservingHeavyWalls guards and fault handling", () => {
  const stretch = [1, 0, 0, 0, 0, 0.85, 0, 0, 0, 0, 1, 0];

  it("bails out early on a multi-shell cavity solid without decomposing faces or sewing", () => {
    const { cad, calls, live } = mockKernel({
      subShapeCount: (_s: ShapeHandle, type: string) => (type === "shell" ? 2 : 1),
    });
    const input = 1 as unknown as ShapeHandle;
    const out = applyCadTransform(cad, input, stretch);
    expect(calls.getSubShapesFace).toBe(0);
    expect(calls.nurbsSurface).toBe(0);
    expect(calls.sewAndSolidify).toBe(0);
    expect(calls.generalTransform).toEqual([1]);
    cad.release(out);
    expect(live.size).toBe(0);
  });

  it("bails out early when every heavy face has multiple wires and addHolesInFace is unavailable", () => {
    const { cad, calls, live } = mockKernel({
      subShapeCount: (_s: ShapeHandle, type: string) => (type === "shell" ? 1 : type === "wire" ? 2 : 2),
    });
    const input = 1 as unknown as ShapeHandle;
    const out = applyCadTransform(cad, input, stretch);
    expect(calls.nurbsSurface).toBe(0);
    expect(calls.sewAndSolidify).toBe(0);
    expect(calls.generalTransform).toEqual([1]);
    cad.release(out);
    expect(live.size).toBe(0);
  });

  it("propagates a WASM memory fault without falling back to generalTransform and releases owned handles", () => {
    const { cad, calls, live } = mockKernel({
      nurbsSurface: () => {
        throw new WebAssembly.RuntimeError("memory access out of bounds");
      },
    });
    const input = 1 as unknown as ShapeHandle;
    expect(() => applyCadTransform(cad, input, stretch)).toThrow(/memory access out of bounds/);
    expect(calls.generalTransform).toEqual([]);
    expect(live.size).toBe(0);
  });

  it("does not double-release the sewed solid when makeCompound throws on a single-solid compound", () => {
    const released: number[] = [];
    const { cad, live } = mockKernel({
      isSolid: (s: ShapeHandle) => (s as unknown as number) !== 1,
      isCompound: (s: ShapeHandle) => (s as unknown as number) === 1,
      subShapeCount: (_s: ShapeHandle, type: string) => (type === "solid" || type === "shell" || type === "wire" ? 1 : 2),
      makeCompound: vi.fn(() => {
        throw new Error("makeCompound failed");
      }),
    });
    const origRelease = cad.release.bind(cad);
    cad.release = (h: ShapeHandle) => {
      released.push(h as unknown as number);
      origRelease(h);
    };
    const out = applyCadTransform(cad, 1 as unknown as ShapeHandle, stretch);
    cad.release(out);
    expect(new Set(released).size).toBe(released.length);
    expect(live.size).toBe(0);
  });
});
