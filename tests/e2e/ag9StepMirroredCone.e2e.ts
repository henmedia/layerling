import { beforeAll, describe, expect, it, vi } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { meshForShape } from "@/lib/editorMeshCore";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * A cone stood on its head (mirrored top to bottom) in the STEP export: it went out the right way up, its tip where the
 * editor shows its base, and as a hole it cut the wrong end out of the body. A box, a ball and a round cylinder are the
 * same mirrored; a cone is not. The exported body is held against the editor's mesh: its volume, where its weight
 * lies, and the box round it, also turned.
 */

vi.mock("@/lib/brepKernel", async () => {
  const brep = await import("brepjs");
  const { OcctKernel } = await import("occt-wasm");
  const wasm = join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm");
  let ready: Promise<typeof brep> | null = null;
  let raw: Awaited<ReturnType<typeof OcctKernel.init>> | null = null;
  return {
    occtKernel: () => raw,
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
  return { id: Math.random().toString(36).slice(2), name: "Shape", kind: "box", color: "#0098c7", x: 0, z: 0, size: 10, width: 10, depth: 10, height: 10, rotation: 0, ...overrides };
}

const cone = (overrides: Partial<WorkplaneShape>) => shape({ kind: "cone", name: "Cone", width: 20, depth: 20, size: 20, height: 20, baseRadius: 10, topRadius: 0, sides: 384, ...overrides });

/** The exported body read back, in the editor's frame (the file stands z up: x, y, z there are x, -z, y here). */
async function exported(shapes: WorkplaneShape[]) {
  const { blob, exportedCount, skipped } = await exportShapesToStep(shapes);
  expect(skipped).toEqual([]);
  expect(exportedCount).toBe(1);
  const read = await brep.importSTEP(blob);
  if (!read.ok) throw new Error("reimport failed");
  const props = brep.measureVolumeProps(read.value as never);
  if (!props.ok) throw new Error("no volume");
  const [x, y, z] = props.value.centerOfMass as unknown as [number, number, number];
  const bounds = brep.getBounds(read.value as never);
  return { volume: props.value.volume, middle: [x, z, -y], min: [bounds.xMin, bounds.zMin, -bounds.yMax], max: [bounds.xMax, bounds.zMax, -bounds.yMin] };
}

/** The editor's mesh of the shape: its volume, where its weight lies, and the box round it. */
function drawn(target: WorkplaneShape) {
  const mesh = meshForShape(target);
  let volume = 0;
  const middle = [0, 0, 0];
  for (const face of mesh.faces) {
    const [a, b, c] = face.map((index) => mesh.vertices[index]);
    const part = (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6;
    volume += part;
    for (let axis = 0; axis < 3; axis += 1) middle[axis] += part * (a[axis] + b[axis] + c[axis]) / 4;
  }
  const min = [0, 1, 2].map((axis) => Math.min(...mesh.vertices.map((vertex) => vertex[axis])));
  const max = [0, 1, 2].map((axis) => Math.max(...mesh.vertices.map((vertex) => vertex[axis])));
  return { volume, middle: middle.map((value) => value / volume), min, max };
}

describe("a mirrored cone in the STEP export", () => {
  it.each<[string, Partial<WorkplaneShape>]>([
    ["a cone on its tip", { mirrorY: true }],
    ["a cone on its tip, lifted, moved and tipped", { mirrorY: true, x: 12, z: -7, elevation: 3, rotationX: 30 }],
    ["a truncated cone on its small end, tipped two ways", { mirrorY: true, topRadius: 4, rotationX: 30, rotationZ: 20, rotation: 40 }],
    ["a cone mirrored left to right and front to back, which is the same cone", { mirrorX: true, mirrorZ: true, rotationX: 30 }],
    ["a cone as it stands", { rotationX: 30 }],
    // Drawn on its tip with a base radius of 0 (set by a script): it went out as a full cylinder of the width.
    ["a cone with a base radius of 0, on its tip", { baseRadius: 0, topRadius: 10 }],
    ["a cone with a base radius of 0 and a top narrower than its width, tipped", { baseRadius: 0, topRadius: 6, rotationX: 30, x: 4 }],
    ["a cone with a base radius of 0 mirrored top to bottom, its tip up again", { baseRadius: 0, topRadius: 10, mirrorY: true, rotationZ: 20 }],
  ])("writes %s as the editor draws it", async (_name, fields) => {
    const target = cone(fields);
    const step = await exported([target]);
    const mesh = drawn(target);
    expect(Math.abs(step.volume - mesh.volume) / step.volume).toBeLessThan(0.001);
    for (let axis = 0; axis < 3; axis += 1) {
      expect(step.middle[axis]).toBeCloseTo(mesh.middle[axis], 2);
      expect(step.min[axis]).toBeCloseTo(mesh.min[axis], 1);
      expect(step.max[axis]).toBeCloseTo(mesh.max[axis], 1);
    }
  });

  it("stands a plain mirrored cone on its tip: its weight lies three quarters up", async () => {
    const step = await exported([cone({ mirrorY: true })]);
    expect(step.middle[1]).toBeCloseTo(15, 3);
    expect((await exported([cone({})])).middle[1]).toBeCloseTo(5, 3);
  });

  it("cuts a mirrored cone hole tip down", async () => {
    // A plate 10 mm high under a cone hole 20 mm high: tip down the hole takes the lower half of the cone's tip end,
    // a cone of radius 5 and height 10; the right way up it would take the frustum from radius 10 to 5.
    const plate = shape({ width: 30, depth: 30, size: 30, height: 10 });
    const hole = cone({ mirrorY: true, hole: true });
    const step = await exported([plate, hole]);
    expect(step.volume).toBeCloseTo(30 * 30 * 10 - (Math.PI / 3) * 25 * 10, 1);
  });
});
