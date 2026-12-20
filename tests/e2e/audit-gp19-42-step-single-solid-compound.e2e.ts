import { beforeAll, describe, expect, it, vi } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import type { WorkplaneShape } from "@/types/layerling";
import { groupedShape } from "@/lib/editorBooleans";

vi.mock("@/lib/brepKernel", async () => {
  const brep = await import("brepjs");
  const { OcctKernel } = await import("occt-wasm");
  const wasm = join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm");
  let ready: Promise<typeof brep> | null = null;
  let raw: Awaited<ReturnType<typeof OcctKernel.init>> | null = null;
  return {
    occtKernel: () => raw,
    dropOcctKernel: () => undefined,
    loadBrepWithOcct: () =>
      (ready ??= (async () => {
        const kernel = await OcctKernel.init({ wasm });
        raw = kernel;
        brep.registerKernel("occt-wasm", brep.OcctWasmAdapter.fromKernel(kernel));
        return brep;
      })()),
  };
});

let brep: typeof import("brepjs");
let exportShapesToStep: typeof import("@/lib/stepExport").exportShapesToStep;
let importedStepFileWithXcaf: typeof import("@/lib/stepAssemblyImport").importedStepFileWithXcaf;

beforeAll(async () => {
  brep = await import("brepjs");
  ({ exportShapesToStep } = await import("@/lib/stepExport"));
  ({ importedStepFileWithXcaf } = await import("@/lib/stepAssemblyImport"));
  const { loadBrepWithOcct } = await import("@/lib/brepKernel");
  await loadBrepWithOcct();
});

function box(overrides: Partial<WorkplaneShape>): WorkplaneShape {
  return {
    id: Math.random().toString(36).slice(2),
    name: "Box",
    kind: "box",
    color: "#0098c7",
    x: 0,
    z: 0,
    elevation: 0,
    size: 20,
    width: 20,
    depth: 20,
    height: 10,
    rotation: 0,
    rotationX: 0,
    rotationZ: 0,
    ...overrides,
  } as WorkplaneShape;
}

describe("Audit gp19-42: single-solid compounds from cuts and fuses unwrap before STEP export", () => {
  it("writes a multicolour group with a hole without 'COMPOUND' wrappers so each part keeps its product name and colour", async () => {
    const a = box({ name: "RedPart", color: "#d12a2a", x: 0, z: 0 });
    const b = box({ name: "GreenPart", color: "#1d8a3c", x: 10, z: 0 });
    const h = box({ name: "Hole", kind: "cylinder", hole: true, x: 5, z: 0, width: 8, depth: 8, height: 20, elevation: -5 });
    const group = { ...groupedShape([a, b, h])!, name: "MultiGroup", multicolor: true } as WorkplaneShape;

    const { blob, exportedCount, skipped } = await exportShapesToStep([group]);
    expect(skipped).toEqual([]);
    expect(exportedCount).toBe(2);

    const text = await blob.text();
    expect(text).not.toContain("'COMPOUND'");
    expect(text).toContain("'SOLID'");

    const reimported = await importedStepFileWithXcaf("multi.step", await blob.arrayBuffer());
    expect(reimported && "shapes" in reimported ? reimported.shapes.map((s) => [s.name, s.color]) : []).toEqual([
      ["RedPart", "#d12a2a"],
      ["GreenPart", "#1d8a3c"],
    ]);
  });

  it("writes a fused group and a single box with a hole without 'COMPOUND' wrappers", async () => {
    const a = box({ name: "A", x: 0, z: 0 });
    const b = box({ name: "B", x: 10, z: 0 });
    const fusedGroup = { ...groupedShape([a, b])!, name: "Bracket", color: "#3b82f6", multicolor: false } as WorkplaneShape;

    const fusedExp = await exportShapesToStep([fusedGroup]);
    const fusedText = await fusedExp.blob.text();
    expect(fusedText).not.toContain("'COMPOUND'");
    expect(fusedText).toContain("'SOLID'");
    const fusedImp = await brep.importSTEP(fusedExp.blob);
    expect(fusedImp.ok).toBe(true);
    if (fusedImp.ok) {
      const vol = brep.measureVolume(fusedImp.value);
      expect(vol.ok && vol.value).toBeCloseTo(6000, 1);
    }

    const hole = box({ name: "Cut", hole: true, x: 0, z: 0, width: 8, depth: 8, height: 20, elevation: -5 });
    const cutExp = await exportShapesToStep([box({ name: "Block", color: "#e11d48" }), hole]);
    const cutText = await cutExp.blob.text();
    expect(cutText).not.toContain("'COMPOUND'");
    expect(cutText).toContain("'SOLID'");
    const cutImp = await brep.importSTEP(cutExp.blob);
    expect(cutImp.ok).toBe(true);
    if (cutImp.ok) {
      const vol = brep.measureVolume(cutImp.value);
      expect(vol.ok && vol.value).toBeCloseTo(4000 - 640, 1);
    }
  });

  it("keeps a multi-solid cut result intact when a hole splits a body into two solids", async () => {
    const block = box({ name: "SplitBlock", width: 20, depth: 10, height: 10 });
    const splitter = box({ name: "Splitter", hole: true, width: 4, depth: 20, height: 20, elevation: -5 });
    const { blob, exportedCount, skipped } = await exportShapesToStep([block, splitter]);
    expect(skipped).toEqual([]);
    expect(exportedCount).toBe(1);
    const imp = await brep.importSTEP(blob);
    expect(imp.ok).toBe(true);
    if (imp.ok) {
      expect(brep.getSolids(imp.value).length).toBe(2);
      const vol = brep.measureVolume(imp.value);
      expect(vol.ok && vol.value).toBeCloseTo(2000 - 400, 1);
    }
  });
});
