import { beforeAll, describe, expect, it, vi } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Which holes reach which bodies in the STEP export. The export asked the frame of a shape (width, depth, height)
 * whether a hole reaches a body, and a body that is wider than its frame lost the cut without a word: a box flared to
 * four times its width at the top, a leaning one, a twisted one whose corners turn out of the frame, a hinge folded up.
 * The built bodies are asked now. And a hole takes the same way to its exact body as a solid: an imported STEP body and
 * a hinge set as a hole cut, where they were left out.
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

describe("holes reach the built body in the STEP export (real OCCT kernel)", () => {
  it("cuts a hole out of the flared part of a box that is wider at the top than its frame", async () => {
    // 10 x 10 at the bottom, 40 x 40 at the top, 20 high: (h/3)(A1 + A2 + sqrt(A1 A2)) = 14000.
    const flared = shape({ name: "Flared", height: 20, taperTopWidth: 40, taperTopDepth: 40 });
    const bore = shape({ kind: "cylinder", name: "Bore", hole: true, x: 15, width: 4, depth: 4, height: 30, elevation: -5 });
    const { volume, skipped } = await exportedVolume([flared, bore]);
    expect(skipped).toEqual([]);
    expect(volume).toBeLessThan(14000 - 50);
    expect(volume).toBeGreaterThan(14000 - Math.PI * 4 * 20);
  });

  it("cuts a hole out of the top of a leaning box, beside its frame", async () => {
    const leaning = shape({ name: "Leaning", height: 20, extrudeTopOffsetX: 20 });
    const bore = shape({ kind: "cylinder", name: "Bore", hole: true, x: 15, width: 4, depth: 4, height: 30, elevation: -5 });
    const { volume, skipped } = await exportedVolume([leaning, bore]);
    expect(skipped).toEqual([]);
    expect(volume).toBeLessThan(2000 - 50);
  });

  it("cuts a hole out of the corner a twist turns out of the frame", async () => {
    // Twisted by 45 degrees the top's corners point along X, 7.07 from the axis; the frame ends at 5.
    const twisted = shape({ name: "Twisted", height: 20, extrudeTwist: 45 });
    const notch = shape({ name: "Notch", hole: true, x: 7.6, width: 4, depth: 4, height: 30, elevation: -5 });
    const { volume, skipped } = await exportedVolume([twisted, notch]);
    expect(skipped).toEqual([]);
    expect(volume).toBeLessThan(2000 - 1);
  });

  it("cuts a hole out of a hinge leaf folded up above the hinge's frame", async () => {
    const hinge = shape({ kind: "hinge", name: "Hinge", width: 40, depth: 40, height: 8, size: 40, hingeAngle: 90 });
    const whole = await exportedVolume([hinge]);
    // Well above the 8 mm of the frame, through the leaf that stands up.
    const bore = shape({ name: "Slot", hole: true, x: 0, z: 0, width: 40, depth: 6, height: 4, elevation: 14 });
    const cut = await exportedVolume([hinge, bore]);
    expect(cut.skipped).toEqual([]);
    expect(cut.volume).toBeLessThan(whole.volume - 5);
  });

  it("still leaves a body alone that no hole reaches, and cuts a turned one", async () => {
    const body = shape({ name: "Plate", width: 10, depth: 10, height: 10 });
    const far = shape({ kind: "cylinder", name: "Bore", hole: true, x: 500, width: 4, depth: 4, height: 20 });
    expect((await exportedVolume([body, far])).volume).toBeCloseTo(1000, 3);
    // A bar turned by 45 degrees: the hole sits where only the turned bar is.
    const bar = shape({ name: "Bar", width: 40, depth: 4, height: 4, rotation: 45 });
    const bore = shape({ kind: "cylinder", name: "Bore", hole: true, x: 12, z: -12, width: 2, depth: 2, height: 20, elevation: -5 });
    const turned = await exportedVolume([bar, bore]);
    const mirrored = await exportedVolume([bar, { ...bore, z: 12 }]);
    // One of the two sides holds the bar, whichever way the yaw turns; the other is air.
    expect(Math.min(turned.volume, mirrored.volume)).toBeCloseTo(640 - Math.PI * 4, 1);
    expect(Math.max(turned.volume, mirrored.volume)).toBeCloseTo(640, 3);
  });

  it("cuts with an imported STEP body set as a hole", async () => {
    const src = brep.exportSTEP(brep.box(8, 8, 10, { centered: true }));
    if (!src.ok) throw new Error("no source STEP");
    const imported = await importedShapeFromStep("cutter.step", await src.value.arrayBuffer());
    const plate = shape({ name: "Plate", width: 20, depth: 20, height: 10 });
    const cutter = { ...imported, name: "Cutter", hole: true, x: 0, z: 0, elevation: 0 } as WorkplaneShape;
    const { volume, skipped, exportedCount } = await exportedVolume([plate, cutter]);
    expect(skipped).toEqual([]);
    expect(exportedCount).toBe(1);
    expect(volume).toBeCloseTo(4000 - 640, 2);
  });

  it("cuts with a hinge set as a hole", async () => {
    const block = shape({ name: "Block", width: 60, depth: 60, height: 6, elevation: 1 });
    const hinge = shape({ kind: "hinge", name: "Hinge", width: 40, depth: 40, height: 8, size: 40 });
    const alone = await exportedVolume([hinge]);
    const { volume, skipped, exportedCount } = await exportedVolume([block, { ...hinge, hole: true }]);
    expect(skipped).toEqual([]);
    expect(exportedCount).toBe(1);
    // The block loses what of the hinge lies within its 6 mm: most of the hinge, at least half.
    expect(volume).toBeLessThan(60 * 60 * 6 - alone.volume / 2);
    expect(volume).toBeGreaterThan(60 * 60 * 6 - alone.volume);
  });
});
