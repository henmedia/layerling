import { afterEach, describe, expect, it, vi } from "vitest";

/*
 * Audit gp33-123 (Antigravity 25.12.2026, B1.4): a STEP file inside a saved design is read on the page, past the file import that
 * drops a broken kernel. Every read drops it itself now, also when it breaks only while letting go of what it made.
 */

const FAULT = "memory access out of bounds";
const ok = <T>(value: T) => ({ ok: true as const, value });
const failed = (message: string) => ({ ok: false as const, error: { message } });
const triangles = { vertices: [0, 0, 0, 10, 0, 0, 0, 10, 5], triangles: [0, 1, 2], normals: [] };

afterEach(() => {
  vi.resetModules();
  vi.doUnmock("@/lib/brepKernel");
});

async function read(broken: "import" | "refused" | "turn" | "write" | "release" | "none") {
  const dropOcctKernel = vi.fn();
  const kernel = { checkpoint: () => 1, releaseSince: () => { if (broken === "release") throw new Error(`releaseSince: ${FAULT}`); } };
  const brep = {
    importSTEP: async () => (broken === "import" ? failed(`importSTEP: ${FAULT}`) : broken === "refused" ? failed("importSTEP: no roots") : ok({})),
    rotate: (body: unknown) => { if (broken === "turn") throw new Error(`rotate: ${FAULT}`); return body; },
    translate: (body: unknown) => body,
    mesh: () => triangles,
    exportSTEP: () => (broken === "write" ? failed(`exportSTEP: ${FAULT}`) : ok(new Blob(["ISO-10303-21;"]))),
  };
  vi.doMock("@/lib/brepKernel", () => ({ dropOcctKernel, loadBrepWithOcct: async () => brep, occtKernel: () => kernel }));
  const { importedShapeFromStep } = await import("@/lib/stepImport");
  const outcome = await importedShapeFromStep("part.step", new ArrayBuffer(4)).then((shape) => shape.importedMesh!.brepStep ?? "mesh only", (error: Error) => error.message);
  return { outcome, drops: dropOcctKernel.mock.calls.length };
}

describe("a STEP file read past the file import", () => {
  it.each([
    ["import", `Could not read STEP: importSTEP: ${FAULT}`, 1],
    ["turn", `rotate: ${FAULT}`, 1],
    ["write", "mesh only", 1],
    ["release", "ISO-10303-21;", 1],
    ["refused", "Could not read STEP: importSTEP: no roots", 0],
    ["none", "ISO-10303-21;", 0],
  ] as const)("%s", async (broken, outcome, drops) => {
    expect(await read(broken)).toEqual({ outcome, drops });
  });

  it.each([[FAULT, 1], ["handle already released", 0]] as const)("a structured read whose handles go with '%s'", async (message, drops) => {
    const dropOcctKernel = vi.fn();
    const label = { label: 1 };
    const doc = {
      getRoots: () => [label],
      getLabelInfo: () => ({ name: "part", isAssembly: false, isReference: false, isShape: true, shapeHandle: 5, color: null }),
      getChildren: () => { throw new Error("not read further here"); },
      close: () => undefined,
    };
    const kernel = { importXCAFFromSTEP: () => doc, release: () => { throw new Error(`release: ${message}`); } };
    vi.doMock("@/lib/brepKernel", () => ({ dropOcctKernel, loadBrepWithOcct: async () => ({}), occtKernel: () => kernel }));
    const { importedStepFileWithXcaf } = await import("@/lib/stepAssemblyImport");
    await expect(importedStepFileWithXcaf("part.step", new ArrayBuffer(4))).rejects.toThrow("not read further here");
    expect(dropOcctKernel).toHaveBeenCalledTimes(drops);
  });
});
