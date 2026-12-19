import { describe, expect, it, vi } from "vitest";
import type { OcctKernel, ShapeHandle } from "occt-wasm";
import { withSolidHandles } from "@/lib/cadSolidHandles";

describe("withSolidHandles", () => {
  it("releases a temporary only once, and never releases a returned alias", () => {
    const release = vi.fn();
    const cad = { release } as unknown as OcctKernel;
    const result = withSolidHandles(cad, (own) => {
      const first = own(1 as ShapeHandle);
      const other = own(2 as ShapeHandle);
      own(other);
      return own(first);
    });
    expect(result).toBe(1);
    expect(release.mock.calls).toEqual([[2]]);
  });

  it("does not re-enter a trapped kernel or mask the fault", () => {
    const release = vi.fn();
    const cad = { release } as unknown as OcctKernel;
    const fault = new WebAssembly.RuntimeError("memory access out of bounds");
    expect(() => withSolidHandles(cad, (own) => {
      own(1 as ShapeHandle);
      throw fault;
    })).toThrow(fault);
    expect(release).not.toHaveBeenCalled();
  });
});
