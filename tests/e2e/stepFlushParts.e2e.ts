import { beforeAll, describe, expect, it, vi } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { groupedShape } from "@/lib/editorBooleans";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * After Issue #3147: a frame on a plate of its own size went into the STEP file with every wall and upright edge in two
 * pieces, and laid flush with Align, 0.000002 mm off, with a step that high round the wall as well.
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
const size = { width: 101.2, depth: 61, height: 1, size: 101.2 };
const NONE = [0, 0];
const PLATE = [2.05039975753607e-6, 1.227120776547963e-6];
const FRAME = [4.1007995861264135e-6, 1.9774044091036558e-6];
const plate = ([x, z]: number[]) => shape({ id: "plate", name: "Plate", x, z, ...size });
const frame = ([x, z]: number[]) => group([
  shape({ id: "wall", name: "Wall", x, z, elevation: 1, ...size }),
  shape({ id: "opening", name: "Opening", hole: true, x, z, elevation: 0.5, width: 98.4, depth: 58.2, height: 3, size: 98.4 }),
]);

/** Faces, edges, the shortest edge and the upright ones on the outside, of the body in the file. */
async function shapeOf(text: string) {
  const back = await brep.importSTEP(new Blob([text]));
  if (!back.ok) throw new Error("the STEP file does not read back");
  const edges = brep.getEdges(back.value).map((edge) => [brep.curveStartPoint(edge), brep.curveEndPoint(edge)]);
  const spans = edges.map(([from, to]) => Math.hypot(from[0] - to[0], from[1] - to[1], from[2] - to[2]));
  const uprights = edges.filter(([from, to]) => Math.abs(from[0] - to[0]) < 1e-3 && Math.abs(from[1] - to[1]) < 1e-3 && Math.abs(from[0]) > 50);
  return { faces: brep.getFaces(back.value).length, edges: edges.length, shortest: Math.min(...spans), uprights: uprights.map(([from, to]) => Math.abs(from[2] - to[2])) };
}

describe("the walls of a group's flush parts in the STEP export (real OCCT kernel)", () => {
  it.each([["flush", NONE, NONE], ["as Align left them", PLATE, FRAME]])("writes a plate and a frame, %s, with whole upright edges", async (_how, at, on) => {
    const { volume, skipped, solids, text } = await exported([group([plate(at), frame(on)], { name: "Case" })]);
    expect(skipped).toEqual([]);
    expect(solids).toBe(1);
    expect(volume).toBeCloseTo(6619.52, 3);
    expect(text).toContain("'Case'");
    const { faces, edges, shortest, uprights } = await shapeOf(text);
    expect([faces, edges]).toEqual([11, 24]);
    expect(shortest).toBeGreaterThan(0.9);
    expect(uprights).toHaveLength(4);
    for (const height of uprights) expect(height).toBeCloseTo(2, 6);
  });

  it("moves each of several parts to those before it", async () => {
    const third = shape({ id: "lid", name: "Lid", x: -3e-6, z: 2.5e-6, elevation: 2, ...size });
    const { exportedCount, volume, text } = await exported([group([plate(PLATE), frame(FRAME), third])]);
    // One body, closed round a hollow.
    expect(exportedCount).toBe(1);
    expect(text.match(/BREP_WITH_VOIDS/g)).toHaveLength(1);
    expect(volume).toBeCloseTo(6619.52 + 101.2 * 61, 3);
    const { uprights, shortest } = await shapeOf(text);
    expect(shortest).toBeGreaterThan(0.9);
    expect(uprights).toHaveLength(4);
    for (const height of uprights) expect(height).toBeCloseTo(3, 6);
  });

  it("leaves a step somebody made, however small", async () => {
    const { text } = await exported([group([plate(NONE), shape({ id: "top", name: "Top", x: 0.01, elevation: 1, ...size })])]);
    const { shortest } = await shapeOf(text);
    expect(shortest).toBeCloseTo(0.01, 6);
  });
});
