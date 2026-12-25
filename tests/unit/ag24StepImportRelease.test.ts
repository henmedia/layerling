import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Antigravity round 24, point 9: the plain STEP read (importedShapeFromStep) makes three whole B-reps of the file in the
 * kernel - the read model, its turned and its moved copy - which brepjs lets go only when the garbage collector finds
 * them. In a worker (no window, as here) everything made since a checkpoint goes once the file is read, also when the
 * read fails. The kernel and brepjs are stood in for; tests/e2e reads real files.
 */
const kernel = vi.hoisted(() => ({
  checkpoint: vi.fn(() => 41),
  releaseSince: vi.fn(),
  current: true,
}));
const brep = vi.hoisted(() => ({
  importSTEP: vi.fn(async () => ({ ok: true, value: "imported" })),
  rotate: vi.fn(() => "flipped"),
  translate: vi.fn(() => "normalized"),
  mesh: vi.fn(() => ({
    vertices: [0, 0, 0, 10, 0, 0, 0, 10, 0, 0, 0, 10],
    triangles: [0, 1, 2, 0, 1, 3, 0, 2, 3, 1, 2, 3],
    normals: [] as number[],
  })),
  exportSTEP: vi.fn(() => ({ ok: true, value: new Blob(["ISO-10303-21;"]) })),
}));

vi.mock("@/lib/brepKernel", () => ({
  loadBrepWithOcct: async () => brep,
  dropOcctKernel: () => {
    kernel.current = false;
  },
  occtKernel: () => (kernel.current ? kernel : null),
}));

const { importedShapeFromStep } = await import("@/lib/stepImport");

describe("the plain STEP read lets go of its kernel shapes", () => {
  beforeEach(() => {
    kernel.checkpoint.mockClear();
    kernel.releaseSince.mockClear();
    kernel.current = true;
    brep.importSTEP.mockClear();
  });

  it("releases everything made since its checkpoint once the file is read", async () => {
    const shape = await importedShapeFromStep("part.step", new ArrayBuffer(4));
    expect(shape.importedMesh?.brepStep).toBe("ISO-10303-21;");
    expect(kernel.checkpoint).toHaveBeenCalledTimes(1);
    expect(kernel.releaseSince).toHaveBeenCalledWith(41);
  });

  it("releases them also when the read fails", async () => {
    brep.importSTEP.mockResolvedValueOnce({ ok: false, error: { message: "bad file" } } as never);
    await expect(importedShapeFromStep("part.step", new ArrayBuffer(4))).rejects.toThrow("Could not read STEP");
    expect(kernel.releaseSince).toHaveBeenCalledWith(41);
  });

  it("leaves a kernel alone that was dropped during the read", async () => {
    brep.importSTEP.mockImplementationOnce(async () => {
      kernel.current = false;
      throw new Error("memory access out of bounds");
    });
    await expect(importedShapeFromStep("part.step", new ArrayBuffer(4))).rejects.toThrow("out of bounds");
    expect(kernel.releaseSince).not.toHaveBeenCalled();
  });
});
