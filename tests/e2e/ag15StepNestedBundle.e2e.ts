import { beforeAll, describe, expect, it, vi } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { groupedShape } from "@/lib/editorBooleans";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * A bundle inside a group in the STEP export. From the plate a bundle goes out as its parts (expandBundles), but one
 * inside a group, or set as a hole, arrived at the export closed: it has no exact body, so its solids were left out of
 * the file ("re-import as STEP"), a group of nothing else gave no file at all, and a bundle of holes cut nothing. It is
 * taken apart there now, as the editor cuts such a group: the bundle's solids take the holes around them, its own
 * holes cut what it is grouped with and not its own solids (#646), and a bundle set as a hole is its parts as holes.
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
let importedShapeFromStep: typeof import("@/lib/stepImport").importedShapeFromStep;

beforeAll(async () => {
  brep = await import("brepjs");
  ({ exportShapesToStep } = await import("@/lib/stepExport"));
  ({ importedShapeFromStep } = await import("@/lib/stepImport"));
  const { loadBrepWithOcct } = await import("@/lib/brepKernel");
  await loadBrepWithOcct();
});

function shape(overrides: Partial<WorkplaneShape>): WorkplaneShape {
  return { id: Math.random().toString(36).slice(2), name: "Shape", kind: "box", color: "#0098c7", x: 0, z: 0, size: 10, width: 10, depth: 10, height: 10, rotation: 0, ...overrides } as WorkplaneShape;
}

async function exportedVolume(shapes: WorkplaneShape[]) {
  const { blob, skipped, exportedCount } = await exportShapesToStep(shapes);
  const back = await brep.importSTEP(blob);
  if (!back.ok) throw new Error("the STEP file does not read back");
  const volume = brep.measureVolume(back.value);
  if (!volume.ok) throw new Error("measureVolume failed");
  return { volume: volume.value, skipped, exportedCount };
}

const bundleOf = (parts: WorkplaneShape[], extra: Partial<WorkplaneShape> = {}) => ({ ...groupedShape(parts)!, name: "Bundle", groupOperation: "bundle", ...extra }) as WorkplaneShape;
const a = () => shape({ id: "a", name: "A" });
const b = () => shape({ id: "b", name: "B", x: 20 });
// From x 2 to 18 and 4 deep: 120 mm3 out of each of the two boxes.
const slot = () => shape({ id: "slot", name: "Slot", hole: true, x: 10, width: 16, depth: 4, height: 30, elevation: -5 });

describe("a bundle inside a group in the STEP export (real OCCT kernel)", () => {
  it("writes the solids of a bundle in a group, cut by the group's hole", async () => {
    const { volume, skipped, exportedCount } = await exportedVolume([groupedShape([bundleOf([a(), b()]), slot()])!]);
    expect(skipped).toEqual([]);
    expect(exportedCount).toBe(2);
    expect(volume).toBeCloseTo(2000 - 240, 3);
  });

  it("lets the hole of a bundle cut what the bundle is grouped with, not the bundle's own solid (#646)", async () => {
    const { volume, skipped, exportedCount } = await exportedVolume([groupedShape([bundleOf([a(), slot()]), b()])!]);
    expect(skipped).toEqual([]);
    expect(exportedCount).toBe(2);
    expect(volume).toBeCloseTo(2000 - 120, 3);
  });

  it("cuts with a bundle of holes, and with a bundle of solids set as a hole", async () => {
    const bore = (id: string, x: number) => shape({ id, kind: "cylinder", hole: true, x, width: 4, depth: 4, height: 30, elevation: -5 });
    const holes = await exportedVolume([groupedShape([a(), b(), bundleOf([bore("h1", 0), bore("h2", 20)], { hole: true })])!]);
    expect(holes.skipped).toEqual([]);
    expect(holes.volume).toBeCloseTo(2000 - 2 * Math.PI * 4 * 10, 1);

    const pin = (id: string, x: number) => shape({ id, x, width: 4, depth: 4, size: 4, height: 30, elevation: -5 });
    const plate = shape({ id: "plate", name: "Plate", width: 30, depth: 30, size: 30 });
    const solids = await exportedVolume([groupedShape([plate, bundleOf([pin("p1", -5), pin("p2", 5)], { hole: true })])!]);
    expect(solids.skipped).toEqual([]);
    expect(solids.exportedCount).toBe(1);
    expect(solids.volume).toBeCloseTo(9000 - 2 * 160, 3);
  });

  it("opens a bundle inside a bundle inside a group, in the bundle's one colour where it shows one", async () => {
    // Not pure red or green: the STEP writer names those instead of giving their numbers.
    const inner = bundleOf([a(), b()], { multicolor: false, color: "#d12a2a" });
    const outer = bundleOf([inner, shape({ id: "c", name: "C", x: 40 })], { multicolor: false, color: "#d12a2a" });
    const { blob, skipped, exportedCount } = await exportShapesToStep([{ ...groupedShape([outer, shape({ id: "d", name: "D", x: 60, color: "#2ad16c" })])!, multicolor: true }]);
    expect(skipped).toEqual([]);
    expect(exportedCount).toBe(4);
    const colours = [...(await blob.text()).matchAll(/COLOUR_RGB\('[^']*',([\d.]+),([\d.]+),([\d.]+)\)/g)].map((match) => match.slice(1, 4).map((value) => Math.round(Number(value) * 255)).join(","));
    expect(new Set(colours)).toEqual(new Set(["209,42,42", "42,209,108"]));
  });
});
