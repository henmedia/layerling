import { describe, expect, it } from "vitest";
import type { OcctKernel, ShapeHandle } from "occt-wasm";
import { boxFrameSolid } from "@/lib/cadBoxFrame";

describe("audit gp-09 resource cleanup", () => {
  it("releases all edge sub-shape handles allocated by cadBoxFrame roundedEnds", () => {
    let nextId = 1;
    const allocated = new Set<number>();
    const released = new Set<number>();
    const alloc = () => {
      const id = nextId++;
      allocated.add(id);
      return id as unknown as ShapeHandle;
    };

    const fakeCad = {
      makeBoxFromCorners: () => alloc(),
      makeArcEdge: () => alloc(),
      makeLineEdge: () => alloc(),
      makeWire: () => alloc(),
      makeFace: () => alloc(),
      extrude: () => alloc(),
      transform: () => alloc(),
      cut: () => alloc(),
      fillet: () => alloc(),
      getSubShapes: (_shape: ShapeHandle, kind: string) => (kind === "edge" ? [alloc(), alloc(), alloc(), alloc()] : []),
      getBoundingBox: (handle: ShapeHandle) => {
        const id = handle as unknown as number;
        const y = id % 2 === 0 ? 10 : 0;
        return { xmin: 0, ymin: y, zmin: 0, xmax: 10, ymax: y, zmax: 10 };
      },
      isSolid: () => true,
      isValid: () => true,
      getVolume: () => 100,
      release: (handle: ShapeHandle) => {
        released.add(handle as unknown as number);
      },
    } as unknown as OcctKernel;

    const result = boxFrameSolid(fakeCad, 20, 20, 10, { x: 10, y: 10, z: 0, ends: [2, 1] });
    const leaked = [...allocated].filter((id) => id !== (result as unknown as number) && !released.has(id));
    expect(leaked).toEqual([]);
  });
});
