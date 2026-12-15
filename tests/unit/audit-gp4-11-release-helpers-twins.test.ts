import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { OcctKernel, ShapeHandle } from "occt-wasm";
import { chamferDistAngleFromSharedFaces } from "@/lib/cadChamferReference";
import { cadTreatmentCrossesFaces } from "@/lib/cadCrossedFaces";
import { cadFlatFaceMeshStraysFromOutline } from "@/lib/cadFaceOutline";
import { cadMeshStraysFromFaces } from "@/lib/cadMeshAccuracy";
import { planarMeshFaces } from "@/lib/cadPlanarMesh";
import { tessellateWithRuledStrips } from "@/lib/cadRuledStrips";

const FAULT = new Error("release: memory access out of bounds");
const H1 = 1 as unknown as ShapeHandle;
const H2 = 2 as unknown as ShapeHandle;

describe("audit gp4-11: twin release helpers rethrow kernel memory faults", () => {
  it("cadChamferReference releaseAll rethrows memory fault", () => {
    const cad = {
      getSubShapes: () => [10 as unknown as ShapeHandle],
      ancestorsIndexed: () => { throw new Error("fail"); },
      release: () => { throw FAULT; },
    } as unknown as OcctKernel;
    expect(() => chamferDistAngleFromSharedFaces(cad, H1, [H2], 1, 45)).toThrow(/out of bounds/);
  });

  it("cadCrossedFaces finally rethrows fatal error on release", () => {
    const cad = {
      subShapeCount: () => 6,
      getSubShapes: () => [10 as unknown as ShapeHandle],
      surfaceType: () => "bspline",
      release: () => { throw FAULT; },
    } as unknown as OcctKernel;
    const isFatal = (e: unknown) => /out of bounds/.test(String(e));
    expect(() => cadTreatmentCrossesFaces(cad, H1, H2, isFatal)).toThrow(/out of bounds/);
  });

  it("cadFaceOutline releaseAll rethrows memory fault", () => {
    const cad = {
      getSubShapes: () => [10 as unknown as ShapeHandle],
      surfaceType: () => "cylinder",
      release: () => { throw FAULT; },
    } as unknown as OcctKernel;
    expect(() => cadFlatFaceMeshStraysFromOutline(cad, H1)).toThrow(/out of bounds/);
  });

  it("cadMeshAccuracy releaseAll rethrows memory fault", () => {
    const cad = {
      getSubShapes: () => [10 as unknown as ShapeHandle],
      surfaceType: () => "plane",
      release: () => { throw FAULT; },
    } as unknown as OcctKernel;
    expect(() => cadMeshStraysFromFaces(cad, H1, { linearDeflection: 0.1, angularDeflection: 0.5 })).toThrow(/out of bounds/);
  });

  it("cadPlanarMesh faceOf finally rethrows memory fault", () => {
    let next = 10;
    // Unit cube (6 quad faces = 12 triangles, closed manifold)
    const verts = [
      [0, 0, 0], [10, 0, 0], [10, 10, 0], [0, 10, 0],
      [0, 0, 10], [10, 0, 10], [10, 10, 10], [0, 10, 10],
    ];
    const quads = [
      [0, 3, 2, 1], [4, 5, 6, 7],
      [0, 1, 5, 4], [2, 3, 7, 6],
      [0, 4, 7, 3], [1, 2, 6, 5],
    ];
    const pos: number[] = [];
    for (const [a, b, c, d] of quads) {
      pos.push(...verts[a], ...verts[b], ...verts[c], ...verts[a], ...verts[c], ...verts[d]);
    }
    const cad = {
      makeLineEdge: () => (++next) as unknown as ShapeHandle,
      makeWire: () => (++next) as unknown as ShapeHandle,
      makeFace: () => (++next) as unknown as ShapeHandle,
      release: () => { throw FAULT; },
    } as unknown as OcctKernel;
    expect(() => planarMeshFaces(cad, new Float32Array(pos))).toThrow(/out of bounds/);
  });

  it("cadRuledStrips releaseAll rethrows memory fault", () => {
    const cad = {
      meshShape: () => ({
        positions: new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]),
        normals: new Float32Array(9),
        indices: new Uint32Array([0, 1, 2]),
        triangleCount: 1,
        faceGroups: new Int32Array([1]),
      }),
      getSubShapes: () => [10 as unknown as ShapeHandle],
      hashCode: () => 1,
      surfaceType: () => "plane",
      release: () => { throw FAULT; },
    } as unknown as OcctKernel;
    expect(() => tessellateWithRuledStrips(cad, H1, { linearDeflection: 0.1, angularDeflection: 0.5 })).toThrow(/out of bounds/);
  });

  it("cadChamfillet, cadInnerCorners, cadSketchStroke, and cadModifier.worker release helpers check for kernel memory faults", () => {
    for (const [relPath, pattern] of [
      ["apps/web/src/lib/cadChamfillet.ts", /function releaseAll[\s\S]*?if \(isKernelMemoryFault\(error\)\) throw error;/],
      ["apps/web/src/lib/cadInnerCorners.ts", /function release\(cad[\s\S]*?if \(isKernelMemoryFault\(error\)\) throw error;/],
      ["apps/web/src/lib/cadSketchStroke.ts", /for \(const handle of owned\)[\s\S]*?if \(isKernelMemoryFault\(error\)\) throw error;/],
      ["apps/web/src/workers/cadModifier.worker.ts", /function releaseHandles[\s\S]*?if \(isFatalKernelFault\(error\)\) throw error;/],
      ["apps/web/src/workers/cadModifier.worker.ts", /activeCad\.release\(component\)[\s\S]*?if \(isFatalKernelFault\(error\)\) throw error;/],
      ["apps/web/src/workers/cadModifier.worker.ts", /activeCad\.release\(result\)[\s\S]*?if \(isFatalKernelFault\(error\)\) throw error;/],
    ] as const) {
      const source = readFileSync(path.resolve(relPath), "utf8");
      expect(source, relPath).toMatch(pattern);
    }
  });
});
