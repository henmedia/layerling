import type { OcctKernel, ShapeHandle } from "occt-wasm";
import { describe, expect, it, vi } from "vitest";
import { quickVolume } from "@/lib/cadQuickVolume";

const h = (id: number) => id as ShapeHandle;

/** A unit cube [0,1]^3 with outward-facing triangles (12 triangles, 8 corners, closed). */
function unitCubeMesh() {
  const positions = new Float32Array([
    0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0,
    0, 0, 1, 1, 0, 1, 1, 1, 1, 0, 1, 1,
  ]);
  const indices = new Uint32Array([
    0, 2, 1, 0, 3, 2, // z=0 (-z)
    4, 5, 6, 4, 6, 7, // z=1 (+z)
    0, 1, 5, 0, 5, 4, // y=0 (-y)
    2, 3, 7, 2, 7, 6, // y=1 (+y)
    0, 4, 7, 0, 7, 3, // x=0 (-x)
    1, 2, 6, 1, 6, 5, // x=1 (+x)
  ]);
  return { positions, indices };
}

function mockKernel(overrides: Partial<Record<keyof OcctKernel, unknown>> = {}) {
  const released: number[] = [];
  const kernel = {
    getSubShapes: vi.fn(() => [h(10), h(11), h(12)]),
    surfaceType: vi.fn((face: ShapeHandle) => (face === h(10) ? "plane" : "bspline")),
    copy: vi.fn(() => h(99)),
    tessellate: vi.fn(() => unitCubeMesh()),
    getVolume: vi.fn(() => 42),
    release: vi.fn((handle: ShapeHandle) => {
      released.push(handle as number);
    }),
    ...overrides,
  } as unknown as OcctKernel;
  return { kernel, released };
}

describe("audit gp51-14: quickVolume", () => {
  it("releases all face handles when surfaceType throws", () => {
    const { kernel, released } = mockKernel({
      surfaceType: vi.fn((face: ShapeHandle) => {
        if (face === h(11)) throw new Error("bad face");
        return "plane";
      }),
    });
    expect(() => quickVolume(kernel, h(1))).toThrow("bad face");
    expect(released).toEqual([10, 11, 12]);
  });

  it("releases the copy handle and preserves kernel memory faults when tessellate throws", () => {
    const fault = new WebAssembly.RuntimeError("memory access out of bounds");
    const { kernel, released } = mockKernel({
      tessellate: vi.fn(() => {
        throw fault;
      }),
      release: vi.fn((handle: ShapeHandle) => {
        released.push(handle as number);
        if (handle === h(99)) throw new Error("secondary release error");
      }),
    });
    expect(() => quickVolume(kernel, h(1))).toThrow(fault);
    expect(released).toEqual([10, 11, 12, 99]);
  });

  it("falls back to kernel.getVolume when the mesh is missing a face, has a doubled face, or has a reversed face", () => {
    const full = unitCubeMesh();
    // Closed cube uses the mesh (returns 1, not mock getVolume=42).
    const ok = mockKernel({ tessellate: vi.fn(() => full) });
    expect(quickVolume(ok.kernel, h(1))).toBeCloseTo(1, 9);
    expect(ok.kernel.getVolume).not.toHaveBeenCalled();

    // Missing z=0 face (contains positions[0..2] = (0,0,0), so naive tetrahedron sum would still be 1).
    const missing = mockKernel({
      tessellate: vi.fn(() => ({ positions: full.positions, indices: full.indices.slice(6) })),
    });
    expect(quickVolume(missing.kernel, h(1))).toBe(42);
    expect(missing.kernel.getVolume).toHaveBeenCalledOnce();

    // Doubled z=0 face (same winding).
    const doubled = mockKernel({
      tessellate: vi.fn(() => ({
        positions: full.positions,
        indices: new Uint32Array([...full.indices, ...full.indices.slice(0, 6)]),
      })),
    });
    expect(quickVolume(doubled.kernel, h(1))).toBe(42);

    // One face wound the wrong way.
    const reversedIndices = new Uint32Array(full.indices);
    [reversedIndices[1], reversedIndices[2]] = [reversedIndices[2], reversedIndices[1]];
    [reversedIndices[4], reversedIndices[5]] = [reversedIndices[5], reversedIndices[4]];
    const reversed = mockKernel({
      tessellate: vi.fn(() => ({ positions: full.positions, indices: reversedIndices })),
    });
    expect(quickVolume(reversed.kernel, h(1))).toBe(42);
  });
});
