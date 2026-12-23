import { describe, expect, it } from "vitest";
import type { OcctKernel, ShapeHandle } from "occt-wasm";
import { facetedSolid } from "@/lib/facetedSolid";

describe("Audit gp33-01: facetedSolid fault propagation, open rims, empty meshes, and handle cleanup", () => {
  it("rethrows WebAssembly memory faults from merged-face building without calling the faulted kernel again", () => {
    const positions = [0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0];
    const indices = [0, 1, 2, 0, 2, 3];
    let makeFaceCalls = 0;
    const released: ShapeHandle[] = [];
    const kernel = {
      makeLineEdge: () => 1 as ShapeHandle,
      makeWire: () => 2 as ShapeHandle,
      makeFace: () => {
        makeFaceCalls += 1;
        if (makeFaceCalls === 1) throw new Error("makeFace: memory access out of bounds");
        return 3 as ShapeHandle;
      },
      addHolesInFace: () => 4 as ShapeHandle,
      sewAndSolidify: () => 5 as ShapeHandle,
      getShapeType: () => "shell",
      isValid: () => false,
      getVolume: () => 0,
      makeCompound: () => 6 as ShapeHandle,
      release: (handle: ShapeHandle) => released.push(handle),
    } as unknown as OcctKernel;

    expect(() => facetedSolid(kernel, positions, indices)).toThrow(/memory access out of bounds/);
    expect(makeFaceCalls).toBe(1);
    expect(released).toEqual([]);
  });

  it("throws instead of returning an empty compound when all triangles are zero-area slivers", () => {
    let makeCompoundCalls = 0;
    const kernel = {
      makeCompound: () => {
        makeCompoundCalls += 1;
        return 99 as ShapeHandle;
      },
      release: () => {},
    } as unknown as OcctKernel;

    // Collinear zero-area sliver triangle
    const positions = [0, 0, 0, 1, 0, 0, 2, 0, 0];
    const indices = [0, 1, 2];
    expect(() => facetedSolid(kernel, positions, indices)).toThrow("a letter did not close into a solid");
    expect(makeCompoundCalls).toBe(0);
  });

  it("keeps the triangles of a patch whose rim does not close instead of closing it with a jump edge", () => {
    // Three triangles in one plane round corner 0, and an upright one that repeats the edge 1>0 of the third: the rim of
    // the patch then starts at 0 (0>1, as its other side now belongs to the upright one), runs 1>2>3>1 and never comes back.
    const positions = [
      0, 0, 0, // 0
      1, 0, 0, // 1
      0, 1, 0, // 2
      -1, -1, 0, // 3
      0, 0, -1, // 4
    ];
    const indices = [
      0, 1, 2,
      0, 2, 3,
      0, 3, 1,
      1, 0, 4,
    ];
    const wireLengths: number[] = [];
    let nextHandle = 1;
    const kernel = {
      makeLineEdge: () => nextHandle++ as ShapeHandle,
      makeWire: (edges: ShapeHandle[]) => {
        wireLengths.push(edges.length);
        return nextHandle++ as ShapeHandle;
      },
      makeFace: () => nextHandle++ as ShapeHandle,
      addHolesInFace: () => nextHandle++ as ShapeHandle,
      sewAndSolidify: () => nextHandle++ as ShapeHandle,
      getShapeType: () => "solid",
      isValid: () => true,
      getVolume: () => 1,
      makeCompound: () => nextHandle++ as ShapeHandle,
      release: () => {},
    } as unknown as OcctKernel;

    facetedSolid(kernel, positions, indices);
    // Four triangles, no outline 0-1-2-3 closed by a line from 3 to 0.
    expect(wireLengths).not.toContain(4);
    expect(wireLengths.filter((n) => n === 3).length).toBe(4);
  });

  it("releases all intermediate edge, wire, and face handles while returning only the solid handle", () => {
    const positions = [
      0, 0, 0,
      1, 0, 0,
      0, 1, 0,
      0, 0, 1,
    ];
    const indices = [
      0, 2, 1,
      0, 1, 3,
      1, 2, 3,
      2, 0, 3,
    ];
    const live = new Set<number>();
    let seq = 1;
    const alloc = () => {
      const id = seq++;
      live.add(id);
      return id as ShapeHandle;
    };
    const kernel = {
      makeLineEdge: alloc,
      makeWire: alloc,
      makeFace: alloc,
      addHolesInFace: alloc,
      sewAndSolidify: alloc,
      getShapeType: () => "solid",
      isValid: () => true,
      getVolume: () => 1 / 6,
      makeCompound: alloc,
      release: (h: ShapeHandle) => live.delete(h as unknown as number),
    } as unknown as OcctKernel;

    const result = facetedSolid(kernel, positions, indices);
    expect([...live]).toEqual([result]);
  });
});
