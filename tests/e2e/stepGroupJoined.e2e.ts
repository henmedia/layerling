import { beforeAll, describe, expect, it, vi } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { groupedShape } from "@/lib/editorBooleans";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * A plain group of overlapping solids in the STEP export (Discussion #2372). The export took the group apart and cut its
 * holes, but never joined its solids: two overlapping boxes went to a CNC service as an assembly of two bodies, though
 * the editor and the STL show one. The solids that meet are joined now; parts apart from the rest, the parts of a
 * bundle in the group and the parts of a group in Multicolor stay bodies of their own.
 */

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

beforeAll(async () => {
  brep = await import("brepjs");
  ({ exportShapesToStep } = await import("@/lib/stepExport"));
  const { loadBrepWithOcct } = await import("@/lib/brepKernel");
  await loadBrepWithOcct();
});

function shape(overrides: Partial<WorkplaneShape>): WorkplaneShape {
  return { id: Math.random().toString(36).slice(2), name: "Shape", kind: "box", color: "#0098c7", x: 0, z: 0, size: 10, width: 10, depth: 10, height: 10, rotation: 0, ...overrides } as WorkplaneShape;
}

async function exported(shapes: WorkplaneShape[]) {
  const { blob, skipped, exportedCount } = await exportShapesToStep(shapes);
  const text = await blob.text();
  const back = await brep.importSTEP(blob);
  if (!back.ok) throw new Error("the STEP file does not read back");
  const volume = brep.measureVolume(back.value);
  if (!volume.ok) throw new Error("measureVolume failed");
  return { volume: volume.value, skipped, exportedCount, solids: text.match(/MANIFOLD_SOLID_BREP/g)?.length ?? 0, text };
}

// A group of plain solids starts with Multicolor off (#1029), as the one in the report.
const group = (parts: WorkplaneShape[], extra: Partial<WorkplaneShape> = {}) => ({ ...groupedShape(parts)!, multicolor: false, ...extra }) as WorkplaneShape;
const bundleOf = (parts: WorkplaneShape[]) => ({ ...groupedShape(parts)!, name: "Bundle", groupOperation: "bundle" }) as WorkplaneShape;
// Two 10 mm cubes, the second 5 mm along: 1500 mm3 together, 500 of it shared.
const a = () => shape({ id: "a", name: "A" });
const b = () => shape({ id: "b", name: "B", x: 5 });

describe("a plain group of overlapping solids in the STEP export (real OCCT kernel)", () => {
  it("writes two overlapping boxes as one solid with the group's name (#2372)", async () => {
    const { volume, skipped, exportedCount, solids, text } = await exported([group([a(), b()], { name: "Bracket" })]);
    expect(skipped).toEqual([]);
    expect(exportedCount).toBe(1);
    expect(solids).toBe(1);
    expect(volume).toBeCloseTo(1500, 3);
    expect(text).toContain("'Bracket'");
  });

  it("joins them with the group's hole cut, and joins a group inside the group with the rest", async () => {
    const slot = shape({ id: "slot", name: "Slot", hole: true, x: 2.5, width: 4, depth: 4, height: 30, elevation: -5 });
    const cut = await exported([group([a(), b(), slot])]);
    expect(cut.exportedCount).toBe(1);
    expect(cut.volume).toBeCloseTo(1500 - 160, 3);

    const nested = await exported([group([group([a(), b()]), shape({ id: "c", name: "C", x: 10 })])]);
    expect(nested.exportedCount).toBe(1);
    expect(nested.volume).toBeCloseTo(2000, 3);
  });

  it("leaves a part that meets nothing a body of its own", async () => {
    const { volume, exportedCount } = await exported([group([a(), b(), shape({ id: "far", name: "Far", x: 40 })])]);
    expect(exportedCount).toBe(2);
    expect(volume).toBeCloseTo(2500, 3);
  });

  it("keeps the parts of a Multicolor group and of a bundle in the group apart", async () => {
    const multicolor = await exported([group([a(), b()], { multicolor: true })]);
    expect(multicolor.exportedCount).toBe(2);

    const bundled = await exported([group([bundleOf([a(), b()]), shape({ id: "far", name: "Far", x: 40 })])]);
    expect(bundled.exportedCount).toBe(3);
  });
});
