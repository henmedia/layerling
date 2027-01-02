import { describe, expect, it, vi } from "vitest";
import type { OcctKernel, ShapeHandle } from "occt-wasm";
import { applyCadTransform } from "@/lib/cadModifierRuntime";

function makeHeavyPoles() {
  const row = Array.from({ length: 50 }, (_, j) => ({ x: j, y: 0, z: 0 }));
  return Array.from({ length: 50 }, () => row);
}

type SolidSpec = {
  id: number;
  heavy: boolean;
  faces: number;
  shells?: number;
  edges?: number;
  vertices?: number;
};

function mockMultiSolidKernel(
  specs: SolidSpec[],
  compoundTotals?: { faces?: number; shells?: number; edges?: number; vertices?: number },
  overrides: Partial<Record<string, unknown>> = {},
) {
  let nextId = 1000;
  const live = new Set<number>();
  const alloc = () => {
    const id = nextId++;
    live.add(id);
    return id as unknown as ShapeHandle;
  };
  const compoundId = 1;
  const solidById = new Map<number, SolidSpec>();
  const faceToSolid = new Map<number, SolidSpec>();
  const packedShapes: number[][] = [];
  const calls = {
    generalTransform: [] as number[],
    nurbsSurface: 0,
    sewAndSolidify: 0,
    makeCompound: 0,
  };

  const sumFaces = compoundTotals?.faces ?? specs.reduce((n, s) => n + s.faces, 0);
  const sumShells = compoundTotals?.shells ?? specs.reduce((n, s) => n + (s.shells ?? 1), 0);
  const sumEdges = compoundTotals?.edges ?? specs.reduce((n, s) => n + (s.edges ?? 4), 0);
  const sumVertices = compoundTotals?.vertices ?? specs.reduce((n, s) => n + (s.vertices ?? 4), 0);

  const cad = {
    isSolid: (s: ShapeHandle) => (s as unknown as number) !== compoundId && !packedShapes.some(() => false) && (s as unknown as number) !== -1,
    isCompound: (s: ShapeHandle) => (s as unknown as number) === compoundId,
    makeCompound: (items: ShapeHandle[]) => {
      calls.makeCompound += 1;
      packedShapes.push(items.map((x) => x as unknown as number));
      return alloc();
    },
    subShapeCount: (s: ShapeHandle, type: string) => {
      const id = s as unknown as number;
      if (id === compoundId) {
        if (type === "solid") return specs.length;
        if (type === "face") return sumFaces;
        if (type === "shell") return sumShells;
        if (type === "edge") return sumEdges;
        if (type === "vertex") return sumVertices;
        return 1;
      }
      const spec = solidById.get(id);
      if (spec) {
        if (type === "face") return spec.faces;
        if (type === "shell") return spec.shells ?? 1;
        if (type === "edge") return spec.edges ?? 4;
        if (type === "vertex") return spec.vertices ?? 4;
        return 1;
      }
      if (type === "solid") return specs.length;
      if (type === "wire") return 1;
      if (type === "face") return 2;
      return 1;
    },
    getSubShapes: (s: ShapeHandle, type: string) => {
      const id = s as unknown as number;
      if (id === compoundId && type === "solid") {
        return specs.map((spec) => {
          const handle = alloc();
          solidById.set(handle as unknown as number, spec);
          return handle;
        });
      }
      if (type === "face") {
        const spec = solidById.get(id);
        const count = spec?.faces ?? 2;
        return Array.from({ length: count }, () => {
          const fh = alloc();
          if (spec) faceToSolid.set(fh as unknown as number, spec);
          return fh;
        });
      }
      return [alloc()];
    },
    surfaceType: (f: ShapeHandle) => (faceToSolid.get(f as unknown as number)?.heavy ? "bspline" : "plane"),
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

  return { cad, calls, live, compound: compoundId as unknown as ShapeHandle, packedShapes };
}

describe("Audit gp57-18: multi-solid compounds in generalTransformPreservingHeavyWalls", () => {
  const stretch = [1.2, 0, 0, 0, 0, 0.85, 0, 0, 0, 0, 1, 0];

  it("transforms heavy and ordinary child solids separately and repacks them in either order", () => {
    for (const specs of [
      [{ id: 10, heavy: true, faces: 2 }, { id: 20, heavy: false, faces: 2 }],
      [{ id: 10, heavy: false, faces: 2 }, { id: 20, heavy: true, faces: 2 }],
    ]) {
      const { cad, calls, live, compound, packedShapes } = mockMultiSolidKernel(specs);
      const out = applyCadTransform(cad, compound, stretch);
      expect(calls.nurbsSurface).toBe(2);
      expect(calls.sewAndSolidify).toBe(1);
      expect(calls.makeCompound).toBe(1);
      expect(packedShapes[0]).toHaveLength(2);
      // Must NOT fall back to generalTransform on the whole compound (id 1).
      expect(calls.generalTransform).not.toContain(1);
      cad.release(out);
      expect(live.size).toBe(0);
    }
  });

  it("leaves multi-solid compounds with no heavy walls on the exact cad.generalTransform path", () => {
    const { cad, calls, live, compound } = mockMultiSolidKernel([
      { id: 10, heavy: false, faces: 2 },
      { id: 20, heavy: false, faces: 2 },
    ]);
    const out = applyCadTransform(cad, compound, stretch);
    expect(calls.nurbsSurface).toBe(0);
    expect(calls.sewAndSolidify).toBe(0);
    expect(calls.makeCompound).toBe(0);
    expect(calls.generalTransform).toEqual([1]);
    cad.release(out);
    expect(live.size).toBe(0);
  });

  it("bails out when a compound also carries loose faces, shells, or edges outside its solids", () => {
    for (const totals of [
      { faces: 5 },
      { shells: 3 },
      { edges: 9 },
      { vertices: 9 },
    ]) {
      const { cad, calls, live, compound } = mockMultiSolidKernel(
        [{ id: 10, heavy: true, faces: 2 }, { id: 20, heavy: false, faces: 2 }],
        totals,
      );
      const out = applyCadTransform(cad, compound, stretch);
      expect(calls.nurbsSurface).toBe(0);
      expect(calls.makeCompound).toBe(0);
      expect(calls.generalTransform).toEqual([1]);
      cad.release(out);
      expect(live.size).toBe(0);
    }
  });

  it("propagates a WASM memory fault from a child solid without falling back and releases all handles", () => {
    const { cad, calls, live, compound } = mockMultiSolidKernel(
      [{ id: 10, heavy: true, faces: 2 }, { id: 20, heavy: false, faces: 2 }],
      undefined,
      {
        nurbsSurface: () => {
          throw new WebAssembly.RuntimeError("memory access out of bounds");
        },
      },
    );
    expect(() => applyCadTransform(cad, compound, stretch)).toThrow(/memory access out of bounds/);
    expect(calls.generalTransform).toEqual([]);
    expect(calls.makeCompound).toBe(0);
    expect(live.size).toBe(0);
  });

  it("falls back cleanly with no double-release or leak when makeCompound throws on a multi-solid compound", () => {
    const released: number[] = [];
    const { cad, calls, live, compound } = mockMultiSolidKernel(
      [{ id: 10, heavy: true, faces: 2 }, { id: 20, heavy: false, faces: 2 }],
      undefined,
      {
        makeCompound: vi.fn(() => {
          throw new Error("makeCompound failed");
        }),
      },
    );
    const origRelease = cad.release.bind(cad);
    cad.release = (h: ShapeHandle) => {
      released.push(h as unknown as number);
      origRelease(h);
    };
    const out = applyCadTransform(cad, compound, stretch);
    expect(calls.generalTransform).toContain(1);
    cad.release(out);
    expect(new Set(released).size).toBe(released.length);
    expect(live.size).toBe(0);
  });
});
