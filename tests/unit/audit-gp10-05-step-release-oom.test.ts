import { describe, expect, it } from "vitest";
import type { OcctKernel, ShapeHandle } from "occt-wasm";
import { releaseKernelHandles } from "@/lib/stepExport";

describe("stepExport releaseKernelHandles (audit gp10-05)", () => {
  it("ignores non-fatal release errors for already-freed handles", () => {
    const released: number[] = [];
    const kernel = {
      release(handle: ShapeHandle) {
        released.push(handle as unknown as number);
        if ((handle as unknown as number) === 1) throw new Error("handle already released");
      },
    } as unknown as OcctKernel;

    expect(() => releaseKernelHandles(kernel, [1 as ShapeHandle, null, 2 as ShapeHandle, 1 as ShapeHandle])).not.toThrow();
    expect(released).toEqual([1, 2]);
  });

  it("rethrows WebAssembly memory faults instead of swallowing them", () => {
    const kernel = {
      release() {
        throw new Error("RuntimeError: memory access out of bounds");
      },
    } as unknown as OcctKernel;

    expect(() => releaseKernelHandles(kernel, [1 as ShapeHandle])).toThrow(/memory access out of bounds/);
  });
});
