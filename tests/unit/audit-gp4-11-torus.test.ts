import { describe, expect, it } from "vitest";
import type { OcctKernel, ShapeHandle } from "occt-wasm";
import { torusSolid } from "@/lib/cadTorus";

describe("audit gp4-11: a hollow torus lets a broken kernel through", () => {
  it("throws the kernel trap, not 'not one body', when letting go of the pieces traps", () => {
    let next = 0;
    const cad = {
      makeTorus: () => (++next) as unknown as ShapeHandle,
      transform: () => (++next) as unknown as ShapeHandle,
      // The cut comes back as a compound of two solids: not one body.
      cut: () => 50 as unknown as ShapeHandle,
      isSolid: () => false,
      getSubShapes: () => [100, 101] as unknown as ShapeHandle[],
      release: (handle: ShapeHandle) => {
        if ((handle as unknown as number) >= 100) throw new Error("release: memory access out of bounds");
      },
    } as unknown as OcctKernel;
    expect(() => torusSolid(cad, 10, 3, 360, 1, 360)).toThrow(/out of bounds/);
  });
});
