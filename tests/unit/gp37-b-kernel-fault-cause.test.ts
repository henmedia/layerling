import { afterEach, describe, expect, it, vi } from "vitest";
import type { WorkplaneShape } from "@/types/layerling";
import { isKernelMemoryFault, kernelFaultError } from "@/lib/kernelFault";

/*
 * Audit gp37 (26.12.2026, B1): brepjs catches what the kernel throws in importSTEP, exportSTEP and clone and gives back a
 * plain object, `{ message: "Failed to load STEP file", cause: OcctError }`. The memory fault stood in the cause only, was
 * overlooked, and the next import or export ran on the broken kernel.
 */

class OcctError extends Error {
  name = "OcctError";
}
const FAULT = "memory access out of bounds";
const ok = <T>(value: T) => ({ ok: true as const, value });
/** As brepjs 20.32 makes them (errors.ts, makeError). */
const failed = (message: string, cause: unknown) => ({ ok: false as const, error: { kind: "IO", code: "FAILED", message, cause } });

describe("a memory fault behind another error", () => {
  it("is found in the causes, of plain objects too", () => {
    const trap = new OcctError(`importStep: ${FAULT}`);
    expect(isKernelMemoryFault({ message: "Failed to load STEP file", cause: trap })).toBe(true);
    expect(kernelFaultError({ message: "Failed to load STEP file", cause: trap })).toBe(trap);
    expect(isKernelMemoryFault(new Error("Could not read", { cause: new WebAssembly.RuntimeError("x") }))).toBe(true);
    // Told in the message alone: an Error all the same, for whoever throws it on.
    expect(kernelFaultError({ message: `Failed to clone shape: copy: ${FAULT}` })).toBeInstanceOf(Error);
  });

  it("is not seen where there is none, and a chain that closes on itself comes to an end", () => {
    const loop: { message: string; cause?: unknown } = { message: "a" };
    loop.cause = { message: "b", cause: loop };
    for (const sound of [loop, { message: "Failed to load STEP file", cause: new OcctError("importStep: no roots") }, { message: 5, cause: null }, null, undefined, "", {}]) {
      expect(isKernelMemoryFault(sound)).toBe(false);
      expect(kernelFaultError(sound)).toBeNull();
    }
    expect(isKernelMemoryFault(FAULT)).toBe(true);
  });
});

afterEach(() => {
  vi.resetModules();
  vi.doUnmock("@/lib/brepKernel");
});

describe("a STEP file read with a fault behind brepjs's own words", () => {
  async function read(broken: "import" | "write", cause: Error) {
    vi.resetModules();
    const dropOcctKernel = vi.fn();
    const brep = {
      importSTEP: async () => (broken === "import" ? failed("Failed to load STEP file", cause) : ok({})),
      rotate: (body: unknown) => body,
      translate: (body: unknown) => body,
      mesh: () => ({ vertices: [0, 0, 0, 10, 0, 0, 0, 10, 5], triangles: [0, 1, 2], normals: [] }),
      exportSTEP: () => failed("STEP export failed", cause),
    };
    const kernel = { checkpoint: () => 1, releaseSince: () => undefined };
    vi.doMock("@/lib/brepKernel", () => ({ dropOcctKernel, loadBrepWithOcct: async () => brep, occtKernel: () => kernel }));
    const { importedShapeFromStep } = await import("@/lib/stepImport");
    const outcome = await importedShapeFromStep("part.step", new ArrayBuffer(4)).then((shape) => shape.importedMesh!.brepStep ?? "mesh only", (error: Error) => `${error.name}: ${error.message}`);
    return { outcome, drops: dropOcctKernel.mock.calls.length };
  }

  it("drops the kernel, and the page can tell by name and text", async () => {
    expect(await read("import", new OcctError(`importStep: ${FAULT}`))).toEqual({ outcome: `OcctError: Could not read STEP: importStep: ${FAULT}`, drops: 1 });
    expect(await read("write", new OcctError(`exportStep: ${FAULT}`))).toEqual({ outcome: "mesh only", drops: 1 });
  });

  it("keeps the kernel where the file is at fault", async () => {
    expect(await read("import", new OcctError("importStep: no roots"))).toEqual({ outcome: "Error: Could not read STEP: Failed to load STEP file", drops: 0 });
    expect(await read("write", new OcctError("exportStep: nothing to write"))).toEqual({ outcome: "mesh only", drops: 0 });
  });
});

describe("a STEP export whose stored part does not load", () => {
  const part = (id: string) => ({
    id, name: id, kind: "mesh", color: "#336699", x: 0, z: 0, width: 10, depth: 10, size: 10, height: 10, rotation: 0,
    importedMesh: { positions: [0, 0, 0, 1, 0, 0, 0, 1, 0], baseWidth: 10, baseDepth: 10, baseHeight: 10, triangleCount: 1, sourceFormat: "step", brepStep: "ISO-10303-21;" },
  }) as WorkplaneShape;

  it.each([[FAULT, 1], ["no roots", 0]] as const)("with '%s' behind it", async (text, drops) => {
    const dropOcctKernel = vi.fn();
    const importSTEP = vi.fn(async () => failed("Failed to load STEP file", new OcctError(`importStep: ${text}`)));
    vi.doMock("@/lib/brepKernel", () => ({ dropOcctKernel, loadBrepWithOcct: async () => ({ importSTEP }), occtKernel: () => null }));
    const { exportShapesToStep } = await import("@/lib/stepExport");
    const error = await exportShapesToStep([part("a"), part("b")]).catch((thrown: Error) => thrown) as Error;
    expect(error).toBeInstanceOf(Error);
    expect(dropOcctKernel.mock.calls.length > 0).toBe(drops > 0);
    expect(error.name).toBe(drops ? "OcctError" : "StepExportEmptyError");
  });
});
