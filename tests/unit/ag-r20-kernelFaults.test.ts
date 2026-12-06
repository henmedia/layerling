import { afterEach, describe, expect, it, vi } from "vitest";
import type { OcctKernel, ShapeHandle } from "occt-wasm";

/*
 * Antigravity round 20: a CAD kernel whose WebAssembly memory broke is not read on. The outline check of flat faces
 * passed such an error by as "this face cannot be checked", and a STEP file that broke the kernel while its structure
 * was read was then read again the plain way on the same broken kernel.
 */

const FAULT = "memory access out of bounds";

/** A kernel with one flat face, whose `call` breaks as the kernel's memory does; everything else is never reached. */
function faultingKernel(call: "getSubShapes" | "tessellate"): OcctKernel {
  const face = 7 as unknown as ShapeHandle;
  return {
    getSubShapes: (_shape: ShapeHandle, kind: string) => {
      if (kind === "face") return [face];
      if (call === "getSubShapes") throw new Error(`getSubShapes: ${FAULT}`);
      return [];
    },
    surfaceType: () => "plane",
    release: () => undefined,
    tessellate: () => {
      throw new Error(`tessellate: ${FAULT}`);
    },
  } as unknown as OcctKernel;
}

describe("flat face outline check", () => {
  it("lets a broken kernel's error through instead of skipping the face", async () => {
    const { cadFlatFaceMeshStraysFromOutline } = await import("@/lib/cadFaceOutline");
    expect(() => cadFlatFaceMeshStraysFromOutline(faultingKernel("getSubShapes"), 1 as unknown as ShapeHandle)).toThrow(FAULT);
  });
});

describe("STEP file import", () => {
  afterEach(() => {
    vi.resetModules();
    vi.doUnmock("@/lib/brepKernel");
    vi.doUnmock("@/lib/stepAssemblyImport");
    vi.doUnmock("@/lib/stepImport");
  });

  async function importWith(xcafError: Error, plain: () => Promise<unknown>) {
    const dropOcctKernel = vi.fn();
    vi.doMock("@/lib/brepKernel", () => ({ dropOcctKernel, loadBrepWithOcct: vi.fn(), occtKernel: () => null }));
    vi.doMock("@/lib/stepAssemblyImport", () => ({ importedStepFileWithXcaf: () => Promise.reject(xcafError) }));
    const importedShapeFromStep = vi.fn(async () => {
      // The plain read finds the broken kernel already dropped, so it loads a fresh one.
      expect(dropOcctKernel).toHaveBeenCalledTimes(xcafError.message.includes(FAULT) ? 1 : 0);
      return plain();
    });
    vi.doMock("@/lib/stepImport", () => ({ importedShapeFromStep }));
    const { importedShapesFromStepFile } = await import("@/lib/stepFileImport");
    return { dropOcctKernel, importedShapeFromStep, read: importedShapesFromStepFile("part.step", new ArrayBuffer(4)) };
  }

  it("drops a kernel the structured read broke before reading the file the plain way", async () => {
    const shape = { id: "a", name: "part" };
    const { read, importedShapeFromStep, dropOcctKernel } = await importWith(new Error(`importXCAFFromSTEP: ${FAULT}`), async () => shape);
    await expect(read).resolves.toEqual({ shapes: [shape], assembly: false });
    expect(importedShapeFromStep).toHaveBeenCalledTimes(1);
    expect(dropOcctKernel).toHaveBeenCalledTimes(1);
  });

  it("keeps the kernel when the structured read only failed to read the file", async () => {
    const { read, dropOcctKernel } = await importWith(new Error("no roots in the document"), async () => ({ id: "a" }));
    await read;
    expect(dropOcctKernel).not.toHaveBeenCalled();
  });

  it("drops a kernel the plain read broke and still reports its error", async () => {
    const { read, dropOcctKernel } = await importWith(new Error("no roots in the document"), async () => {
      throw new Error(`importSTEP: ${FAULT}`);
    });
    await expect(read).rejects.toThrow(FAULT);
    expect(dropOcctKernel).toHaveBeenCalledTimes(1);
  });
});
